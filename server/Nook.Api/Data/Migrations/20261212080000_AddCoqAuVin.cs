using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace Nook.Api.Data.Migrations;

[DbContext(typeof(NookDbContext))]
[Migration("20261212080000_AddCoqAuVin")]
public partial class AddCoqAuVin : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(
            """
            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER([Name]) = N'coq au vin')
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [ImageUrl], [CreatedDate], [IsArchived])
                VALUES (
                    N'Coq au Vin',
                    N'Chicken thighs braised in red wine with bacon, mushrooms and sweet shallots. Serve over buttery mash. Adapted from Daniel Gritzer at Serious Eats (https://www.seriouseats.com/coq-au-vin-chicken-red-wine-braise-recipe). Photo by stevendepolo, CC BY 2.0 (https://creativecommons.org/licenses/by/2.0/).',
                    25, 105, 4, N'https://upload.wikimedia.org/wikipedia/commons/3/30/Coq_au_vin_rouge.jpg', SYSUTCDATETIME(), 0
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
                    (1, N'Chicken thighs', 1200, N'g', N'Bone-in, skin-on weight. Allow one large or two small thighs per person.'),
                    (2, N'Dry red wine', 375, N'ml', N'Pinot Noir or another dry, lightly oaked red'),
                    (3, N'Bacon', 100, N'g', N'Thick-cut, diced. Pancetta works too.'),
                    (4, N'Mushrooms', 250, N'g', N'Chestnut or button, quartered'),
                    (5, N'Shallots', 180, N'g', N'Peeled and halved lengthways. Peeled pearl onions also work.'),
                    (6, N'Carrots', 160, N'g', N'Cut into 1 cm slices'),
                    (7, N'Garlic', 3, N'cloves', N'Lightly crushed'),
                    (8, N'Thyme', 3, N'sprigs', N'Fresh'),
                    (9, N'Bay leaf', 1, N'each', NULL),
                    (10, N'Chicken stock', 300, N'ml', N'Low-salt. A stock that sets when cold gives the sauce more body.'),
                    (11, N'Butter', 20, N'g', N'Unsalted, cold and diced'),
                    (12, N'Parsley', 6, N'g', N'Chopped'),
                    (13, N'Salt', NULL, NULL, N'To taste'),
                    (14, N'Black pepper', NULL, NULL, N'To taste');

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
                    (@RecipeId, 1, N'Put the thighs and wine in a snug container, cover and refrigerate for 25 minutes. Turn once while you chop the vegetables. Heat the oven to 180°C conventional or 160°C fan.'),
                    (@RecipeId, 2, N'Start the bacon in a cold, wide ovenproof casserole. Fry over medium heat for 6–8 minutes until browned. Lift the bacon onto a plate, leaving the fat in the pot.'),
                    (@RecipeId, 3, N'Lift the thighs from the wine and reserve the wine. Pat the skin dry and season the chicken lightly. Sear skin-side down over medium-high heat for 6–8 minutes until it releases easily. Brown the other side for 2 minutes. Work in batches, then set the thighs aside.'),
                    (@RecipeId, 4, N'Leave about a tablespoon of fat in the casserole. Add the mushrooms and fry for 8–10 minutes until the liquid evaporates and the edges brown. Soften the shallots and carrots in the same pot for 5 minutes, then stir in the garlic for 30 seconds.'),
                    (@RecipeId, 5, N'Pour in the reserved wine, scrape the brown bits from the base and bring to a rolling boil. Add the stock, bacon, thyme and bay. Once simmering, nestle the thighs in a single layer, skin above the liquid. Braise uncovered for 40–50 minutes until tender and at least 75°C at the thickest point clear of the bone.'),
                    (@RecipeId, 6, N'Transfer the chicken to a warm platter and discard the thyme stems and bay leaf. Skim excess fat. Boil the sauce on the hob for 8–15 minutes, checking until it coats the back of a spoon. Take off the heat, swirl in the cold butter and taste for salt and pepper.'),
                    (@RecipeId, 7, N'Spoon the mushrooms, shallots and wine sauce around the thighs. Scatter the parsley over the top and serve with mash or crusty bread.');

                IF NOT EXISTS (SELECT 1 FROM [Cuisine] WHERE LOWER([Name]) = N'french')
                    INSERT INTO [Cuisine] ([Name]) VALUES (N'French');
                INSERT INTO [RecipeCuisine] ([RecipeId], [CuisineId])
                SELECT TOP (1) @RecipeId, [CuisineId] FROM [Cuisine] WHERE LOWER([Name]) = N'french' ORDER BY [CuisineId];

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
