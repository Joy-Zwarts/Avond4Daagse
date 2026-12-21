using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Avond4Daagse.Migrations
{
    /// <inheritdoc />
    public partial class ConfigureMedewerkerAccountCascade : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Accounts_AspNetUsers_IdentityUserId",
                table: "Accounts");

            migrationBuilder.DropForeignKey(
                name: "FK_Accounts_Medewerkersaccounts_MedewerkersaccountAccountId",
                table: "Accounts");

            migrationBuilder.DropForeignKey(
                name: "FK_Accounts_Schoolaccounts_SchoolaccountAccountId",
                table: "Accounts");

            migrationBuilder.DropForeignKey(
                name: "FK_MedewerkersaccountRollen_Rollen_RolId",
                table: "MedewerkersaccountRollen");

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

            migrationBuilder.AddForeignKey(
                name: "FK_Accounts_AspNetUsers_IdentityUserId",
                table: "Accounts",
                column: "IdentityUserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_MedewerkersaccountRollen_Rollen_RolId",
                table: "MedewerkersaccountRollen",
                column: "RolId",
                principalTable: "Rollen",
                principalColumn: "RolId",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Accounts_AspNetUsers_IdentityUserId",
                table: "Accounts");

            migrationBuilder.DropForeignKey(
                name: "FK_MedewerkersaccountRollen_Rollen_RolId",
                table: "MedewerkersaccountRollen");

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
                name: "FK_Accounts_AspNetUsers_IdentityUserId",
                table: "Accounts",
                column: "IdentityUserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id");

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

            migrationBuilder.AddForeignKey(
                name: "FK_MedewerkersaccountRollen_Rollen_RolId",
                table: "MedewerkersaccountRollen",
                column: "RolId",
                principalTable: "Rollen",
                principalColumn: "RolId",
                onDelete: ReferentialAction.Cascade);
        }
    }
}
