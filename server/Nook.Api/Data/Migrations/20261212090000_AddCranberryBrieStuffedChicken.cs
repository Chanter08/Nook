using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace Nook.Api.Data.Migrations;

[DbContext(typeof(NookDbContext))]
[Migration("20261212090000_AddCranberryBrieStuffedChicken")]
public partial class AddCranberryBrieStuffedChicken : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(
            """
            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER([Name]) = N'cranberry and brie stuffed chicken breasts')
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [CreatedDate], [IsArchived], [Calories], [ProteinGrams], [CarbohydrateGrams], [FatGrams])
                VALUES (
                    N'Cranberry and Brie Stuffed Chicken Breasts',
                    N'Chicken breasts filled with cold Brie and tart cranberry sauce, then breaded all over in toasted thyme panko. Serve with mash and green beans. Estimated nutrition per serving includes the full coating.',
                    20, 35, 2, SYSUTCDATETIME(), 0, 595, 63, 33, 22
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
                    (1, N'Chicken breast', 440, N'g', N'Two evenly sized boneless, skinless breasts, about 220 g each'),
                    (2, N'Brie', 60, N'g', N'Chilled, cut into four short batons. The rind can stay on.'),
                    (3, N'Cranberry sauce', 30, N'g', N'Thick whole-berry sauce, chilled'),
                    (4, N'Panko breadcrumbs', 50, N'g', NULL),
                    (5, N'Olive oil', 10, N'ml', N'For toasting the crumbs'),
                    (6, N'Dried thyme', 1, N'g', N'Rub between your fingers'),
                    (7, N'Plain flour', 20, N'g', N'For dredging'),
                    (8, N'Egg', 1, N'each', N'Beaten'),
                    (9, N'Dijon mustard', 5, N'g', N'For the egg wash'),
                    (10, N'Salt', 2, N'g', N'Fine salt'),
                    (11, N'Black pepper', 0.5, N'g', N'Ground');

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
                    (@RecipeId, 1, N'Heat the oven to 200°C conventional or 180°C fan. Set an ovenproof wire rack over a rimmed baking tray. Toss the panko with the olive oil in a frying pan over medium heat for 3–4 minutes, stirring until pale gold. Tip onto a plate, stir in the thyme and let cool.'),
                    (@RecipeId, 2, N'Pat the chicken dry. Lay each breast flat and cut a small horizontal opening in its thick side. Widen it inside with the tip of the knife, keeping a 1 cm wall of meat around the far side and ends.'),
                    (@RecipeId, 3, N'Spread half the cold cranberry sauce deep inside each pocket. Tuck two Brie batons into each and leave the opening clear. Press the edges together and pin each seam closed with a wooden cocktail stick. Season both sides with salt and pepper.'),
                    (@RecipeId, 4, N'Put the flour on a plate and beat the egg with the Dijon in a shallow bowl. Holding the seam closed, dust each breast all over with flour and shake off the excess. Dip in the egg, then press into the thyme panko on every side, including the edges. Set the coated chicken on the rack.'),
                    (@RecipeId, 5, N'Bake for 25–35 minutes, checking from 25 minutes. Probe the thickest part of the meat and the centre of the filling separately. Both should reach 74°C. If the crust is already golden, lay foil loosely over the top for the remaining time.'),
                    (@RecipeId, 6, N'Rest on the rack for 5 minutes so the underside stays crisp and the Brie settles. Remove the cocktail sticks, slice across the pocket and serve.');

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
