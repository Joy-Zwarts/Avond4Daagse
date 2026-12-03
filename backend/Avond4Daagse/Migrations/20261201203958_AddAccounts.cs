using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Avond4Daagse.Migrations
{
    /// <inheritdoc />
    public partial class AddAccounts : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Accounts",
                columns: table => new
                {
                    AccountId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Voornaam = table.Column<string>(type: "text", nullable: false),
                    Achternaam = table.Column<string>(type: "text", nullable: false),
                    Emailadres = table.Column<string>(type: "text", nullable: false),
                    Telefoonnummer = table.Column<string>(type: "text", nullable: false),
                    Geboortedatum = table.Column<DateOnly>(type: "date", nullable: false),
                    WachtwoordHash = table.Column<string>(type: "text", nullable: false),
                    Actief = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Accounts", x => x.AccountId);
                });

            migrationBuilder.CreateTable(
                name: "Medewerkersaccounts",
                columns: table => new
                {
                    AccountId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Personeelsnummer = table.Column<string>(type: "text", nullable: false),
                    Profielfoto = table.Column<string>(type: "text", nullable: false),
                    AccountId1 = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Medewerkersaccounts", x => x.AccountId);
                    table.ForeignKey(
                        name: "FK_Medewerkersaccounts_Accounts_AccountId1",
                        column: x => x.AccountId1,
                        principalTable: "Accounts",
                        principalColumn: "AccountId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Schoolaccounts",
                columns: table => new
                {
                    AccountId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    SchoolId = table.Column<int>(type: "integer", nullable: false),
                    BestuurslidNummer = table.Column<string>(type: "text", nullable: false),
                    AccountId1 = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Schoolaccounts", x => x.AccountId);
                    table.ForeignKey(
                        name: "FK_Schoolaccounts_Accounts_AccountId1",
                        column: x => x.AccountId1,
                        principalTable: "Accounts",
                        principalColumn: "AccountId",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_Schoolaccounts_Scholen_SchoolId",
                        column: x => x.SchoolId,
                        principalTable: "Scholen",
                        principalColumn: "SchoolId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "SchoolaccountAanvragen",
                columns: table => new
                {
                    AanvraagId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    SchoolaccountId = table.Column<int>(type: "integer", nullable: false),
                    AanvraagDatum = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    Status = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SchoolaccountAanvragen", x => x.AanvraagId);
                    table.ForeignKey(
                        name: "FK_SchoolaccountAanvragen_Schoolaccounts_SchoolaccountId",
                        column: x => x.SchoolaccountId,
                        principalTable: "Schoolaccounts",
                        principalColumn: "AccountId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Medewerkersaccounts_AccountId1",
                table: "Medewerkersaccounts",
                column: "AccountId1");

            migrationBuilder.CreateIndex(
                name: "IX_SchoolaccountAanvragen_SchoolaccountId",
                table: "SchoolaccountAanvragen",
                column: "SchoolaccountId");

            migrationBuilder.CreateIndex(
                name: "IX_Schoolaccounts_AccountId1",
                table: "Schoolaccounts",
                column: "AccountId1");

            migrationBuilder.CreateIndex(
                name: "IX_Schoolaccounts_SchoolId",
                table: "Schoolaccounts",
                column: "SchoolId",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Medewerkersaccounts");

            migrationBuilder.DropTable(
                name: "SchoolaccountAanvragen");

            migrationBuilder.DropTable(
                name: "Schoolaccounts");

            migrationBuilder.DropTable(
                name: "Accounts");
        }
    }
}
