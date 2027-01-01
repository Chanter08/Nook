# 04 — API and database reference

[Home](../../README.md) · [Features](03-features.md)

## Reading the API

The routes below are declared in the corresponding *Endpoints.cs file in server/Nook.Api/Endpoints. Prefix plus relative path gives the full URL. IDs shown as :id are placeholders; actual ASP.NET route constraints are defined in the code (many are integers; subscription IDs are GUIDs). Request payloads and query parameters are defined by the endpoint signature, DTOs and matching src/api wrapper. This index is not a generated OpenAPI schema.

| Prefix | Methods and relative paths |
|---|---|
| /health | GET |
| /api/auth | GET /status; POST /login, /logout, /setup, /code, /join, /password |
| /api/members | GET /; PUT /me; DELETE /:id, /devices/:id. Owners: POST /invites, /:id/reset; PUT /household, /:id/role; DELETE /invites/:id |
| /api/fitness | GET /, /people, /shared/:ownerId; PATCH /profile, /days/:date; PUT and DELETE /shares/:viewerId; GET, PUT and DELETE /workouts for workouts imported from another app. Always the signed-in person's own log, except /shared. 403 with `needsMember` without a personal login |
| /api/calendar | GET /upcoming |
| /api/chores | GET /; POST /; PUT /:id; PATCH /:id/complete, /:id/restore; DELETE /:id |
| /api/recipes | GET /, /options, /:id; POST /; PUT /:id, /:id/categories; DELETE /:id (archives) |
| /api/recipes (cooking) | GET /:id/cook/preview, /:id/cooks; POST /:id/cook, /cooks/:cookingId/undo |
| /api/meal-plan | GET /week, /suggestions; POST /weekly-draft, /weekly-save, /, /batch; PATCH /:id/move; DELETE /:id |
| /api/discover | GET /search, /:externalId |
| /api/shopping | GET /, /catalog/search; POST /items, /from-recipe/:recipeId; PATCH /items/:itemId/complete, /items/:itemId/uncomplete; DELETE /completed |
| /api/pantry | GET /; POST /items, /receipt/scan, /receipt/import; PUT /items/:itemId; DELETE /items/:itemId |
| /api/plants | GET /, /weather, /:id, /:id/advice; POST /, /:id/observations, /:id/care, /care/bulk, /analyze; PUT /:id; DELETE /:id |
| /api/household | GET /maintenance, /maintenance/:id/history, /expenses, /recurring-expenses, /readings; POST /maintenance, /maintenance/:id/complete, /expenses, /recurring-expenses, /readings; PUT /maintenance/:id, /expenses/:id, /recurring-expenses/:id, /readings/:id; DELETE /maintenance/:id, /expenses/:id, /readings/:id |
| /api/push | GET /public-key, /subscriptions/:id; POST /subscriptions, /native/android, /subscriptions/:id/test; PUT /subscriptions/:id, /native/android/:id/token; DELETE /subscriptions/:id |
| /api/smart-home | GET /devices; PUT /sync-boxes/:entityId/inputs; POST /sync-boxes/:entityId/command, /televisions/:entityId/command, /devices/:entityId/reload, /devices/:entityId/command |

Examples against **local development** (read only):

```powershell
$api = 'http://localhost:5030'
Invoke-RestMethod "$api/health"
Invoke-RestMethod "$api/api/shopping"
Invoke-RestMethod "$api/api/meal-plan/week?start=2026-12-14"
Invoke-RestMethod "$api/api/pantry"
```

Use browser Network tab to inspect exact request JSON and headers. Typical HTTP outcomes: 200 success, 204 success without a response body, 400 invalid input, 401 with `signInRequired` when sign-in is required and the request has no session, 404 missing resource or unknown /api route, 409 conflict (e.g. pantry overspend, conflicting meal slot), 503 unavailable dependency or database. Specific endpoints may return other codes. A JSON error message is preferred; frontend ApiError carries the status. Do not return success on a failed write.

## Database map

```mermaid
erDiagram
  Recipe ||--o{ RecipeIngredient : contains
  Ingredient ||--o{ RecipeIngredient : identifies
  Recipe ||--o{ RecipeStep : has
  Recipe ||--o{ RecipeRecipeType : categorized
  RecipeType ||--o{ RecipeRecipeType : assigned
  Recipe ||--o{ RecipeCuisine : categorized
  Cuisine ||--o{ RecipeCuisine : assigned
  Recipe ||--o{ MealPlanEntry : scheduled
  Recipe ||--o{ CookedRecipe : recorded
  CookedRecipe ||--o{ CookedIngredientUsage : logs
  ShoppingList ||--o{ ShoppingListItem : contains
  MaintenanceTask ||--o{ MaintenanceLog : records
  RecurringExpense |o--o{ HouseholdExpense : generates
  PushSubscription ||--o{ PushDelivery : records
  Household ||--o{ HouseholdMember : has
  AppUser ||--o| HouseholdMember : joins
  AppUser ||--o{ UserSession : "signs in"
  UserSession |o--o{ PushSubscription : "reminds"
  Household ||--o{ HouseholdInvite : offers
  HouseholdMember ||--o| FitnessProfile : plans
  HouseholdMember ||--o{ FitnessDay : logs
  HouseholdMember ||--o{ FitnessWorkout : imported
  HouseholdMember ||--o{ FitnessShare : shares
```

This is a conceptual subset of the relationships, not a complete physical ERD. For the authoritative schema, inspect Data/NookDbContext.cs, Data/Migrations and the SQL migration history. Some tables are created via SQL migrations rather than modeled by EF.

| Area | Entity/table concepts | Important constraint |
|---|---|---|
| Recipe | Recipe, Ingredient, RecipeIngredient, RecipeStep, Cuisine, RecipeType, join tables | Recipe types/cuisines many-to-many |
| Meal plan | MealPlanEntry | Unique date + meal type + slot |
| Shopping | ShoppingList, ShoppingListItem, ShoppingCatalogItem | Unique normalized catalogue name |
| Pantry | PantryItem | Name/expiry indexes; decimal quantities/package sizes |
| Cooking | CookedRecipe, CookedIngredientUsage | Preserve usage history; stock mutation and undo are transactional |
| Finance | HouseholdExpense, RecurringExpense, ReceiptImportRecord | Unique recurring definition/month; receipt hash primary key |
| Maintenance | MaintenanceTask, MaintenanceLog | Completion history linked to task |
| Utilities | UtilityReading | Decimal reading precision; calculation is client-side |
| Notifications | PushSubscription, PushDelivery | Unique endpoint and subscription/event key |
| Members | Household, AppUser, HouseholdMember, UserSession, HouseholdInvite | Unique username; only hashes of passwords, session tokens and codes are stored |
| Fitness | FitnessProfile, FitnessDay, FitnessWorkout, FitnessShare | One JSON document per person, per person and day, and per imported workout; Version guards concurrent changes; deleted with the member |
| Chores | Chore | Completion/due date index; RecurrenceDay keeps a monthly chore on its original day after short months |
| Plants | Plant tables in garden migrations | Endpoint SQL and migrations are authoritative |

Money is represented with decimal precision (household amounts 12,2); utility readings 18,3; pantry/shopping quantities and package sizes commonly 10,2. Check mapping before changing precision or unit conversions. The SQL database is shared by clients: browser state is not a substitute for persistence.

## EF migrations for developers

From root, first make sure the connection string points to NookDev:

```powershell
dotnet tool restore
dotnet ef migrations list --project server/Nook.Api
dotnet ef migrations add DescribeYourChange --project server/Nook.Api --output-dir Data/Migrations
dotnet run --project server/Nook.Api -- --verify-migrations
dotnet run --project server/Nook.Api -- --migrate
```

Inspect the generated Up/Down and snapshot before applying. For data-only changes, review SQL carefully, especially duplicate conditions and reversibility. Never rewrite a migration already applied on a shared environment. Don't blindly call database update with an older target in production: Down can delete data.

The application supports three special commands:
- --verify-migrations: metadata-only model/snapshot consistency check.
- --migrate: apply pending migrations against configured SQL and exit.
- --verify-dinner-slots: test two dinners on an empty future day inside a rolled-back SQL transaction; requires existing recipes and a reachable DB. Explicitly target the intended environment.

## Data integrity checklist

When changing an endpoint, validate inputs server-side even if the UI validates them. Match the DTO across client and server. Make related writes atomic, enforce important invariants in SQL as appropriate, design retries to be idempotent and avoid race conditions between devices. Test error and rollback paths. Do not log receipt images, credentials, private URLs or full household data.

For backup and restore, see the [operations runbook](05-operations.md).
