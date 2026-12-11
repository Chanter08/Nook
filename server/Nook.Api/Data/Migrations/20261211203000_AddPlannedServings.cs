using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Nook.Api.Data;

#nullable disable
namespace Nook.Api.Data.Migrations;
[DbContext(typeof(NookDbContext))]
[Migration("20261211203000_AddPlannedServings")]
public partial class AddPlannedServings : Migration
{
    protected override void Up(MigrationBuilder b) =>
        b.AddColumn<int>("PlannedServings", "MealPlanEntry", "int", nullable:true);
    protected override void Down(MigrationBuilder b) =>
        b.DropColumn("PlannedServings", "MealPlanEntry");
}
