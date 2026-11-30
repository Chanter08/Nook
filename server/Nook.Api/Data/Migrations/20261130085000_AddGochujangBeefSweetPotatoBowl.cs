using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Nook.Api.Data;

#nullable disable

namespace Nook.Api.Data.Migrations;

[DbContext(typeof(NookDbContext))]
[Migration("20261130085000_AddGochujangBeefSweetPotatoBowl")]
public partial class AddGochujangBeefSweetPotatoBowl : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(
            """
            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER([Name]) = LOWER(N'Gochujang Beef and Sweet Potato Sushi Rice Bowl'))
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [ImageUrl], [CreatedDate], [IsArchived], [Calories], [ProteinGrams], [CarbohydrateGrams], [FatGrams])
                VALUES (N'Gochujang Beef and Sweet Potato Sushi Rice Bowl', N'Korean-inspired sticky beef mince, roasted sweet potatoes, sushi rice and crunchy vegetables. Nutrition estimated per serving using 5% fat beef and dry rice weights.', 10, 30, 2, NULL, SYSUTCDATETIME(), 0, 690, 49, 94, 13);
                DECLARE @RecipeId int = CONVERT(int, SCOPE_IDENTITY());
                DECLARE @Ingredients TABLE ([Name] nvarchar(200) NOT NULL, [Quantity] decimal(18,2) NULL, [Unit] nvarchar(50) NULL, [Notes] nvarchar(max) NULL, [SortOrder] int NOT NULL);
                INSERT INTO @Ingredients ([Name], [Quantity], [Unit], [Notes], [SortOrder])
                VALUES
                    (N'Beef mince', 400, N'g', N'5% fat', 1),
                    (N'Sweet potatoes', 400, N'g', N'Peeled, cubed', 2),
                    (N'Sushi rice', 120, N'g', N'Dry weight', 3),
                    (N'Cucumber', 150, N'g', N'Sliced', 4),
                    (N'Carrot', 100, N'g', N'Julienned', 5),
                    (N'Spring onions', 20, N'g', N'Sliced', 6),
                    (N'Garlic', 10, N'g', N'Minced', 7),
                    (N'Fresh ginger', 5, N'g', N'Grated', 8),
                    (N'Gochujang', 25, N'g', N'Adjust heat to taste', 9),
                    (N'Soy sauce', 25, N'ml', N'', 10),
                    (N'Honey', 10, N'g', N'', 11),
                    (N'Sesame oil', 5, N'ml', N'', 12),
                    (N'Olive oil', 10, N'ml', N'', 13),
                    (N'Rice vinegar', 20, N'ml', N'Divide equally between rice and sauce', 14),
                    (N'Sesame seeds', 5, N'g', N'', 15),
                    (N'Smoked paprika', 2, N'g', N'', 16),
                    (N'Salt', 1, N'g', N'Adjust to taste', 17);
                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));
                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients i
                CROSS APPLY (SELECT TOP(1) x.[IngredientId] FROM [Ingredient] x WHERE LOWER(x.[Name]) = LOWER(i.[Name]) ORDER BY x.[IngredientId]) e;
                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction])
                VALUES
                    (@RecipeId, 1, N'Peel and cut the sweet potatoes into 2 cm cubes. Toss with olive oil, smoked paprika and a pinch of salt. Roast at 200°C fan for 25–30 minutes, turning halfway.'),
                    (@RecipeId, 2, N'Rinse sushi rice thoroughly and cook according to the packet instructions. Fold half the rice vinegar through the cooked rice.'),
                    (@RecipeId, 3, N'Mix gochujang, soy sauce, honey, sesame oil, minced garlic, grated ginger and remaining rice vinegar.'),
                    (@RecipeId, 4, N'Brown beef mince in a non-stick pan over medium-high heat for 6–8 minutes, breaking it apart, until cooked through to 71°C.'),
                    (@RecipeId, 5, N'Pour sauce over the beef and cook for 2–3 minutes until sticky and glossy.'),
                    (@RecipeId, 6, N'Slice cucumber, julienne or grate carrot and chop spring onions.'),
                    (@RecipeId, 7, N'Divide the rice, sweet potatoes, beef and vegetables between two bowls. Finish with spring onions and sesame seeds.');
                IF NOT EXISTS (SELECT 1 FROM [Cuisine] WHERE LOWER([Name]) = LOWER(N'Korean'))
                    INSERT INTO [Cuisine] ([Name]) VALUES (N'Korean');
                INSERT INTO [RecipeCuisine] ([RecipeId], [CuisineId])
                SELECT TOP(1) @RecipeId, [CuisineId] FROM [Cuisine] WHERE LOWER([Name]) = LOWER(N'Korean') ORDER BY [CuisineId];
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
