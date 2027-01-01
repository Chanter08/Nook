using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable
namespace Nook.Api.Data.Migrations;

[DbContext(typeof(NookDbContext))]
[Migration("20270101090000_AddFitnessLog")]
public partial class AddFitnessLog : Migration
{
    // Three new tables only. Nothing that already exists is changed.
    protected override void Up(MigrationBuilder b)
    {
        b.CreateTable("FitnessProfile", t => new
        {
            UserId = t.Column<Guid>("uniqueidentifier", nullable: false),
            Data = t.Column<string>("nvarchar(max)", nullable: false),
            Version = t.Column<int>("int", nullable: false),
            UpdatedAtUtc = t.Column<DateTime>("datetime2", nullable: false)
        }, constraints: t =>
        {
            t.PrimaryKey("PK_FitnessProfile", x => x.UserId);
            t.ForeignKey("FK_FitnessProfile_AppUser_UserId", x => x.UserId, "AppUser", "Id", onDelete: ReferentialAction.Cascade);
        });

        b.CreateTable("FitnessDay", t => new
        {
            UserId = t.Column<Guid>("uniqueidentifier", nullable: false),
            Date = t.Column<DateOnly>("date", nullable: false),
            Data = t.Column<string>("nvarchar(max)", nullable: false),
            Version = t.Column<int>("int", nullable: false),
            UpdatedAtUtc = t.Column<DateTime>("datetime2", nullable: false)
        }, constraints: t =>
        {
            t.PrimaryKey("PK_FitnessDay", x => new { x.UserId, x.Date });
            t.ForeignKey("FK_FitnessDay_AppUser_UserId", x => x.UserId, "AppUser", "Id", onDelete: ReferentialAction.Cascade);
        });

        b.CreateTable("FitnessShare", t => new
        {
            OwnerId = t.Column<Guid>("uniqueidentifier", nullable: false),
            ViewerId = t.Column<Guid>("uniqueidentifier", nullable: false),
            CreatedAtUtc = t.Column<DateTime>("datetime2", nullable: false)
        }, constraints: t =>
        {
            t.PrimaryKey("PK_FitnessShare", x => new { x.OwnerId, x.ViewerId });
            t.ForeignKey("FK_FitnessShare_AppUser_OwnerId", x => x.OwnerId, "AppUser", "Id", onDelete: ReferentialAction.Cascade);
            t.ForeignKey("FK_FitnessShare_AppUser_ViewerId", x => x.ViewerId, "AppUser", "Id");
        });
        b.CreateIndex("IX_FitnessShare_ViewerId", "FitnessShare", "ViewerId");
    }

    protected override void Down(MigrationBuilder b)
    {
        b.DropTable("FitnessShare");
        b.DropTable("FitnessDay");
        b.DropTable("FitnessProfile");
    }
}
