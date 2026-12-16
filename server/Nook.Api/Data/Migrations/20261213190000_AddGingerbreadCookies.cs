using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace Nook.Api.Data.Migrations;

[DbContext(typeof(NookDbContext))]
[Migration("20261213190000_AddGingerbreadCookies")]
public partial class AddGingerbreadCookies : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(
            """
            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER([Name]) = N'pâtisserie-style gingerbread cookies')
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [CreatedDate], [IsArchived], [Calories], [ProteinGrams], [CarbohydrateGrams], [FatGrams])
                VALUES (
                    N'Pâtisserie-Style Gingerbread Cookies',
                    N'Christmas gingerbread with crisp edges, soft chewy centres, dark caramel notes and orange zest. Includes royal icing. Makes 25–30 cookies; nutrition estimated per cookie assuming 28 and all icing used. Chill for at least 2 hours plus 15 minutes, preferably overnight.',
                    25, 10, 28, SYSUTCDATETIME(), 0, 136, 2, 24, 4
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
                    (1, N'Plain flour', 350, N'g', NULL),
                    (2, N'Unsalted butter', 125, N'g', N'Softened'),
                    (3, N'Dark brown sugar', 120, N'g', NULL),
                    (4, N'Molasses', 100, N'g', N'Or black treacle'),
                    (5, N'Egg', 1, N'each', N'Large'),
                    (6, N'Bicarbonate of soda', 0.5, N'tsp', NULL),
                    (7, N'Ground ginger', 3, N'tsp', NULL),
                    (8, N'Ground cinnamon', 2, N'tsp', NULL),
                    (9, N'Ground nutmeg', 0.5, N'tsp', NULL),
                    (10, N'Ground cloves', 0.25, N'tsp', NULL),
                    (11, N'Ground allspice', 0.25, N'tsp', NULL),
                    (12, N'Salt', 0.5, N'tsp', N'Fine'),
                    (13, N'Vanilla extract', 1, N'tsp', NULL),
                    (14, N'Orange', 0.5, N'each', N'Zest only'),
                    (15, N'Icing sugar', 200, N'g', N'Royal icing; sifted'),
                    (16, N'Pasteurised egg white', 30, N'g', N'Royal icing'),
                    (17, N'Lemon juice', 0.5, N'tsp', N'Royal icing');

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
                    (@RecipeId, 1, N'Beat the softened butter and dark brown sugar for 2–3 minutes until creamy, without whipping in too much air.'),
                    (@RecipeId, 2, N'Mix in the molasses or black treacle, egg, vanilla and finely grated orange zest until combined.'),
                    (@RecipeId, 3, N'Whisk together the flour, bicarbonate of soda, ginger, cinnamon, nutmeg, cloves, allspice and salt. Gradually mix into the wet ingredients, stopping as soon as a dough forms.'),
                    (@RecipeId, 4, N'Roll between two sheets of parchment paper to 6 mm thick. Refrigerate flat for at least 2 hours, preferably overnight, to develop the flavour. Avoid adding extra flour.'),
                    (@RecipeId, 5, N'Cut into shapes and transfer to a lined baking tray with space between cookies. Reroll scraps and chill the cut cookies for another 15 minutes. Preheat the oven to 175°C conventional (top and bottom heat, no fan).'),
                    (@RecipeId, 6, N'Bake for 8–10 minutes, ideally 9 minutes for 6 mm cookies, until the edges are set and the centres are still slightly soft. For softer cookies, roll 7 mm thick and bake 8–9 minutes; for crunchy cookies, roll 4 mm thick and bake 11–13 minutes, checking early to prevent burning.'),
                    (@RecipeId, 7, N'Cool on the tray for 5 minutes, then transfer to a wire rack and cool completely.'),
                    (@RecipeId, 8, N'For royal icing, beat the sifted icing sugar, pasteurised egg white and lemon juice until smooth and thick. Add water a few drops at a time if needed to reach piping consistency. Decorate the cooled cookies and let the icing dry completely.'),
                    (@RecipeId, 9, N'Store in an airtight container once the icing has dried. The flavour improves overnight. Makes approximately 25–30 cookies.');

                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = N'dessert')
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Dessert');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP (1) @RecipeId, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = N'dessert' ORDER BY [RecipeTypeId];
            END;
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        // The household may have edited or planned this recipe.
    }
}
