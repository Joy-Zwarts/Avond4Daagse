using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Avond4Daagse.Migrations
{
    /// <inheritdoc />
    public partial class AddFinancien : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "FinancieleOverzichten",
                columns: table => new
                {
                    OverzichtId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    HuidigSaldo = table.Column<decimal>(type: "numeric", nullable: false),
                    LaatsteBijwerking = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_FinancieleOverzichten", x => x.OverzichtId);
                });

            migrationBuilder.CreateTable(
                name: "Facturen",
                columns: table => new
                {
                    FactuurId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    OverzichtId = table.Column<int>(type: "integer", nullable: false),
                    Factuurnummer = table.Column<string>(type: "text", nullable: false),
                    FactuurPdf = table.Column<string>(type: "text", nullable: false),
                    Leverancier = table.Column<string>(type: "text", nullable: false),
                    Categorie = table.Column<string>(type: "text", nullable: false),
                    FactuurDatum = table.Column<DateOnly>(type: "date", nullable: false),
                    Vervaldatum = table.Column<DateOnly>(type: "date", nullable: false),
                    BedragInclusiefBtw = table.Column<decimal>(type: "numeric", nullable: false),
                    BtwTarief = table.Column<decimal>(type: "numeric", nullable: false),
                    BetaalStatus = table.Column<string>(type: "text", nullable: false),
                    Betaaldatum = table.Column<DateOnly>(type: "date", nullable: true),
                    MedewerkersaccountId = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Facturen", x => x.FactuurId);
                    table.ForeignKey(
                        name: "FK_Facturen_FinancieleOverzichten_OverzichtId",
                        column: x => x.OverzichtId,
                        principalTable: "FinancieleOverzichten",
                        principalColumn: "OverzichtId",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_Facturen_Medewerkersaccounts_MedewerkersaccountId",
                        column: x => x.MedewerkersaccountId,
                        principalTable: "Medewerkersaccounts",
                        principalColumn: "AccountId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "FinancieleTransacties",
                columns: table => new
                {
                    TransactieId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    OverzichtId = table.Column<int>(type: "integer", nullable: false),
                    BetalingId = table.Column<int>(type: "integer", nullable: true),
                    Omschrijving = table.Column<string>(type: "text", nullable: false),
                    Bedrag = table.Column<decimal>(type: "numeric", nullable: false),
                    TypeTransactie = table.Column<string>(type: "text", nullable: false),
                    Datum = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    Categorie = table.Column<string>(type: "text", nullable: false),
                    MedewerkersaccountId = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_FinancieleTransacties", x => x.TransactieId);
                    table.ForeignKey(
                        name: "FK_FinancieleTransacties_Betalingen_BetalingId",
                        column: x => x.BetalingId,
                        principalTable: "Betalingen",
                        principalColumn: "BetalingId");
                    table.ForeignKey(
                        name: "FK_FinancieleTransacties_FinancieleOverzichten_OverzichtId",
                        column: x => x.OverzichtId,
                        principalTable: "FinancieleOverzichten",
                        principalColumn: "OverzichtId",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_FinancieleTransacties_Medewerkersaccounts_Medewerkersaccoun~",
                        column: x => x.MedewerkersaccountId,
                        principalTable: "Medewerkersaccounts",
                        principalColumn: "AccountId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "SaldoHistorie",
                columns: table => new
                {
                    SaldoHistorieId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    OverzichtId = table.Column<int>(type: "integer", nullable: false),
                    Saldo = table.Column<decimal>(type: "numeric", nullable: false),
                    Datum = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SaldoHistorie", x => x.SaldoHistorieId);
                    table.ForeignKey(
                        name: "FK_SaldoHistorie_FinancieleOverzichten_OverzichtId",
                        column: x => x.OverzichtId,
                        principalTable: "FinancieleOverzichten",
                        principalColumn: "OverzichtId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Facturen_MedewerkersaccountId",
                table: "Facturen",
                column: "MedewerkersaccountId");

            migrationBuilder.CreateIndex(
                name: "IX_Facturen_OverzichtId",
                table: "Facturen",
                column: "OverzichtId");

            migrationBuilder.CreateIndex(
                name: "IX_FinancieleTransacties_BetalingId",
                table: "FinancieleTransacties",
                column: "BetalingId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_FinancieleTransacties_MedewerkersaccountId",
                table: "FinancieleTransacties",
                column: "MedewerkersaccountId");

            migrationBuilder.CreateIndex(
                name: "IX_FinancieleTransacties_OverzichtId",
                table: "FinancieleTransacties",
                column: "OverzichtId");

            migrationBuilder.CreateIndex(
                name: "IX_SaldoHistorie_OverzichtId",
                table: "SaldoHistorie",
                column: "OverzichtId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Facturen");

            migrationBuilder.DropTable(
                name: "FinancieleTransacties");

            migrationBuilder.DropTable(
                name: "SaldoHistorie");

            migrationBuilder.DropTable(
                name: "FinancieleOverzichten");
        }
    }
}
