using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Avond4Daagse.Migrations
{
    /// <inheritdoc />
    public partial class AddNieuwsSponsorenEnContactgegevens : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ContactgegevensOrganisaties",
                columns: table => new
                {
                    ContactgegevensId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Emailadres = table.Column<string>(type: "text", nullable: false),
                    Telefoonnummer = table.Column<string>(type: "text", nullable: false),
                    Beschikbaarheid = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ContactgegevensOrganisaties", x => x.ContactgegevensId);
                });

            migrationBuilder.CreateTable(
                name: "Nieuwsberichten",
                columns: table => new
                {
                    NieuwsberichtId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    MedewerkersaccountId = table.Column<int>(type: "integer", nullable: false),
                    NieuwsTitel = table.Column<string>(type: "text", nullable: false),
                    ThumbnailImage = table.Column<string>(type: "text", nullable: false),
                    Inhoud = table.Column<string>(type: "text", nullable: false),
                    PublicatieDatum = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    NieuwsbriefUpdate = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Nieuwsberichten", x => x.NieuwsberichtId);
                    table.ForeignKey(
                        name: "FK_Nieuwsberichten_Medewerkersaccounts_MedewerkersaccountId",
                        column: x => x.MedewerkersaccountId,
                        principalTable: "Medewerkersaccounts",
                        principalColumn: "AccountId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Sponsoren",
                columns: table => new
                {
                    SponsorId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    SponsorNaam = table.Column<string>(type: "text", nullable: false),
                    LogoUrl = table.Column<string>(type: "text", nullable: false),
                    WebsiteUrl = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Sponsoren", x => x.SponsorId);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Nieuwsberichten_MedewerkersaccountId",
                table: "Nieuwsberichten",
                column: "MedewerkersaccountId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ContactgegevensOrganisaties");

            migrationBuilder.DropTable(
                name: "Nieuwsberichten");

            migrationBuilder.DropTable(
                name: "Sponsoren");
        }
    }
}
