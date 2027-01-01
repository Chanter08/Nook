# 07 — How to actually work on Nook

[Home](../../README.md) · [Local setup](02-local-development.md)

## A safe workflow

main is the release branch; develop is the integration branch. Start feature work from up-to-date develop. Use short-lived branches, squash feature PRs into develop, then promote tested develop changes to main via the agreed release PR. Do not delete mobile branches just because their shared web changes are merged. Do not force-align branches without examining unique changes. A push to main can deploy automatically, including docs-only changes.

```powershell
git switch develop
git pull --ff-only
git switch -c feature/describe-the-change
git status
```

## Walkthrough A: change a UI label or layout

1. Locate route in src/App.tsx.
2. Open the corresponding page, then follow imported components.
3. Update the smallest relevant component and reuse its existing styling pattern.
4. Run Vite; check mobile and desktop widths, dark mode and loading/error states.
5. Build and test. A label-only change generally needs no API or database migration.
6. Review git diff and submit a PR into develop.

Example: changing the display of utility forecasts begins at pages/Household.tsx and components/UtilityDashboard.tsx; calculations belong in lib/utilityForecast.ts, not scattered across JSX.

## Walkthrough B: add an optional field to a persisted feature

Example: imagine adding an optional storage note to pantry (illustrative, not a proposed real change).

- Read Models/PantryItem.cs, Data/NookDbContext.cs, DTOs/Pantry/PantryDtos.cs, Services/PantryService.cs and Endpoints/PantryEndpoints.cs.
- Decide nullability, maximum length, default and whether existing rows need backfill. Prefer additive compatible changes.
- Update the entity, mapping, DTO, validation and read/write projection. Generate a migration if persistence changes.
- Update src/types/pantry.ts, src/api/pantry.ts and components/pantry/PantryItemModal.tsx. Do not silently discard the property on edit.
- Add a backend test for create, read, update and invalid input; test existing rows and frontend build.
- Apply migration on local SQL, verify EF snapshot, then test in UI.
- Update the handbook/API notes if the change affects the contract.

## Walkthrough C: trace a bug across the layers

Suppose a receipt says it imported, but Finances does not show the expense. First capture the exact HTTP status and response in Network. A scan and an import are different calls. Check whether Record a paid expense was enabled and note returned expense ID/date. Inspect PantryEndpoints → PantryService → receipt import transaction, then GET /api/household/expenses and the frontend month/filter. Look for an existing row before retrying. Add a regression test that fails for the actual cause rather than masking the symptom.

For a TV volume slider that jumps backwards, observe timing of PUT/POST responses and polling results, compare HA state and UI pending state, then test stale responses arriving out of order. Avoid random timeouts as a first fix.

## Test map

| Area | Existing tests |
|---|---|
| Meal suggestions/planning | MealSuggestionTests, WeeklyMealPlannerTests |
| Discovery parsing / network | RecipeDiscoveryProviderTests, RecipeDiscoveryLiveSmoke |
| Pantry/shopping | PantryPackageTests, ShoppingPackageTests, ShoppingServiceTests, shoppingSync.test.mjs |
| Receipt expenses | ReceiptImportTests |
| Recurring expenses | RecurringExpenseTests |
| Smart home | SmartHomeTests, TelevisionRemoteTests, SyncBoxTests, HdmiInputPreferencesTests, ClimateReloadTests |
| Controls and frontend math | fanControls, airflowControls, temperatureDial, tvSources, meterPercent, utilityForecast .test.mjs |
| Fitness | FitnessLogTests, fitness.test.mjs, hevy.test.mjs, exerciseCatalogue.test.mjs, pain.test.mjs, database-smoke.ps1 (privacy and sharing) |
| Offline and health | offlineNavigation.test.mjs, serverHealth.test.mjs |
| Deployment config | deploy-compose.tests.ps1 |

CI runs lint, every frontend test, every .NET test except the live recipe-source check (continue-on-error), the deployment Compose tests, both builds and EF verification. It also runs tests/database-smoke.ps1 against a real SQL Server: all migrations, a backup, the limited login and the main API routes. The main PR verification separately checks builds and migration metadata.

Useful commands from root:

```powershell
npm ci
npm run build
npm run lint
npm test
dotnet test server/Nook.Api.Tests/Nook.Api.Tests.csproj -c Release
pwsh -File tests/deploy-compose.tests.ps1
dotnet run --project server/Nook.Api/Nook.Api.csproj -- --verify-migrations
git diff --check
git status
```

## Mobile development boundary

main contains Capacitor configuration (app ID com.argoe.nook, webDir dist), iOS project and npm run build:ios. Native releases require packaging/sync and platform toolchains; a web image deployment does not automatically replace an installed native bundle. The API base URL needs to be reachable from the device and CORS must match the runtime origin. iOS signing/build requires macOS/Xcode; Android-specific build and push setup belongs to the branch containing that project. See [mobile development](08-mobile.md) for verified branch names, native toolchains and build instructions. Inspect the branch before claiming platform parity.

## Pull request checklist

- Explain what problem is being solved and which screen/API/data changes.
- Check for unintended behavior on mobile and desktop, slow/offline network, empty data and errors.
- Preserve existing records, user preferences and old client compatibility where possible.
- Add targeted tests for business rules, conflicts and integration failures.
- Check migrations and secrets. Never commit real config or customer/household data.
- Update the corresponding documentation with exact paths, setup changes and known limits.
- Before main promotion, verify CI and backup needs. After deployment, check the release job, /health and a feature-specific smoke test.

## Glossary

API: the server's HTTP interface. DTO: data transferred between client and server. EF Core: C# ORM mapping objects and queries to SQL. Migration: versioned database change. Vite: frontend dev server and bundler. PWA: installable browser application. Service worker: browser background component providing push and cached shell. Capacitor: native wrapper for the web application. GHCR: GitHub Container Registry. Docker image: immutable build artifact; container: running instance; volume: persisted data. HA: Home Assistant. VAPID: browser-push signing credentials. FCM: Firebase Cloud Messaging. Smoke test: small real-environment check, not an exhaustive regression suite.

## Known documentation gaps

This handbook was assembled from the shared main/develop snapshot, selected source files and existing feature notes. It does not claim that every branch, actual server setting, payload field or external provider was executed or audited. Future expansions should add generated API schemas, full database diagrams, deeper native feature parity tests, screenshot-based UI guide and a tested disaster-recovery exercise. Keep these honest and updated rather than documenting assumptions as facts.
