using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Nook.Api.Data;

#nullable disable

namespace Nook.Api.Data.Migrations;

[DbContext(typeof(NookDbContext))]
[Migration("20261207063000_AddShoppingPackageSizes")]
public partial class AddShoppingPackageSizes : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(name: "PackageType", table: "ShoppingListItem",
            type: "nvarchar(50)", maxLength: 50, nullable: true);
        migrationBuilder.AddColumn<decimal>(name: "PackageSize", table: "ShoppingListItem",
            type: "decimal(10,2)", precision: 10, scale: 2, nullable: true);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(name: "PackageType", table: "ShoppingListItem");
        migrationBuilder.DropColumn(name: "PackageSize", table: "ShoppingListItem");
    }
}
