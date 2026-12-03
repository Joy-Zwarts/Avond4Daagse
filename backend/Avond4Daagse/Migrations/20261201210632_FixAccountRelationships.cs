using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Avond4Daagse.Migrations
{
    /// <inheritdoc />
    public partial class FixAccountRelationships : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Medewerkersaccounts_Accounts_AccountId1",
                table: "Medewerkersaccounts");

            migrationBuilder.DropForeignKey(
                name: "FK_Schoolaccounts_Accounts_AccountId1",
                table: "Schoolaccounts");

            migrationBuilder.DropIndex(
                name: "IX_Schoolaccounts_AccountId1",
                table: "Schoolaccounts");

            migrationBuilder.DropIndex(
                name: "IX_Medewerkersaccounts_AccountId1",
                table: "Medewerkersaccounts");

            migrationBuilder.DropColumn(
                name: "AccountId1",
                table: "Schoolaccounts");

            migrationBuilder.DropColumn(
                name: "AccountId1",
                table: "Medewerkersaccounts");

            migrationBuilder.AlterColumn<int>(
                name: "AccountId",
                table: "Schoolaccounts",
                type: "integer",
                nullable: false,
                oldClrType: typeof(int),
                oldType: "integer")
                .OldAnnotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn);

            migrationBuilder.AlterColumn<int>(
                name: "AccountId",
                table: "Medewerkersaccounts",
                type: "integer",
                nullable: false,
                oldClrType: typeof(int),
                oldType: "integer")
                .OldAnnotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn);

            migrationBuilder.AddForeignKey(
                name: "FK_Medewerkersaccounts_Accounts_AccountId",
                table: "Medewerkersaccounts",
                column: "AccountId",
                principalTable: "Accounts",
                principalColumn: "AccountId",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_Schoolaccounts_Accounts_AccountId",
                table: "Schoolaccounts",
                column: "AccountId",
                principalTable: "Accounts",
                principalColumn: "AccountId",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Medewerkersaccounts_Accounts_AccountId",
                table: "Medewerkersaccounts");

            migrationBuilder.DropForeignKey(
                name: "FK_Schoolaccounts_Accounts_AccountId",
                table: "Schoolaccounts");

            migrationBuilder.AlterColumn<int>(
                name: "AccountId",
                table: "Schoolaccounts",
                type: "integer",
                nullable: false,
                oldClrType: typeof(int),
                oldType: "integer")
                .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn);

            migrationBuilder.AddColumn<int>(
                name: "AccountId1",
                table: "Schoolaccounts",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AlterColumn<int>(
                name: "AccountId",
                table: "Medewerkersaccounts",
                type: "integer",
                nullable: false,
                oldClrType: typeof(int),
                oldType: "integer")
                .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn);

            migrationBuilder.AddColumn<int>(
                name: "AccountId1",
                table: "Medewerkersaccounts",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.CreateIndex(
                name: "IX_Schoolaccounts_AccountId1",
                table: "Schoolaccounts",
                column: "AccountId1");

            migrationBuilder.CreateIndex(
                name: "IX_Medewerkersaccounts_AccountId1",
                table: "Medewerkersaccounts",
                column: "AccountId1");

            migrationBuilder.AddForeignKey(
                name: "FK_Medewerkersaccounts_Accounts_AccountId1",
                table: "Medewerkersaccounts",
                column: "AccountId1",
                principalTable: "Accounts",
                principalColumn: "AccountId",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_Schoolaccounts_Accounts_AccountId1",
                table: "Schoolaccounts",
                column: "AccountId1",
                principalTable: "Accounts",
                principalColumn: "AccountId",
                onDelete: ReferentialAction.Cascade);
        }
    }
}
