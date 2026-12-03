using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Avond4Daagse.Migrations
{
    /// <inheritdoc />
    public partial class AddActiviteitenEnTaken : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Activiteiten",
                columns: table => new
                {
                    ActiviteitId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    ActiviteitTitel = table.Column<string>(type: "text", nullable: false),
                    Datum = table.Column<DateOnly>(type: "date", nullable: false),
                    Tijd = table.Column<TimeOnly>(type: "time without time zone", nullable: false),
                    Adres = table.Column<string>(type: "text", nullable: false),
                    Notitie = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Activiteiten", x => x.ActiviteitId);
                });

            migrationBuilder.CreateTable(
                name: "Taken",
                columns: table => new
                {
                    TaakId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    MedewerkersaccountId = table.Column<int>(type: "integer", nullable: false),
                    TaakTitel = table.Column<string>(type: "text", nullable: false),
                    Beschrijving = table.Column<string>(type: "text", nullable: false),
                    DatumAanmaak = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    DatumDeadline = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    Afgevinkt = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Taken", x => x.TaakId);
                    table.ForeignKey(
                        name: "FK_Taken_Medewerkersaccounts_MedewerkersaccountId",
                        column: x => x.MedewerkersaccountId,
                        principalTable: "Medewerkersaccounts",
                        principalColumn: "AccountId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ActiviteitToewijzingen",
                columns: table => new
                {
                    ActiviteitId = table.Column<int>(type: "integer", nullable: false),
                    MedewerkersaccountId = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ActiviteitToewijzingen", x => new { x.ActiviteitId, x.MedewerkersaccountId });
                    table.ForeignKey(
                        name: "FK_ActiviteitToewijzingen_Activiteiten_ActiviteitId",
                        column: x => x.ActiviteitId,
                        principalTable: "Activiteiten",
                        principalColumn: "ActiviteitId",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_ActiviteitToewijzingen_Medewerkersaccounts_Medewerkersaccou~",
                        column: x => x.MedewerkersaccountId,
                        principalTable: "Medewerkersaccounts",
                        principalColumn: "AccountId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ActiviteitToewijzingen_MedewerkersaccountId",
                table: "ActiviteitToewijzingen",
                column: "MedewerkersaccountId");

            migrationBuilder.CreateIndex(
                name: "IX_Taken_MedewerkersaccountId",
                table: "Taken",
                column: "MedewerkersaccountId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ActiviteitToewijzingen");

            migrationBuilder.DropTable(
                name: "Taken");

            migrationBuilder.DropTable(
                name: "Activiteiten");
        }
    }
}
