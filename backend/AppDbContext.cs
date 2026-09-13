using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace ClockPet.Api;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : IdentityDbContext<ApplicationUser>(options)
{
    public DbSet<Project> Projects => Set<Project>();
    public DbSet<TimeEntry> TimeEntries => Set<TimeEntry>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);
        builder.Entity<ApplicationUser>().Property(x => x.CreatedAt).HasColumnType("timestamp with time zone");
        builder.Entity<Project>(e =>
        {
            e.Property(x => x.Name).HasMaxLength(150).IsRequired();
            e.Property(x => x.Description).HasMaxLength(1000);
            e.Property(x => x.Color).HasMaxLength(7).HasDefaultValue("#4F46E5").IsRequired();
            e.HasIndex(x => x.Name).IsUnique();
        });
        builder.Entity<TimeEntry>(e =>
        {
            e.Property(x => x.Description).HasMaxLength(1000).IsRequired();
            e.Property(x => x.ActivityDurationMinutes);
            e.HasIndex(x => new { x.UserId, x.EndTime });
            e.HasOne(x => x.User).WithMany(x => x.TimeEntries).HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Project).WithMany(x => x.TimeEntries).HasForeignKey(x => x.ProjectId).OnDelete(DeleteBehavior.Restrict);
        });
    }
}
