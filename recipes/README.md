# Recipe files

A recipe file adds a recipe through the app: **Meals → + → Fill in from a recipe file**, review it, then **Save recipe**.
Nothing is saved before the review. Don't add recipes with database migrations; the older recipe
migrations stay only because they already ran on the live database.

```json
{
  "name": "Lemon Rice",
  "description": "Optional text",
  "prepTimeMinutes": 10,
  "cookTimeMinutes": 20,
  "servings": 2,
  "imageUrl": null,
  "calories": 420,
  "proteinGrams": 9,
  "carbohydrateGrams": 70,
  "fatGrams": 11,
  "mealTypes": ["Dinner"],
  "cuisines": ["Indian"],
  "ingredients": [{ "name": "Rice", "quantity": 160, "unit": "g", "notes": "rinsed" }],
  "steps": [{ "instruction": "Boil the rice." }]
}
```

Only `name`, `ingredients` and `steps` are required. Nutrition is per serving. Unknown fields are ignored.
`npm test` checks that every file in `imports/` can be read.
