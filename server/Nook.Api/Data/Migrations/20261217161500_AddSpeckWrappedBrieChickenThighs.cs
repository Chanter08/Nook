using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace Nook.Api.Data.Migrations;

[DbContext(typeof(NookDbContext))]
[Migration("20261217161500_AddSpeckWrappedBrieChickenThighs")]
public partial class AddSpeckWrappedBrieChickenThighs : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(
            """
            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER([Name]) = N'speck-wrapped brie and cranberry chicken thighs')
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [CreatedDate], [IsArchived], [Calories], [ProteinGrams], [CarbohydrateGrams], [FatGrams])
                VALUES (
                    N'Speck-Wrapped Brie and Cranberry Chicken Thighs',
                    N'Boneless chicken thighs filled with Brie and cranberry, coated in a Dijon-herb paste and wrapped in crisp smoky speck. A complete festive dinner with garlic-Parmesan roasted sweet potatoes and creamy Dijon-thyme sauce. Makes two generous servings. Nutrition is estimated including all sides, sauce and cooking oil.',
                    20, 50, 2, SYSUTCDATETIME(), 0, 1500, 95, 95, 83
                );
                DECLARE @RecipeId int = CONVERT(int, SCOPE_IDENTITY());

                DECLARE @Ingredients TABLE (
                    [SortOrder] int PRIMARY KEY,
                    [Name] nvarchar(200),
                    [Quantity] decimal(18,2),
                    [Unit] nvarchar(50),
                    [Notes] nvarchar(250)
                );
                INSERT INTO @Ingredients ([SortOrder], [Name], [Quantity], [Unit], [Notes]) VALUES
                    (1, N'Chicken thighs', 600, N'g', N'4 boneless, skinless thighs; about 150 g each'),
                    (2, N'Brie', 120, N'g', N'Chilled; 30 g per thigh'),
                    (3, N'Cranberry sauce', 4, N'tsp', N'Thick, chilled; 1 tsp per thigh'),
                    (4, N'Speck', 8, N'slice', N'About 80 g; 2 thin slices per thigh'),
                    (5, N'Dijon mustard', 5, N'tsp', N'3 tsp for the chicken coating; 2 tsp for the sauce'),
                    (6, N'Olive oil', 3, N'tbsp', N'1 tbsp for chicken; 2 tbsp for potatoes'),
                    (7, N'Garlic powder', 2, N'tsp', N'1 tsp each for chicken and potatoes'),
                    (8, N'Smoked paprika', 2, N'tsp', N'1 tsp each for chicken and potatoes'),
                    (9, N'Onion powder', 1, N'tsp', N'Half a teaspoon each for chicken and potatoes'),
                    (10, N'Dried thyme', 1, N'tsp', N'Half a teaspoon each for chicken and sauce'),
                    (11, N'Dried rosemary', 1.5, N'tsp', N'Half a teaspoon for chicken; 1 tsp for potatoes'),
                    (12, N'Black pepper', 0.5, N'tsp', N'Divide between chicken, potatoes and sauce; to taste'),
                    (13, N'Sweet potato', 700, N'g', N'Cut into 2–3 cm cubes'),
                    (14, N'Cornflour', 1, N'tbsp', N'For crisping the sweet potatoes'),
                    (15, N'Parmesan', 40, N'g', N'Finely grated'),
                    (16, N'Salt', 0.25, N'tsp', N'For potatoes only; adjust to taste'),
                    (17, N'Butter', 15, N'g', N'For the sauce'),
                    (18, N'Garlic', 2, N'clove', N'Minced; for the sauce'),
                    (19, N'Chicken stock', 100, N'ml', N'For the sauce; preferably low-salt'),
                    (20, N'Cooking cream', 100, N'ml', N'For the sauce'),
                    (21, N'Lemon juice', 1, N'tsp', N'To finish the sauce');

                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));

                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients i
                CROSS APPLY (
                    SELECT TOP (1) [IngredientId] FROM [Ingredient]
                    WHERE LOWER([Name]) = LOWER(i.[Name]) ORDER BY [IngredientId]
                ) e;

                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction]) VALUES
                    (@RecipeId, 1, N'Preheat the oven to 190°C fan. Pat the sweet potatoes dry after cutting into 2–3 cm cubes. Toss with the cornflour first, then 2 tbsp olive oil, 1 tsp each of garlic powder, smoked paprika and rosemary, half a teaspoon onion powder, a little salt and pepper. Spread in a single layer on a large baking tray. Roast for 40–45 minutes.'),
                    (@RecipeId, 2, N'While the potatoes start cooking, pat the boneless chicken thighs dry, open them flat and gently flatten any thick areas. Mix 1 tbsp Dijon mustard, 1 tbsp olive oil, 1 tsp each garlic powder and smoked paprika, half a teaspoon each onion powder, thyme and rosemary, and black pepper into a paste. Coat both sides of the thighs. Do not add salt; the speck and Brie are salty.'),
                    (@RecipeId, 3, N'Place 30 g cold Brie and 1 tsp thick cranberry sauce in the centre of each thigh. Fold the chicken around the filling, tucking the edges in. Wrap each thigh snugly with two slices of speck, securing with toothpicks if needed. Do not add breadcrumbs underneath the speck.'),
                    (@RecipeId, 4, N'About 10 minutes after the potatoes go in, put the chicken seam-side down on a separate rimmed baking dish and roast for 30–35 minutes. Turn the potatoes about halfway through their cooking time. Sprinkle the Parmesan over the potatoes during their last 10 minutes.'),
                    (@RecipeId, 5, N'Meanwhile, melt the butter in a small saucepan over medium-low heat. Gently fry the minced garlic until fragrant without browning. Add the chicken stock and reduce by half. Stir in the cream, 2 tsp Dijon mustard, half a teaspoon thyme and black pepper. Simmer gently for 4–5 minutes until slightly thickened.'),
                    (@RecipeId, 6, N'Check the chicken with a thermometer: the thickest meat and the centre of the stuffing must each reach 74°C. If necessary, continue baking until both are safe. If the speck needs crisping, grill for 2–3 minutes, watching closely. Rest for 5 minutes and remove any toothpicks.'),
                    (@RecipeId, 7, N'Add any fully cooked chicken pan juices to the sauce, bring to a simmer and finish with lemon juice. Adjust seasoning to taste. Serve two thighs per person over the Dijon sauce with the garlic-Parmesan sweet potatoes alongside. Slice one thigh diagonally to show the filling.');

                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = N'dinner')
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Dinner');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP (1) @RecipeId, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = N'dinner' ORDER BY [RecipeTypeId];
            END;
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        // The household may have edited or planned this recipe.
    }
}
