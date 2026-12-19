using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace Nook.Api.Data.Migrations;

[DbContext(typeof(NookDbContext))]
[Migration("20261219083000_AddChristmasGammonAndCanapes")]
public partial class AddChristmasGammonAndCanapes : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        // Idempotent inserts by recipe name; existing household recipes are not changed.
        migrationBuilder.Sql(
            """
            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER(LTRIM(RTRIM([Name]))) = LOWER(N'Honey, Orange and Dijon Glazed Christmas Gammon'))
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [CreatedDate], [IsArchived])
                VALUES (N'Honey, Orange and Dijon Glazed Christmas Gammon', N'Festive gammon gently simmered in apple juice and Christmas spices, then roasted with a glossy honey, orange and mustard glaze. Serves 8–10; timings assume a 2 kg uncooked boneless joint.', 20, 145, 8, SYSUTCDATETIME(), 0);
                DECLARE @RecipeId1 int = CONVERT(int, SCOPE_IDENTITY());
                DECLARE @Ingredients1 TABLE ([SortOrder] int PRIMARY KEY, [Name] nvarchar(150), [Quantity] decimal(18,2), [Unit] nvarchar(50), [Notes] nvarchar(250));
                INSERT INTO @Ingredients1 ([SortOrder], [Name], [Quantity], [Unit], [Notes]) VALUES
                    (1, N'Gammon joint', 2000, N'g', N'Uncooked boneless, unsmoked'),
                    (2, N'Onion', 1, N'each', N'Quartered'),
                    (3, N'Carrot', 2, N'each', N'Roughly chopped'),
                    (4, N'Apple juice', 500, N'ml', N'Unsweetened'),
                    (5, N'Bay leaves', 2, N'each', NULL),
                    (6, N'Cinnamon stick', 1, N'each', NULL),
                    (7, N'Star anise', 2, N'each', NULL),
                    (8, N'Black peppercorns', 1, N'tsp', NULL),
                    (9, N'Water', 2000, N'ml', N'Approximately; enough to cover'),
                    (10, N'Honey', 100, N'g', NULL),
                    (11, N'Dark brown sugar', 45, N'g', NULL),
                    (12, N'Dijon mustard', 2, N'tbsp', NULL),
                    (13, N'Wholegrain mustard', 1, N'tbsp', NULL),
                    (14, N'Orange', 1, N'each', N'Zest and juice'),
                    (15, N'Apple cider vinegar', 1, N'tbsp', NULL),
                    (16, N'Worcestershire sauce', 1, N'tbsp', NULL),
                    (17, N'Unsalted butter', 20, N'g', NULL),
                    (18, N'Whole cloves', 12, N'each', N'Optional, for decoration');
                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients1 i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));
                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId1, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients1 i
                CROSS APPLY (SELECT TOP (1) [IngredientId] FROM [Ingredient] WHERE LOWER([Name]) = LOWER(i.[Name]) ORDER BY [IngredientId]) e;
                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction]) VALUES
                    (@RecipeId1, 1, N'Check the package instructions; if the manufacturer recommends soaking or rinsing the cured joint first, follow those directions. Place the gammon in a deep pot with onion, carrots, apple juice, bay, cinnamon, star anise and peppercorns. Add enough cold water to cover.'),
                    (@RecipeId1, 2, N'Bring to a gentle simmer, skim any foam and cook according to the package (typically about 20 minutes per 450 g plus 20 minutes, around 109 minutes for 2 kg). Keep the joint submerged. Confirm the centre reaches 70°C for 2 minutes; cured meat can remain pink.'),
                    (@RecipeId1, 3, N'Combine honey, sugar, both mustards, orange zest and juice, vinegar, Worcestershire sauce and butter in a small saucepan. Simmer for 5–8 minutes until syrupy. Reserve some in a separate clean jug for serving.'),
                    (@RecipeId1, 4, N'Heat the oven to 190°C conventional or 170°C fan. Lift the gammon onto a roasting tray. Remove the rind carefully, leaving 5–10 mm fat, and score shallow diamonds without cutting the meat. Add cloves if desired.'),
                    (@RecipeId1, 5, N'Brush generously with glaze and roast 25–35 minutes, basting every 10 minutes until deeply golden and lacquered. Watch closely towards the end so the honey does not burn.'),
                    (@RecipeId1, 6, N'Rest loosely covered for 15 minutes. Remove decorative cloves if used, carve thinly and serve with the reserved glaze and roasted orange halves if desired.');
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Dinner'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Dinner');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP (1) @RecipeId1, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Dinner') ORDER BY [RecipeTypeId];
            END;

            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER(LTRIM(RTRIM([Name]))) = LOWER(N'Crispy Potato Pavé with Whipped Brie and Cranberry'))
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [CreatedDate], [IsArchived])
                VALUES (N'Crispy Potato Pavé with Whipped Brie and Cranberry', N'Fine layers of buttery potato pressed and chilled, then crisped in golden cubes and topped with whipped Brie, cranberry and thyme. Makes 16 canapés; chill for at least 4 hours or overnight.', 30, 100, 8, SYSUTCDATETIME(), 0);
                DECLARE @RecipeId2 int = CONVERT(int, SCOPE_IDENTITY());
                DECLARE @Ingredients2 TABLE ([SortOrder] int PRIMARY KEY, [Name] nvarchar(150), [Quantity] decimal(18,2), [Unit] nvarchar(50), [Notes] nvarchar(250));
                INSERT INTO @Ingredients2 ([SortOrder], [Name], [Quantity], [Unit], [Notes]) VALUES
                    (1, N'Potato', 900, N'g', N'Floury potatoes, peeled'),
                    (2, N'Unsalted butter', 70, N'g', N'Melted'),
                    (3, N'Thyme', 3, N'tsp', N'Fresh leaves, divided'),
                    (4, N'Salt', 1, N'tsp', NULL),
                    (5, N'Black pepper', 0.5, N'tsp', NULL),
                    (6, N'Sunflower oil', 3, N'tbsp', N'For crisping'),
                    (7, N'Brie', 150, N'g', N'Remove rind, bring to room temperature'),
                    (8, N'Cream cheese', 65, N'g', NULL),
                    (9, N'Double cream', 2, N'tbsp', NULL),
                    (10, N'Cranberry sauce', 80, N'g', N'Thick');
                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients2 i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));
                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId2, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients2 i
                CROSS APPLY (SELECT TOP (1) [IngredientId] FROM [Ingredient] WHERE LOWER([Name]) = LOWER(i.[Name]) ORDER BY [IngredientId]) e;
                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction]) VALUES
                    (@RecipeId2, 1, N'Heat the oven to 160°C fan. Line a small loaf tin with baking parchment allowing overhang. Slice potatoes very thinly, about 2 mm, using a mandoline with a hand guard or a sharp knife.'),
                    (@RecipeId2, 2, N'Toss slices with melted butter, salt, pepper and 2 tsp thyme. Layer tightly in the tin, pressing between layers. Cover with parchment and foil and bake 75–90 minutes until completely tender.'),
                    (@RecipeId2, 3, N'Remove foil, cool briefly, then place a second loaf tin weighted with unopened cans on top. Refrigerate promptly and press for at least 4 hours, preferably overnight.'),
                    (@RecipeId2, 4, N'Turn out the chilled pavé. Trim edges and cut into 16 cubes. Heat sunflower oil in a heavy pan and brown the cubes on all sides in batches until crisp and steaming hot throughout.'),
                    (@RecipeId2, 5, N'Beat rindless Brie, cream cheese and cream until smooth. Spoon or pipe a small dollop onto each warm potato cube.'),
                    (@RecipeId2, 6, N'Finish each cube with about 1 tsp cranberry sauce and the remaining thyme. Serve immediately for the best texture.');
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Appetiser');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP (1) @RecipeId2, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser') ORDER BY [RecipeTypeId];
            END;

            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER(LTRIM(RTRIM([Name]))) = LOWER(N'Slow-Roasted Maple and Miso Pork Belly Canapés'))
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [CreatedDate], [IsArchived])
                VALUES (N'Slow-Roasted Maple and Miso Pork Belly Canapés', N'A party-sized, slow-roasted variation of Nook''s existing Japanese miso-maple pork belly bites: tender pressed pork, crisp edges, ginger and a glossy maple–miso glaze. Makes 16 bites; chilling optional.', 20, 160, 8, SYSUTCDATETIME(), 0);
                DECLARE @RecipeId3 int = CONVERT(int, SCOPE_IDENTITY());
                DECLARE @Ingredients3 TABLE ([SortOrder] int PRIMARY KEY, [Name] nvarchar(150), [Quantity] decimal(18,2), [Unit] nvarchar(50), [Notes] nvarchar(250));
                INSERT INTO @Ingredients3 ([SortOrder], [Name], [Quantity], [Unit], [Notes]) VALUES
                    (1, N'Pork belly', 750, N'g', N'Skinless, boneless slab'),
                    (2, N'Salt', 0.5, N'tsp', NULL),
                    (3, N'Black pepper', 0.5, N'tsp', NULL),
                    (4, N'White miso paste', 2, N'tbsp', NULL),
                    (5, N'Maple syrup', 3, N'tbsp', NULL),
                    (6, N'Light soy sauce', 1, N'tbsp', NULL),
                    (7, N'Rice vinegar', 2, N'tsp', NULL),
                    (8, N'Ginger', 10, N'g', N'Fresh grated'),
                    (9, N'Sunflower oil', 1, N'tbsp', NULL),
                    (10, N'Sesame seeds', 2, N'tsp', N'Toasted'),
                    (11, N'Spring onions', 2, N'each', N'Finely sliced');
                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients3 i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));
                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId3, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients3 i
                CROSS APPLY (SELECT TOP (1) [IngredientId] FROM [Ingredient] WHERE LOWER([Name]) = LOWER(i.[Name]) ORDER BY [IngredientId]) e;
                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction]) VALUES
                    (@RecipeId3, 1, N'Pat the pork dry and season lightly. Place fat-side up in a snug roasting dish, cover tightly with foil and roast at 150°C fan for 2–2½ hours until very tender (the centre must be thoroughly cooked).'),
                    (@RecipeId3, 2, N'Uncover, drain the fat safely and rest briefly. For neat squares, cool promptly, cover and refrigerate until firm; otherwise cut warm into 16 large bite-size cubes.'),
                    (@RecipeId3, 3, N'Whisk miso, maple syrup, soy, vinegar and ginger in a pan and simmer for 2–3 minutes until glossy, adding a teaspoon of water if needed.'),
                    (@RecipeId3, 4, N'Heat a little sunflower oil in a frying pan on medium-high. Crisp each face in batches until browned and piping hot throughout. Avoid crowding the pan.'),
                    (@RecipeId3, 5, N'Toss in the warm glaze just before serving and arrange with cocktail sticks. Sprinkle with sesame and spring onions.');
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Appetiser');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP (1) @RecipeId3, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser') ORDER BY [RecipeTypeId];
            END;

            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER(LTRIM(RTRIM([Name]))) = LOWER(N'Mini Beef Wellingtons with Truffle Mayonnaise'))
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [CreatedDate], [IsArchived])
                VALUES (N'Mini Beef Wellingtons with Truffle Mayonnaise', N'Individual beef fillet bites with earthy mushroom duxelles, prosciutto and Dijon encased in golden puff pastry. Makes 12 canapés.', 35, 25, 6, SYSUTCDATETIME(), 0);
                DECLARE @RecipeId4 int = CONVERT(int, SCOPE_IDENTITY());
                DECLARE @Ingredients4 TABLE ([SortOrder] int PRIMARY KEY, [Name] nvarchar(150), [Quantity] decimal(18,2), [Unit] nvarchar(50), [Notes] nvarchar(250));
                INSERT INTO @Ingredients4 ([SortOrder], [Name], [Quantity], [Unit], [Notes]) VALUES
                    (1, N'Beef fillet', 400, N'g', N'Cut into 12 equal cubes'),
                    (2, N'Puff pastry', 320, N'g', N'Ready-rolled'),
                    (3, N'Chestnut mushrooms', 250, N'g', N'Finely chopped'),
                    (4, N'Shallot', 1, N'each', N'Minced'),
                    (5, N'Unsalted butter', 20, N'g', NULL),
                    (6, N'Thyme', 1, N'tsp', N'Fresh leaves'),
                    (7, N'Prosciutto', 6, N'slice', N'Halved'),
                    (8, N'Dijon mustard', 2, N'tsp', NULL),
                    (9, N'Egg', 1, N'each', N'Beaten'),
                    (10, N'Sunflower oil', 1, N'tbsp', NULL),
                    (11, N'Mayonnaise', 80, N'g', NULL),
                    (12, N'Truffle oil', 0.5, N'tsp', N'Optional, or to taste'),
                    (13, N'Salt', 0.5, N'tsp', NULL),
                    (14, N'Black pepper', 0.5, N'tsp', NULL);
                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients4 i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));
                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId4, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients4 i
                CROSS APPLY (SELECT TOP (1) [IngredientId] FROM [Ingredient] WHERE LOWER([Name]) = LOWER(i.[Name]) ORDER BY [IngredientId]) e;
                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction]) VALUES
                    (@RecipeId4, 1, N'Cook finely chopped mushrooms and shallot in butter with thyme until completely dry, about 8–12 minutes; season lightly. Transfer to a plate and cool.'),
                    (@RecipeId4, 2, N'Pat beef dry, season and sear all sides in a very hot pan with sunflower oil. Transfer to a clean plate, brush lightly with Dijon and cool promptly.'),
                    (@RecipeId4, 3, N'Wrap each cube with half a prosciutto slice and a small spoonful of duxelles. Cut chilled puff pastry into 12 squares large enough to enclose each cube. Seal with beaten egg, seam side down, and chill 15 minutes.'),
                    (@RecipeId4, 4, N'Brush with beaten egg, score lightly if desired and bake at 200°C conventional (180°C fan) for 15–20 minutes until pastry is golden and meat is properly cooked. For guests needing thoroughly cooked meat, check the centre reaches 70°C for 2 minutes.'),
                    (@RecipeId4, 5, N'Mix mayonnaise and truffle oil; season to taste. Rest Wellingtons briefly, then offer a little truffle mayonnaise on the side.');
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Appetiser');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP (1) @RecipeId4, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser') ORDER BY [RecipeTypeId];
            END;

            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER(LTRIM(RTRIM([Name]))) = LOWER(N'Kataifi Prawns with Orange and Chilli Marmalade'))
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [CreatedDate], [IsArchived])
                VALUES (N'Kataifi Prawns with Orange and Chilli Marmalade', N'Crisp shredded filo nests wrapped around juicy king prawns, served with a bright orange and mild chilli dipping sauce. Makes 16 bites.', 25, 15, 8, SYSUTCDATETIME(), 0);
                DECLARE @RecipeId5 int = CONVERT(int, SCOPE_IDENTITY());
                DECLARE @Ingredients5 TABLE ([SortOrder] int PRIMARY KEY, [Name] nvarchar(150), [Quantity] decimal(18,2), [Unit] nvarchar(50), [Notes] nvarchar(250));
                INSERT INTO @Ingredients5 ([SortOrder], [Name], [Quantity], [Unit], [Notes]) VALUES
                    (1, N'King prawns', 16, N'each', N'Raw, peeled, deveined; tails optional'),
                    (2, N'Kataifi pastry', 180, N'g', N'Thawed; keep covered'),
                    (3, N'Unsalted butter', 50, N'g', N'Melted'),
                    (4, N'Garlic', 1, N'clove', N'Grated'),
                    (5, N'Lemon', 0.5, N'each', N'Zest only'),
                    (6, N'Salt', 0.25, N'tsp', NULL),
                    (7, N'Orange marmalade', 100, N'g', NULL),
                    (8, N'Orange', 1, N'each', N'Juice'),
                    (9, N'Rice vinegar', 1, N'tbsp', NULL),
                    (10, N'Chilli flakes', 0.25, N'tsp', N'Optional, adjust to taste');
                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients5 i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));
                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId5, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients5 i
                CROSS APPLY (SELECT TOP (1) [IngredientId] FROM [Ingredient] WHERE LOWER([Name]) = LOWER(i.[Name]) ORDER BY [IngredientId]) e;
                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction]) VALUES
                    (@RecipeId5, 1, N'Pat prawns dry. Toss with garlic, lemon zest and a little salt. Heat oven to 200°C conventional or 180°C fan and line a baking tray.'),
                    (@RecipeId5, 2, N'Separate kataifi into 16 loose strands or bundles. Brush lightly with melted butter, then wrap around each prawn, leaving tails exposed if present. Place seam down on tray and brush with remaining butter.'),
                    (@RecipeId5, 3, N'Roast for 12–15 minutes until golden and prawns are opaque and cooked through; timing depends on their size. Serve hot.'),
                    (@RecipeId5, 4, N'Meanwhile simmer marmalade, 2–3 tbsp orange juice, vinegar and chilli flakes for 4–5 minutes until glossy. Adjust with a splash of juice or vinegar to taste.'),
                    (@RecipeId5, 5, N'Serve each prawn with a small dollop of warm orange–chilli marmalade or a dipping bowl.');
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Appetiser');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP (1) @RecipeId5, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser') ORDER BY [RecipeTypeId];
            END;

            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER(LTRIM(RTRIM([Name]))) = LOWER(N'Parmesan, Mozzarella and ''Nduja Arancini'))
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [CreatedDate], [IsArchived])
                VALUES (N'Parmesan, Mozzarella and ''Nduja Arancini', N'Crispy risotto bites with a molten mozzarella and mild ''nduja centre. Makes 16 mini arancini; chill the risotto before shaping.', 35, 40, 8, SYSUTCDATETIME(), 0);
                DECLARE @RecipeId6 int = CONVERT(int, SCOPE_IDENTITY());
                DECLARE @Ingredients6 TABLE ([SortOrder] int PRIMARY KEY, [Name] nvarchar(150), [Quantity] decimal(18,2), [Unit] nvarchar(50), [Notes] nvarchar(250));
                INSERT INTO @Ingredients6 ([SortOrder], [Name], [Quantity], [Unit], [Notes]) VALUES
                    (1, N'Arborio rice', 250, N'g', NULL),
                    (2, N'Onion', 1, N'each', N'Finely minced and cooked'),
                    (3, N'Unsalted butter', 30, N'g', NULL),
                    (4, N'Olive oil', 1, N'tbsp', NULL),
                    (5, N'Vegetable stock', 700, N'ml', N'Hot, add as needed'),
                    (6, N'Parmesan', 60, N'g', N'Finely grated'),
                    (7, N'Mozzarella', 100, N'g', N'Low-moisture; 16 small cubes'),
                    (8, N'''Nduja', 50, N'g', N'Use less for mild heat'),
                    (9, N'Plain flour', 60, N'g', NULL),
                    (10, N'Egg', 2, N'each', N'Beaten'),
                    (11, N'Panko breadcrumbs', 120, N'g', NULL),
                    (12, N'Sunflower oil', 500, N'ml', N'For frying, not all absorbed'),
                    (13, N'Black pepper', 0.5, N'tsp', NULL);
                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients6 i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));
                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId6, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients6 i
                CROSS APPLY (SELECT TOP (1) [IngredientId] FROM [Ingredient] WHERE LOWER([Name]) = LOWER(i.[Name]) ORDER BY [IngredientId]) e;
                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction]) VALUES
                    (@RecipeId6, 1, N'Soften onion in butter and olive oil over medium heat. Stir in rice and toast for 1 minute. Add hot stock a ladle at a time, stirring until absorbed, until rice is tender and risotto thick (18–22 minutes).'),
                    (@RecipeId6, 2, N'Stir in Parmesan and pepper. Spread in a shallow tray, cool quickly and refrigerate within an hour. Chill until completely cold; make up to a day ahead.'),
                    (@RecipeId6, 3, N'Cut mozzarella into 16 cubes, add a small pea-size dot of ''nduja to each. Enclose each in a compact ball of cold risotto. Roll in flour, beaten egg and panko.'),
                    (@RecipeId6, 4, N'Heat oil in a deep heavy pan to 175°C; keep oil well below halfway up the pan. Fry in small batches for about 4–5 minutes until golden and the filling is steaming hot throughout. Drain on a rack.'),
                    (@RecipeId6, 5, N'Serve immediately with a little grated Parmesan or a simple tomato dipping sauce.');
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Appetiser');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP (1) @RecipeId6, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser') ORDER BY [RecipeTypeId];
            END;

            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER(LTRIM(RTRIM([Name]))) = LOWER(N'Caramelised Pear and Goat''s Cheese Puff Pastry Tartlets'))
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [CreatedDate], [IsArchived])
                VALUES (N'Caramelised Pear and Goat''s Cheese Puff Pastry Tartlets', N'Flaky pastry with sweet pear, tangy goat''s cheese, walnuts, thyme and honey. Makes 12 tartlets.', 20, 20, 6, SYSUTCDATETIME(), 0);
                DECLARE @RecipeId7 int = CONVERT(int, SCOPE_IDENTITY());
                DECLARE @Ingredients7 TABLE ([SortOrder] int PRIMARY KEY, [Name] nvarchar(150), [Quantity] decimal(18,2), [Unit] nvarchar(50), [Notes] nvarchar(250));
                INSERT INTO @Ingredients7 ([SortOrder], [Name], [Quantity], [Unit], [Notes]) VALUES
                    (1, N'Puff pastry', 320, N'g', N'Ready-rolled'),
                    (2, N'Pear', 2, N'each', N'Firm ripe, thinly sliced'),
                    (3, N'Goat''s cheese', 120, N'g', N'Soft'),
                    (4, N'Walnuts', 40, N'g', N'Roughly chopped'),
                    (5, N'Unsalted butter', 20, N'g', NULL),
                    (6, N'Honey', 2, N'tbsp', N'Divided'),
                    (7, N'Thyme', 2, N'tsp', N'Fresh leaves'),
                    (8, N'Egg', 1, N'each', N'Beaten'),
                    (9, N'Black pepper', 0.25, N'tsp', NULL);
                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients7 i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));
                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId7, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients7 i
                CROSS APPLY (SELECT TOP (1) [IngredientId] FROM [Ingredient] WHERE LOWER([Name]) = LOWER(i.[Name]) ORDER BY [IngredientId]) e;
                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction]) VALUES
                    (@RecipeId7, 1, N'Heat oven to 200°C conventional or 180°C fan. Cut pastry into 12 squares or circles. Score a small border and prick the centres; place on a lined tray.'),
                    (@RecipeId7, 2, N'Melt butter and 1 tbsp honey in a pan. Sauté pear slices for 2–3 minutes, just until lightly caramelised but still firm. Cool.'),
                    (@RecipeId7, 3, N'Spread each pastry centre with goat''s cheese, leaving border clear. Add 2–3 pear slices and walnuts. Brush edges with beaten egg.'),
                    (@RecipeId7, 4, N'Bake 15–20 minutes until the pastry is puffed and golden. Finish with thyme, black pepper and remaining honey. Serve warm.');
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Appetiser');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP (1) @RecipeId7, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser') ORDER BY [RecipeTypeId];
            END;

            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER(LTRIM(RTRIM([Name]))) = LOWER(N'Mini Yorkshire Puddings with Roast Beef and Horseradish'))
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [CreatedDate], [IsArchived])
                VALUES (N'Mini Yorkshire Puddings with Roast Beef and Horseradish', N'Bite-size Yorkshire puddings, tender roast beef, caramelised onion and horseradish cream. Uses ready-cooked roast beef for an easy festive canapé. Makes 12.', 20, 35, 6, SYSUTCDATETIME(), 0);
                DECLARE @RecipeId8 int = CONVERT(int, SCOPE_IDENTITY());
                DECLARE @Ingredients8 TABLE ([SortOrder] int PRIMARY KEY, [Name] nvarchar(150), [Quantity] decimal(18,2), [Unit] nvarchar(50), [Notes] nvarchar(250));
                INSERT INTO @Ingredients8 ([SortOrder], [Name], [Quantity], [Unit], [Notes]) VALUES
                    (1, N'Plain flour', 100, N'g', NULL),
                    (2, N'Egg', 2, N'each', NULL),
                    (3, N'Whole milk', 150, N'ml', NULL),
                    (4, N'Salt', 0.25, N'tsp', NULL),
                    (5, N'Sunflower oil', 3, N'tbsp', N'For tin'),
                    (6, N'Roast beef', 200, N'g', N'Ready-cooked, thinly sliced'),
                    (7, N'Onion', 1, N'each', N'Thinly sliced; cooked'),
                    (8, N'Unsalted butter', 15, N'g', NULL),
                    (9, N'Balsamic vinegar', 1, N'tsp', NULL),
                    (10, N'Crème fraîche', 100, N'g', NULL),
                    (11, N'Horseradish sauce', 2, N'tsp', NULL),
                    (12, N'Dijon mustard', 1, N'tsp', NULL),
                    (13, N'Chives', 1, N'tbsp', N'Chopped'),
                    (14, N'Black pepper', 0.25, N'tsp', NULL);
                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients8 i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));
                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId8, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients8 i
                CROSS APPLY (SELECT TOP (1) [IngredientId] FROM [Ingredient] WHERE LOWER([Name]) = LOWER(i.[Name]) ORDER BY [IngredientId]) e;
                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction]) VALUES
                    (@RecipeId8, 1, N'Whisk flour, eggs, milk and salt until smooth; rest 20 minutes. Heat oven to 220°C conventional or 200°C fan.'),
                    (@RecipeId8, 2, N'Put a little sunflower oil into each cup of a 12-hole mini muffin tin and preheat until hot, about 5 minutes. Carefully divide batter among cups and bake about 15–18 minutes until puffed and golden; do not open the oven early.'),
                    (@RecipeId8, 3, N'While they bake, soften sliced onion in butter over medium-low heat for 15–20 minutes until golden and sweet. Stir in balsamic vinegar and cool slightly.'),
                    (@RecipeId8, 4, N'Combine crème fraîche, horseradish, Dijon, chives and pepper. Spoon into warm or cooled Yorkshire puddings, top with caramelised onion and folded slices of roast beef.'),
                    (@RecipeId8, 5, N'Serve straight away. Keep roast beef and cream chilled until assembly.');
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Appetiser');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP (1) @RecipeId8, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser') ORDER BY [RecipeTypeId];
            END;

            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER(LTRIM(RTRIM([Name]))) = LOWER(N'Crispy Camembert with Mulled Cranberry Sauce'))
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [CreatedDate], [IsArchived])
                VALUES (N'Crispy Camembert with Mulled Cranberry Sauce', N'Golden panko-crusted Camembert wedges with a spiced cranberry dip. Makes 12 bites; chill or freeze the breaded pieces briefly before frying.', 20, 15, 6, SYSUTCDATETIME(), 0);
                DECLARE @RecipeId9 int = CONVERT(int, SCOPE_IDENTITY());
                DECLARE @Ingredients9 TABLE ([SortOrder] int PRIMARY KEY, [Name] nvarchar(150), [Quantity] decimal(18,2), [Unit] nvarchar(50), [Notes] nvarchar(250));
                INSERT INTO @Ingredients9 ([SortOrder], [Name], [Quantity], [Unit], [Notes]) VALUES
                    (1, N'Camembert', 250, N'g', N'Well chilled, cut into 12 wedges'),
                    (2, N'Plain flour', 50, N'g', NULL),
                    (3, N'Egg', 2, N'each', N'Beaten'),
                    (4, N'Panko breadcrumbs', 100, N'g', NULL),
                    (5, N'Sunflower oil', 500, N'ml', N'For frying, not all absorbed'),
                    (6, N'Cranberries', 150, N'g', N'Fresh or frozen'),
                    (7, N'Orange', 1, N'each', N'Zest and juice'),
                    (8, N'Brown sugar', 35, N'g', NULL),
                    (9, N'Cinnamon stick', 1, N'each', NULL),
                    (10, N'Star anise', 1, N'each', NULL),
                    (11, N'Apple cider vinegar', 1, N'tsp', NULL);
                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients9 i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));
                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId9, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients9 i
                CROSS APPLY (SELECT TOP (1) [IngredientId] FROM [Ingredient] WHERE LOWER([Name]) = LOWER(i.[Name]) ORDER BY [IngredientId]) e;
                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction]) VALUES
                    (@RecipeId9, 1, N'Simmer cranberries, orange juice and zest, sugar, cinnamon and star anise for 8–10 minutes until berries burst and sauce thickens. Remove spices and stir in vinegar; cool slightly.'),
                    (@RecipeId9, 2, N'Cut very cold Camembert into wedges. Coat each in flour, egg and panko. Repeat egg and panko to seal the cheese well. Freeze for 20–30 minutes until firm, not frozen solid.'),
                    (@RecipeId9, 3, N'Heat sunflower oil to 175°C in a deep heavy pan with ample headspace. Fry a few wedges at a time for 2–3 minutes until golden and soft inside, taking care not to melt the cheese out of its crust.'),
                    (@RecipeId9, 4, N'Drain on a rack and serve immediately with a spoonful of mulled cranberry sauce.');
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Appetiser');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP (1) @RecipeId9, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser') ORDER BY [RecipeTypeId];
            END;

            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER(LTRIM(RTRIM([Name]))) = LOWER(N'Duck Confit Croquettes with Cherry and Port Reduction'))
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [CreatedDate], [IsArchived])
                VALUES (N'Duck Confit Croquettes with Cherry and Port Reduction', N'Rich shredded duck confit enclosed in a creamy croquette and crisp panko crust, with a tart cherry–port sauce. Makes 16 croquettes; allow at least 2 hours chilling.', 35, 25, 8, SYSUTCDATETIME(), 0);
                DECLARE @RecipeId10 int = CONVERT(int, SCOPE_IDENTITY());
                DECLARE @Ingredients10 TABLE ([SortOrder] int PRIMARY KEY, [Name] nvarchar(150), [Quantity] decimal(18,2), [Unit] nvarchar(50), [Notes] nvarchar(250));
                INSERT INTO @Ingredients10 ([SortOrder], [Name], [Quantity], [Unit], [Notes]) VALUES
                    (1, N'Duck confit legs', 2, N'each', N'Fully cooked; about 300 g shredded meat'),
                    (2, N'Unsalted butter', 35, N'g', NULL),
                    (3, N'Plain flour', 85, N'g', N'35 g for sauce, 50 g for breading'),
                    (4, N'Whole milk', 250, N'ml', NULL),
                    (5, N'Dijon mustard', 1, N'tsp', NULL),
                    (6, N'Thyme', 1, N'tsp', N'Fresh leaves'),
                    (7, N'Black pepper', 0.5, N'tsp', NULL),
                    (8, N'Egg', 2, N'each', N'Beaten'),
                    (9, N'Panko breadcrumbs', 120, N'g', NULL),
                    (10, N'Sunflower oil', 500, N'ml', N'For frying, not all absorbed'),
                    (11, N'Cherries', 150, N'g', N'Pitted, fresh or frozen'),
                    (12, N'Ruby port', 100, N'ml', NULL),
                    (13, N'Balsamic vinegar', 1, N'tbsp', NULL),
                    (14, N'Honey', 1, N'tsp', NULL);
                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients10 i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));
                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId10, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients10 i
                CROSS APPLY (SELECT TOP (1) [IngredientId] FROM [Ingredient] WHERE LOWER([Name]) = LOWER(i.[Name]) ORDER BY [IngredientId]) e;
                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction]) VALUES
                    (@RecipeId10, 1, N'Remove duck skin and bones and shred the fully cooked meat. Melt butter, stir in 35 g flour for 1 minute, then gradually whisk in milk. Simmer until very thick.'),
                    (@RecipeId10, 2, N'Stir in duck, Dijon, thyme and pepper. Spread in a shallow tray, cool promptly and chill until firm, at least 2 hours.'),
                    (@RecipeId10, 3, N'Meanwhile simmer cherries, port, balsamic and honey 10–15 minutes until syrupy. Crush some cherries and keep warm or refrigerate for later.'),
                    (@RecipeId10, 4, N'Shape chilled duck mixture into 16 small logs or balls. Coat in remaining flour, beaten egg and panko. Chill for 15 minutes.'),
                    (@RecipeId10, 5, N'Fry in 175°C sunflower oil in small batches for 3–5 minutes until deep golden and steaming hot throughout. Drain on a rack and serve with a little warm cherry reduction.');
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Appetiser');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP (1) @RecipeId10, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser') ORDER BY [RecipeTypeId];
            END;

            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER(LTRIM(RTRIM([Name]))) = LOWER(N'Chicken, Leek and Wild Mushroom Vol-au-Vents'))
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [CreatedDate], [IsArchived])
                VALUES (N'Chicken, Leek and Wild Mushroom Vol-au-Vents', N'Mini buttery pastry shells filled with silky chicken, leeks, mushrooms and tarragon. Makes 12 appetisers.', 20, 25, 6, SYSUTCDATETIME(), 0);
                DECLARE @RecipeId11 int = CONVERT(int, SCOPE_IDENTITY());
                DECLARE @Ingredients11 TABLE ([SortOrder] int PRIMARY KEY, [Name] nvarchar(150), [Quantity] decimal(18,2), [Unit] nvarchar(50), [Notes] nvarchar(250));
                INSERT INTO @Ingredients11 ([SortOrder], [Name], [Quantity], [Unit], [Notes]) VALUES
                    (1, N'Vol-au-vent cases', 12, N'each', N'Mini; bake if raw according to packet instructions.'),
                    (2, N'Chicken breast', 250, N'g', N'Diced small'),
                    (3, N'Leek', 1, N'each', N'Washed, finely chopped'),
                    (4, N'Mixed mushrooms', 180, N'g', N'Wild or cultivated, finely chopped'),
                    (5, N'Unsalted butter', 25, N'g', NULL),
                    (6, N'Olive oil', 1, N'tbsp', NULL),
                    (7, N'Garlic', 1, N'clove', N'Minced'),
                    (8, N'Plain flour', 15, N'g', NULL),
                    (9, N'Chicken stock', 120, N'ml', NULL),
                    (10, N'Double cream', 100, N'ml', NULL),
                    (11, N'Dijon mustard', 1, N'tsp', NULL),
                    (12, N'Tarragon', 1, N'tbsp', N'Fresh, chopped'),
                    (13, N'Lemon juice', 1, N'tsp', NULL),
                    (14, N'Salt', 0.25, N'tsp', NULL),
                    (15, N'Black pepper', 0.5, N'tsp', NULL);
                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients11 i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));
                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId11, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients11 i
                CROSS APPLY (SELECT TOP (1) [IngredientId] FROM [Ingredient] WHERE LOWER([Name]) = LOWER(i.[Name]) ORDER BY [IngredientId]) e;
                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction]) VALUES
                    (@RecipeId11, 1, N'Bake or warm the pastry cases according to their packet instructions. Reserve the lids if provided.'),
                    (@RecipeId11, 2, N'Heat oil and half the butter. Sear chicken pieces, then transfer temporarily to a plate. Add remaining butter, leek and mushrooms; cook until soft and the mushrooms have lost their moisture. Stir in garlic.'),
                    (@RecipeId11, 3, N'Stir in flour for 1 minute, gradually add stock and cream, then return chicken and simmer gently until thick and chicken has reached 70°C for 2 minutes throughout.'),
                    (@RecipeId11, 4, N'Stir in Dijon, tarragon, lemon juice and seasoning. The filling should be creamy but thick enough not to leak; reduce briefly if needed.'),
                    (@RecipeId11, 5, N'Spoon hot filling into crisp pastry shells just before serving and finish with fresh tarragon.');
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Appetiser');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP (1) @RecipeId11, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser') ORDER BY [RecipeTypeId];
            END;

            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER(LTRIM(RTRIM([Name]))) = LOWER(N'Crispy Polenta with Lemon Whipped Ricotta and Roasted Tomatoes'))
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [CreatedDate], [IsArchived])
                VALUES (N'Crispy Polenta with Lemon Whipped Ricotta and Roasted Tomatoes', N'Golden polenta squares topped with smooth lemon ricotta, slow-roasted cherry tomatoes and basil oil. Makes 16 vegetarian canapés; chill polenta until firm.', 25, 45, 8, SYSUTCDATETIME(), 0);
                DECLARE @RecipeId12 int = CONVERT(int, SCOPE_IDENTITY());
                DECLARE @Ingredients12 TABLE ([SortOrder] int PRIMARY KEY, [Name] nvarchar(150), [Quantity] decimal(18,2), [Unit] nvarchar(50), [Notes] nvarchar(250));
                INSERT INTO @Ingredients12 ([SortOrder], [Name], [Quantity], [Unit], [Notes]) VALUES
                    (1, N'Instant polenta', 180, N'g', NULL),
                    (2, N'Vegetable stock', 750, N'ml', NULL),
                    (3, N'Unsalted butter', 20, N'g', NULL),
                    (4, N'Parmesan-style hard cheese', 40, N'g', N'Vegetarian rennet, grated'),
                    (5, N'Olive oil', 4, N'tbsp', N'Divided'),
                    (6, N'Cherry tomatoes', 250, N'g', NULL),
                    (7, N'Garlic', 1, N'clove', N'Minced'),
                    (8, N'Ricotta', 200, N'g', N'Drained'),
                    (9, N'Lemon', 0.5, N'each', N'Zest and juice'),
                    (10, N'Basil', 15, N'g', N'Fresh'),
                    (11, N'Salt', 0.25, N'tsp', NULL),
                    (12, N'Black pepper', 0.5, N'tsp', NULL);
                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients12 i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));
                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId12, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients12 i
                CROSS APPLY (SELECT TOP (1) [IngredientId] FROM [Ingredient] WHERE LOWER([Name]) = LOWER(i.[Name]) ORDER BY [IngredientId]) e;
                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction]) VALUES
                    (@RecipeId12, 1, N'Cook polenta in vegetable stock according to packet instructions, whisking until thick. Stir in butter, cheese and pepper. Spread 2 cm thick into a lined small tray and refrigerate once cooled until firm.'),
                    (@RecipeId12, 2, N'Roast cherry tomatoes with 1 tbsp oil, garlic and salt at 160°C fan for 25–35 minutes until softened and concentrated.'),
                    (@RecipeId12, 3, N'Whip drained ricotta with lemon zest, a teaspoon of juice and a little pepper until creamy. Blitz basil with 2 tbsp olive oil and a pinch of salt; strain if desired.'),
                    (@RecipeId12, 4, N'Cut cold polenta into 16 squares. Brush with remaining oil and pan-fry in batches until crisp and golden on both broad sides, or bake at 200°C fan until crisp.'),
                    (@RecipeId12, 5, N'Top with a dollop of ricotta, roasted tomato and a few drops of basil oil just before serving.');
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Appetiser');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP (1) @RecipeId12, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser') ORDER BY [RecipeTypeId];
            END;

            IF NOT EXISTS (SELECT 1 FROM [Recipe] WHERE LOWER(LTRIM(RTRIM([Name]))) = LOWER(N'Braised Beef Short Rib Brioche Sliders'))
            BEGIN
                INSERT INTO [Recipe] ([Name], [Description], [PrepTimeMinutes], [CookTimeMinutes], [Servings], [CreatedDate], [IsArchived])
                VALUES (N'Braised Beef Short Rib Brioche Sliders', N'Mini toasted brioche buns with deeply savoury braised beef short rib, Gruyère, caramelised onion and Dijon mayonnaise. Makes 12 sliders.', 25, 190, 6, SYSUTCDATETIME(), 0);
                DECLARE @RecipeId13 int = CONVERT(int, SCOPE_IDENTITY());
                DECLARE @Ingredients13 TABLE ([SortOrder] int PRIMARY KEY, [Name] nvarchar(150), [Quantity] decimal(18,2), [Unit] nvarchar(50), [Notes] nvarchar(250));
                INSERT INTO @Ingredients13 ([SortOrder], [Name], [Quantity], [Unit], [Notes]) VALUES
                    (1, N'Beef short ribs', 1000, N'g', N'Bone-in'),
                    (2, N'Sunflower oil', 1, N'tbsp', NULL),
                    (3, N'Onion', 3, N'each', N'1 diced for braise, 2 sliced for topping'),
                    (4, N'Carrot', 1, N'each', N'Diced'),
                    (5, N'Garlic', 3, N'clove', N'Crushed'),
                    (6, N'Tomato paste', 1, N'tbsp', NULL),
                    (7, N'Beef stock', 400, N'ml', NULL),
                    (8, N'Red wine', 200, N'ml', N'Or additional beef stock'),
                    (9, N'Thyme', 3, N'sprig', NULL),
                    (10, N'Bay leaves', 2, N'each', NULL),
                    (11, N'Salt', 0.5, N'tsp', NULL),
                    (12, N'Black pepper', 0.5, N'tsp', NULL),
                    (13, N'Mini brioche buns', 12, N'each', NULL),
                    (14, N'Gruyère', 150, N'g', N'Sliced'),
                    (15, N'Unsalted butter', 20, N'g', NULL),
                    (16, N'Mayonnaise', 100, N'g', NULL),
                    (17, N'Dijon mustard', 1, N'tbsp', NULL),
                    (18, N'Balsamic vinegar', 1, N'tsp', NULL);
                INSERT INTO [Ingredient] ([Name], [DefaultUnit])
                SELECT i.[Name], i.[Unit] FROM @Ingredients13 i
                WHERE NOT EXISTS (SELECT 1 FROM [Ingredient] e WHERE LOWER(e.[Name]) = LOWER(i.[Name]));
                INSERT INTO [RecipeIngredient] ([RecipeId], [IngredientId], [Quantity], [Unit], [Notes], [SortOrder])
                SELECT @RecipeId13, e.[IngredientId], i.[Quantity], i.[Unit], i.[Notes], i.[SortOrder]
                FROM @Ingredients13 i
                CROSS APPLY (SELECT TOP (1) [IngredientId] FROM [Ingredient] WHERE LOWER([Name]) = LOWER(i.[Name]) ORDER BY [IngredientId]) e;
                INSERT INTO [RecipeStep] ([RecipeId], [StepNumber], [Instruction]) VALUES
                    (@RecipeId13, 1, N'Heat oven to 150°C fan. Season ribs and brown well in oil in an ovenproof casserole. Remove, then soften diced onion and carrot. Stir in garlic and tomato paste.'),
                    (@RecipeId13, 2, N'Pour in wine and boil briefly to deglaze; add stock, bay and thyme. Return ribs, cover and braise 2½–3 hours until the meat pulls easily from the bone. Add a little stock if needed.'),
                    (@RecipeId13, 3, N'Remove bones and excess fat, shred the beef and reduce the braising liquid until glossy. Toss meat with enough sauce to moisten without making it soggy.'),
                    (@RecipeId13, 4, N'Slowly cook the remaining sliced onions in butter until golden, about 20–25 minutes. Stir in balsamic vinegar. Mix mayonnaise with Dijon.'),
                    (@RecipeId13, 5, N'Toast split brioche buns. Add mustard mayonnaise and a small mound of hot beef, top with Gruyère and briefly grill until melted. Add caramelised onion, close buns and serve warm.');
                IF NOT EXISTS (SELECT 1 FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser'))
                    INSERT INTO [RecipeType] ([Name]) VALUES (N'Appetiser');
                INSERT INTO [RecipeRecipeType] ([RecipeId], [RecipeTypeId])
                SELECT TOP (1) @RecipeId13, [RecipeTypeId] FROM [RecipeType] WHERE LOWER([Name]) = LOWER(N'Appetiser') ORDER BY [RecipeTypeId];
            END;
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        // Preserve user-edited recipes and any meal-plan references.
    }
}
