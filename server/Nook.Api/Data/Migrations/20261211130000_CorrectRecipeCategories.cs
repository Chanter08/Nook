using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Nook.Api.Data;

#nullable disable
namespace Nook.Api.Data.Migrations;
[DbContext(typeof(NookDbContext))]
[Migration("20261211130000_CorrectRecipeCategories")]
public partial class CorrectRecipeCategories : Migration
{
    protected override void Up(MigrationBuilder b)
    {
        b.Sql("""
            INSERT INTO [RecipeType] ([Name])
            SELECT v.[Name] FROM (VALUES (N'Bread'), (N'Dough'), (N'Side'), (N'Sauce'), (N'Spread'), (N'Dessert'), (N'Drink'), (N'Marinade'), (N'Condiment'), (N'Dip'), (N'Baking')) v([Name])
            WHERE NOT EXISTS (SELECT 1 FROM [RecipeType] t WHERE LOWER(t.[Name]) = LOWER(v.[Name]));

            DECLARE @Fix TABLE ([RecipeId] int PRIMARY KEY, [Category] nvarchar(50) NOT NULL);
            INSERT INTO @Fix
            SELECT r.[RecipeId], CASE
                WHEN LOWER(LTRIM(RTRIM(r.[Name]))) IN (N'italian rustic crusty bread (pane casereccio)', N'new york-style bagels') THEN N'Bread'
                WHEN LOWER(LTRIM(RTRIM(r.[Name]))) IN (N'caputo pizza dough (65% hydration)', N'caputo nuvola pizza dough (68% hydration)') THEN N'Dough'
                WHEN LOWER(LTRIM(RTRIM(r.[Name]))) LIKE N'% schmear' THEN N'Spread'
                WHEN LOWER(LTRIM(RTRIM(r.[Name]))) = N'copycat cane''s-style dipping sauce' THEN N'Sauce'
                ELSE N'Side' END
            FROM [Recipe] r
            WHERE LOWER(LTRIM(RTRIM(r.[Name]))) IN (
                N'italian rustic crusty bread (pane casereccio)', N'new york-style bagels',
                N'caputo pizza dough (65% hydration)', N'caputo nuvola pizza dough (68% hydration)',
                N'copycat cane''s-style dipping sauce', N'garlic-butter texas toast (cane''s-style)', N'crispy crinkle-cut fries (cane''s-style)')
                OR LOWER(LTRIM(RTRIM(r.[Name]))) LIKE N'% schmear';

            -- Correct meal tags without touching other metadata, ingredients or history.
            DELETE rt FROM [RecipeRecipeType] rt
            JOIN @Fix f ON f.[RecipeId] = rt.[RecipeId]
            JOIN [RecipeType] t ON t.[RecipeTypeId] = rt.[RecipeTypeId]
            WHERE LOWER(t.[Name]) IN (N'breakfast', N'lunch', N'dinner', N'snack');

            INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
            SELECT f.[RecipeId], t.[RecipeTypeId] FROM @Fix f
            CROSS APPLY (SELECT TOP(1) [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(f.[Category]) ORDER BY [RecipeTypeId]) t
            WHERE NOT EXISTS (SELECT 1 FROM [RecipeRecipeType] rt WHERE rt.[RecipeId] = f.[RecipeId] AND rt.[RecipeTypeId] = t.[RecipeTypeId]);

            -- Soft-delete only the requested duplicate. Preserve historical references.
            UPDATE [Recipe] SET [IsArchived] = 1
            WHERE LOWER(LTRIM(RTRIM([Name]))) = N'caputo pizza dough (65% hydration)';
            """);
    }
    protected override void Down(MigrationBuilder b)
    {
        // Data corrections and user-requested archiving are intentionally retained.
    }
}
