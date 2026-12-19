using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace Nook.Api.Data.Migrations;

[DbContext(typeof(NookDbContext))]
[Migration("20261219174500_AddCreamySausageAndBriePasta")]
public partial class AddCreamySausageAndBriePasta : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(
            """
            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER(LTRIM(RTRIM([Name]))) = N'creamy sausage and brie pasta')
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [CreatedDate], [IsArchived])
                VALUES (
                    N'Creamy Sausage and Brie Pasta',
                    N'Rigatoni or paccheri with browned sausage, golden onions and a silky Brie, white wine, Dijon and thyme sauce. Maltese sausage is especially good here. Makes three servings or two generous portions. Optional crispy sage, toasted walnuts, mushrooms or dried cranberries.',
                    5, 25, 3, SYSUTCDATETIME(), 0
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
                    (1, N'Pasta', 250, N'g', N'Dry rigatoni or paccheri'),
                    (2, N'Sausage', 300, N'g', N'Maltese or Italian pork sausage; remove casings'),
                    (3, N'Brie', 150, N'g', N'Chopped; remove most of the rind for a smoother sauce'),
                    (4, N'Onion', 1, N'piece', N'Small, finely diced'),
                    (5, N'Garlic', 3, N'clove', N'Minced'),
                    (6, N'Cooking cream', 100, N'ml', N'Fresh cream'),
                    (7, N'Dry white wine', 60, N'ml', NULL),
                    (8, N'Dijon mustard', 1, N'tsp', NULL),
                    (9, N'Dried thyme', 0.5, N'tsp', NULL),
                    (10, N'Parmesan', 20, N'g', N'Finely grated'),
                    (11, N'Butter', 1, N'tbsp', NULL),
                    (12, N'Black pepper', 0.5, N'tsp', N'Freshly cracked, to taste');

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
                    (@RecipeId, 1, N'Cook the pasta in lightly salted boiling water until al dente. Reserve 150 ml of starchy pasta water before draining.'),
                    (@RecipeId, 2, N'Remove the sausage casings. Brown the sausage in a large frying pan over medium-high heat for 6–8 minutes, breaking it into small chunks, until cooked through. Transfer to a plate and leave a little of the rendered fat in the pan.'),
                    (@RecipeId, 3, N'Add the butter and finely diced onion to the same pan. Cook over medium heat for 5 minutes until soft and golden. Add the minced garlic and dried thyme and cook for a further minute.'),
                    (@RecipeId, 4, N'Pour in the white wine, scrape up the browned bits and simmer until reduced by half. Reduce the heat to low.'),
                    (@RecipeId, 5, N'Stir in the cream, Dijon mustard and chopped Brie. Melt the cheese over gentle heat, stirring until smooth. Avoid boiling the sauce.'),
                    (@RecipeId, 6, N'Return the cooked sausage and add the drained pasta. Remove from the heat, stir in the Parmesan and add 100–150 ml reserved pasta water gradually, just enough to create a silky sauce that coats the pasta. Season generously with black pepper and taste before adding salt.'),
                    (@RecipeId, 7, N'Optional finishing touches: fry a few sage leaves in butter until crisp and scatter over the pasta with toasted walnuts. Alternatively, brown 150 g sliced chestnut mushrooms separately and add them with the sausage, or finish with a tablespoon of dried cranberries for a festive contrast.');

                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = N'dinner')
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Dinner');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP (1) @RecipeId, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = N'dinner' ORDER BY [RecipeTypeId];
            END;
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        // Preserve the household recipe and any meal-plan or cooking history.
    }
}
