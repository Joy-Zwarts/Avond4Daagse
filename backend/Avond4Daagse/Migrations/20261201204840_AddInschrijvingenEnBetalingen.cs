using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Avond4Daagse.Migrations
{
    /// <inheritdoc />
    public partial class AddInschrijvingenEnBetalingen : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Inschrijvingen",
                columns: table => new
                {
                    InschrijvingId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Avond4DaagseId = table.Column<int>(type: "integer", nullable: false),
                    ContactpersoonId = table.Column<int>(type: "integer", nullable: true),
                    SchoolaccountId = table.Column<int>(type: "integer", nullable: true),
                    Aanmelddatum = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    Inschrijvingswijze = table.Column<string>(type: "text", nullable: false),
                    Status = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Inschrijvingen", x => x.InschrijvingId);
                    table.ForeignKey(
                        name: "FK_Inschrijvingen_Avond4Daagses_Avond4DaagseId",
                        column: x => x.Avond4DaagseId,
                        principalTable: "Avond4Daagses",
                        principalColumn: "Avond4DaagseId",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_Inschrijvingen_Contactpersonen_ContactpersoonId",
                        column: x => x.ContactpersoonId,
                        principalTable: "Contactpersonen",
                        principalColumn: "ContactpersoonId");
                    table.ForeignKey(
                        name: "FK_Inschrijvingen_Schoolaccounts_SchoolaccountId",
                        column: x => x.SchoolaccountId,
                        principalTable: "Schoolaccounts",
                        principalColumn: "AccountId");
                });

            migrationBuilder.CreateTable(
                name: "Betalingen",
                columns: table => new
                {
                    BetalingId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    InschrijvingId = table.Column<int>(type: "integer", nullable: false),
                    TeBetalenBedrag = table.Column<decimal>(type: "numeric", nullable: false),
                    BetaalStatus = table.Column<string>(type: "text", nullable: false),
                    BetaalDatum = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    Betaalwijze = table.Column<string>(type: "text", nullable: false),
                    Transactienummer = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Betalingen", x => x.BetalingId);
                    table.ForeignKey(
                        name: "FK_Betalingen_Inschrijvingen_InschrijvingId",
                        column: x => x.InschrijvingId,
                        principalTable: "Inschrijvingen",
                        principalColumn: "InschrijvingId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "InschrijvingKinderen",
                columns: table => new
                {
                    InschrijvingId = table.Column<int>(type: "integer", nullable: false),
                    KindId = table.Column<int>(type: "integer", nullable: false),
                    GekozenAfstand = table.Column<decimal>(type: "numeric", nullable: false),
                    EerdereDeelname = table.Column<bool>(type: "boolean", nullable: false),
                    Opmerkingen = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_InschrijvingKinderen", x => new { x.InschrijvingId, x.KindId });
                    table.ForeignKey(
                        name: "FK_InschrijvingKinderen_Inschrijvingen_InschrijvingId",
                        column: x => x.InschrijvingId,
                        principalTable: "Inschrijvingen",
                        principalColumn: "InschrijvingId",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_InschrijvingKinderen_Kinderen_KindId",
                        column: x => x.KindId,
                        principalTable: "Kinderen",
                        principalColumn: "KindId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Betalingen_InschrijvingId",
                table: "Betalingen",
                column: "InschrijvingId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Inschrijvingen_Avond4DaagseId",
                table: "Inschrijvingen",
                column: "Avond4DaagseId");

            migrationBuilder.CreateIndex(
                name: "IX_Inschrijvingen_ContactpersoonId",
                table: "Inschrijvingen",
                column: "ContactpersoonId");

            migrationBuilder.CreateIndex(
                name: "IX_Inschrijvingen_SchoolaccountId",
                table: "Inschrijvingen",
                column: "SchoolaccountId");

            migrationBuilder.CreateIndex(
                name: "IX_InschrijvingKinderen_KindId",
                table: "InschrijvingKinderen",
                column: "KindId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Betalingen");

            migrationBuilder.DropTable(
                name: "InschrijvingKinderen");

            migrationBuilder.DropTable(
                name: "Inschrijvingen");
        }
    }
}
