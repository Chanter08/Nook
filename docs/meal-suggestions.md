# Smart meal suggestions

## Request flow
Meals and Add Meal use the same React component, `src/components/meals/MealSuggestions.tsx`.
It calls GET /api/meal-plan/suggestions with the local date, target date, optional meal type, mode and maximum missing/unverified ingredient count.
MealPlanEndpoints validates the request. MealSuggestionService uses EF Core to load saved recipes, pantry and uncooked planned meals, then ranks candidate recipes in memory.

## Allocation and ranking
The pantry stores total quantities in its base unit. The engine reuses RecipeCookingService's exact normalized-name and unit/package conversion helpers. It never assumes density or package size. Stock with expiry before the target date is excluded; known expiry batches are consumed first in the simulated balance. Each candidate gets a separate balance to prevent double counting across ingredients.
Existing uncooked plans from today through the later of today + 7 days or the target date are reserved in date order at each recipe's saved servings. This is a conservative estimate, not a persisted reservation. Cooked plans are not reserved twice. Scores combine fractional ingredient coverage, urgency, recent cooking history and known prep/cook time; the weights vary by mode.
Suggestions are read-only: only the existing meal-plan submit action saves a meal. Actual stock is changed only by the cooking workflow.

## Common kitchen staples
By default, untracked water, salt, olive oil and black pepper (including a narrow set of common aliases) are assumed available. They are excluded from both the missing allowance and coverage denominator and shown separately in results. If a matching pantry row exists, its actual quantity, unit and expiry are respected, even if it is empty or expired. Yeast, flour, eggs, butter and specialty oils are not assumed. Recipes consisting exclusively of assumed staples do not become matches. Turn off the checkbox to require exact tracked inventory. This setting affects suggestions only, not cooking deductions or recipe contents.

## Limitations and future work
Exact name matching except the narrow staple aliases when enabled; incompatible or unknown amounts are marked unverified. Percent is mean ingredient quantity coverage, not a probability or nutritional measure. Expiry is tracked per pantry row, not individual physical packages. Each suggested recipe is evaluated separately, so selecting two dinner recipes does not guarantee their combined stock suffices. Saved serving counts are used because plan entries do not persist custom servings. Missing ingredients are shown but not automatically added to shopping. External discovery/import, alias mapping, and combined meal allocation are follow-up work. No schema migration or new API key is needed.
