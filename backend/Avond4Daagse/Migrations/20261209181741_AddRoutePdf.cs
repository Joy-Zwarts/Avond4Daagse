using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Avond4Daagse.Migrations
{
    /// <inheritdoc />
    public partial class AddRoutePdf : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "RoutePdf",
                table: "Routes",
                type: "text",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "RoutePdf",
                table: "Routes");
        }
    }
}
