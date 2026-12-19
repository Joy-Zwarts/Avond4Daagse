using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Avond4Daagse.Migrations
{
    /// <inheritdoc />
    public partial class LinkAccountIdentityUser : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "MedewerkersaccountAccountId",
                table: "Accounts",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "SchoolaccountAccountId",
                table: "Accounts",
                type: "integer",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Accounts_MedewerkersaccountAccountId",
                table: "Accounts",
                column: "MedewerkersaccountAccountId");

            migrationBuilder.CreateIndex(
                name: "IX_Accounts_SchoolaccountAccountId",
                table: "Accounts",
                column: "SchoolaccountAccountId");

            migrationBuilder.AddForeignKey(
                name: "FK_Accounts_Medewerkersaccounts_MedewerkersaccountAccountId",
                table: "Accounts",
                column: "MedewerkersaccountAccountId",
                principalTable: "Medewerkersaccounts",
                principalColumn: "AccountId");

            migrationBuilder.AddForeignKey(
                name: "FK_Accounts_Schoolaccounts_SchoolaccountAccountId",
                table: "Accounts",
                column: "SchoolaccountAccountId",
                principalTable: "Schoolaccounts",
                principalColumn: "AccountId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Accounts_Medewerkersaccounts_MedewerkersaccountAccountId",
                table: "Accounts");

            migrationBuilder.DropForeignKey(
                name: "FK_Accounts_Schoolaccounts_SchoolaccountAccountId",
                table: "Accounts");

            migrationBuilder.DropIndex(
                name: "IX_Accounts_MedewerkersaccountAccountId",
                table: "Accounts");

            migrationBuilder.DropIndex(
                name: "IX_Accounts_SchoolaccountAccountId",
                table: "Accounts");

            migrationBuilder.DropColumn(
                name: "MedewerkersaccountAccountId",
                table: "Accounts");

            migrationBuilder.DropColumn(
                name: "SchoolaccountAccountId",
                table: "Accounts");
        }
    }
}
