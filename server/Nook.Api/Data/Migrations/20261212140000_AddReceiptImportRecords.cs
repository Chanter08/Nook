using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Nook.Api.Data;

#nullable disable
namespace Nook.Api.Data.Migrations;
[DbContext(typeof(NookDbContext))]
[Migration("20261212140000_AddReceiptImportRecords")]
public partial class AddReceiptImportRecords : Migration
{
    protected override void Up(MigrationBuilder b)
    {
        b.CreateTable("ReceiptImportRecord", columns: t => new {
            ReceiptHash = t.Column<string>("nvarchar(64)", maxLength:64, nullable:false),
            PantryImported = t.Column<bool>("bit", nullable:false),
            ExpenseRecorded = t.Column<bool>("bit", nullable:false)
        }, constraints: t => t.PrimaryKey("PK_ReceiptImportRecord", x=>x.ReceiptHash));
    }

    protected override void Down(MigrationBuilder b) => b.DropTable("ReceiptImportRecord");
}
