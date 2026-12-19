using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace Nook.Api.Data.Migrations;

[DbContext(typeof(NookDbContext))]
[Migration("20261219090000_AddMoreFestiveCanapes")]
public partial class AddMoreFestiveCanapes : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        // Idempotent inserts by recipe name; existing household recipes are not changed.
        migrationBuilder.Sql(
            """
            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER(LTRIM(RTRIM([Name]))) = LOWER(N'Gruyère and Truffle Gougères'))
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [CreatedDate], [IsArchived])
                VALUES (N'Gruyère and Truffle Gougères', N'Airy French savoury choux puffs with Gruyère and a delicate truffle cheese filling. Makes about 24 small gougères (3 per serving).', 30, 28, 8, SYSUTCDATETIME(), 0);
                DECLARE @RecipeId1 int = CONVERT(int, SCOPE_IDENTITY());
                DECLARE @Ingredients1 TABLE ([SortOrder] int PRIMARY KEY, [Name] nvarchar(150), [Quantity] decimal(18,2), [Unit] nvarchar(50), [Notes] nvarchar(250));
                INSERT INTO @Ingredients1 ([SortOrder], [Name], [Quantity], [Unit], [Notes]) VALUES
                    (1, N'Water', 100, N'ml', NULL),
                    (2, N'Whole milk', 100, N'ml', NULL),
                    (3, N'Unsalted butter', 80, N'g', NULL),
                    (4, N'Plain flour', 125, N'g', NULL),
                    (5, N'Egg', 4, N'each', N'Large; beat and add gradually to achieve the correct consistency'),
                    (6, N'Gruyère', 120, N'g', N'Finely grated; reserve 20 g for topping'),
                    (7, N'Salt', 0.5, N'tsp', NULL),
                    (8, N'Black pepper', 0.25, N'tsp', NULL),
                    (9, N'Ground nutmeg', 0.25, N'tsp', NULL),
                    (10, N'Cream cheese', 150, N'g', N'Room temperature'),
                    (11, N'Double cream', 50, N'ml', N'For filling'),
                    (12, N'Truffle oil', 0.5, N'tsp', N'Add gradually to taste'),
                    (13, N'Chives', 1, N'tbsp', N'Finely chopped');
                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients1 i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));
                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId1, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients1 i
                CROSS APPLY (SELECT TOP (1) [IngredientId] FROM [Ingredient] WHERE LOWER([Name]) = LOWER(i.[Name]) ORDER BY [IngredientId]) e;
                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction]) VALUES
                    (@RecipeId1, 1, N'Heat the oven to 200°C conventional or 180°C fan. Line two baking trays with parchment. Bring water, milk, butter and salt just to the boil in a saucepan.'),
                    (@RecipeId1, 2, N'Add flour all at once and stir vigorously over low heat for 1–2 minutes until the dough forms a ball and a thin film coats the pan. Transfer to a mixing bowl and cool for 5 minutes.'),
                    (@RecipeId1, 3, N'Beat in eggs a little at a time until the paste is smooth and drops from the spatula in a glossy V; you may not need all four eggs. Fold in 100 g Gruyère, pepper and nutmeg.'),
                    (@RecipeId1, 4, N'Pipe or spoon 24 small mounds, well spaced. Sprinkle with remaining Gruyère and bake 22–28 minutes until deeply golden and crisp; do not open the oven early. Pierce the base of each puff and cool on a rack.'),
                    (@RecipeId1, 5, N'Whisk cream cheese and cream to a smooth pipeable consistency. Add truffle oil gradually and stir in chives. Pipe a little into each cooled puff just before serving; refrigerate filled puffs if preparing ahead.');
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Appetiser');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP (1) @RecipeId1, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser') ORDER BY [RecipeTypeId];
            END;

            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER(LTRIM(RTRIM([Name]))) = LOWER(N'Crispy Wonton Cups with Whipped Feta and Honey-Caramelised Figs'))
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [CreatedDate], [IsArchived])
                VALUES (N'Crispy Wonton Cups with Whipped Feta and Honey-Caramelised Figs', N'Delicate wonton cups, tangy whipped feta, honey-glazed figs and pistachio. Makes 16 canapés.', 20, 15, 8, SYSUTCDATETIME(), 0);
                DECLARE @RecipeId2 int = CONVERT(int, SCOPE_IDENTITY());
                DECLARE @Ingredients2 TABLE ([SortOrder] int PRIMARY KEY, [Name] nvarchar(150), [Quantity] decimal(18,2), [Unit] nvarchar(50), [Notes] nvarchar(250));
                INSERT INTO @Ingredients2 ([SortOrder], [Name], [Quantity], [Unit], [Notes]) VALUES
                    (1, N'Wonton wrappers', 16, N'each', NULL),
                    (2, N'Olive oil', 1, N'tbsp', N'For brushing'),
                    (3, N'Feta', 180, N'g', NULL),
                    (4, N'Greek yoghurt', 80, N'g', N'Thick'),
                    (5, N'Lemon', 0.5, N'each', N'Zest and juice'),
                    (6, N'Fig', 4, N'each', N'Fresh and ripe; use dried figs rehydrated briefly if unavailable'),
                    (7, N'Honey', 2, N'tbsp', NULL),
                    (8, N'Unsalted butter', 10, N'g', NULL),
                    (9, N'Pistachios', 30, N'g', N'Shelled and chopped'),
                    (10, N'Thyme', 1, N'tsp', N'Fresh leaves'),
                    (11, N'Black pepper', 0.25, N'tsp', NULL);
                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients2 i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));
                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId2, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients2 i
                CROSS APPLY (SELECT TOP (1) [IngredientId] FROM [Ingredient] WHERE LOWER([Name]) = LOWER(i.[Name]) ORDER BY [IngredientId]) e;
                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction]) VALUES
                    (@RecipeId2, 1, N'Heat the oven to 180°C conventional or 160°C fan. Brush a mini muffin tin and wonton wrappers lightly with oil; press each wrapper into a cup.'),
                    (@RecipeId2, 2, N'Bake 8–12 minutes until golden and crisp. Cool completely on a rack; cups can be stored in an airtight container before filling.'),
                    (@RecipeId2, 3, N'Blend feta, Greek yoghurt, lemon zest and a squeeze of lemon juice until creamy; add pepper. Chill until ready to assemble.'),
                    (@RecipeId2, 4, N'Quarter the figs. Melt butter and honey in a frying pan and briefly caramelise the cut faces for 1–2 minutes, keeping the figs intact.'),
                    (@RecipeId2, 5, N'Spoon or pipe whipped feta into the cooled cups and top with fig, crushed pistachios and thyme. Serve immediately for crispness.');
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Appetiser');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP (1) @RecipeId2, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser') ORDER BY [RecipeTypeId];
            END;

            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER(LTRIM(RTRIM([Name]))) = LOWER(N'Mini Buttered Brioche Prawn Rolls'))
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [CreatedDate], [IsArchived])
                VALUES (N'Mini Buttered Brioche Prawn Rolls', N'Lobster-roll-inspired little buttery brioche buns with lemony king prawn, chive and Dijon filling. Makes 12 mini rolls.', 20, 10, 6, SYSUTCDATETIME(), 0);
                DECLARE @RecipeId3 int = CONVERT(int, SCOPE_IDENTITY());
                DECLARE @Ingredients3 TABLE ([SortOrder] int PRIMARY KEY, [Name] nvarchar(150), [Quantity] decimal(18,2), [Unit] nvarchar(50), [Notes] nvarchar(250));
                INSERT INTO @Ingredients3 ([SortOrder], [Name], [Quantity], [Unit], [Notes]) VALUES
                    (1, N'King prawns', 400, N'g', N'Raw, peeled and deveined'),
                    (2, N'Mini brioche buns', 12, N'each', N'Mini rolls or slider buns'),
                    (3, N'Unsalted butter', 35, N'g', N'For prawns and buns'),
                    (4, N'Mayonnaise', 90, N'g', NULL),
                    (5, N'Dijon mustard', 2, N'tsp', NULL),
                    (6, N'Lemon', 1, N'each', N'Zest and juice'),
                    (7, N'Chives', 2, N'tbsp', N'Finely chopped'),
                    (8, N'Celery', 1, N'stalk', N'Finely diced'),
                    (9, N'Smoked paprika', 0.25, N'tsp', NULL),
                    (10, N'Salt', 0.25, N'tsp', NULL),
                    (11, N'Black pepper', 0.25, N'tsp', NULL);
                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients3 i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));
                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId3, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients3 i
                CROSS APPLY (SELECT TOP (1) [IngredientId] FROM [Ingredient] WHERE LOWER([Name]) = LOWER(i.[Name]) ORDER BY [IngredientId]) e;
                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction]) VALUES
                    (@RecipeId3, 1, N'Pat prawns dry. Sear in about 15 g butter for 2–3 minutes per side until opaque and cooked through; timing depends on size. Transfer to a clean plate, cool promptly and chop into bite-size pieces.'),
                    (@RecipeId3, 2, N'Mix mayonnaise, Dijon, lemon zest, 1 tbsp lemon juice, chives, celery, paprika, salt and black pepper. Fold in cooled prawns; adjust lemon and seasoning to taste.'),
                    (@RecipeId3, 3, N'Split brioche buns without cutting completely through if they are mini rolls. Brush cut sides with remaining butter and toast on a hot pan until golden.'),
                    (@RecipeId3, 4, N'Fill with prawn salad just before serving. Garnish with a little chive or lemon zest. Keep the filling refrigerated until assembly.');
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Appetiser');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP (1) @RecipeId3, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser') ORDER BY [RecipeTypeId];
            END;

            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER(LTRIM(RTRIM([Name]))) = LOWER(N'Savoury Mortadella and Pistachio Cannoli'))
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [CreatedDate], [IsArchived])
                VALUES (N'Savoury Mortadella and Pistachio Cannoli', N'Crisp unsweetened cannoli shells filled with silky whipped mortadella, ricotta and savoury pistachio cream. Makes 12 mini cannoli.', 15, 0, 6, SYSUTCDATETIME(), 0);
                DECLARE @RecipeId4 int = CONVERT(int, SCOPE_IDENTITY());
                DECLARE @Ingredients4 TABLE ([SortOrder] int PRIMARY KEY, [Name] nvarchar(150), [Quantity] decimal(18,2), [Unit] nvarchar(50), [Notes] nvarchar(250));
                INSERT INTO @Ingredients4 ([SortOrder], [Name], [Quantity], [Unit], [Notes]) VALUES
                    (1, N'Mini savoury cannoli shells', 12, N'each', N'Ready-made unsweetened pastry shells; or use crisp mini pastry cases'),
                    (2, N'Mortadella', 200, N'g', N'Roughly chopped'),
                    (3, N'Ricotta', 150, N'g', N'Well drained'),
                    (4, N'Cream cheese', 60, N'g', NULL),
                    (5, N'Pistachios', 70, N'g', N'Shelled, unsalted; divided'),
                    (6, N'Olive oil', 1, N'tbsp', NULL),
                    (7, N'Lemon', 0.5, N'each', N'Zest and a squeeze of juice'),
                    (8, N'Black pepper', 0.25, N'tsp', NULL);
                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients4 i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));
                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId4, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients4 i
                CROSS APPLY (SELECT TOP (1) [IngredientId] FROM [Ingredient] WHERE LOWER([Name]) = LOWER(i.[Name]) ORDER BY [IngredientId]) e;
                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction]) VALUES
                    (@RecipeId4, 1, N'Set aside 30 g pistachios and roughly chop them for the ends. Blend remaining pistachios with olive oil until finely ground into a coarse paste.'),
                    (@RecipeId4, 2, N'Blend mortadella, drained ricotta, cream cheese and pistachio paste until silky; pause to scrape down the sides. Add lemon zest, a small squeeze of juice and pepper. Chill until firm and pipeable.'),
                    (@RecipeId4, 3, N'Pipe filling into each unsweetened mini cannoli shell from both ends shortly before serving. Dip exposed filling in chopped pistachios to coat.'),
                    (@RecipeId4, 4, N'Serve immediately while shells are crisp. Keep the prepared filling refrigerated; do not use sweetened pistachio spread or sweet dessert shells.');
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Appetiser');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP (1) @RecipeId4, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser') ORDER BY [RecipeTypeId];
            END;

            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER(LTRIM(RTRIM([Name]))) = LOWER(N'Crispy Parmesan Gnocchi Skewers with Roasted Garlic Aioli'))
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [CreatedDate], [IsArchived])
                VALUES (N'Crispy Parmesan Gnocchi Skewers with Roasted Garlic Aioli', N'Golden gnocchi fried in rosemary and garlic butter, finished with Parmesan and smoky roasted garlic mayonnaise. Makes about 16 three-gnocchi skewers.', 15, 40, 8, SYSUTCDATETIME(), 0);
                DECLARE @RecipeId5 int = CONVERT(int, SCOPE_IDENTITY());
                DECLARE @Ingredients5 TABLE ([SortOrder] int PRIMARY KEY, [Name] nvarchar(150), [Quantity] decimal(18,2), [Unit] nvarchar(50), [Notes] nvarchar(250));
                INSERT INTO @Ingredients5 ([SortOrder], [Name], [Quantity], [Unit], [Notes]) VALUES
                    (1, N'Gnocchi', 500, N'g', N'Fresh potato gnocchi'),
                    (2, N'Garlic', 1, N'bulb', N'For roasted garlic aioli; reserve an extra clove only if desired.'),
                    (3, N'Olive oil', 2, N'tbsp', N'Divided'),
                    (4, N'Unsalted butter', 30, N'g', NULL),
                    (5, N'Rosemary', 2, N'tsp', N'Finely chopped'),
                    (6, N'Parmesan', 45, N'g', N'Finely grated'),
                    (7, N'Mayonnaise', 100, N'g', NULL),
                    (8, N'Lemon juice', 2, N'tsp', NULL),
                    (9, N'Smoked paprika', 0.25, N'tsp', NULL),
                    (10, N'Salt', 0.25, N'tsp', NULL),
                    (11, N'Black pepper', 0.25, N'tsp', NULL);
                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients5 i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));
                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId5, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients5 i
                CROSS APPLY (SELECT TOP (1) [IngredientId] FROM [Ingredient] WHERE LOWER([Name]) = LOWER(i.[Name]) ORDER BY [IngredientId]) e;
                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction]) VALUES
                    (@RecipeId5, 1, N'Heat oven to 190°C conventional or 170°C fan. Slice the top off the garlic bulb, drizzle with 1 tsp olive oil, wrap in foil and roast 30–40 minutes until soft.'),
                    (@RecipeId5, 2, N'Squeeze roasted garlic from the skins, mash and mix with mayonnaise, lemon juice, paprika and pepper. Taste and season; refrigerate until serving.'),
                    (@RecipeId5, 3, N'Cook gnocchi according to packet instructions, drain thoroughly and let surface moisture evaporate. Heat remaining oil and butter in a large frying pan over medium-high heat.'),
                    (@RecipeId5, 4, N'Fry gnocchi in batches for 6–8 minutes, turning until golden and crisp. Add rosemary near the end. Toss with Parmesan while hot.'),
                    (@RecipeId5, 5, N'Thread three gnocchi onto each short skewer and serve warm with roasted garlic aioli.');
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Appetiser');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP (1) @RecipeId5, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser') ORDER BY [RecipeTypeId];
            END;

            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER(LTRIM(RTRIM([Name]))) = LOWER(N'Speck-Wrapped Gorgonzola Stuffed Dates with Honey-Balsamic Glaze'))
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [CreatedDate], [IsArchived])
                VALUES (N'Speck-Wrapped Gorgonzola Stuffed Dates with Honey-Balsamic Glaze', N'Sweet Medjool dates stuffed with creamy Gorgonzola and walnuts, wrapped in smoky speck and glazed with honey and balsamic. Makes 16 bites.', 20, 15, 8, SYSUTCDATETIME(), 0);
                DECLARE @RecipeId6 int = CONVERT(int, SCOPE_IDENTITY());
                DECLARE @Ingredients6 TABLE ([SortOrder] int PRIMARY KEY, [Name] nvarchar(150), [Quantity] decimal(18,2), [Unit] nvarchar(50), [Notes] nvarchar(250));
                INSERT INTO @Ingredients6 ([SortOrder], [Name], [Quantity], [Unit], [Notes]) VALUES
                    (1, N'Medjool dates', 16, N'each', N'Pitted'),
                    (2, N'Gorgonzola', 100, N'g', N'Creamy Dolce'),
                    (3, N'Speck', 8, N'slice', N'Thin slices, halved lengthwise'),
                    (4, N'Walnuts', 30, N'g', N'Chopped'),
                    (5, N'Honey', 2, N'tbsp', NULL),
                    (6, N'Balsamic vinegar', 1, N'tbsp', NULL),
                    (7, N'Thyme', 1, N'tsp', N'Fresh leaves'),
                    (8, N'Black pepper', 0.25, N'tsp', NULL);
                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients6 i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));
                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId6, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients6 i
                CROSS APPLY (SELECT TOP (1) [IngredientId] FROM [Ingredient] WHERE LOWER([Name]) = LOWER(i.[Name]) ORDER BY [IngredientId]) e;
                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction]) VALUES
                    (@RecipeId6, 1, N'Heat oven to 200°C conventional or 180°C fan. Line a rimmed baking tray with parchment. Slit each date lengthwise without cutting all the way through.'),
                    (@RecipeId6, 2, N'Stuff each date with about 6 g Gorgonzola and a small piece of walnut. Wrap with half a slice of speck and secure with a cocktail stick if needed.'),
                    (@RecipeId6, 3, N'Stir together honey, balsamic and pepper. Brush dates lightly with the glaze and roast 12–15 minutes until speck is lightly crisp and the cheese is soft. Brush again during the final 3 minutes.'),
                    (@RecipeId6, 4, N'Rest for 3 minutes, drizzle with any clean remaining glaze and scatter thyme over the dates. Remind guests to remove cocktail sticks.');
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Appetiser');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP (1) @RecipeId6, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser') ORDER BY [RecipeTypeId];
            END;

            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER(LTRIM(RTRIM([Name]))) = LOWER(N'Crispy Duck and Hoisin Mini Bao Buns'))
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [CreatedDate], [IsArchived])
                VALUES (N'Crispy Duck and Hoisin Mini Bao Buns', N'Fluffy steamed mini bao filled with crispy duck confit, hoisin, cucumber and quick-pickled carrot. Makes 12 buns.', 25, 20, 6, SYSUTCDATETIME(), 0);
                DECLARE @RecipeId7 int = CONVERT(int, SCOPE_IDENTITY());
                DECLARE @Ingredients7 TABLE ([SortOrder] int PRIMARY KEY, [Name] nvarchar(150), [Quantity] decimal(18,2), [Unit] nvarchar(50), [Notes] nvarchar(250));
                INSERT INTO @Ingredients7 ([SortOrder], [Name], [Quantity], [Unit], [Notes]) VALUES
                    (1, N'Duck confit legs', 2, N'each', N'Fully cooked; about 300 g shredded meat'),
                    (2, N'Mini bao buns', 12, N'each', N'Ready-made, fresh or frozen'),
                    (3, N'Hoisin sauce', 80, N'g', NULL),
                    (4, N'Cucumber', 0.5, N'each', N'Cut into fine sticks'),
                    (5, N'Carrot', 1, N'each', N'Julienned'),
                    (6, N'Rice vinegar', 60, N'ml', NULL),
                    (7, N'Water', 30, N'ml', NULL),
                    (8, N'Sugar', 1, N'tbsp', NULL),
                    (9, N'Salt', 0.5, N'tsp', NULL),
                    (10, N'Spring onions', 2, N'each', N'Finely sliced'),
                    (11, N'Sesame seeds', 2, N'tsp', N'Toasted'),
                    (12, N'Lime', 1, N'each', N'Juice and wedges');
                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients7 i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));
                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId7, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients7 i
                CROSS APPLY (SELECT TOP (1) [IngredientId] FROM [Ingredient] WHERE LOWER([Name]) = LOWER(i.[Name]) ORDER BY [IngredientId]) e;
                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction]) VALUES
                    (@RecipeId7, 1, N'Dissolve sugar and salt in rice vinegar and water. Toss with carrot and leave to pickle for 20 minutes, then drain well.'),
                    (@RecipeId7, 2, N'Follow the duck confit packet reheating instructions. Remove bones, shred the hot meat and crisp the skin and meat edges in a frying pan or hot oven. Ensure the duck is steaming hot throughout.'),
                    (@RecipeId7, 3, N'Warm bao buns using a steamer according to their packet instructions, normally about 8–12 minutes for frozen buns. Keep covered so they remain soft.'),
                    (@RecipeId7, 4, N'Toss shredded duck with half the hoisin and a squeeze of lime. Spread a little remaining hoisin inside each warm bun.'),
                    (@RecipeId7, 5, N'Fill with duck, cucumber, pickled carrot and spring onion. Finish with toasted sesame and serve warm.');
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Appetiser');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP (1) @RecipeId7, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser') ORDER BY [RecipeTypeId];
            END;

            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER(LTRIM(RTRIM([Name]))) = LOWER(N'Seared Steak Crostini with Parmesan Cream and Capers'))
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [CreatedDate], [IsArchived])
                VALUES (N'Seared Steak Crostini with Parmesan Cream and Capers', N'Crisp sourdough crostini topped with juicy seared steak, a creamy Parmesan dressing, briny capers and peppery rocket. Makes 16 canapés.', 25, 15, 8, SYSUTCDATETIME(), 0);
                DECLARE @RecipeId8 int = CONVERT(int, SCOPE_IDENTITY());
                DECLARE @Ingredients8 TABLE ([SortOrder] int PRIMARY KEY, [Name] nvarchar(150), [Quantity] decimal(18,2), [Unit] nvarchar(50), [Notes] nvarchar(250));
                INSERT INTO @Ingredients8 ([SortOrder], [Name], [Quantity], [Unit], [Notes]) VALUES
                    (1, N'Beef rump steak', 400, N'g', N'Or sirloin; intact whole steak'),
                    (2, N'Sourdough bread', 8, N'slice', N'Halve to make 16 small pieces'),
                    (3, N'Olive oil', 2, N'tbsp', N'For bread and steak'),
                    (4, N'Unsalted butter', 15, N'g', NULL),
                    (5, N'Garlic', 1, N'clove', N'Crushed'),
                    (6, N'Thyme', 2, N'sprig', NULL),
                    (7, N'Crème fraîche', 120, N'g', NULL),
                    (8, N'Parmesan', 50, N'g', N'Finely grated'),
                    (9, N'Dijon mustard', 1, N'tsp', NULL),
                    (10, N'Lemon juice', 2, N'tsp', NULL),
                    (11, N'Capers', 2, N'tbsp', N'Drained'),
                    (12, N'Rocket', 25, N'g', NULL),
                    (13, N'Salt', 0.5, N'tsp', NULL),
                    (14, N'Black pepper', 0.5, N'tsp', NULL);
                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients8 i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));
                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId8, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients8 i
                CROSS APPLY (SELECT TOP (1) [IngredientId] FROM [Ingredient] WHERE LOWER([Name]) = LOWER(i.[Name]) ORDER BY [IngredientId]) e;
                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction]) VALUES
                    (@RecipeId8, 1, N'Heat oven to 200°C conventional or 180°C fan. Cut bread into 16 bite-size pieces, brush lightly with olive oil and toast 8–10 minutes until golden and crisp.'),
                    (@RecipeId8, 2, N'Mix crème fraîche, Parmesan, Dijon and lemon juice; let stand for 5 minutes for flavours to combine. Season with pepper and adjust consistency with a teaspoon of water if needed.'),
                    (@RecipeId8, 3, N'Pat steak dry, season and sear all surfaces in a very hot pan with remaining oil. Reduce heat slightly, add butter, garlic and thyme and baste to the desired doneness. For guests who need fully cooked meat, ensure the centre reaches 70°C for 2 minutes.'),
                    (@RecipeId8, 4, N'Rest steak on a clean plate for 5 minutes, then slice thinly across the grain. Spread Parmesan cream on crostini, add rocket and a folded slice of steak.'),
                    (@RecipeId8, 5, N'Top with a few capers and black pepper. Serve immediately so crostini stay crisp.');
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Appetiser');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP (1) @RecipeId8, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser') ORDER BY [RecipeTypeId];
            END;
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        // Preserve user-edited recipes and any meal-plan references.
    }
}
