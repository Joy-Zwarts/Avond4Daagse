using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Avond4Daagse.Migrations
{
    /// <inheritdoc />
    public partial class AddVoorzieningen : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Voorzieningen",
                columns: table => new
                {
                    VoorzieningId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    VoorzieningNaam = table.Column<string>(type: "text", nullable: false),
                    Beschrijving = table.Column<string>(type: "text", nullable: false),
                    Icoon = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Voorzieningen", x => x.VoorzieningId);
                });

            migrationBuilder.CreateTable(
                name: "RouteVoorzieningen",
                columns: table => new
                {
                    RouteId = table.Column<int>(type: "integer", nullable: false),
                    VoorzieningId = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_RouteVoorzieningen", x => new { x.RouteId, x.VoorzieningId });
                    table.ForeignKey(
                        name: "FK_RouteVoorzieningen_Routes_RouteId",
                        column: x => x.RouteId,
                        principalTable: "Routes",
                        principalColumn: "RouteId",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_RouteVoorzieningen_Voorzieningen_VoorzieningId",
                        column: x => x.VoorzieningId,
                        principalTable: "Voorzieningen",
                        principalColumn: "VoorzieningId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_RouteVoorzieningen_VoorzieningId",
                table: "RouteVoorzieningen",
                column: "VoorzieningId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "RouteVoorzieningen");

            migrationBuilder.DropTable(
                name: "Voorzieningen");
        }
    }
}
