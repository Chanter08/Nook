using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable
namespace Nook.Api.Data.Migrations;

[DbContext(typeof(NookDbContext))]
[Migration("20261226090000_AddCoffeeCategory")]
public partial class AddCoffeeCategory : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        // Category only. The coffee recipes are files in recipes/imports.
        migrationBuilder.Sql("""
            INSERT INTO [RecipeType] ([Name])
            SELECT N'Coffee'
            WHERE NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = N'coffee');
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        // Kept, because household recipes may use the category.
    }
}
