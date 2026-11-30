using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Nook.Api.Data;

#nullable disable

namespace Nook.Api.Data.Migrations;

[DbContext(typeof(NookDbContext))]
[Migration("20261130083900_AddChickenGingerSoup")]
public partial class AddChickenGingerSoup : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(
            """
            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER([Name]) = LOWER(N'Chicken, Ginger and Pearl Couscous Soup'))
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [ImageUrl], [CreatedDate], [IsArchived], [Calories], [ProteinGrams], [CarbohydrateGrams], [FatGrams])
                VALUES (N'Chicken, Ginger and Pearl Couscous Soup', N'Hearty chicken soup with ginger, turmeric, vegetables and pearl couscous. Adapted from https://www.ambitiouskitchen.com/the-best-chicken-soup-recipe/. Nutrition estimated per serving.', 20, 35, 6, NULL, SYSUTCDATETIME(), 0, 269, 23.8, 30.4, 5.3);
                DECLARE @RecipeId int = CONVERT(int, SCOPE_IDENTITY());
                DECLARE @Ingredients TABLE ([Name] nvarchar(200) NOT NULL, [Quantity] decimal(18,2) NULL, [Unit] nvarchar(50) NULL, [Notes] nvarchar(max) NULL, [SortOrder] int NOT NULL);
                INSERT INTO @Ingredients ([Name], [Quantity], [Unit], [Notes], [SortOrder])
                VALUES
                    (N'Olive oil', 15, N'ml', N'', 1),
                    (N'Garlic', 6, N'cloves', N'Minced', 2),
                    (N'Onion', 150, N'g', N'Diced', 3),
                    (N'Carrots', 200, N'g', N'Sliced', 4),
                    (N'Celery', 80, N'g', N'Chopped', 5),
                    (N'Fresh ginger', 6, N'g', N'Grated', 6),
                    (N'Fresh turmeric', 9, N'g', N'Or 3 g ground turmeric', 7),
                    (N'Chicken stock', 1420, N'ml', N'Low sodium', 8),
                    (N'Chicken breast', 450, N'g', N'Boneless skinless; thighs also work', 9),
                    (N'Rosemary', 1, N'g', N'Fresh, chopped', 10),
                    (N'Thyme', 1, N'g', N'Fresh leaves', 11),
                    (N'Salt', 3, N'g', N'Adjust to taste', 12),
                    (N'Black pepper', 1, N'g', N'Approximate; adjust to taste', 13),
                    (N'Pearl couscous', 170, N'g', N'Dry', 14),
                    (N'Frozen peas', 90, N'g', N'Optional', 15);
                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));
                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients i
                CROSS APPLY (SELECT TOP(1) x.[IngredientId] FROM [Ingredient] x WHERE LOWER(x.[Name]) = LOWER(i.[Name]) ORDER BY x.[IngredientId]) e;
                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction])
                VALUES
                    (@RecipeId, 1, N'Dice the onion, slice the carrots, chop the celery and mince the garlic.'),
                    (@RecipeId, 2, N'Heat oil in a large pot and soften the vegetables.'),
                    (@RecipeId, 3, N'Stir in grated ginger and turmeric for 30 seconds.'),
                    (@RecipeId, 4, N'Add stock, chicken, rosemary, thyme, salt and pepper.'),
                    (@RecipeId, 5, N'Bring to a boil, add couscous and simmer uncovered for 20–25 minutes until chicken reaches 74°C internally.'),
                    (@RecipeId, 6, N'Remove and shred chicken, then return it to the soup.'),
                    (@RecipeId, 7, N'Add peas and cook until tender. Adjust seasoning and add more stock if desired.');
                IF NOT EXISTS (SELECT 1 FROM [Cuisine] WHERE LOWER([Name]) = LOWER(N'American'))
                    INSERT INTO [Cuisine] ([Name]) VALUES (N'American');
                INSERT INTO [RecipeCuisine] ([RecipeId], [CuisineId])
                SELECT TOP(1) @RecipeId, [CuisineId] FROM [Cuisine] WHERE LOWER([Name]) = LOWER(N'American') ORDER BY [CuisineId];
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Dinner'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Dinner');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP(1) @RecipeId, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Dinner') ORDER BY [RecipeTypeId];
            END;
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        // Preserve user recipes and meal-plan links.
    }
}
