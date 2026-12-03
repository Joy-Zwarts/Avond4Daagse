using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Avond4Daagse.Migrations
{
    /// <inheritdoc />
    public partial class WijzigEerdereDeelnameNaarDeelnameNummer : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_AvondRoutes_Routes_RoutesRouteId",
                table: "AvondRoutes");

            migrationBuilder.DropIndex(
                name: "IX_AvondRoutes_RoutesRouteId",
                table: "AvondRoutes");

            migrationBuilder.DropColumn(
                name: "EerdereDeelname",
                table: "InschrijvingKinderen");

            migrationBuilder.DropColumn(
                name: "RoutesRouteId",
                table: "AvondRoutes");

            migrationBuilder.AddColumn<int>(
                name: "DeelnameNummer",
                table: "InschrijvingKinderen",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.CreateIndex(
                name: "IX_AvondRoutes_RouteId",
                table: "AvondRoutes",
                column: "RouteId");

            migrationBuilder.AddForeignKey(
                name: "FK_AvondRoutes_Routes_RouteId",
                table: "AvondRoutes",
                column: "RouteId",
                principalTable: "Routes",
                principalColumn: "RouteId",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_AvondRoutes_Routes_RouteId",
                table: "AvondRoutes");

            migrationBuilder.DropIndex(
                name: "IX_AvondRoutes_RouteId",
                table: "AvondRoutes");

            migrationBuilder.DropColumn(
                name: "DeelnameNummer",
                table: "InschrijvingKinderen");

            migrationBuilder.AddColumn<bool>(
                name: "EerdereDeelname",
                table: "InschrijvingKinderen",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<int>(
                name: "RoutesRouteId",
                table: "AvondRoutes",
                type: "integer",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_AvondRoutes_RoutesRouteId",
                table: "AvondRoutes",
                column: "RoutesRouteId");

            migrationBuilder.AddForeignKey(
                name: "FK_AvondRoutes_Routes_RoutesRouteId",
                table: "AvondRoutes",
                column: "RoutesRouteId",
                principalTable: "Routes",
                principalColumn: "RouteId");
        }
    }
}
