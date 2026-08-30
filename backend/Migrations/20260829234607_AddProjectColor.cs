using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ClockPet.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddProjectColor : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Color",
                table: "Projects",
                type: "character varying(7)",
                maxLength: 7,
                nullable: false,
                defaultValue: "#4F46E5");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Color",
                table: "Projects");
        }
    }
}
