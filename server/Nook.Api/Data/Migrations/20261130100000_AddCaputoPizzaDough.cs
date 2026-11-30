using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Nook.Api.Data;

#nullable disable

namespace Nook.Api.Data.Migrations;

[DbContext(typeof(NookDbContext))]
[Migration("20261130100000_AddCaputoPizzaDough")]
public partial class AddCaputoPizzaDough : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(
            """
            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER([Name]) = LOWER(N'Caputo Pizza Dough (65% Hydration)'))
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [ImageUrl], [CreatedDate], [IsArchived], [Calories], [ProteinGrams], [CarbohydrateGrams], [FatGrams])
                VALUES (N'Caputo Pizza Dough (65% Hydration)', N'Italian pizza dough with 65% hydration and approximately 24 hours of cold fermentation. Makes three bases of approximately 280 g. Allow additional room-temperature proofing and oven preheating. Nutrition estimated per untopped base, including optional oil.', 20, 10, 3, NULL, SYSUTCDATETIME(), 0, 600, 20, 120, 4);
                DECLARE @RecipeId int = CONVERT(int, SCOPE_IDENTITY());
                DECLARE @Ingredients TABLE ([Name] nvarchar(200) NOT NULL, [Quantity] decimal(18,2) NULL, [Unit] nvarchar(50) NULL, [Notes] nvarchar(max) NULL, [SortOrder] int NOT NULL);
                INSERT INTO @Ingredients ([Name], [Quantity], [Unit], [Notes], [SortOrder])
                VALUES
                    (N'Caputo flour', 500, N'g', N'Pizzeria, Cuoco or Nuvola', 1),
                    (N'Water', 325, N'ml', N'Cool or room temperature; 65% hydration', 2),
                    (N'Fine sea salt', 14, N'g', N'', 3),
                    (N'Instant dry yeast', 1, N'g', N'', 4),
                    (N'Extra virgin olive oil', 5, N'ml', N'Optional for domestic ovens; included in nutrition estimate', 5);
                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));
                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients i
                CROSS APPLY (SELECT TOP(1) x.[IngredientId] FROM [Ingredient] x WHERE LOWER(x.[Name]) = LOWER(i.[Name]) ORDER BY x.[IngredientId]) e;
                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction])
                VALUES
                    (@RecipeId, 1, N'Dissolve yeast in water. Gradually mix in flour until no dry patches remain. Cover and rest for 20 minutes.'),
                    (@RecipeId, 2, N'Add salt and knead for 8–10 minutes until smooth and elastic. Incorporate optional olive oil towards the end.'),
                    (@RecipeId, 3, N'Cover and rest for 30 minutes. Stretch and fold the dough from four sides, then repeat after another 30 minutes.'),
                    (@RecipeId, 4, N'Place dough in a covered container and refrigerate for 20–24 hours.'),
                    (@RecipeId, 5, N'Divide into three equal dough balls of approximately 280 g. Cover and proof at room temperature for 2–3 hours, adjusting for room temperature and dough readiness.'),
                    (@RecipeId, 6, N'Dust the worktop with flour or semola. Press each dough ball from the centre outwards, leaving a 1–2 cm border. Stretch gently to 30–32 cm without a rolling pin.'),
                    (@RecipeId, 7, N'Preheat pizza steel or stone for 45–60 minutes. Add desired toppings just before baking. Bake on steel at 250–300°C for 5–9 minutes, on stone at 250°C for 7–12 minutes, or in a dedicated pizza oven at 400–450°C for 60–120 seconds. Follow equipment temperature limits.'),
                    (@RecipeId, 8, N'Flour guidance: Pizzeria 60–65% hydration and 8–24 hours fermentation; Cuoco 65–70% and 24–48 hours; Nuvola 65–70% and 12–24 hours; Nuvola Super 70–75% and 24–48 hours. These are suggested ranges, not strict limits. The base recipe uses 65% hydration.');
                IF NOT EXISTS (SELECT 1 FROM [Cuisine] WHERE LOWER([Name]) = LOWER(N'Italian'))
                    INSERT INTO [Cuisine] ([Name]) VALUES (N'Italian');
                INSERT INTO [RecipeCuisine] ([RecipeId], [CuisineId])
                SELECT TOP(1) @RecipeId, [CuisineId] FROM [Cuisine] WHERE LOWER([Name]) = LOWER(N'Italian') ORDER BY [CuisineId];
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
