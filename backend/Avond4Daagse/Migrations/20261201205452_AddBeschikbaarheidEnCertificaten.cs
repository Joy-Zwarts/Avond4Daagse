using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Avond4Daagse.Migrations
{
    /// <inheritdoc />
    public partial class AddBeschikbaarheidEnCertificaten : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Beschikbaarheidsmomenten",
                columns: table => new
                {
                    BeschikbaarheidsId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    MedewerkersaccountId = table.Column<int>(type: "integer", nullable: false),
                    Datum = table.Column<DateOnly>(type: "date", nullable: false),
                    Starttijd = table.Column<TimeOnly>(type: "time without time zone", nullable: false),
                    Eindtijd = table.Column<TimeOnly>(type: "time without time zone", nullable: false)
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

            migrationBuilder.CreateTable(
                name: "Certificaten",
                columns: table => new
                {
                    CertificaatId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    MedewerkersaccountId = table.Column<int>(type: "integer", nullable: false),
                    Titel = table.Column<string>(type: "text", nullable: false),
                    Bestand = table.Column<string>(type: "text", nullable: false),
                    UploadDatum = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    StatusGoedkeuring = table.Column<string>(type: "text", nullable: false),
                    GeldigTot = table.Column<DateOnly>(type: "date", nullable: true),
                    BeoordeeldDoor = table.Column<int>(type: "integer", nullable: true),
                    BeoordelingsDatum = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Certificaten", x => x.CertificaatId);
                    table.ForeignKey(
                        name: "FK_Certificaten_Medewerkersaccounts_BeoordeeldDoor",
                        column: x => x.BeoordeeldDoor,
                        principalTable: "Medewerkersaccounts",
                        principalColumn: "AccountId");
                    table.ForeignKey(
                        name: "FK_Certificaten_Medewerkersaccounts_MedewerkersaccountId",
                        column: x => x.MedewerkersaccountId,
                        principalTable: "Medewerkersaccounts",
                        principalColumn: "AccountId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Beschikbaarheidsmomenten_MedewerkersaccountId",
                table: "Beschikbaarheidsmomenten",
                column: "MedewerkersaccountId");

            migrationBuilder.CreateIndex(
                name: "IX_Certificaten_BeoordeeldDoor",
                table: "Certificaten",
                column: "BeoordeeldDoor");

            migrationBuilder.CreateIndex(
                name: "IX_Certificaten_MedewerkersaccountId",
                table: "Certificaten",
                column: "MedewerkersaccountId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Beschikbaarheidsmomenten");

            migrationBuilder.DropTable(
                name: "Certificaten");
        }
    }
}
