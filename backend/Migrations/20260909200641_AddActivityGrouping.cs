using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ClockPet.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddActivityGrouping : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "ActivityId",
                table: "TimeEntries",
                type: "uuid",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ActivityId",
                table: "TimeEntries");
        }
    }
}
