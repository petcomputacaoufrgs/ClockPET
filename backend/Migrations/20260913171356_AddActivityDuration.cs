using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ClockPet.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddActivityDuration : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "ActivityDurationMinutes",
                table: "TimeEntries",
                type: "integer",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ActivityDurationMinutes",
                table: "TimeEntries");
        }
    }
}
