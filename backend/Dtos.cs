using System.ComponentModel.DataAnnotations;

namespace ClockPet.Api;

public record LoginRequest([Required, StringLength(256)] string Username, [Required] string Password);
public record UserRequest([Required, StringLength(256)] string Username, [Required, MinLength(8)] string? Password, [Required] string Role, bool Active = true);
public record UserUpdateRequest([Required, StringLength(256)] string Username, string? Password, [Required] string Role, bool Active);
public record ProjectRequest([Required, StringLength(150)] string Name, [StringLength(1000)] string? Description, [Required, StringLength(7), RegularExpression("^#[0-9A-Fa-f]{6}$")] string Color = "#4F46E5", bool Active = true);
public record TimeEntryRequest([Range(1, int.MaxValue)] int ProjectId, DateTimeOffset StartTime, DateTimeOffset EndTime, [Required, StringLength(1000)] string Description);
public record TimerStartRequest([Range(1, int.MaxValue)] int ProjectId, [Required, StringLength(1000)] string Description);
public record TimerJoinRequest([Range(1, int.MaxValue)] int? Id = null, [Range(1, int.MaxValue)] int? ProjectId = null, [StringLength(1000)] string? Description = null);
public record TimerStopRequest([Range(1, int.MaxValue)] int Id);
public record GroupActivitiesRequest([Required, MinLength(2)] List<int> TimeEntryIds, [Range(1, int.MaxValue)] int TotalDurationMinutes, [Required, StringLength(1000)] string Description);

public record UserDto(string Id, string Username, string Role, bool Active, DateTimeOffset CreatedAt);
public record ProjectDto(int Id, string Name, string? Description, string Color, bool Active, DateTimeOffset CreatedAt);
public record TimeEntryDto(int Id, Guid? ActivityId, int? ActivityDurationMinutes, string UserId, string Username, int ProjectId, string ProjectName, DateTimeOffset StartTime, DateTimeOffset? EndTime, string Description, DateTimeOffset CreatedAt, DateTimeOffset UpdatedAt, string ProjectColor);
