using System;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Nook.Api.Data;

#nullable disable
namespace Nook.Api.Data.Migrations;
[DbContext(typeof(NookDbContext))]
[Migration("20261210183000_AddHouseholdManagement")]
public partial class AddHouseholdManagement : Migration
{
    protected override void Up(MigrationBuilder b)
    {
        b.CreateTable("MaintenanceTask", columns: table => new {
            Id = table.Column<int>("int", nullable: false).Annotation("SqlServer:Identity", "1, 1"),
            Title = table.Column<string>("nvarchar(150)", maxLength: 150, nullable: false),
            Asset = table.Column<string>("nvarchar(150)", maxLength: 150, nullable: false),
            ModelNumber = table.Column<string>("nvarchar(150)", maxLength: 150, nullable: true),
            WarrantyUntil = table.Column<DateOnly>("date", nullable: true),
            ManualUrl = table.Column<string>("nvarchar(1000)", maxLength: 1000, nullable: true),
            Notes = table.Column<string>("nvarchar(1000)", maxLength: 1000, nullable: true),
            DueDate = table.Column<DateOnly>("date", nullable: true),
            IntervalDays = table.Column<int>("int", nullable: true),
            LastCompletedDate = table.Column<DateOnly>("date", nullable: true)
        }, constraints: table => {
            table.PrimaryKey("PK_MaintenanceTask", x => x.Id);
        });
        b.CreateTable("MaintenanceLog", columns: table => new {
            Id = table.Column<int>("int", nullable: false).Annotation("SqlServer:Identity", "1, 1"),
            MaintenanceTaskId = table.Column<int>("int", nullable: false),
            CompletedDate = table.Column<DateOnly>("date", nullable: false),
            Notes = table.Column<string>("nvarchar(1000)", maxLength: 1000, nullable: true)
        }, constraints: table => {
            table.PrimaryKey("PK_MaintenanceLog", x => x.Id);
            table.ForeignKey("FK_MaintenanceLog_MaintenanceTask_MaintenanceTaskId", x => x.MaintenanceTaskId, "MaintenanceTask", "Id", onDelete: ReferentialAction.Cascade);
        });
        b.CreateIndex("IX_MaintenanceLog_MaintenanceTaskId", "MaintenanceLog", "MaintenanceTaskId");
        b.CreateTable("HouseholdExpense", columns: table => new {
            Id = table.Column<int>("int", nullable: false).Annotation("SqlServer:Identity", "1, 1"),
            Description = table.Column<string>("nvarchar(200)", maxLength: 200, nullable: false),
            Category = table.Column<string>("nvarchar(80)", maxLength: 80, nullable: false),
            Amount = table.Column<decimal>("decimal(12,2)", precision: 12, scale: 2, nullable: false),
            ExpenseDate = table.Column<DateOnly>("date", nullable: false),
            DueDate = table.Column<DateOnly>("date", nullable: true),
            PaidDate = table.Column<DateOnly>("date", nullable: true),
            Notes = table.Column<string>("nvarchar(1000)", maxLength: 1000, nullable: true)
        }, constraints: table => {
            table.PrimaryKey("PK_HouseholdExpense", x => x.Id);
        });
        b.CreateTable("UtilityReading", columns: table => new {
            Id = table.Column<int>("int", nullable: false).Annotation("SqlServer:Identity", "1, 1"),
            UtilityType = table.Column<string>("nvarchar(20)", maxLength: 20, nullable: false),
            MeterName = table.Column<string>("nvarchar(100)", maxLength: 100, nullable: false),
            Reading = table.Column<decimal>("decimal(18,3)", precision: 18, scale: 3, nullable: false),
            ReadingDate = table.Column<DateOnly>("date", nullable: false),
            Notes = table.Column<string>("nvarchar(500)", maxLength: 500, nullable: true)
        }, constraints: table => {
            table.PrimaryKey("PK_UtilityReading", x => x.Id);
        });
    }
    protected override void Down(MigrationBuilder b)
    {
        b.DropTable("MaintenanceLog");
        b.DropTable("MaintenanceTask");
        b.DropTable("HouseholdExpense");
        b.DropTable("UtilityReading");
    }
}
