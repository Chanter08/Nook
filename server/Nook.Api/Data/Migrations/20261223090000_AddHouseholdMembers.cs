using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Nook.Api.Data;

#nullable disable
namespace Nook.Api.Data.Migrations;
[DbContext(typeof(NookDbContext))]
[Migration("20261223090000_AddHouseholdMembers")]
public partial class AddHouseholdMembers : Migration
{
    protected override void Up(MigrationBuilder b)
    {
        b.CreateTable("Household", t => new
        {
            Id = t.Column<int>("int", nullable: false).Annotation("SqlServer:Identity", "1, 1"),
            Name = t.Column<string>("nvarchar(60)", maxLength: 60, nullable: false),
            CreatedAtUtc = t.Column<DateTime>("datetime2", nullable: false)
        }, constraints: t => t.PrimaryKey("PK_Household", x => x.Id));

        b.CreateTable("AppUser", t => new
        {
            Id = t.Column<Guid>("uniqueidentifier", nullable: false),
            Username = t.Column<string>("nvarchar(30)", maxLength: 30, nullable: false),
            DisplayName = t.Column<string>("nvarchar(60)", maxLength: 60, nullable: false),
            PasswordHash = t.Column<string>("nvarchar(200)", maxLength: 200, nullable: false),
            CreatedAtUtc = t.Column<DateTime>("datetime2", nullable: false)
        }, constraints: t => t.PrimaryKey("PK_AppUser", x => x.Id));

        b.CreateTable("HouseholdMember", t => new
        {
            Id = t.Column<Guid>("uniqueidentifier", nullable: false),
            HouseholdId = t.Column<int>("int", nullable: false),
            UserId = t.Column<Guid>("uniqueidentifier", nullable: false),
            Role = t.Column<string>("nvarchar(10)", maxLength: 10, nullable: false),
            JoinedAtUtc = t.Column<DateTime>("datetime2", nullable: false)
        }, constraints: t =>
        {
            t.PrimaryKey("PK_HouseholdMember", x => x.Id);
            t.ForeignKey("FK_HouseholdMember_Household_HouseholdId", x => x.HouseholdId, "Household", "Id", onDelete: ReferentialAction.Cascade);
            t.ForeignKey("FK_HouseholdMember_AppUser_UserId", x => x.UserId, "AppUser", "Id", onDelete: ReferentialAction.Cascade);
        });

        b.CreateTable("UserSession", t => new
        {
            Id = t.Column<Guid>("uniqueidentifier", nullable: false),
            UserId = t.Column<Guid>("uniqueidentifier", nullable: false),
            TokenHash = t.Column<string>("nvarchar(64)", maxLength: 64, nullable: false),
            Device = t.Column<string>("nvarchar(80)", maxLength: 80, nullable: false),
            CreatedAtUtc = t.Column<DateTime>("datetime2", nullable: false),
            LastSeenAtUtc = t.Column<DateTime>("datetime2", nullable: false),
            ExpiresAtUtc = t.Column<DateTime>("datetime2", nullable: false)
        }, constraints: t =>
        {
            t.PrimaryKey("PK_UserSession", x => x.Id);
            t.ForeignKey("FK_UserSession_AppUser_UserId", x => x.UserId, "AppUser", "Id", onDelete: ReferentialAction.Cascade);
        });

        b.CreateTable("HouseholdInvite", t => new
        {
            Id = t.Column<Guid>("uniqueidentifier", nullable: false),
            HouseholdId = t.Column<int>("int", nullable: false),
            ResetUserId = t.Column<Guid>("uniqueidentifier", nullable: true),
            CodeHash = t.Column<string>("nvarchar(64)", maxLength: 64, nullable: false),
            CreatedAtUtc = t.Column<DateTime>("datetime2", nullable: false),
            ExpiresAtUtc = t.Column<DateTime>("datetime2", nullable: false)
        }, constraints: t =>
        {
            t.PrimaryKey("PK_HouseholdInvite", x => x.Id);
            t.ForeignKey("FK_HouseholdInvite_Household_HouseholdId", x => x.HouseholdId, "Household", "Id", onDelete: ReferentialAction.Cascade);
            t.ForeignKey("FK_HouseholdInvite_AppUser_ResetUserId", x => x.ResetUserId, "AppUser", "Id", onDelete: ReferentialAction.Cascade);
        });

        b.CreateIndex("IX_AppUser_Username", "AppUser", "Username", unique: true);
        b.CreateIndex("IX_HouseholdMember_HouseholdId_UserId", "HouseholdMember", new[] { "HouseholdId", "UserId" }, unique: true);
        b.CreateIndex("IX_HouseholdMember_UserId", "HouseholdMember", "UserId");
        b.CreateIndex("IX_UserSession_TokenHash", "UserSession", "TokenHash", unique: true);
        b.CreateIndex("IX_UserSession_UserId", "UserSession", "UserId");
        b.CreateIndex("IX_HouseholdInvite_CodeHash", "HouseholdInvite", "CodeHash", unique: true);
        b.CreateIndex("IX_HouseholdInvite_HouseholdId", "HouseholdInvite", "HouseholdId");
        b.CreateIndex("IX_HouseholdInvite_ResetUserId", "HouseholdInvite", "ResetUserId");

        // Devices registered earlier stay unlinked until their next visit while signed in.
        b.AddColumn<Guid>("SessionId", "PushSubscription", "uniqueidentifier", nullable: true);
        b.CreateIndex("IX_PushSubscription_SessionId", "PushSubscription", "SessionId");
        b.AddForeignKey("FK_PushSubscription_UserSession_SessionId", "PushSubscription", "SessionId", "UserSession",
            principalColumn: "Id", onDelete: ReferentialAction.Cascade);
    }

    protected override void Down(MigrationBuilder b)
    {
        b.DropForeignKey("FK_PushSubscription_UserSession_SessionId", "PushSubscription");
        b.DropIndex("IX_PushSubscription_SessionId", "PushSubscription");
        b.DropColumn("SessionId", "PushSubscription");
        b.DropTable("HouseholdInvite");
        b.DropTable("UserSession");
        b.DropTable("HouseholdMember");
        b.DropTable("AppUser");
        b.DropTable("Household");
    }
}
