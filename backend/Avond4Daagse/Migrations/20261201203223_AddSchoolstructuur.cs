using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Avond4Daagse.Migrations
{
    /// <inheritdoc />
    public partial class AddSchoolstructuur : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Contactpersonen",
                columns: table => new
                {
                    ContactpersoonId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Voornaam = table.Column<string>(type: "text", nullable: false),
                    Achternaam = table.Column<string>(type: "text", nullable: false),
                    Emailadres = table.Column<string>(type: "text", nullable: false),
                    Telefoonnummer = table.Column<string>(type: "text", nullable: false),
                    Postcode = table.Column<string>(type: "text", nullable: false),
                    NieuwsbriefRegistratie = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Contactpersonen", x => x.ContactpersoonId);
                });

            migrationBuilder.CreateTable(
                name: "Scholen",
                columns: table => new
                {
                    SchoolId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    NaamSchool = table.Column<string>(type: "text", nullable: false),
                    LocatieSchool = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Scholen", x => x.SchoolId);
                });

            migrationBuilder.CreateTable(
                name: "Groepen",
                columns: table => new
                {
                    GroepId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    SchoolId = table.Column<int>(type: "integer", nullable: false),
                    GroepNaam = table.Column<string>(type: "text", nullable: false),
                    Schooljaar = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Groepen", x => x.GroepId);
                    table.ForeignKey(
                        name: "FK_Groepen_Scholen_SchoolId",
                        column: x => x.SchoolId,
                        principalTable: "Scholen",
                        principalColumn: "SchoolId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Klassen",
                columns: table => new
                {
                    KlasId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    GroepId = table.Column<int>(type: "integer", nullable: false),
                    KlasNaam = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Klassen", x => x.KlasId);
                    table.ForeignKey(
                        name: "FK_Klassen_Groepen_GroepId",
                        column: x => x.GroepId,
                        principalTable: "Groepen",
                        principalColumn: "GroepId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Kinderen",
                columns: table => new
                {
                    KindId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    ContactpersoonId = table.Column<int>(type: "integer", nullable: false),
                    KlasId = table.Column<int>(type: "integer", nullable: true),
                    Voornaam = table.Column<string>(type: "text", nullable: false),
                    Achternaam = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Kinderen", x => x.KindId);
                    table.ForeignKey(
                        name: "FK_Kinderen_Contactpersonen_ContactpersoonId",
                        column: x => x.ContactpersoonId,
                        principalTable: "Contactpersonen",
                        principalColumn: "ContactpersoonId",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_Kinderen_Klassen_KlasId",
                        column: x => x.KlasId,
                        principalTable: "Klassen",
                        principalColumn: "KlasId");
                });

            migrationBuilder.CreateIndex(
                name: "IX_Groepen_SchoolId",
                table: "Groepen",
                column: "SchoolId");

            migrationBuilder.CreateIndex(
                name: "IX_Kinderen_ContactpersoonId",
                table: "Kinderen",
                column: "ContactpersoonId");

            migrationBuilder.CreateIndex(
                name: "IX_Kinderen_KlasId",
                table: "Kinderen",
                column: "KlasId");

            migrationBuilder.CreateIndex(
                name: "IX_Klassen_GroepId",
                table: "Klassen",
                column: "GroepId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Kinderen");

            migrationBuilder.DropTable(
                name: "Contactpersonen");

            migrationBuilder.DropTable(
                name: "Klassen");

            migrationBuilder.DropTable(
                name: "Groepen");

            migrationBuilder.DropTable(
                name: "Scholen");
        }
    }
}
