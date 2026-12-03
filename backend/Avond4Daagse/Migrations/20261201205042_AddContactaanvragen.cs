using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Avond4Daagse.Migrations
{
    /// <inheritdoc />
    public partial class AddContactaanvragen : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Contactaanvragen",
                columns: table => new
                {
                    ContactaanvraagId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    NaamPersoon = table.Column<string>(type: "text", nullable: false),
                    Emailadres = table.Column<string>(type: "text", nullable: false),
                    Onderwerp = table.Column<string>(type: "text", nullable: false),
                    Bericht = table.Column<string>(type: "text", nullable: false),
                    Datum = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    Status = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Contactaanvragen", x => x.ContactaanvraagId);
                });

            migrationBuilder.CreateTable(
                name: "Contactreacties",
                columns: table => new
                {
                    ContactreactieId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    ContactaanvraagId = table.Column<int>(type: "integer", nullable: false),
                    MedewerkersaccountId = table.Column<int>(type: "integer", nullable: false),
                    Inhoud = table.Column<string>(type: "text", nullable: false),
                    Datum = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Contactreacties", x => x.ContactreactieId);
                    table.ForeignKey(
                        name: "FK_Contactreacties_Contactaanvragen_ContactaanvraagId",
                        column: x => x.ContactaanvraagId,
                        principalTable: "Contactaanvragen",
                        principalColumn: "ContactaanvraagId",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_Contactreacties_Medewerkersaccounts_MedewerkersaccountId",
                        column: x => x.MedewerkersaccountId,
                        principalTable: "Medewerkersaccounts",
                        principalColumn: "AccountId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Contactreacties_ContactaanvraagId",
                table: "Contactreacties",
                column: "ContactaanvraagId");

            migrationBuilder.CreateIndex(
                name: "IX_Contactreacties_MedewerkersaccountId",
                table: "Contactreacties",
                column: "MedewerkersaccountId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Contactreacties");

            migrationBuilder.DropTable(
                name: "Contactaanvragen");
        }
    }
}
