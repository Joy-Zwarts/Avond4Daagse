using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Avond4Daagse.Migrations
{
    /// <inheritdoc />
    public partial class LinkAccountToIdentityUser : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "IdentityUserId",
                table: "Accounts",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Accounts_IdentityUserId",
                table: "Accounts",
                column: "IdentityUserId",
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_Accounts_AspNetUsers_IdentityUserId",
                table: "Accounts",
                column: "IdentityUserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Accounts_AspNetUsers_IdentityUserId",
                table: "Accounts");

            migrationBuilder.DropIndex(
                name: "IX_Accounts_IdentityUserId",
                table: "Accounts");

            migrationBuilder.DropColumn(
                name: "IdentityUserId",
                table: "Accounts");
        }
    }
}
