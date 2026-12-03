using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Avond4Daagse.Migrations
{
    /// <inheritdoc />
    public partial class AddStempelkaartAanvragen : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "StempelkaartAanvragen",
                columns: table => new
                {
                    AanvraagId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    SchoolaccountId = table.Column<int>(type: "integer", nullable: false),
                    AanvraagDatum = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    AantalKaarten = table.Column<int>(type: "integer", nullable: false),
                    Status = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_StempelkaartAanvragen", x => x.AanvraagId);
                    table.ForeignKey(
                        name: "FK_StempelkaartAanvragen_Schoolaccounts_SchoolaccountId",
                        column: x => x.SchoolaccountId,
                        principalTable: "Schoolaccounts",
                        principalColumn: "AccountId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_StempelkaartAanvragen_SchoolaccountId",
                table: "StempelkaartAanvragen",
                column: "SchoolaccountId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "StempelkaartAanvragen");
        }
    }
}
