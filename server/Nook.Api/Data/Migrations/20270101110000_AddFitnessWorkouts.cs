using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable
namespace Nook.Api.Data.Migrations;

[DbContext(typeof(NookDbContext))]
[Migration("20270101110000_AddFitnessWorkouts")]
public partial class AddFitnessWorkouts : Migration
{
    // One new table only. Nothing that already exists is changed.
    protected override void Up(MigrationBuilder b) =>
        b.CreateTable("FitnessWorkout", t => new
        {
            UserId = t.Column<Guid>("uniqueidentifier", nullable: false),
            StartedAt = t.Column<DateTime>("datetime2", nullable: false),
            Data = t.Column<string>("nvarchar(max)", nullable: false),
            ImportedAtUtc = t.Column<DateTime>("datetime2", nullable: false)
        }, constraints: t =>
        {
            t.PrimaryKey("PK_FitnessWorkout", x => new { x.UserId, x.StartedAt });
            t.ForeignKey("FK_FitnessWorkout_AppUser_UserId", x => x.UserId, "AppUser", "Id", onDelete: ReferentialAction.Cascade);
        });

    protected override void Down(MigrationBuilder b) => b.DropTable("FitnessWorkout");
}
