using Microsoft.AspNetCore.Identity;

namespace ClockPet.Api;

public sealed class ApplicationUser : IdentityUser
{
    public bool Active { get; set; } = true;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public ICollection<TimeEntry> TimeEntries { get; set; } = new List<TimeEntry>();
}

public sealed class Project
{
    public int Id { get; set; }
    public required string Name { get; set; }
    public string? Description { get; set; }
    public string Color { get; set; } = "#4F46E5";
    public bool Active { get; set; } = true;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public ICollection<TimeEntry> TimeEntries { get; set; } = new List<TimeEntry>();
}

public sealed class TimeEntry
{
    public int Id { get; set; }
    public Guid? ActivityId { get; set; }
    public int? ActivityDurationMinutes { get; set; }
    public required string UserId { get; set; }
    public ApplicationUser User { get; set; } = null!;
    public int ProjectId { get; set; }
    public Project Project { get; set; } = null!;
    public DateTimeOffset StartTime { get; set; }
    public DateTimeOffset? EndTime { get; set; }
    public required string Description { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}
