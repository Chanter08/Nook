using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Nook.Api.Data;

#nullable disable

namespace Nook.Api.Data.Migrations;

[DbContext(typeof(NookDbContext))]
[Migration("20261207060000_AddPantryPackageSizes")]
public partial class AddPantryPackageSizes : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(name: "PackageType", table: "PantryItem",
            type: "nvarchar(50)", maxLength: 50, nullable: true);
        migrationBuilder.AddColumn<decimal>(name: "PackageSize", table: "PantryItem",
            type: "decimal(10,2)", precision: 10, scale: 2, nullable: true);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(name: "PackageType", table: "PantryItem");
        migrationBuilder.DropColumn(name: "PackageSize", table: "PantryItem");
    }
}
