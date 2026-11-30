using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Nook.Api.Data;

#nullable disable

namespace Nook.Api.Data.Migrations;

[DbContext(typeof(NookDbContext))]
[Migration("20261130095000_AddBeefTagliataBabyPotatoes")]
public partial class AddBeefTagliataBabyPotatoes : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(
            """
            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER([Name]) = LOWER(N'Beef Tagliata with Crispy Garlic and Parmesan Baby Potatoes'))
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [ImageUrl], [CreatedDate], [IsArchived], [Calories], [ProteinGrams], [CarbohydrateGrams], [FatGrams])
                VALUES (N'Beef Tagliata with Crispy Garlic and Parmesan Baby Potatoes', N'Italian sliced steak on rocket with cherry tomatoes, parmesan and balsamic dressing, served with crispy smashed baby potatoes. Estimated nutrition per serving using moderately lean sirloin; ribeye varies.', 10, 45, 2, NULL, SYSUTCDATETIME(), 0, 790, 57, 51, 40);
                DECLARE @RecipeId int = CONVERT(int, SCOPE_IDENTITY());
                DECLARE @Ingredients TABLE ([Name] nvarchar(200) NOT NULL, [Quantity] decimal(18,2) NULL, [Unit] nvarchar(50) NULL, [Notes] nvarchar(max) NULL, [SortOrder] int NOT NULL);
                INSERT INTO @Ingredients ([Name], [Quantity], [Unit], [Notes], [SortOrder])
                VALUES
                    (N'Sirloin steak', 400, N'g', N'Ribeye also works; nutrition based on sirloin', 1),
                    (N'Rocket', 80, N'g', N'Washed', 2),
                    (N'Cherry tomatoes', 150, N'g', N'Halved', 3),
                    (N'Parmesan', 50, N'g', N'30 g shaved for steak and 20 g grated for potatoes', 4),
                    (N'Extra virgin olive oil', 10, N'ml', N'Dressing', 5),
                    (N'Balsamic vinegar', 15, N'ml', N'Dressing', 6),
                    (N'Lemon juice', 10, N'ml', N'Dressing', 7),
                    (N'Garlic', 2, N'cloves', N'Crushed', 8),
                    (N'Rosemary', 2, N'sprigs', N'Fresh', 9),
                    (N'Butter', 10, N'g', N'For basting', 10),
                    (N'Baby potatoes', 500, N'g', N'Skin on', 11),
                    (N'Olive oil', 15, N'ml', N'For potatoes; use a little to coat steak if needed', 12),
                    (N'Garlic powder', 3, N'g', N'Potatoes', 13),
                    (N'Smoked paprika', 2, N'g', N'Potatoes', 14),
                    (N'Dried oregano', 2, N'g', N'Potatoes', 15),
                    (N'Salt', 3, N'g', N'2 g potatoes; remaining for steak, adjust to taste', 16),
                    (N'Black pepper', 2, N'g', N'1 g potatoes; remaining for steak, adjust to taste', 17);
                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));
                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients i
                CROSS APPLY (SELECT TOP(1) x.[IngredientId] FROM [Ingredient] x WHERE LOWER(x.[Name]) = LOWER(i.[Name]) ORDER BY x.[IngredientId]) e;
                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction])
                VALUES
                    (@RecipeId, 1, N'Preheat the oven to 210°C fan. Boil baby potatoes in salted water for 12–15 minutes until fork-tender. Drain and steam dry for 3 minutes.'),
                    (@RecipeId, 2, N'Gently crush each potato with a glass. Toss or brush with olive oil, garlic powder, paprika, oregano and potato seasoning.'),
                    (@RecipeId, 3, N'Roast for 25–30 minutes, adding 20 g grated parmesan during the final 8 minutes.'),
                    (@RecipeId, 4, N'During the final 10 minutes of roasting, pat steak dry, season and heat a heavy frying pan until very hot. Sear approximately 2–3 minutes per side depending on thickness; use a little of the measured oil if necessary.'),
                    (@RecipeId, 5, N'During the final minute add butter, crushed garlic and rosemary and baste. For food safety, whole-cut beef should reach 63°C with a three-minute rest. Rest 5–8 minutes before slicing against the grain.'),
                    (@RecipeId, 6, N'Whisk extra virgin olive oil, balsamic vinegar, lemon juice and any steak resting juices.'),
                    (@RecipeId, 7, N'Divide rocket and halved tomatoes between plates. Top with sliced steak, 30 g parmesan shavings and dressing; serve the crispy potatoes alongside.'),
                    (@RecipeId, 8, N'Make ahead: boil, crush and season potatoes several hours ahead, cool promptly and refrigerate. Prepare dressing, wash rocket and chop tomatoes ahead; refrigerate separately. Roast potatoes and cook steak fresh before serving.');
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
