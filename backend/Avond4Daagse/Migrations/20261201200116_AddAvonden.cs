using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Avond4Daagse.Migrations
{
    /// <inheritdoc />
    public partial class AddAvonden : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Avonden",
                columns: table => new
                {
                    AvondId = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Avond4DaagseId = table.Column<int>(type: "integer", nullable: false),
                    Avondnummer = table.Column<int>(type: "integer", nullable: false),
                    Datum = table.Column<DateOnly>(type: "date", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Avonden", x => x.AvondId);
                    table.ForeignKey(
                        name: "FK_Avonden_Avond4Daagses_Avond4DaagseId",
                        column: x => x.Avond4DaagseId,
                        principalTable: "Avond4Daagses",
                        principalColumn: "Avond4DaagseId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Avonden_Avond4DaagseId",
                table: "Avonden",
                column: "Avond4DaagseId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Avonden");
        }
    }
}
