using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Nook.Api.Data;

#nullable disable
namespace Nook.Api.Data.Migrations;
[DbContext(typeof(NookDbContext))]
[Migration("20261222190000_AddChoreAnchorAndHouseholdReminders")]
public partial class AddChoreAnchorAndHouseholdReminders : Migration
{
    protected override void Up(MigrationBuilder b)
    {
        // Monthly chores remember their original day, so the 31st returns after February.
        b.AddColumn<int>("RecurrenceDay", "Chore", "int", nullable: true);
        b.AddColumn<bool>("HouseholdEnabled", "PushSubscription", "bit", nullable: false, defaultValue: true);
    }

    protected override void Down(MigrationBuilder b)
    {
        b.DropColumn("HouseholdEnabled", "PushSubscription");
        b.DropColumn("RecurrenceDay", "Chore");
    }
}
