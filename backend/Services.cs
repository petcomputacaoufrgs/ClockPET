using ClosedXML.Excel;
using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;

namespace ClockPet.Api;

public sealed class ExcelHoursReportService
{
    public async Task<byte[]> GenerateAsync(IEnumerable<TimeEntry> entries)
    {
        var rows = (await Task.FromResult(entries.OrderByDescending(x => x.StartTime).ToList()));

        using var workbook = new XLWorkbook();

        var details = workbook.Worksheets.Add("Registros");
        details.Cell("A1").Value = "Usuário";
        details.Cell("B1").Value = "Projeto";
        details.Cell("C1").Value = "Data";
        details.Cell("D1").Value = "Início";
        details.Cell("E1").Value = "Fim";
        details.Cell("F1").Value = "Duração (horas)";
        details.Cell("G1").Value = "Duração (hh:mm)";
        details.Cell("H1").Value = "Observação";

        for (var i = 0; i < rows.Count; i++)
        {
            var entry = rows[i];
            var duration = entry.EndTime is null ? TimeSpan.Zero : entry.EndTime.Value - entry.StartTime;
            var rowIndex = i + 2;

            details.Cell(rowIndex, 1).Value = entry.User.UserName ?? string.Empty;
            details.Cell(rowIndex, 2).Value = entry.Project.Name;
            details.Cell(rowIndex, 3).Value = entry.StartTime.LocalDateTime.Date;
            details.Cell(rowIndex, 3).Style.NumberFormat.Format = "dd/MM/yyyy";
            details.Cell(rowIndex, 4).Value = entry.StartTime.LocalDateTime.TimeOfDay;
            details.Cell(rowIndex, 4).Style.NumberFormat.Format = "hh:mm";
            details.Cell(rowIndex, 5).Value = (entry.EndTime ?? entry.StartTime).LocalDateTime.TimeOfDay;
            details.Cell(rowIndex, 5).Style.NumberFormat.Format = "hh:mm";
            details.Cell(rowIndex, 6).Value = duration.TotalHours;
            details.Cell(rowIndex, 6).Style.NumberFormat.Format = "0.00";
            details.Cell(rowIndex, 7).Value = duration == TimeSpan.Zero ? "00:00" : $"{(int)duration.TotalHours:00}:{duration.Minutes:00}";
            details.Cell(rowIndex, 8).Value = entry.Description ?? string.Empty;
        }

        foreach (var column in new[] { "A", "B", "C", "D", "E", "F", "G", "H" })
        {
            details.Column(column).AdjustToContents();
        }

        var participation = workbook.Worksheets.Add("Usuário por projeto");
        participation.Cell("A1").Value = "Participação por usuário e projeto";
        participation.Cell("A2").Value = "Usuário";
        participation.Cell("B2").Value = "Projeto";
        participation.Cell("C2").Value = "Total de horas";
        participation.Cell("D2").Value = "Total (hh:mm)";

        var userProjectTotals = rows
            .Where(x => x.EndTime is not null)
            .GroupBy(x => new { x.User.UserName, x.Project.Name })
            .Select(g => new { User = g.Key.UserName ?? "Usuário", Project = g.Key.Name, TotalHours = g.Sum(x => (x.EndTime!.Value - x.StartTime).TotalHours) })
            .OrderByDescending(x => x.TotalHours)
            .ToList();

        for (var i = 0; i < userProjectTotals.Count; i++)
        {
            var rowIndex = i + 3;
            var total = TimeSpan.FromHours(userProjectTotals[i].TotalHours);
            participation.Cell(rowIndex, 1).Value = userProjectTotals[i].User;
            participation.Cell(rowIndex, 2).Value = userProjectTotals[i].Project;
            participation.Cell(rowIndex, 3).Value = userProjectTotals[i].TotalHours;
            participation.Cell(rowIndex, 3).Style.NumberFormat.Format = "0.00";
            participation.Cell(rowIndex, 4).Value = $"{(int)total.TotalHours:00}:{total.Minutes:00}";
        }

        var summary = workbook.Worksheets.Add("Resumo");
        summary.Cell("A1").Value = "Por usuário";
        summary.Cell("A2").Value = "Usuário";
        summary.Cell("B2").Value = "Total de horas";
        summary.Cell("C2").Value = "Total (hh:mm)";

        var userTotals = rows
            .Where(x => x.EndTime is not null)
            .GroupBy(x => x.User.UserName ?? "Usuário")
            .Select(g => new { User = g.Key, TotalHours = g.Sum(x => (x.EndTime!.Value - x.StartTime).TotalHours) })
            .OrderByDescending(x => x.TotalHours)
            .ToList();

        for (var i = 0; i < userTotals.Count; i++)
        {
            var rowIndex = i + 3;
            var total = TimeSpan.FromHours(userTotals[i].TotalHours);
            summary.Cell(rowIndex, 1).Value = userTotals[i].User;
            summary.Cell(rowIndex, 2).Value = userTotals[i].TotalHours;
            summary.Cell(rowIndex, 2).Style.NumberFormat.Format = "0.00";
            summary.Cell(rowIndex, 3).Value = $"{(int)total.TotalHours:00}:{total.Minutes:00}";
        }

        summary.Cell("E1").Value = "Por projeto";
        summary.Cell("E2").Value = "Projeto";
        summary.Cell("F2").Value = "Total de horas";
        summary.Cell("G2").Value = "Total (hh:mm)";

        var projectTotals = rows
            .Where(x => x.EndTime is not null)
            .GroupBy(x => x.Project.Name)
            .Select(g => new { Project = g.Key, TotalHours = TimeEntryCalculations.TotalActivityHours(g) })
            .OrderByDescending(x => x.TotalHours)
            .ToList();

        for (var i = 0; i < projectTotals.Count; i++)
        {
            var rowIndex = i + 3;
            var total = TimeSpan.FromHours(projectTotals[i].TotalHours);
            summary.Cell(rowIndex, 5).Value = projectTotals[i].Project;
            summary.Cell(rowIndex, 6).Value = projectTotals[i].TotalHours;
            summary.Cell(rowIndex, 6).Style.NumberFormat.Format = "0.00";
            summary.Cell(rowIndex, 7).Value = $"{(int)total.TotalHours:00}:{total.Minutes:00}";
        }

        participation.Columns("A", "D").AdjustToContents();
        summary.Columns("A", "G").AdjustToContents();

        using var stream = new MemoryStream();
        workbook.SaveAs(stream);
        return stream.ToArray();
    }
}

public sealed class TimeEntryService(AppDbContext db)
{
    public async Task<TimeEntry> CreateManualAsync(string userId, TimeEntryRequest request)
    {
        ValidateDuration(request.StartTime, request.EndTime);
        await EnsureProjectActive(request.ProjectId);
        var entry = new TimeEntry { ActivityId = Guid.NewGuid(), UserId = userId, ProjectId = request.ProjectId, StartTime = request.StartTime.ToUniversalTime(), EndTime = request.EndTime.ToUniversalTime(), Description = request.Description.Trim() };
        db.TimeEntries.Add(entry);
        await db.SaveChangesAsync();
        return entry;
    }

    public async Task<TimeEntry> StartAsync(string userId, TimerStartRequest request)
    {
        if (await db.TimeEntries.AnyAsync(x => x.UserId == userId && x.EndTime == null)) throw new ValidationException("Já existe um timer ativo para este usuário.");
        await EnsureProjectActive(request.ProjectId);
        var entry = new TimeEntry { ActivityId = Guid.NewGuid(), UserId = userId, ProjectId = request.ProjectId, StartTime = DateTimeOffset.UtcNow, Description = request.Description.Trim() };
        db.TimeEntries.Add(entry);
        await db.SaveChangesAsync();
        return entry;
    }

    public async Task<TimeEntry> JoinAsync(string userId, TimerJoinRequest request)
    {
        if (request.Id is null && request.ProjectId is null) throw new ValidationException("Informe a atividade em andamento para participar.");
        if (await db.TimeEntries.AnyAsync(x => x.UserId == userId && x.EndTime == null)) throw new ValidationException("Já existe um timer ativo para este usuário.");

        TimeEntry activeEntry;
        if (request.Id is not null)
        {
            activeEntry = await db.TimeEntries.Include(x => x.Project).SingleOrDefaultAsync(x => x.Id == request.Id.Value && x.EndTime == null)
                ?? throw new KeyNotFoundException("Atividade em andamento não encontrada.");
        }
        else
        {
            activeEntry = await db.TimeEntries.Include(x => x.Project)
                .Where(x => x.ProjectId == request.ProjectId!.Value && x.EndTime == null)
                .OrderByDescending(x => x.StartTime)
                .FirstOrDefaultAsync()
                ?? throw new KeyNotFoundException("Não há atividade em andamento para este projeto.");
        }

        await EnsureProjectActive(activeEntry.ProjectId);
        activeEntry.ActivityId ??= Guid.NewGuid();
        var description = string.IsNullOrWhiteSpace(request.Description) ? activeEntry.Description : request.Description.Trim();
        var entry = new TimeEntry { ActivityId = activeEntry.ActivityId, UserId = userId, ProjectId = activeEntry.ProjectId, StartTime = DateTimeOffset.UtcNow, Description = description };
        db.TimeEntries.Add(entry);
        await db.SaveChangesAsync();
        return entry;
    }

    public async Task<TimeEntry> StopAsync(string userId, int id)
    {
        var entry = await db.TimeEntries.SingleOrDefaultAsync(x => x.Id == id && x.UserId == userId && x.EndTime == null)
            ?? throw new KeyNotFoundException("Timer ativo não encontrado.");
        entry.EndTime = DateTimeOffset.UtcNow;
        entry.UpdatedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync();
        return entry;
    }

    public async Task UpdateAsync(TimeEntry entry, TimeEntryRequest request)
    {
        ValidateDuration(request.StartTime, request.EndTime);
        await EnsureProjectActive(request.ProjectId);
        entry.ProjectId = request.ProjectId;
        entry.StartTime = request.StartTime.ToUniversalTime();
        entry.EndTime = request.EndTime.ToUniversalTime();
        entry.Description = request.Description.Trim();
        entry.UpdatedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync();
    }

    public async Task GroupActivitiesAsync(GroupActivitiesRequest request)
    {
        var selectedIds = request.TimeEntryIds.Distinct().ToList();
        if (selectedIds.Count < 2) throw new ValidationException("Selecione pelo menos duas atividades.");
        if (string.IsNullOrWhiteSpace(request.Description)) throw new ValidationException("Informe uma descrição para a atividade juntada.");

        var selectedEntries = await db.TimeEntries
            .Where(x => selectedIds.Contains(x.Id))
            .ToListAsync();
        if (selectedEntries.Count != selectedIds.Count) throw new KeyNotFoundException("Uma ou mais atividades não foram encontradas.");
        if (selectedEntries.Any(x => x.EndTime is null)) throw new ValidationException("Somente atividades encerradas podem ser juntadas.");
        if (selectedEntries.Any(x => x.ActivityDurationMinutes.HasValue)) throw new ValidationException("Atividades já juntadas não podem ser selecionadas novamente.");
        if (selectedEntries.Select(x => x.ProjectId).Distinct().Count() != 1) throw new ValidationException("As atividades devem pertencer ao mesmo projeto.");

        var activityIds = selectedEntries
            .Where(x => x.ActivityId.HasValue)
            .Select(x => x.ActivityId!.Value)
            .Distinct()
            .ToList();
        var legacyIds = selectedEntries.Where(x => !x.ActivityId.HasValue).Select(x => x.Id).ToList();
        var entriesToGroup = await db.TimeEntries
            .Where(x => (x.ActivityId.HasValue && activityIds.Contains(x.ActivityId.Value)) || legacyIds.Contains(x.Id))
            .ToListAsync();

        if (entriesToGroup.Any(x => x.EndTime is null)) throw new ValidationException("Somente atividades encerradas podem ser juntadas.");
        if (entriesToGroup.Any(x => x.ActivityDurationMinutes.HasValue)) throw new ValidationException("Atividades já juntadas não podem ser selecionadas novamente.");
        if (entriesToGroup.Select(x => x.ProjectId).Distinct().Count() != 1) throw new ValidationException("As atividades devem pertencer ao mesmo projeto.");

        var groupId = Guid.NewGuid();
        var description = request.Description.Trim();
        foreach (var entry in entriesToGroup)
        {
            entry.ActivityId = groupId;
            entry.ActivityDurationMinutes = request.TotalDurationMinutes;
            entry.Description = description;
            entry.UpdatedAt = DateTimeOffset.UtcNow;
        }

        await db.SaveChangesAsync();
    }

    private static void ValidateDuration(DateTimeOffset startTime, DateTimeOffset endTime)
    {
        if (endTime <= startTime) throw new ValidationException("A hora final deve ser posterior à inicial.");
        var durationHours = (endTime - startTime).TotalHours;
        if (durationHours > 24) throw new ValidationException("A duração do registro não pode exceder 24 horas.");
    }

    private async Task EnsureProjectActive(int projectId)
    {
        if (!await db.Projects.AnyAsync(x => x.Id == projectId && x.Active)) throw new ValidationException("Projeto não encontrado ou inativo.");
    }
}

public static class MappingExtensions
{
    public static UserDto ToDto(this ApplicationUser user, string role) => new(user.Id, user.UserName!, role, user.Active, user.CreatedAt);
    public static ProjectDto ToDto(this Project project) => new(project.Id, project.Name, project.Description, project.Color, project.Active, project.CreatedAt);
    public static TimeEntryDto ToDto(this TimeEntry entry) => new(entry.Id, entry.ActivityId, entry.ActivityDurationMinutes, entry.UserId, entry.User.UserName!, entry.ProjectId, entry.Project.Name, entry.StartTime, entry.EndTime, entry.Description, entry.CreatedAt, entry.UpdatedAt, entry.Project.Color);
}

public static class TimeEntryCalculations
{
    public static double TotalActivityHours(IEnumerable<TimeEntry> entries)
    {
        return entries
            .GroupBy(x => x.ActivityId?.ToString() ?? $"entry:{x.Id}")
            .Sum(group =>
            {
                var groupedDuration = group.Select(x => x.ActivityDurationMinutes).FirstOrDefault(x => x.HasValue);
                if (groupedDuration.HasValue) return TimeSpan.FromMinutes(groupedDuration.Value).TotalHours;
                var start = group.Min(x => x.StartTime);
                var end = group.Max(x => x.EndTime ?? x.StartTime);
                return (end - start).TotalHours;
            });
    }
}
