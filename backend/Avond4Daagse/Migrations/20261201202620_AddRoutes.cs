using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Avond4Daagse.Migrations
{
    /// <inheritdoc />
    public partial class AddRoutes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Routes",
                columns: table => new
                {
                    RouteId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Startlocatie = table.Column<string>(type: "text", nullable: false),
                    Eindlocatie = table.Column<string>(type: "text", nullable: false),
                    RouteLengte = table.Column<decimal>(type: "numeric", nullable: false),
                    KorteBeschrijving = table.Column<string>(type: "text", nullable: false),
                    Routebeschrijving = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Routes", x => x.RouteId);
                });

            migrationBuilder.CreateTable(
                name: "AvondRoutes",
                columns: table => new
                {
                    AvondId = table.Column<int>(type: "integer", nullable: false),
                    RouteId = table.Column<int>(type: "integer", nullable: false),
                    Starttijd = table.Column<TimeOnly>(type: "time without time zone", nullable: false),
                    Eindtijd = table.Column<TimeOnly>(type: "time without time zone", nullable: false),
                    RoutesRouteId = table.Column<int>(type: "integer", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AvondRoutes", x => new { x.AvondId, x.RouteId });
                    table.ForeignKey(
                        name: "FK_AvondRoutes_Avonden_AvondId",
                        column: x => x.AvondId,
                        principalTable: "Avonden",
                        principalColumn: "AvondId",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_AvondRoutes_Routes_RoutesRouteId",
                        column: x => x.RoutesRouteId,
                        principalTable: "Routes",
                        principalColumn: "RouteId");
                });

            migrationBuilder.CreateIndex(
                name: "IX_AvondRoutes_RoutesRouteId",
                table: "AvondRoutes",
                column: "RoutesRouteId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "AvondRoutes");

            migrationBuilder.DropTable(
                name: "Routes");
        }
    }
}
