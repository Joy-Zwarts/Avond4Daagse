using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Avond4Daagse.Migrations
{
    /// <inheritdoc />
    public partial class VerwijderBeschikbaarheidsmomenten : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Beschikbaarheidsmomenten");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Beschikbaarheidsmomenten",
                columns: table => new
                {
                    BeschikbaarheidsId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    MedewerkersaccountId = table.Column<int>(type: "integer", nullable: false),
                    Datum = table.Column<DateOnly>(type: "date", nullable: false),
                    Eindtijd = table.Column<TimeOnly>(type: "time without time zone", nullable: false),
                    Starttijd = table.Column<TimeOnly>(type: "time without time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Beschikbaarheidsmomenten", x => x.BeschikbaarheidsId);
                    table.ForeignKey(
                        name: "FK_Beschikbaarheidsmomenten_Medewerkersaccounts_Medewerkersacc~",
                        column: x => x.MedewerkersaccountId,
                        principalTable: "Medewerkersaccounts",
                        principalColumn: "AccountId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Beschikbaarheidsmomenten_MedewerkersaccountId",
                table: "Beschikbaarheidsmomenten",
                column: "MedewerkersaccountId");
        }
    }
}
