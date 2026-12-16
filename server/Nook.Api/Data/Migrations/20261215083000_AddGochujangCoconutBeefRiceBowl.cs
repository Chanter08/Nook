using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace Nook.Api.Data.Migrations;

[DbContext(typeof(NookDbContext))]
[Migration("20261215083000_AddGochujangCoconutBeefRiceBowl")]
public partial class AddGochujangCoconutBeefRiceBowl : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(
            """
            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER([Name]) = N'gochujang coconut beef rice bowl')
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [CreatedDate], [IsArchived], [Calories], [ProteinGrams], [CarbohydrateGrams], [FatGrams])
                VALUES (
                    N'Gochujang Coconut Beef Rice Bowl',
                    N'Hearty Korean-inspired rice bowl with sticky ginger-garlic minced beef, creamy gochujang coconut broth, pak choi, carrots and golden mushrooms. No tofu or cucumber. Nutrition is estimated per portion using 10% fat beef and full-fat coconut milk, excluding optional toppings.',
                    10, 20, 2, SYSUTCDATETIME(), 0, 1040, 50, 94, 51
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
                    (1, N'Gochujang', 2, N'tbsp', N'Broth; use 1½ tbsp for milder heat'),
                    (2, N'Beef stock', 250, N'ml', N'Broth'),
                    (3, N'Coconut milk', 200, N'ml', N'Full-fat; broth'),
                    (4, N'Garlic', 6, N'cloves', N'3 for broth, 3 for beef; minced'),
                    (5, N'Fresh ginger', 4, N'tsp', N'1 tsp for broth, 3 tsp for beef; grated'),
                    (6, N'Soy sauce', 2.5, N'tbsp', N'1 tbsp broth, 1½ tbsp beef'),
                    (7, N'Honey', 4, N'tsp', N'1 tsp broth, 3 tsp beef'),
                    (8, N'Sesame oil', 2, N'tsp', N'1 tsp each for broth and beef'),
                    (9, N'Lime', 0.5, N'each', N'Juice'),
                    (10, N'Minced beef', 400, N'g', N'Prefer 10% fat'),
                    (11, N'Rice vinegar', 1, N'tsp', N'Beef glaze'),
                    (12, N'Black pepper', 0.5, N'tsp', NULL),
                    (13, N'Cooking oil', 1, N'tbsp', N'For beef; reserve a little for vegetables or use a nonstick pan'),
                    (14, N'Jasmine rice', 160, N'g', N'Uncooked'),
                    (15, N'Pak choi', 2, N'each', N'Small'),
                    (16, N'Carrot', 1, N'each', N'Julienned'),
                    (17, N'Chestnut mushrooms', 150, N'g', N'Sliced; oyster mushrooms also work'),
                    (18, N'Spring onions', 2, N'each', N'Sliced'),
                    (19, N'Sesame seeds', 1, N'tbsp', N'Toasted');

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
                    (@RecipeId, 1, N'Cook the jasmine rice according to the packet instructions.'),
                    (@RecipeId, 2, N'Heat 1 tsp sesame oil in a saucepan. Gently sauté 3 minced garlic cloves and 1 tsp grated ginger until fragrant. Stir in the gochujang and fry for 1 minute.'),
                    (@RecipeId, 3, N'Add beef stock, coconut milk, 1 tbsp soy sauce and 1 tsp honey. Simmer gently for 10–12 minutes until slightly creamy and reduced. Finish with the lime juice. Add a little water if it reduces too far.'),
                    (@RecipeId, 4, N'Heat a frying pan over medium-high heat with most of the cooking oil. Add the minced beef in an even layer and let it develop a deep brown crust before breaking it apart. Cook through, then add the remaining garlic and ginger.'),
                    (@RecipeId, 5, N'Stir in the remaining 1½ tbsp soy sauce, 1 tbsp honey, rice vinegar, remaining sesame oil and black pepper. Toss until sticky and caramelised.'),
                    (@RecipeId, 6, N'In a separate pan, fry the sliced mushrooms until golden using the reserved oil or a nonstick pan. Add the julienned carrot and pak choi and stir-fry for 2–3 minutes until tender-crisp.'),
                    (@RecipeId, 7, N'Divide the rice between two deep bowls. Pour the creamy broth around the rice and top with the caramelised beef and vegetables. Garnish with spring onions and toasted sesame seeds.'),
                    (@RecipeId, 8, N'Optional: add a seven-minute soft-boiled egg to each bowl, crispy fried shallots, fresh coriander or a drizzle of chilli oil. For an even crispier mushroom topping, use oyster mushrooms and fry separately. No tofu or cucumber needed.');

                IF NOT EXISTS (SELECT 1 FROM [Cuisine] WHERE LOWER([Name]) = N'korean')
                    INSERT INTO [Cuisine] ([Name]) VALUES (N'Korean');
                INSERT INTO [RecipeCuisine] ([RecipeId], [CuisineId])
                SELECT TOP (1) @RecipeId, [CuisineId] FROM [Cuisine] WHERE LOWER([Name]) = N'korean' ORDER BY [CuisineId];

                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = N'dinner')
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Dinner');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP (1) @RecipeId, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = N'dinner' ORDER BY [RecipeTypeId];
            END;
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        // Preserve household edits and meal planner references.
    }
}
