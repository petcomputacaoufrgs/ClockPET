using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;

namespace ClockPet.Api;

public sealed class TimeEntryService(AppDbContext db)
{
    public async Task<TimeEntry> CreateManualAsync(string userId, TimeEntryRequest request)
    {
        ValidateDuration(request.StartTime, request.EndTime);
        await EnsureProjectActive(request.ProjectId);
        var entry = new TimeEntry { UserId = userId, ProjectId = request.ProjectId, StartTime = request.StartTime.ToUniversalTime(), EndTime = request.EndTime.ToUniversalTime(), Description = request.Description.Trim() };
        db.TimeEntries.Add(entry);
        await db.SaveChangesAsync();
        return entry;
    }

    public async Task<TimeEntry> StartAsync(string userId, TimerStartRequest request)
    {
        if (await db.TimeEntries.AnyAsync(x => x.UserId == userId && x.EndTime == null)) throw new ValidationException("Já existe um timer ativo para este usuário.");
        await EnsureProjectActive(request.ProjectId);
        var entry = new TimeEntry { UserId = userId, ProjectId = request.ProjectId, StartTime = DateTimeOffset.UtcNow, Description = request.Description.Trim() };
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
    public static TimeEntryDto ToDto(this TimeEntry entry) => new(entry.Id, entry.UserId, entry.User.UserName!, entry.ProjectId, entry.Project.Name, entry.StartTime, entry.EndTime, entry.Description, entry.CreatedAt, entry.UpdatedAt, entry.Project.Color);
}
