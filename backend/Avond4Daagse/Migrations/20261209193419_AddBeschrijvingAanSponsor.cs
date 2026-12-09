using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Avond4Daagse.Migrations
{
    /// <inheritdoc />
    public partial class AddBeschrijvingAanSponsor : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Beschrijving",
                table: "Sponsoren",
                type: "text",
                nullable: false,
                defaultValue: "");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Beschrijving",
                table: "Sponsoren");
        }
    }
}
