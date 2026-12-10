using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Nook.Api.Data;

#nullable disable
namespace Nook.Api.Data.Migrations;
[DbContext(typeof(NookDbContext))]
[Migration("20261210195000_AddRecurringExpenses")]
public partial class AddRecurringExpenses : Migration
{
    protected override void Up(MigrationBuilder b)
    {
        b.CreateTable("RecurringExpense", columns: t => new {
            Id = t.Column<int>("int", nullable:false).Annotation("SqlServer:Identity","1, 1"),
            Description = t.Column<string>("nvarchar(200)", maxLength:200, nullable:false),
            Category = t.Column<string>("nvarchar(80)", maxLength:80, nullable:false),
            Amount = t.Column<decimal>("decimal(12,2)", precision:12, scale:2, nullable:false),
            NextDate = t.Column<DateOnly>("date", nullable:false),
            IsActive = t.Column<bool>("bit", nullable:false)
        }, constraints: t => t.PrimaryKey("PK_RecurringExpense", x=>x.Id));
        b.AddColumn<int>("RecurringExpenseId", "HouseholdExpense", "int", nullable:true);
        b.AddColumn<DateOnly>("OccurrenceMonth", "HouseholdExpense", "date", nullable:true);
        b.CreateIndex("IX_HouseholdExpense_RecurringExpenseId_OccurrenceMonth", "HouseholdExpense",
            new[] { "RecurringExpenseId", "OccurrenceMonth" }, unique:true,
            filter:"[RecurringExpenseId] IS NOT NULL AND [OccurrenceMonth] IS NOT NULL");
        b.AddForeignKey("FK_HouseholdExpense_RecurringExpense_RecurringExpenseId", "HouseholdExpense", "RecurringExpenseId", "RecurringExpense", principalColumn:"Id");
        // Start with the next billing month. Do not invent historical payments.
        b.Sql("""
            INSERT INTO [RecurringExpense] ([Description],[Category],[Amount],[NextDate],[IsActive])
            VALUES (N'Internet and TV subscription', N'Internet & subscriptions', 33.98, '20270101', 1);
            """);
    }
    protected override void Down(MigrationBuilder b)
    {
        b.DropForeignKey("FK_HouseholdExpense_RecurringExpense_RecurringExpenseId", "HouseholdExpense");
        b.DropIndex("IX_HouseholdExpense_RecurringExpenseId_OccurrenceMonth", "HouseholdExpense");
        b.DropColumn("RecurringExpenseId", "HouseholdExpense");
        b.DropColumn("OccurrenceMonth", "HouseholdExpense");
        b.DropTable("RecurringExpense");
    }
}
