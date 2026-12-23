using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Avond4Daagse.Migrations
{
    /// <inheritdoc />
    public partial class AddSchoolaccountId : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Inschrijvingen_Schoolaccounts_SchoolaccountId",
                table: "Inschrijvingen");

            migrationBuilder.DropForeignKey(
                name: "FK_SchoolaccountAanvragen_Schoolaccounts_SchoolaccountId",
                table: "SchoolaccountAanvragen");

            migrationBuilder.DropForeignKey(
                name: "FK_Schoolaccounts_Scholen_SchoolId",
                table: "Schoolaccounts");

            migrationBuilder.DropForeignKey(
                name: "FK_StempelkaartAanvragen_Schoolaccounts_SchoolaccountId",
                table: "StempelkaartAanvragen");

            migrationBuilder.DropPrimaryKey(
                name: "PK_Schoolaccounts",
                table: "Schoolaccounts");

            migrationBuilder.AddColumn<int>(
                name: "SchoolaccountId",
                table: "Schoolaccounts",
                type: "integer",
                nullable: false,
                defaultValue: 0)
                .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn);

            migrationBuilder.Sql("""
                UPDATE "Schoolaccounts"
                SET "SchoolaccountId" = "AccountId";
                """);

            migrationBuilder.Sql("""
                SELECT setval(
                    pg_get_serial_sequence('"Schoolaccounts"', 'SchoolaccountId'),
                    COALESCE(
                        (SELECT MAX("SchoolaccountId") FROM "Schoolaccounts"),
                        1
                    ),
                    true
                );
                """);

            migrationBuilder.AddPrimaryKey(
                name: "PK_Schoolaccounts",
                table: "Schoolaccounts",
                column: "SchoolaccountId");

            migrationBuilder.CreateIndex(
                name: "IX_Schoolaccounts_AccountId",
                table: "Schoolaccounts",
                column: "AccountId",
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_Inschrijvingen_Schoolaccounts_SchoolaccountId",
                table: "Inschrijvingen",
                column: "SchoolaccountId",
                principalTable: "Schoolaccounts",
                principalColumn: "SchoolaccountId");

            migrationBuilder.AddForeignKey(
                name: "FK_SchoolaccountAanvragen_Schoolaccounts_SchoolaccountId",
                table: "SchoolaccountAanvragen",
                column: "SchoolaccountId",
                principalTable: "Schoolaccounts",
                principalColumn: "SchoolaccountId",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_Schoolaccounts_Scholen_SchoolId",
                table: "Schoolaccounts",
                column: "SchoolId",
                principalTable: "Scholen",
                principalColumn: "SchoolId",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_StempelkaartAanvragen_Schoolaccounts_SchoolaccountId",
                table: "StempelkaartAanvragen",
                column: "SchoolaccountId",
                principalTable: "Schoolaccounts",
                principalColumn: "SchoolaccountId",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Inschrijvingen_Schoolaccounts_SchoolaccountId",
                table: "Inschrijvingen");

            migrationBuilder.DropForeignKey(
                name: "FK_SchoolaccountAanvragen_Schoolaccounts_SchoolaccountId",
                table: "SchoolaccountAanvragen");

            migrationBuilder.DropForeignKey(
                name: "FK_Schoolaccounts_Scholen_SchoolId",
                table: "Schoolaccounts");

            migrationBuilder.DropForeignKey(
                name: "FK_StempelkaartAanvragen_Schoolaccounts_SchoolaccountId",
                table: "StempelkaartAanvragen");

            migrationBuilder.DropPrimaryKey(
                name: "PK_Schoolaccounts",
                table: "Schoolaccounts");

            migrationBuilder.DropIndex(
                name: "IX_Schoolaccounts_AccountId",
                table: "Schoolaccounts");

            migrationBuilder.DropColumn(
                name: "SchoolaccountId",
                table: "Schoolaccounts");

            migrationBuilder.AddPrimaryKey(
                name: "PK_Schoolaccounts",
                table: "Schoolaccounts",
                column: "AccountId");

            migrationBuilder.AddForeignKey(
                name: "FK_Inschrijvingen_Schoolaccounts_SchoolaccountId",
                table: "Inschrijvingen",
                column: "SchoolaccountId",
                principalTable: "Schoolaccounts",
                principalColumn: "AccountId");

            migrationBuilder.AddForeignKey(
                name: "FK_SchoolaccountAanvragen_Schoolaccounts_SchoolaccountId",
                table: "SchoolaccountAanvragen",
                column: "SchoolaccountId",
                principalTable: "Schoolaccounts",
                principalColumn: "AccountId",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_Schoolaccounts_Scholen_SchoolId",
                table: "Schoolaccounts",
                column: "SchoolId",
                principalTable: "Scholen",
                principalColumn: "SchoolId",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_StempelkaartAanvragen_Schoolaccounts_SchoolaccountId",
                table: "StempelkaartAanvragen",
                column: "SchoolaccountId",
                principalTable: "Schoolaccounts",
                principalColumn: "AccountId",
                onDelete: ReferentialAction.Cascade);
        }
    }
}
