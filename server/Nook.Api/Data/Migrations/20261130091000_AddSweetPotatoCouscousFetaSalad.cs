using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Nook.Api.Data;

#nullable disable

namespace Nook.Api.Data.Migrations;

[DbContext(typeof(NookDbContext))]
[Migration("20261130091000_AddSweetPotatoCouscousFetaSalad")]
public partial class AddSweetPotatoCouscousFetaSalad : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(
            """
            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER([Name]) = LOWER(N'Roasted Sweet Potato, Pearl Couscous and Feta Salad'))
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [ImageUrl], [CreatedDate], [IsArchived], [Calories], [ProteinGrams], [CarbohydrateGrams], [FatGrams])
                VALUES (N'Roasted Sweet Potato, Pearl Couscous and Feta Salad', N'Make-ahead Mediterranean salad with roasted sweet potatoes, pearl couscous, chickpeas, feta, walnuts and lemon-honey dressing. Nutrition estimated per serving; optional chicken excluded.', 15, 30, 3, NULL, SYSUTCDATETIME(), 0, 595, 19, 81, 22);
                DECLARE @RecipeId int = CONVERT(int, SCOPE_IDENTITY());
                DECLARE @Ingredients TABLE ([Name] nvarchar(200) NOT NULL, [Quantity] decimal(18,2) NULL, [Unit] nvarchar(50) NULL, [Notes] nvarchar(max) NULL, [SortOrder] int NOT NULL);
                INSERT INTO @Ingredients ([Name], [Quantity], [Unit], [Notes], [SortOrder])
                VALUES
                    (N'Sweet potatoes', 450, N'g', N'Peeled and cubed', 1),
                    (N'Pearl couscous', 120, N'g', N'Dry weight', 2),
                    (N'Chickpeas', 240, N'g', N'Drained and rinsed', 3),
                    (N'Feta', 100, N'g', N'Crumbled', 4),
                    (N'Walnuts', 20, N'g', N'Lightly toasted', 5),
                    (N'Cherry tomatoes', 150, N'g', N'Halved', 6),
                    (N'Cucumber', 150, N'g', N'Chopped', 7),
                    (N'Pomegranate seeds', 60, N'g', N'', 8),
                    (N'Fresh parsley', 15, N'g', N'Chopped', 9),
                    (N'Smoked paprika', 3, N'g', N'', 10),
                    (N'Garlic powder', 2, N'g', N'', 11),
                    (N'Olive oil', 10, N'ml', N'For roasting', 12),
                    (N'Salt', 1, N'g', N'Adjust to taste', 13),
                    (N'Black pepper', 1, N'g', N'Adjust to taste', 14),
                    (N'Extra virgin olive oil', 15, N'ml', N'Dressing', 15),
                    (N'Lemon juice', 30, N'ml', N'Dressing', 16),
                    (N'Honey', 10, N'g', N'Dressing', 17),
                    (N'Dijon mustard', 10, N'g', N'Dressing', 18),
                    (N'Garlic', 5, N'g', N'Dressing; minced', 19);
                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));
                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients i
                CROSS APPLY (SELECT TOP(1) x.[IngredientId] FROM [Ingredient] x WHERE LOWER(x.[Name]) = LOWER(i.[Name]) ORDER BY x.[IngredientId]) e;
                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction])
                VALUES
                    (@RecipeId, 1, N'Peel and cube the sweet potatoes. Toss with olive oil, smoked paprika, garlic powder, salt and black pepper.'),
                    (@RecipeId, 2, N'Roast at 200°C fan for 25–30 minutes, turning halfway.'),
                    (@RecipeId, 3, N'Cook pearl couscous according to packet instructions, drain and allow to cool.'),
                    (@RecipeId, 4, N'Drain and rinse chickpeas. Chop cucumber, tomatoes and parsley.'),
                    (@RecipeId, 5, N'Lightly toast walnuts in a dry frying pan.'),
                    (@RecipeId, 6, N'Whisk extra virgin olive oil, lemon juice, honey, Dijon mustard and minced garlic to make the dressing.'),
                    (@RecipeId, 7, N'Combine couscous, sweet potatoes, chickpeas and vegetables. Crumble over feta and finish with walnuts and pomegranate seeds.'),
                    (@RecipeId, 8, N'Add dressing just before serving. For a make-ahead meal, refrigerate cooked ingredients promptly within two hours and store dressing and walnuts separately in airtight containers for up to three days. Optional: add 100 g cooked chicken breast per serving for approximately 165 additional kcal and 31 g protein.');
                IF NOT EXISTS (SELECT 1 FROM [Cuisine] WHERE LOWER([Name]) = LOWER(N'Mediterranean'))
                    INSERT INTO [Cuisine] ([Name]) VALUES (N'Mediterranean');
                INSERT INTO [RecipeCuisine] ([RecipeId], [CuisineId])
                SELECT TOP(1) @RecipeId, [CuisineId] FROM [Cuisine] WHERE LOWER([Name]) = LOWER(N'Mediterranean') ORDER BY [CuisineId];
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Dinner'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Dinner');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP(1) @RecipeId, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Dinner') ORDER BY [RecipeTypeId];
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Lunch'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Lunch');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP(1) @RecipeId, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Lunch') ORDER BY [RecipeTypeId];
            END;
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        // Preserve user recipes and meal-plan links.
    }
}
