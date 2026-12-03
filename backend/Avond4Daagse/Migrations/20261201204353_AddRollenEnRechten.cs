using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Avond4Daagse.Migrations
{
    /// <inheritdoc />
    public partial class AddRollenEnRechten : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Rechten",
                columns: table => new
                {
                    RechtId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    RechtNaam = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Rechten", x => x.RechtId);
                });

            migrationBuilder.CreateTable(
                name: "Rollen",
                columns: table => new
                {
                    RolId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    RolTitel = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Rollen", x => x.RolId);
                });

            migrationBuilder.CreateTable(
                name: "MedewerkersaccountRollen",
                columns: table => new
                {
                    AccountId = table.Column<int>(type: "integer", nullable: false),
                    RolId = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MedewerkersaccountRollen", x => new { x.AccountId, x.RolId });
                    table.ForeignKey(
                        name: "FK_MedewerkersaccountRollen_Medewerkersaccounts_AccountId",
                        column: x => x.AccountId,
                        principalTable: "Medewerkersaccounts",
                        principalColumn: "AccountId",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_MedewerkersaccountRollen_Rollen_RolId",
                        column: x => x.RolId,
                        principalTable: "Rollen",
                        principalColumn: "RolId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "RolRechten",
                columns: table => new
                {
                    RolId = table.Column<int>(type: "integer", nullable: false),
                    RechtId = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_RolRechten", x => new { x.RolId, x.RechtId });
                    table.ForeignKey(
                        name: "FK_RolRechten_Rechten_RechtId",
                        column: x => x.RechtId,
                        principalTable: "Rechten",
                        principalColumn: "RechtId",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_RolRechten_Rollen_RolId",
                        column: x => x.RolId,
                        principalTable: "Rollen",
                        principalColumn: "RolId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_MedewerkersaccountRollen_RolId",
                table: "MedewerkersaccountRollen",
                column: "RolId");

            migrationBuilder.CreateIndex(
                name: "IX_RolRechten_RechtId",
                table: "RolRechten",
                column: "RechtId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "MedewerkersaccountRollen");

            migrationBuilder.DropTable(
                name: "RolRechten");

            migrationBuilder.DropTable(
                name: "Rechten");

            migrationBuilder.DropTable(
                name: "Rollen");
        }
    }
}
