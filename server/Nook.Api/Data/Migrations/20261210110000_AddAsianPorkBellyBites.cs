using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Nook.Api.Data;

#nullable disable

namespace Nook.Api.Data.Migrations;

[DbContext(typeof(NookDbContext))]
[Migration("20261210110000_AddAsianPorkBellyBites")]
public partial class AddAsianPorkBellyBites : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(
            """
            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER([Name]) = LOWER(N'Korean Gochujang Pork Belly Bites'))
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [ImageUrl], [CreatedDate], [IsArchived], [Calories], [ProteinGrams], [CarbohydrateGrams], [FatGrams])
                VALUES (N'Korean Gochujang Pork Belly Bites', N'Sweet, savoury and spicy Korean-inspired glazed pork belly bites. Serve with sushi rice, edamame and pickled cucumber. Makes three portions with sides; rice and sides are not included. Air fryer 25–35 minutes; oven 50–65 minutes. Nutrition not estimated because rendered fat varies substantially.', 10, 35, 3, NULL, SYSUTCDATETIME(), 0, NULL, NULL, NULL, NULL);
                DECLARE @RecipeId1 int = CONVERT(int, SCOPE_IDENTITY());
                DECLARE @Ingredients1 TABLE ([Name] nvarchar(200) NOT NULL, [Quantity] decimal(18,2) NULL, [Unit] nvarchar(50) NULL, [Notes] nvarchar(max) NULL, [SortOrder] int NOT NULL);
                INSERT INTO @Ingredients1 ([Name], [Quantity], [Unit], [Notes], [SortOrder])
                VALUES
                    (N'Pork belly', 500, N'g', N'Skinless, cut into 2–3 cm cubes', 1),
                    (N'Cornflour', 8, N'g', N'Approximately 1 tbsp', 2),
                    (N'Salt', NULL, NULL, N'Lightly, to taste; glaze is salty', 3),
                    (N'Black pepper', NULL, NULL, N'To taste', 4),
                    (N'Gochujang', 22.5, N'ml', N'1½ tbsp; adjust to your heat preference', 5),
                    (N'Light soy sauce', 30, N'ml', N'', 6),
                    (N'Honey', 22.5, N'ml', N'1½ tbsp', 7),
                    (N'Rice vinegar', 15, N'ml', N'', 8),
                    (N'Sesame oil', 5, N'ml', N'Toasted', 9),
                    (N'Garlic', 3, N'each', N'Cloves, minced', 10),
                    (N'Ginger', 5, N'ml', N'Fresh, grated; approximately 1 tsp', 11),
                    (N'Sesame seeds', 5, N'g', N'Optional garnish', 12),
                    (N'Spring onions', 1, N'each', N'Optional garnish, thinly sliced', 13);
                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients1 i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));
                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId1, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients1 i
                CROSS APPLY (SELECT TOP(1) x.[IngredientId] FROM [Ingredient] x WHERE LOWER(x.[Name]) = LOWER(i.[Name]) ORDER BY x.[IngredientId]) e;
                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction])
                VALUES
                    (@RecipeId1, 1, N'Pat the pork belly dry, cut into 2–3 cm cubes and season lightly with salt and pepper. Toss with cornflour to coat evenly.'),
                    (@RecipeId1, 2, N'Air fryer: arrange in a single layer (cook in batches if necessary). Cook at 180°C for 20–30 minutes, shaking or turning halfway through, then at 200°C for about 5 minutes until browned and crisp. Alternatively, roast on a wire rack over a rimmed tray at 180°C fan for 40–50 minutes, then at 210°C fan for 10–15 minutes. Drain rendered fat safely as needed. Cook until tender and at least 63°C internally with a 3-minute rest; add time if necessary.'),
                    (@RecipeId1, 3, N'Whisk gochujang, light soy sauce, honey, rice vinegar, sesame oil, garlic and ginger together. Simmer gently for 2–4 minutes, adding a splash of water if needed; avoid scorching.'),
                    (@RecipeId1, 4, N'Drain the cooked pork on a rack or paper towels. Toss in the warm glaze just before serving until evenly coated and sticky. Garnish with sesame seeds and sliced spring onions if desired.'),
                    (@RecipeId1, 5, N'Serve immediately for the crispest texture. Suggested accompaniment: sushi rice, edamame and pickled cucumber.');
                IF NOT EXISTS (SELECT 1 FROM [Cuisine] WHERE LOWER([Name]) = LOWER(N'Korean'))
                    INSERT INTO [Cuisine] ([Name]) VALUES (N'Korean');
                INSERT INTO [RecipeCuisine] ([RecipeId], [CuisineId])
                SELECT TOP(1) @RecipeId1, [CuisineId] FROM [Cuisine] WHERE LOWER([Name]) = LOWER(N'Korean') ORDER BY [CuisineId];
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Dinner'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Dinner');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP(1) @RecipeId1, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Dinner') ORDER BY [RecipeTypeId];
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Lunch'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Lunch');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP(1) @RecipeId1, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Lunch') ORDER BY [RecipeTypeId];
            END;

            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER([Name]) = LOWER(N'Chinese Char Siu Pork Belly Bites'))
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [ImageUrl], [CreatedDate], [IsArchived], [Calories], [ProteinGrams], [CarbohydrateGrams], [FatGrams])
                VALUES (N'Chinese Char Siu Pork Belly Bites', N'Chinese barbecue-inspired bites with a dark, sweet five-spice glaze. Serve with egg fried rice or stir-fried noodles. Makes three portions with sides; sides are not included. Air fryer 25–35 minutes; oven 50–65 minutes. Nutrition not estimated because rendered fat varies substantially.', 10, 35, 3, NULL, SYSUTCDATETIME(), 0, NULL, NULL, NULL, NULL);
                DECLARE @RecipeId2 int = CONVERT(int, SCOPE_IDENTITY());
                DECLARE @Ingredients2 TABLE ([Name] nvarchar(200) NOT NULL, [Quantity] decimal(18,2) NULL, [Unit] nvarchar(50) NULL, [Notes] nvarchar(max) NULL, [SortOrder] int NOT NULL);
                INSERT INTO @Ingredients2 ([Name], [Quantity], [Unit], [Notes], [SortOrder])
                VALUES
                    (N'Pork belly', 500, N'g', N'Skinless, cut into 2–3 cm cubes', 1),
                    (N'Cornflour', 8, N'g', N'Approximately 1 tbsp', 2),
                    (N'Salt', NULL, NULL, N'Lightly, to taste; glaze is salty', 3),
                    (N'Black pepper', NULL, NULL, N'To taste', 4),
                    (N'Hoisin sauce', 30, N'ml', N'', 5),
                    (N'Light soy sauce', 15, N'ml', N'', 6),
                    (N'Dark soy sauce', 15, N'ml', N'', 7),
                    (N'Honey', 30, N'ml', N'', 8),
                    (N'Brown sugar', 12, N'g', N'Approximately 1 tbsp', 9),
                    (N'Chinese five-spice', 2.5, N'ml', N'½ tsp', 10),
                    (N'Garlic', 2, N'each', N'Cloves, minced', 11),
                    (N'Sesame seeds', 5, N'g', N'Optional garnish', 12),
                    (N'Spring onions', 1, N'each', N'Optional garnish, thinly sliced', 13);
                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients2 i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));
                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId2, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients2 i
                CROSS APPLY (SELECT TOP(1) x.[IngredientId] FROM [Ingredient] x WHERE LOWER(x.[Name]) = LOWER(i.[Name]) ORDER BY x.[IngredientId]) e;
                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction])
                VALUES
                    (@RecipeId2, 1, N'Pat the pork belly dry, cut into 2–3 cm cubes and season lightly with salt and pepper. Toss with cornflour to coat evenly.'),
                    (@RecipeId2, 2, N'Air fryer: arrange in a single layer (cook in batches if necessary). Cook at 180°C for 20–30 minutes, shaking or turning halfway through, then at 200°C for about 5 minutes until browned and crisp. Alternatively, roast on a wire rack over a rimmed tray at 180°C fan for 40–50 minutes, then at 210°C fan for 10–15 minutes. Drain rendered fat safely as needed. Cook until tender and at least 63°C internally with a 3-minute rest; add time if necessary.'),
                    (@RecipeId2, 3, N'Combine hoisin, both soy sauces, honey, brown sugar, five-spice and garlic in a small pan. Simmer gently for 2–4 minutes until glossy, stirring to dissolve the sugar.'),
                    (@RecipeId2, 4, N'Drain the cooked pork on a rack or paper towels. Toss in the warm glaze just before serving until evenly coated and sticky. Garnish with sesame seeds and sliced spring onions if desired.'),
                    (@RecipeId2, 5, N'Serve immediately for the crispest texture. Suggested accompaniment: egg fried rice or stir-fried noodles.');
                IF NOT EXISTS (SELECT 1 FROM [Cuisine] WHERE LOWER([Name]) = LOWER(N'Chinese'))
                    INSERT INTO [Cuisine] ([Name]) VALUES (N'Chinese');
                INSERT INTO [RecipeCuisine] ([RecipeId], [CuisineId])
                SELECT TOP(1) @RecipeId2, [CuisineId] FROM [Cuisine] WHERE LOWER([Name]) = LOWER(N'Chinese') ORDER BY [CuisineId];
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Dinner'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Dinner');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP(1) @RecipeId2, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Dinner') ORDER BY [RecipeTypeId];
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Lunch'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Lunch');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP(1) @RecipeId2, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Lunch') ORDER BY [RecipeTypeId];
            END;

            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER([Name]) = LOWER(N'Japanese Miso-Maple Pork Belly Bites'))
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [ImageUrl], [CreatedDate], [IsArchived], [Calories], [ProteinGrams], [CarbohydrateGrams], [FatGrams])
                VALUES (N'Japanese Miso-Maple Pork Belly Bites', N'Japanese-inspired crispy pork belly with a sweet, savoury white miso and maple glaze. Serve with udon noodles or a Japanese rice bowl. Makes three portions with sides; sides are not included. Air fryer 25–35 minutes; oven 50–65 minutes. Nutrition not estimated because rendered fat varies substantially.', 10, 35, 3, NULL, SYSUTCDATETIME(), 0, NULL, NULL, NULL, NULL);
                DECLARE @RecipeId3 int = CONVERT(int, SCOPE_IDENTITY());
                DECLARE @Ingredients3 TABLE ([Name] nvarchar(200) NOT NULL, [Quantity] decimal(18,2) NULL, [Unit] nvarchar(50) NULL, [Notes] nvarchar(max) NULL, [SortOrder] int NOT NULL);
                INSERT INTO @Ingredients3 ([Name], [Quantity], [Unit], [Notes], [SortOrder])
                VALUES
                    (N'Pork belly', 500, N'g', N'Skinless, cut into 2–3 cm cubes', 1),
                    (N'Cornflour', 8, N'g', N'Approximately 1 tbsp', 2),
                    (N'Salt', NULL, NULL, N'Lightly, to taste; glaze is salty', 3),
                    (N'Black pepper', NULL, NULL, N'To taste', 4),
                    (N'White miso paste', 22.5, N'ml', N'1½ tbsp', 5),
                    (N'Maple syrup', 30, N'ml', N'', 6),
                    (N'Light soy sauce', 15, N'ml', N'', 7),
                    (N'Mirin', 15, N'ml', N'', 8),
                    (N'Rice vinegar', 5, N'ml', N'', 9),
                    (N'Ginger', 5, N'ml', N'Fresh, grated; approximately 1 tsp', 10),
                    (N'Sesame seeds', 5, N'g', N'Optional garnish', 11),
                    (N'Spring onions', 1, N'each', N'Optional garnish, thinly sliced', 12);
                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients3 i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));
                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId3, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients3 i
                CROSS APPLY (SELECT TOP(1) x.[IngredientId] FROM [Ingredient] x WHERE LOWER(x.[Name]) = LOWER(i.[Name]) ORDER BY x.[IngredientId]) e;
                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction])
                VALUES
                    (@RecipeId3, 1, N'Pat the pork belly dry, cut into 2–3 cm cubes and season lightly with salt and pepper. Toss with cornflour to coat evenly.'),
                    (@RecipeId3, 2, N'Air fryer: arrange in a single layer (cook in batches if necessary). Cook at 180°C for 20–30 minutes, shaking or turning halfway through, then at 200°C for about 5 minutes until browned and crisp. Alternatively, roast on a wire rack over a rimmed tray at 180°C fan for 40–50 minutes, then at 210°C fan for 10–15 minutes. Drain rendered fat safely as needed. Cook until tender and at least 63°C internally with a 3-minute rest; add time if necessary.'),
                    (@RecipeId3, 3, N'Whisk white miso, maple syrup, soy sauce, mirin, rice vinegar and ginger until smooth. Simmer gently for 2–4 minutes, stirring frequently; do not let the miso glaze burn.'),
                    (@RecipeId3, 4, N'Drain the cooked pork on a rack or paper towels. Toss in the warm glaze just before serving until evenly coated and sticky. Garnish with sesame seeds and sliced spring onions if desired.'),
                    (@RecipeId3, 5, N'Serve immediately for the crispest texture. Suggested accompaniment: udon noodles or a Japanese rice bowl.');
                IF NOT EXISTS (SELECT 1 FROM [Cuisine] WHERE LOWER([Name]) = LOWER(N'Japanese'))
                    INSERT INTO [Cuisine] ([Name]) VALUES (N'Japanese');
                INSERT INTO [RecipeCuisine] ([RecipeId], [CuisineId])
                SELECT TOP(1) @RecipeId3, [CuisineId] FROM [Cuisine] WHERE LOWER([Name]) = LOWER(N'Japanese') ORDER BY [CuisineId];
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Dinner'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Dinner');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP(1) @RecipeId3, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Dinner') ORDER BY [RecipeTypeId];
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Lunch'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Lunch');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP(1) @RecipeId3, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Lunch') ORDER BY [RecipeTypeId];
            END;

            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER([Name]) = LOWER(N'Thai Sweet Chilli and Lime Pork Belly Bites'))
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [ImageUrl], [CreatedDate], [IsArchived], [Calories], [ProteinGrams], [CarbohydrateGrams], [FatGrams])
                VALUES (N'Thai Sweet Chilli and Lime Pork Belly Bites', N'Thai-inspired crispy pork belly bites coated in a tangy sweet chilli and lime glaze. Serve with coconut rice or an Asian-style salad. Makes three portions with sides; sides are not included. Air fryer 25–35 minutes; oven 50–65 minutes. Nutrition not estimated because rendered fat varies substantially.', 10, 35, 3, NULL, SYSUTCDATETIME(), 0, NULL, NULL, NULL, NULL);
                DECLARE @RecipeId4 int = CONVERT(int, SCOPE_IDENTITY());
                DECLARE @Ingredients4 TABLE ([Name] nvarchar(200) NOT NULL, [Quantity] decimal(18,2) NULL, [Unit] nvarchar(50) NULL, [Notes] nvarchar(max) NULL, [SortOrder] int NOT NULL);
                INSERT INTO @Ingredients4 ([Name], [Quantity], [Unit], [Notes], [SortOrder])
                VALUES
                    (N'Pork belly', 500, N'g', N'Skinless, cut into 2–3 cm cubes', 1),
                    (N'Cornflour', 8, N'g', N'Approximately 1 tbsp', 2),
                    (N'Salt', NULL, NULL, N'Lightly, to taste; glaze is salty', 3),
                    (N'Black pepper', NULL, NULL, N'To taste', 4),
                    (N'Sweet chilli sauce', 45, N'ml', N'', 5),
                    (N'Fish sauce', 15, N'ml', N'', 6),
                    (N'Honey', 15, N'ml', N'', 7),
                    (N'Lime', 1, N'each', N'Juice; add off the heat', 8),
                    (N'Garlic', 2, N'each', N'Cloves, minced', 9),
                    (N'Chilli flakes', 2.5, N'ml', N'½ tsp; optional or adjust to taste', 10),
                    (N'Sesame seeds', 5, N'g', N'Optional garnish', 11),
                    (N'Spring onions', 1, N'each', N'Optional garnish, thinly sliced', 12);
                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients4 i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));
                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId4, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients4 i
                CROSS APPLY (SELECT TOP(1) x.[IngredientId] FROM [Ingredient] x WHERE LOWER(x.[Name]) = LOWER(i.[Name]) ORDER BY x.[IngredientId]) e;
                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction])
                VALUES
                    (@RecipeId4, 1, N'Pat the pork belly dry, cut into 2–3 cm cubes and season lightly with salt and pepper. Toss with cornflour to coat evenly.'),
                    (@RecipeId4, 2, N'Air fryer: arrange in a single layer (cook in batches if necessary). Cook at 180°C for 20–30 minutes, shaking or turning halfway through, then at 200°C for about 5 minutes until browned and crisp. Alternatively, roast on a wire rack over a rimmed tray at 180°C fan for 40–50 minutes, then at 210°C fan for 10–15 minutes. Drain rendered fat safely as needed. Cook until tender and at least 63°C internally with a 3-minute rest; add time if necessary.'),
                    (@RecipeId4, 3, N'Combine sweet chilli sauce, fish sauce, honey, garlic and chilli flakes in a pan. Simmer for 2–4 minutes until glossy, then take off the heat and stir in the lime juice.'),
                    (@RecipeId4, 4, N'Drain the cooked pork on a rack or paper towels. Toss in the warm glaze just before serving until evenly coated and sticky. Garnish with sesame seeds and sliced spring onions if desired.'),
                    (@RecipeId4, 5, N'Serve immediately for the crispest texture. Suggested accompaniment: coconut rice or an Asian-style salad.');
                IF NOT EXISTS (SELECT 1 FROM [Cuisine] WHERE LOWER([Name]) = LOWER(N'Thai'))
                    INSERT INTO [Cuisine] ([Name]) VALUES (N'Thai');
                INSERT INTO [RecipeCuisine] ([RecipeId], [CuisineId])
                SELECT TOP(1) @RecipeId4, [CuisineId] FROM [Cuisine] WHERE LOWER([Name]) = LOWER(N'Thai') ORDER BY [CuisineId];
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Dinner'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Dinner');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP(1) @RecipeId4, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Dinner') ORDER BY [RecipeTypeId];
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Lunch'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Lunch');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP(1) @RecipeId4, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Lunch') ORDER BY [RecipeTypeId];
            END;
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        // Preserve user recipes and meal-plan links.
    }
}
