# 03 — Feature guide and code ownership

[Home](../../README.md) · [API and data](04-api-and-data.md)

Paths below are relative to the repository. Backend short names are under server/Nook.Api; UI paths are under src. This is a navigational index, not a claim that every line of every feature was independently executed.

## Navigation

Five tabs, in components/BottomNavigation.tsx: Home, Meals, Shopping, Fitness and House. Each tab lists the pages reached through it, so it stays lit on them. A new area normally becomes a row on House, not a new tab.

- **Shopping** switches between To buy (`/shopping`) and Pantry (`/pantry`), see components/shopping/ShoppingTabs.tsx.
- **House** (`/house`, pages/House.tsx) lists Chores (`/us`), Calendar (`/plans`), Maintenance, Finances, Utilities, Smart Home and Plants. The short notes beside the rows come from lib/houseStatus.ts.
- **Settings** (`/settings`, the cog on Home and House) holds the household and account, dark mode and notifications. Old links to `/us#notifications` are sent there.

On a tab with sections, components/SectionHeader.tsx puts the section switch and at most two actions in one row. The title is only read out, because the tab bar already shows it. Keep it to three sections, and add no second row of navigation under it.

Two rules keep screens short. Deleting lives inside Edit or More, never beside the main action. Settings that most people leave alone are folded under More options (components/ui/MoreOptions.tsx), which opens itself if a field inside is invalid.

## Home and plans

Home answers three questions: what's next to eat, what needs doing today, and what the next few days look like. Chores, bills and maintenance can be ticked off in the Today list (lib/todayItems.ts decides what is late, due or coming up); bills and one-off chores can be undone. A planned meal stays on Home until it is marked as cooked, or three hours after its usual time. The full weekly planner is under Meals → Meal plan (`/meals?view=week`, components/meals/WeekPlan.tsx), next to Recipes. Discover opens from Recipes. Plans is a planning screen; the calendar also incorporates local waste schedule logic and duty markers used in meal planning. Begin with pages/Home.tsx, pages/Plans.tsx, components/home, lib/homeDashboard.ts, lib/wasteSchedule.ts and hooks/useMealPlan.ts. Backend: MealPlanEndpoints, CalendarEndpoints, CalendarService.

## Household and members

One server holds one household. **Settings → Set up your household** creates it: the first person becomes the owner, all existing data stays, and from then on everyone needs their own login. Until someone does this, Nook works as before (open, or with the shared NOOK_PASSWORD).

- **Adding someone:** an owner presses *Invite someone* and sends the link, or reads out the code. It works once, for 7 days. The new person opens it and chooses a name, username and password. Nook sends no e-mail.
- **Forgotten password:** an owner creates a reset code for that person (24 hours). For an owner without another owner, see [operations](05-operations.md).
- **Roles:** everyone can use everything. Only owners invite, remove, reset, change roles and rename the household. There can be several owners and there is always at least one.
- **Removing or leaving** deletes the login, signs out every device and stops its reminders. Shared items stay.

UI: pages/Members.tsx, components/AuthGate.tsx, components/auth, api/auth.ts, api/members.ts. Backend: AuthEndpoints, MemberEndpoints, Services/HouseholdMembers.cs (logins, sessions, codes), Services/HouseholdLogin.cs (request check and the older shared password), Models/Household.cs. Household data is not filtered by household yet; supporting several households on one server would need that on every table.

## Fitness (/fitness)

A private training log per person: habits, weigh-ins, food, gym sessions, runs and progress, aimed at losing fat while keeping muscle. Three sections: Today, Training and Progress. Targets, habits, sharing and imports are in Plan, behind the sliders button (`/fitness?view=plan`). It needs a personal login; on the shared password or an open install the page explains how to set one up.

- **Privacy:** a log belongs to one login. The API only reads and writes the log of the signed-in person, and household owners get no exception. In Fitness → Plan, each person can switch on sharing for another member. Sharing is one way, read only, and stops when it is switched off.
- **Week plan:** your own gym sessions, runs and rest days appear beside the meals in Home → next days and Meals → Meal plan. Other people do not see them there. A planned meal with nutrition can be logged as one serving.
- **Offline:** logging is saved on the device first and sent when Nook can be reached. Each change is one field, so two devices can fill in the same day; the last change to the same field wins. Opening Nook without signal needs HTTPS and one earlier visit, and a log shared by someone else needs a connection. Signing out removes the saved copy; only changes that were never sent stay on the device, and they are sent when the same person signs in again. If the server does not answer within 5 seconds, the browser opens the saved app instead of waiting.
- **Exercise guides:** in Training, How to beside a lift opens its set-up, steps, common mistakes and a drawing. Look up another exercise searches the whole list by name or muscle. People protecting a knee also see what to change or skip. Text and drawings are part of the build, so they open offline; only the YouTube search link needs signal. Text is in lib/exerciseGuides.ts, drawings in assets/exercises, keyed by the ids in lib/exerciseCatalogue.ts. Drawing licenses: [credits](../exercise-drawing-credits.md).
- **Check-in:** Progress → Copy my week copies the last 7 days as text. Plan → Bring in a Plates off log imports an older tracker export.
- **Pain:** Today → Any pain? and Training → Something hurts open a body to tap, front and back. A short form asks about warning signs, how bad it is, how it feels and how it started, then says what to do next: call 112, get advice today, book a check, ease off or carry on. An area stays active until it is marked as gone, and a ticked warning sign stays open until a doctor or physio has checked it. Training names the exercises in that session that load a sore area. Pain notes are never part of a shared log; the API removes them. The guidance is a fixed set of rules in lib/pain.ts, based on the NHS pages linked on each result, and nothing is sent anywhere. Review those pages when changing a rule.
- **Hevy history:** Plan → Bring in Hevy workouts reads the file from Hevy's Export Workouts in the browser (lib/hevyImport.ts) and saves the workouts. Dumbbell weights can be halved on the way in, because Nook counts one dumbbell. Importing again replaces workouts that started at the same minute, so nothing is added twice. They are left out of a shared log and are not kept for offline use. Progress then shows What you can do and Room to improve (lib/strengthProfile.ts), which also count lifts logged in Nook. Leg records are not used as a goal while "I'm protecting a knee" is on.
- **Exercises:** lib/exerciseCatalogue.ts is the one list, with Hevy's names and the muscles each works. Add a missing exercise there; ids never change. Never commit a real export, this repository is public.
- **Leaving:** removing a member, or leaving, deletes that person's log.

UI: pages/Fitness.tsx, components/fitness, hooks/useFitness.ts, api/fitness.ts, lib/fitnessPlan.ts (sessions and exercises), lib/fitness.ts (targets and trends), lib/offlineFitness.ts (queue), lib/bodyMap.ts (the drawing and its tap areas), lib/pain.ts (pain guidance). Backend: FitnessEndpoints, Services/FitnessLog.cs, Services/FitnessRules.cs (which fields and ranges are accepted), Models/FitnessLog.cs. A new field must be added to FitnessRules or the server refuses it. The targets are general coaching, not medical advice.

## Recipes

Meals lists saved recipes and provides suggestions; Recipe displays details, steps, categories, portions and nutrition; AddRecipe and EditRecipe share components/recipe/RecipeForm.tsx. UI: pages/Meals.tsx, Recipe.tsx, AddRecipe.tsx, components/meals, components/recipe, api/recipes.ts, types/recipe.ts. Backend: RecipeEndpoints, RecipeCategories, Models/Recipe.cs and related models.

A recipe is a parent row, with ingredient quantities and ordered steps; cuisines and recipe types are many-to-many. Add recipes in the app or from a [recipe file](../../recipes/README.md), not with a migration; older recipe migrations stay because they were already applied. Removing a recipe archives it, so cooking history survives; the server refuses while the recipe is planned for today or later. Adding ingredients to Shopping scales them to the chosen servings.

See [recipe categories](../recipe-categories.md) and the image/source-credit documents in docs/.

## Pantry, shopping and cooking: one connected system

```mermaid
flowchart LR
  Recipe --> Shopping["Shopping list"]
  Receipt["Reviewed receipt"] --> Pantry
  Receipt --> Finance["Optional paid expense"]
  Receipt --> Shopping
  Pantry --> Suggest["Meal suggestions"]
  Suggest --> Plan["Weekly plan"]
  Plan --> Cook["Confirmed cooking"]
  Recipe --> Cook
  Cook --> Pantry
  Cook --> History["Cooking history / undo"]
```

### Shopping (/shopping)

Shopping list, catalogue suggestions, package counts and sizes, recipe ingredient additions, completion and clearing completed items. UI: pages/Shopping.tsx, hooks/useShoppingList.ts, components/shopping, lib/shoppingAmount.ts, lib/offlineShopping.ts. Backend: ShoppingEndpoints and ShoppingService.

Offline: after a connected load, the last synced list is available locally. Completing/undoing an item stores the desired state and replays it on reconnect/focus/manual sync/foreground retry. Adding items and clearing completed items require a connection. Desired-state PATCH is safer than toggling. The last successfully synced state wins if multiple devices edit the same item. Clearing browser data can remove queued changes; background sync while closed is not promised.

### Pantry (/pantry)

Stock by storage location, quantity, unit, package size, low-stock and expiry information. UI: pages/Pantry.tsx, components/pantry, api/pantry.ts. Backend: PantryEndpoints, PantryService, RecipeIngredientMatching. A package and its contents are not interchangeable units. Example: four 400 g cans means 1,600 g total when the relevant unit conversion is supported. Preserve package size/count and verify actual consumption behavior in tests; never assume volume-to-mass conversion.

### Receipt workflow

ReceiptScanModal sends a photo for server-side analysis (ReceiptScannerService). Scan is a preview, not a write. The user reviews products and the separately extracted payable total/currency/date/category. Import can add stock, mark matching shopping items complete and optionally record a paid expense, within a transaction. SHA-256 tracks exact image bytes to prevent reapplying the same stock/expense operation; a different photo may bypass duplicate detection. Stock and expense imports can be independently completed. If the expense write succeeded but the ledger readback failed, do not blindly retry; check All months and the returned expense ID.

### Cooking

Recipe and meal-plan views can preview and confirm cooking. RecipeCookingService rechecks quantities in a transaction, records ingredient usage and deducts confirmed stock only. Planning or previewing does not consume stock. Measured units must be compatible; do not guess densities. Undo restores recorded quantities, but cannot restore a deleted source pantry item and cannot be performed twice. Planned meals are linked to history rather than removed from the calendar.

See [pantry inventory](../pantry-inventory.md), [cooking and pantry](../cooking-pantry.md), [receipt expenses](../receipt-expenses.md), [offline shopping](../household-and-offline-shopping.md).

## Meal suggestions, Discover and automatic weekly planning

UI: components/meals/MealSuggestions.tsx, pages/Discover.tsx, components/home/AutoWeeklyPlanner.tsx, api/mealPlan.ts, types/weeklyMealPlan.ts. Backend: MealSuggestionService, WeeklyMealPlanner, RecipeDiscoveryCatalog in RecipeDiscoveryProviders.cs, EverydayRecipeProvider, WebRecipeCatalog.

Discover and suggestions share the suggestion flow. The provider catalogue is finite, not arbitrary internet search. Providers include everyday, open-corpus, forkue, publishers and unitools; importability and recipe detail depend on source licence/completeness. The legacy /api/discover route still exists and is not the same thing as the current shared search.

Weekly planning drafts seven days without consuming real inventory, considers already planned meals and simulates stock reservations, filters by meal type/cuisine/time/nutrition/missing ingredients and other options. It uses a heuristic rather than a global optimizer. Existing entries are preserved; database slots permit two distinct dinners. Kept draft choices reserve stock before regeneration; rejected names are excluded from replacement suggestions. If no eligible recipe exists, an empty slot is legitimate. Current planner contracts contain online candidate counts and external IDs; older notes describing saved-only behavior are historical. The save endpoint accepts selections and is the persistence boundary; follow code for external import rules. Review the draft, then save, and separately confirm actual cooking.

Debug poor suggestions by inspecting source availability, saved recipe categories, pantry units/names, active filters, exclusions, serving quantities and candidate counts. Do not fix variety by fabricating ingredients or nutrition. See [suggestions](../meal-suggestions.md), [weekly planner](../automatic-weekly-meal-planner.md), [everyday planner](../everyday-weekly-planner.md), [pantry-first discovery](../pantry-first-weekly-discovery.md), [multi-source discovery](../multi-source-recipe-discovery.md).

## Chores and calendar

Chores support create/update/complete/restore/delete and recurrence. UI: components/chores, hooks/useChores.ts, pages/Us.tsx; backend ChoreEndpoints and Chore model. CalendarService consumes configured iCal data; CalendarEndpoints exposes upcoming events. Verify dates in Malta local time rather than confusing UTC dates with household dates.

## Plants (/plants, /plants/:id)

Track plants, growing conditions, care events (including bulk actions), observations/photos, weather and advice. UI: pages/Plants.tsx, PlantDetail.tsx, components/PlantGrowingConditions.tsx, api/plants.ts. Backend: PlantEndpoints, MaltaWeatherService, PlantCareAdviceService, PlantAnalysisService. Some plant persistence is direct parameterized SQL, so inspect endpoint SQL and plant migrations rather than looking only for DbSets. Uploaded observations live under wwwroot/images/plants; AI photo analysis is separate from uploading an observation. Weather comes from forecast and historical Open-Meteo data; advice is advisory, not automatic watering. Check actual soil and plant condition.

## Household maintenance, finances and utilities

All three use pages/Household.tsx with a section prop and api/household.ts; backend HouseholdEndpoints, Models/HouseholdManagement.cs. Maintenance tracks tasks, recurrence and completion history. Finances records expenses and recurring expense definitions; RecurringExpenseService and its worker materialize occurrences, with a unique occurrence index for deduplication. Receipt expenses appear here too.

Utilities store cumulative electricity/water meter readings. UtilityDashboard.tsx and lib/utilityForecast.ts derive monthly usage and forecasts from readings. Latest valid interval drives the forecast unless assumptions override it. Unknown periods are not zero usage; negative deltas are skipped. Tariff assumptions are browser-local, not a shared billing engine. The estimate omits several actual bill adjustments. See [utility forecasts](../utility-forecasts.md).

## Smart home (/smart-home)

UI: pages/SmartHome.tsx, hooks/useSmartHome.ts, components/smartHome, api/smartHome.ts. Backend: SmartHomeEndpoints, HomeAssistantClient and HomeAssistantClimateReload/Television/SyncBox, HdmiInputPreferences. Nook reads HA device state and sends validated commands; it does not control Midea, LG, Xiaomi or Govee directly. Entities must match configuration and capabilities. Climate fan, mode, temperature, swing/louvres, TV remote/volume/source and sync-box HDMI preferences have separate controls. For a slider that snaps backwards, inspect optimistic UI state, pending command state and polling reconciliation before changing the HA service call. Check HA's real state if a command appears accepted. See [smart-home setup and capabilities](../smart-home.md).

## Notifications and installed apps

UI: NotificationSettings.tsx, api/push.ts, public/push-sw.js. Backend: PushEndpoints, PushReminderWorker, WebPushSender, NativePushSender. Browser push uses VAPID; Android native push uses Firebase. Preferences include meals, chores, events, pantry and reminder hour; worker uses Europe/Malta. Delivery history prevents duplicate event sends. Capacitor on main includes an iOS wrapper; do not confuse native-only branch fixes with current web behavior. See [web push setup](../web-push-setup.md).
