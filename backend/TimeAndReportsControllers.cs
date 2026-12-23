using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ClockPet.Api;

[ApiController, Authorize, Route("api/time-entries")]
public sealed class TimeEntriesController(AppDbContext db, TimeEntryService service) : ControllerBase
{
    private string UserId => User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)!.Value;
    private bool Admin => User.IsInRole("Admin");
    private IQueryable<TimeEntry> Query() => db.TimeEntries.Include(x => x.User).Include(x => x.Project).Where(x => Admin || x.UserId == UserId);

    [HttpGet]
    public async Task<IEnumerable<TimeEntryDto>> List(DateTimeOffset? from, DateTimeOffset? to, int? projectId, string? userId)
    {
        var q = Query();
        if (from is not null) q = q.Where(x => x.StartTime >= from.Value.ToUniversalTime());
        if (to is not null) q = q.Where(x => x.StartTime < to.Value.ToUniversalTime());
        if (projectId is not null) q = q.Where(x => x.ProjectId == projectId);
        if (Admin && !string.IsNullOrEmpty(userId)) q = q.Where(x => x.UserId == userId);
        return (await q.OrderByDescending(x => x.StartTime).Take(100).ToListAsync()).Select(x => x.ToDto());
    }
    [HttpGet("{id}")] public async Task<ActionResult<TimeEntryDto>> Get(int id) { var e = await Query().SingleOrDefaultAsync(x => x.Id == id); return e is null ? NotFound() : Ok(e.ToDto()); }
    [HttpPost] public async Task<ActionResult<TimeEntryDto>> Create(TimeEntryRequest r) { var e = await service.CreateManualAsync(UserId, r); await db.Entry(e).Reference(x => x.User).LoadAsync(); await db.Entry(e).Reference(x => x.Project).LoadAsync(); return CreatedAtAction(nameof(Get), new { id = e.Id }, e.ToDto()); }
    [Authorize(Roles = "Admin"), HttpPost("group")] public async Task<IActionResult> Group(GroupActivitiesRequest request) { await service.GroupActivitiesAsync(request); return NoContent(); }
    [Authorize(Roles = "Admin"), HttpPut("{id}")] public async Task<IActionResult> Update(int id, TimeEntryRequest r) { var e = await db.TimeEntries.FindAsync(id); if (e is null) return NotFound(); await service.UpdateAsync(e, r); return NoContent(); }
    [Authorize(Roles = "Admin"), HttpDelete("{id}")] public async Task<IActionResult> Delete(int id) { var e = await db.TimeEntries.FindAsync(id); if (e is null) return NotFound(); db.TimeEntries.Remove(e); await db.SaveChangesAsync(); return NoContent(); }
    [Authorize(Roles = "Admin"), HttpDelete("group/{activityId:guid}")]
    public async Task<IActionResult> DeleteGroup(Guid activityId)
    {
        var entries = await db.TimeEntries
            .Where(x => x.ActivityId == activityId && x.ActivityDurationMinutes != null)
            .ToListAsync();
        if (entries.Count == 0) return NotFound();
        db.TimeEntries.RemoveRange(entries);
        await db.SaveChangesAsync();
        return NoContent();
    }
}

[ApiController, Authorize, Route("api/timer")]
public sealed class TimerController(AppDbContext db, TimeEntryService service) : ControllerBase
{
    private string UserId => User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)!.Value;
    [HttpGet("current")] public async Task<ActionResult<TimeEntryDto>> Current() { var e = await db.TimeEntries.Include(x => x.User).Include(x => x.Project).SingleOrDefaultAsync(x => x.UserId == UserId && x.EndTime == null); return e is null ? NoContent() : Ok(e.ToDto()); }
    [HttpGet("active")] public async Task<IEnumerable<TimeEntryDto>> Active() => await db.TimeEntries.Include(x => x.User).Include(x => x.Project).Where(x => x.EndTime == null).OrderByDescending(x => x.StartTime).Select(x => x.ToDto()).ToListAsync();
    [HttpPost("start")] public async Task<ActionResult<TimeEntryDto>> Start(TimerStartRequest r) { var e = await service.StartAsync(UserId, r); await db.Entry(e).Reference(x => x.User).LoadAsync(); await db.Entry(e).Reference(x => x.Project).LoadAsync(); return Ok(e.ToDto()); }
    [HttpPost("join")] public async Task<ActionResult<TimeEntryDto>> Join(TimerJoinRequest r) { var e = await service.JoinAsync(UserId, r); await db.Entry(e).Reference(x => x.User).LoadAsync(); await db.Entry(e).Reference(x => x.Project).LoadAsync(); return Ok(e.ToDto()); }
    [HttpPost("stop")] public async Task<ActionResult<TimeEntryDto>> Stop(TimerStopRequest r) { var e = await service.StopAsync(UserId, r.Id); await db.Entry(e).Reference(x => x.User).LoadAsync(); await db.Entry(e).Reference(x => x.Project).LoadAsync(); return Ok(e.ToDto()); }
}

[ApiController, Authorize, Route("api/reports")]
public sealed class ReportsController(AppDbContext db, ExcelHoursReportService excelReportService) : ControllerBase
{
    private string UserId => User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)!.Value;
    private bool Admin => User.IsInRole("Admin");
    private IQueryable<TimeEntry> Completed(DateTimeOffset? from, DateTimeOffset? to, int? projectId, string? userId) {
        var q = db.TimeEntries.Include(x => x.User).Include(x => x.Project).Where(x => x.EndTime != null && (Admin || x.UserId == UserId));
        if (from is not null) q = q.Where(x => x.StartTime >= from.Value.ToUniversalTime()); if (to is not null) q = q.Where(x => x.StartTime < to.Value.ToUniversalTime()); if (projectId is not null) q = q.Where(x => x.ProjectId == projectId); if (Admin && !string.IsNullOrEmpty(userId)) q = q.Where(x => x.UserId == userId); return q;
    }
    [HttpGet("hours/excel")]
    public async Task<IActionResult> ExportExcel()
    {
        var rows = await Completed(null, null, null, null)
            .OrderByDescending(x => x.StartTime)
            .ToListAsync();

        var fileName = $"relatorio-horas-{DateTime.UtcNow:yyyy-MM-dd}.xlsx";
        var workbookBytes = await excelReportService.GenerateAsync(rows);

        return File(workbookBytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", fileName);
    }
    [Authorize(Roles = "Admin"), HttpGet("analytics")]
    public async Task<IActionResult> Analytics()
    {
        // Use the same current database records as the on-demand Excel export,
        // rather than whichever previously downloaded workbook happens to exist.
        var rows = await Completed(null, null, null, null)
            .OrderByDescending(x => x.StartTime)
            .ToListAsync();
        var analyticsRows = rows
            .Where(x => !string.Equals(x.User.UserName?.Trim(), "admin", StringComparison.OrdinalIgnoreCase))
            .ToList();
        var records = analyticsRows.Select(x => new
            {
                user = x.User.UserName ?? "Usuário",
                project = x.Project.Name,
                date = x.StartTime.LocalDateTime.ToString("yyyy-MM-dd"),
                hours = (x.EndTime!.Value - x.StartTime).TotalHours,
                note = x.Description,
                activityId = x.ActivityId?.ToString() ?? $"entry:{x.Id}",
                activityDurationMinutes = x.ActivityDurationMinutes,
                startedAt = x.StartTime,
                endedAt = x.EndTime.Value
            });
        var projectTotals = analyticsRows
            .GroupBy(x => x.Project.Name)
            .ToDictionary(group => group.Key, group => TimeEntryCalculations.TotalActivityHours(group));

        return Ok(new
        {
            records,
            projectTotals,
            hasActivityMetadata = true,
            source = "Registros atuais do ClockPET, os mesmos usados em Gerar planilha de horas"
        });
    }
    [HttpGet("dashboard")]
    public async Task<object> Dashboard(int? timezoneOffsetMinutes = null) {
        var offset = TimeSpan.FromMinutes(timezoneOffsetMinutes ?? 0);
        var now = DateTimeOffset.UtcNow.ToOffset(offset);
        var todayStart = new DateTimeOffset(now.Year, now.Month, now.Day, 0, 0, 0, offset);
        var weekStart = new DateTimeOffset(now.Year, now.Month, now.Day, 0, 0, 0, offset).AddDays(-(int)now.DayOfWeek);
        var monthStart = new DateTimeOffset(now.Year, now.Month, 1, 0, 0, 0, offset);

        var todayUtc = todayStart.UtcDateTime;
        var weekUtc = weekStart.UtcDateTime;
        var monthUtc = monthStart.UtcDateTime;

        var q = Completed(null, null, null, null); var rows = await q.ToListAsync();
        double Hours(IEnumerable<TimeEntry> e) => TimeEntryCalculations.TotalActivityHours(e);
        return new { todayHours = Hours(rows.Where(x => x.StartTime >= todayUtc)), weekHours = Hours(rows.Where(x => x.StartTime >= weekUtc)), monthHours = Hours(rows.Where(x => x.StartTime >= monthUtc)), projects = rows.GroupBy(x => new { x.ProjectId, x.Project.Name, x.Project.Color }).Select(g => new { projectId = g.Key.ProjectId, projectName = g.Key.Name, projectColor = g.Key.Color, hours = Hours(g) }) };
    }
    [HttpGet("projects")] public async Task<object> Projects(DateTimeOffset? from, DateTimeOffset? to, int? projectId, string? userId) {
        var rows = await Completed(from, to, projectId, userId).ToListAsync();
        var now = DateTimeOffset.UtcNow;
        var weekStart = new DateTimeOffset(now.Year, now.Month, now.Day, 0, 0, 0, TimeSpan.Zero).AddDays(-(int)now.DayOfWeek);
        var semesterStart = now.Month <= 6 ? new DateTimeOffset(now.Year, 1, 1, 0, 0, 0, TimeSpan.Zero) : new DateTimeOffset(now.Year, 7, 1, 0, 0, 0, TimeSpan.Zero);
        var yearStart = new DateTimeOffset(now.Year, 1, 1, 0, 0, 0, TimeSpan.Zero);
        static double TotalHours(IEnumerable<TimeEntry> entries) => TimeEntryCalculations.TotalActivityHours(entries);

        return rows
            .GroupBy(x => new { x.ProjectId, x.Project.Name, x.Project.Color })
            .Select(g => new {
                projectId = g.Key.ProjectId,
                projectName = g.Key.Name,
                projectColor = g.Key.Color,
                hours = TotalHours(g),
                weekHours = TotalHours(g.Where(x => x.StartTime >= weekStart)),
                semesterHours = TotalHours(g.Where(x => x.StartTime >= semesterStart)),
                yearHours = TotalHours(g.Where(x => x.StartTime >= yearStart)),
                participants = g
                    .GroupBy(x => new { x.UserId, x.User.UserName })
                    .Select(u => new {
                        userId = u.Key.UserId,
                        username = u.Key.UserName,
                        hours = TotalHours(u),
                        weekHours = TotalHours(u.Where(x => x.StartTime >= weekStart)),
                        semesterHours = TotalHours(u.Where(x => x.StartTime >= semesterStart)),
                        yearHours = TotalHours(u.Where(x => x.StartTime >= yearStart))
                    })
                    .OrderByDescending(x => x.hours)
            })
            .OrderByDescending(x => x.hours);
    }
    [Authorize(Roles = "Admin"), HttpGet("users")] public async Task<object> Users(DateTimeOffset? from, DateTimeOffset? to, int? projectId, string? userId) {
        var rows = await Completed(from, to, projectId, userId).ToListAsync();
        var now = DateTimeOffset.UtcNow;
        var weekStart = new DateTimeOffset(now.Year, now.Month, now.Day, 0, 0, 0, TimeSpan.Zero).AddDays(-(int)now.DayOfWeek);
        var semesterStart = now.Month <= 6 ? new DateTimeOffset(now.Year, 1, 1, 0, 0, 0, TimeSpan.Zero) : new DateTimeOffset(now.Year, 7, 1, 0, 0, 0, TimeSpan.Zero);
        var yearStart = new DateTimeOffset(now.Year, 1, 1, 0, 0, 0, TimeSpan.Zero);
        static double TotalHours(IEnumerable<TimeEntry> entries) => entries.Sum(x => (x.EndTime!.Value - x.StartTime).TotalHours);

        return rows
            .GroupBy(x => new { x.UserId, x.User.UserName })
            .Select(g => new {
                userId = g.Key.UserId,
                username = g.Key.UserName,
                hours = TotalHours(g),
                weekHours = TotalHours(g.Where(x => x.StartTime >= weekStart)),
                semesterHours = TotalHours(g.Where(x => x.StartTime >= semesterStart)),
                yearHours = TotalHours(g.Where(x => x.StartTime >= yearStart))
            })
            .OrderByDescending(x => x.hours);
    }
}
