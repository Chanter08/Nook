using Nook.Api.DTOs;

namespace Nook.Api.Services;

// Original, deliberately simple recipe drafts, not scraped from publishers.
// Nutrition is left unknown until measured or reviewed. No external images.
public sealed class EverydayRecipeProvider : IOnlineRecipeProvider
{
    public string Id => "everyday";
    public Task<IReadOnlyList<WebRecipe>> GetAsync(CancellationToken ct) =>
        Task.FromResult<IReadOnlyList<WebRecipe>>(Recipes);

    public static IReadOnlyList<WebRecipe> Recipes { get; } =
    [
        Make("braised-short-ribs", "Braised Beef Short Ribs with Mash", "French", 15, 180, ["Lunch", "Dinner"],
            [("Beef short ribs", 700m, "g"), ("Potatoes", 400m, "g"), ("Carrot", 150m, "g"), ("Onion", 100m, "g"), ("Beef stock", 400m, "ml"), ("Red wine", 150m, "ml"), ("Tomato paste", 15m, "g"), ("Butter", 20m, "g"), ("Olive oil", 10m, "ml")],
            ["Season and brown the ribs in oil in an ovenproof casserole. Remove them, then soften diced onion and carrot.", "Stir in tomato paste, deglaze with wine and stock, and return the ribs. Cover and braise at 150°C fan until fork-tender, about 2½–3 hours.", "Boil peeled potatoes until tender; drain and mash with butter. Skim excess fat from the braising liquid and reduce if needed. Serve the ribs with mash and gravy."]),
        Make("steak-potatoes", "Steak with Garlic Roasted Potatoes", "Mediterranean", 10, 35, ["Lunch", "Dinner"],
            [("Sirloin steak", 400m, "g"), ("Potatoes", 450m, "g"), ("Garlic", 2m, "cloves"), ("Butter", 15m, "g"), ("Olive oil", 20m, "ml"), ("Rocket", 50m, "g")],
            ["Cut potatoes into wedges and toss with oil and garlic. Roast at 210°C fan until golden and tender.", "Season steak and sear in a hot pan with a little oil. Baste with butter; cook whole-cut beef to at least 63°C and rest for three minutes.", "Slice across the grain and serve with potatoes and rocket."]),
        Make("chicken-shawarma", "Chicken Shawarma Rice Bowls", "Middle Eastern", 15, 25, ["Lunch", "Dinner"],
            [("Chicken thighs", 400m, "g"), ("Basmati rice", 140m, "g"), ("Greek yogurt", 100m, "g"), ("Lemon", 1m, "each"), ("Cucumber", 150m, "g"), ("Garlic", 2m, "cloves"), ("Ground cumin", 3m, "g"), ("Paprika", 3m, "g"), ("Olive oil", 15m, "ml")],
            ["Mix yogurt, lemon, garlic, cumin and paprika. Coat the chicken; refrigerate if marinating ahead.", "Cook the rice. Roast chicken at 200°C fan until the thickest part reaches 74°C.", "Slice chicken and serve over rice with cucumber and yogurt dressing."]),
        Make("teriyaki-chicken", "Teriyaki Chicken Rice Bowls", "Japanese", 10, 20, ["Lunch", "Dinner"],
            [("Chicken thighs", 350m, "g"), ("Jasmine rice", 140m, "g"), ("Broccoli", 200m, "g"), ("Soy sauce", 30m, "ml"), ("Honey", 20m, "g"), ("Ginger", 10m, "g"), ("Garlic", 2m, "cloves")],
            ["Cook rice and steam broccoli.", "Cut chicken into pieces and pan-fry until cooked to 74°C. Stir in soy, honey, ginger and garlic; simmer until glossy.", "Serve the chicken and broccoli over rice."]),
        Make("beef-stir-fry", "Beef and Pepper Stir-Fry", "Chinese", 15, 15, ["Lunch", "Dinner"],
            [("Sirloin steak", 350m, "g"), ("Bell pepper", 200m, "g"), ("Egg noodles", 160m, "g"), ("Soy sauce", 30m, "ml"), ("Garlic", 2m, "cloves"), ("Ginger", 10m, "g"), ("Cornflour", 8m, "g"), ("Vegetable oil", 15m, "ml")],
            ["Slice beef thinly against the grain and toss with cornflour and a little soy sauce. Cook noodles according to the packet.", "Stir-fry beef in a hot pan in batches, then stir-fry sliced pepper with garlic and ginger. Return beef and cook through.", "Add drained noodles and remaining soy sauce; toss until hot."]),
        Make("beef-bourguignon", "Beef Bourguignon with Potatoes", "French", 20, 150, ["Lunch", "Dinner"],
            [("Beef chuck", 450m, "g"), ("Potatoes", 400m, "g"), ("Carrot", 150m, "g"), ("Mushrooms", 150m, "g"), ("Onion", 100m, "g"), ("Red wine", 200m, "ml"), ("Beef stock", 250m, "ml"), ("Tomato paste", 15m, "g"), ("Olive oil", 15m, "ml")],
            ["Brown cubed beef in oil. Soften onion and carrot, add tomato paste, wine and stock, and return the beef.", "Cover and simmer gently until beef is tender, about two hours; add browned mushrooms towards the end.", "Boil potatoes separately and serve with the stew."]),
        Make("beef-lasagne", "Easy Beef Lasagne", "Italian", 20, 45, ["Lunch", "Dinner"],
            [("Beef mince", 300m, "g"), ("Lasagne sheets", 150m, "g"), ("Passata", 350m, "g"), ("Onion", 100m, "g"), ("Milk", 250m, "ml"), ("Butter", 20m, "g"), ("Plain flour", 20m, "g"), ("Mozzarella", 100m, "g")],
            ["Brown mince and diced onion. Add passata, season and simmer for 15 minutes.", "Make a white sauce by cooking butter and flour together, then whisking in milk until thickened.", "Layer meat sauce, pasta and white sauce in a small baking dish. Top with cheese and bake at 180°C fan until bubbling and pasta is tender."]),
        Make("chicken-pesto-pasta", "Chicken Pesto Pasta", "Italian", 10, 20, ["Lunch", "Dinner"],
            [("Chicken breast", 350m, "g"), ("Pasta", 160m, "g"), ("Pesto", 40m, "g"), ("Cherry tomatoes", 150m, "g"), ("Parmesan", 20m, "g")],
            ["Boil pasta until al dente; save some cooking water.", "Dice chicken, season and pan-fry to 74°C. Add halved tomatoes until softened.", "Toss pasta with chicken, pesto and a splash of pasta water. Finish with parmesan."]),
        Make("mushroom-risotto", "Mushroom and Parmesan Risotto", "Italian", 10, 30, ["Lunch", "Dinner"],
            [("Arborio rice", 160m, "g"), ("Mushrooms", 250m, "g"), ("Onion", 80m, "g"), ("Vegetable stock", 650m, "ml"), ("Parmesan", 40m, "g"), ("Butter", 20m, "g"), ("Olive oil", 10m, "ml")],
            ["Brown sliced mushrooms in oil and set aside. Soften finely diced onion and toast rice.", "Add hot stock gradually, stirring until rice is creamy and tender.", "Fold in mushrooms, butter and parmesan and season to taste."]),
        Make("chicken-fajitas", "Chicken and Pepper Fajitas", "Mexican", 15, 15, ["Lunch", "Dinner"],
            [("Chicken breast", 350m, "g"), ("Bell pepper", 200m, "g"), ("Onion", 100m, "g"), ("Tortillas", 4m, "each"), ("Greek yogurt", 60m, "g"), ("Lime", 1m, "each"), ("Paprika", 3m, "g"), ("Ground cumin", 3m, "g"), ("Olive oil", 10m, "ml")],
            ["Slice chicken and vegetables. Toss chicken with oil and spices.", "Cook chicken in a hot skillet to 74°C. Cook peppers and onion until tender-crisp.", "Warm tortillas and fill with chicken, vegetables, yogurt and lime."]),
        Make("pork-belly-rice", "Sticky Soy Pork Belly Rice Bowls", "Chinese", 10, 45, ["Lunch", "Dinner"],
            [("Pork belly", 350m, "g"), ("Jasmine rice", 140m, "g"), ("Cucumber", 150m, "g"), ("Soy sauce", 30m, "ml"), ("Honey", 20m, "g"), ("Garlic", 2m, "cloves"), ("Rice vinegar", 10m, "ml")],
            ["Cut pork belly into small cubes, season and roast at 190°C fan until browned and tender, turning halfway.", "Cook rice; mix soy sauce, honey, garlic and vinegar and simmer to a glaze.", "Toss cooked pork in glaze and serve with rice and sliced cucumber."]),
        Make("chickpea-curry", "Chickpea and Coconut Curry", "Indian", 10, 25, ["Lunch", "Dinner"],
            [("Chickpeas", 400m, "g"), ("Coconut milk", 200m, "ml"), ("Chopped tomatoes", 200m, "g"), ("Onion", 100m, "g"), ("Curry powder", 8m, "g"), ("Garlic", 2m, "cloves"), ("Basmati rice", 140m, "g")],
            ["Use cooked, drained chickpeas. Soften onion and garlic in a little oil; stir in curry powder.", "Add chickpeas, tomatoes and coconut milk. Simmer for 20 minutes until thickened.", "Cook rice separately and serve with curry."]),
        Make("shrimp-garlic-pasta", "Garlic and Lemon Shrimp Pasta", "Italian", 10, 15, ["Lunch", "Dinner"],
            [("Shrimp", 250m, "g"), ("Pasta", 160m, "g"), ("Lemon", 1m, "each"), ("Garlic", 3m, "cloves"), ("Olive oil", 15m, "ml"), ("Parsley", 10m, "g")],
            ["Boil pasta; reserve a little cooking water.", "Sauté garlic in oil, add peeled shrimp and cook until opaque and cooked through.", "Toss pasta with shrimp, lemon juice, parsley and pasta water."]),
        Make("cod-potatoes", "Lemon Cod Tray Bake", "Mediterranean", 10, 35, ["Lunch", "Dinner"],
            [("Cod", 300m, "g"), ("Potatoes", 400m, "g"), ("Cherry tomatoes", 150m, "g"), ("Lemon", 1m, "each"), ("Olive oil", 20m, "ml"), ("Garlic", 2m, "cloves")],
            ["Slice potatoes and roast with oil and garlic at 200°C fan until almost tender.", "Add cod and tomatoes, season and squeeze over lemon. Roast until the fish reaches 63°C and flakes easily.", "Serve with the roasted potatoes and tomatoes."]),
        Make("sausage-pasta", "Sausage and Tomato Pasta", "Italian", 10, 25, ["Lunch", "Dinner"],
            [("Sausages", 300m, "g"), ("Pasta", 160m, "g"), ("Passata", 300m, "g"), ("Onion", 80m, "g"), ("Garlic", 2m, "cloves"), ("Parmesan", 20m, "g")],
            ["Brown sausage meat with diced onion; cook thoroughly. Add garlic and passata and simmer.", "Cook pasta until al dente. Toss with sauce and a little pasta water.", "Finish with parmesan."]),
        Make("chicken-potato-tray", "Lemon and Herb Chicken Tray Bake", "Mediterranean", 10, 40, ["Lunch", "Dinner"],
            [("Chicken thighs", 400m, "g"), ("Potatoes", 450m, "g"), ("Carrot", 150m, "g"), ("Lemon", 1m, "each"), ("Garlic", 2m, "cloves"), ("Dried oregano", 3m, "g"), ("Olive oil", 20m, "ml")],
            ["Toss chopped potatoes and carrot with oil, oregano and garlic; place on a tray.", "Season chicken and place over vegetables with lemon. Roast at 200°C fan until potatoes are tender and chicken reaches 74°C.", "Serve with the pan juices."]),
        Make("beef-tacos", "Beef Tacos with Lettuce and Tomato", "Mexican", 10, 15, ["Lunch", "Dinner"],
            [("Beef mince", 300m, "g"), ("Tortillas", 4m, "each"), ("Lettuce", 80m, "g"), ("Cherry tomatoes", 120m, "g"), ("Cheddar", 50m, "g"), ("Paprika", 3m, "g"), ("Ground cumin", 3m, "g")],
            ["Brown mince with cumin and paprika until cooked through.", "Warm tortillas and prepare lettuce, tomatoes and grated cheese.", "Fill tortillas with hot beef and toppings."]),
        Make("overnight-oats", "Apple Cinnamon Overnight Oats", "American", 10, 0, ["Breakfast"],
            [("Oats", 100m, "g"), ("Milk", 200m, "ml"), ("Greek yogurt", 120m, "g"), ("Apple", 150m, "g"), ("Cinnamon", 2m, "g")],
            ["Mix oats, milk, yogurt and cinnamon in two containers.", "Add chopped apple, cover and refrigerate overnight. Serve chilled."]),
        Make("egg-toast", "Scrambled Eggs on Toast", "British", 5, 8, ["Breakfast", "Lunch"],
            [("Eggs", 4m, "each"), ("Bread", 4m, "each"), ("Butter", 10m, "g")],
            ["Toast the bread. Whisk eggs with a pinch of salt.", "Melt butter over low heat and gently scramble until set. Serve on toast."]),
        Make("yogurt-fruit", "Greek Yogurt and Fruit Bowl", "Mediterranean", 5, 0, ["Breakfast", "Snack"],
            [("Greek yogurt", 300m, "g"), ("Banana", 1m, "each"), ("Oats", 40m, "g"), ("Honey", 10m, "g")],
            ["Divide yogurt between two bowls. Add sliced banana, oats and honey."])
    ];

    private static WebRecipe Make(string id,string name,string cuisine,int prep,int cook,string[] types,
        (string Name,decimal Qty,string Unit)[] ingredients,string[] steps) =>
        new("everyday:"+id,"Nook Everyday","", "Original Nook recipe","",
            new CreateRecipeRequest { Name=name, Servings=2, PrepTimeMinutes=prep, CookTimeMinutes=cook,
                MealTypes=types.ToList(), Cuisines=[cuisine],
                Ingredients=ingredients.Select(i=>new CreateRecipeIngredientRequest{Name=i.Name,Quantity=i.Qty,Unit=i.Unit}).ToList(),
                Steps=steps.Select(s=>new CreateRecipeStepRequest{Instruction=s}).ToList() },
            Attribution:"Original recipe drafted for Nook; review before cooking. Not independently kitchen-tested.");
}
