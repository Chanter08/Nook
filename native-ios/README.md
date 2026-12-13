# Nook Native — iPhone preview

A genuine SwiftUI client for the existing .NET Nook API, not the existing Capacitor web wrapper. Minimum iOS 17. Separate bundle ID `com.argoe.nook.native` allows side-by-side testing without replacing the current Nook app. The web client, backend, database schema and deployment pipeline are unchanged. Keep this branch separate from production and exclude it from bulk branch-alignment operations.

## Build and install

On a Mac with Xcode installed:
```sh
git switch feature/native-ios
cd native-ios
brew install xcodegen
xcodegen generate
open NookNative.xcodeproj
```

Choose the NookNative scheme, select an iPhone simulator, then Run. For a real iPhone, select your Apple development team in Signing & Capabilities, use a unique bundle identifier if necessary, enable Developer Mode if prompted, connect the device and run. The simulator artifact in the native-only GitHub Actions workflow is unsigned and cannot be installed on a physical iPhone. TestFlight requires paid developer membership, signing, an archive and App Store Connect setup. No signing credentials are committed.

On first launch enter the HTTPS origin of your existing private Nook service (not a path or a guessed address). The connection validates by reading the pantry. Use your trusted LAN/VPN/Tailscale HTTPS endpoint with a certificate trusted by iOS. The current backend is not account-authenticated: do not expose it directly on the public internet. No arbitrary HTTP or TLS trust bypass. Data is fetched from the existing server; this preview needs connectivity. No push credentials, secrets or production host baked in.

## Implemented preview

- Native tab bar/navigation, system light/dark mode, standard controls, server setup, loading/retry/pull-to-refresh.
- Home navigation, upcoming calendar, recipe search and details, serving-scale ingredient checklist and step-by-step cooking guide, scheduling and adding recipe ingredients to shopping (original recipe quantities).
- Seven-day meal calendar and server-driven planner with discovery mode, servings, missing ingredient limit, saved/online catalogue, selective regeneration, rejection memory, and explicit save.
- Pantry inventory, locations and expiry flags, basic manual add, receipt camera/photo picker, editable product names and quantities, total/date/category review, expense-only mode, server-side duplicate checks and ledger readback verification.
- Shopping list, add/check/uncheck online.
- Finances, all-month and receipt filters, manual expense recording.
- Utilities reading entry/history, native Swift Charts monthly usage and period-prorated bill estimate, configurable meters/fees/residents/period/manual usage. Same simplified rates and exclusions as current web version; estimates not recorded as actual expenses.
- Chore completion, maintenance completion, plant advice and individual care logs.

## Not full web parity yet

Offline shopping synchronization, native APNs, widgets, full calendar/duty editing, online recipe detail/import review, cooking stock deductions and undo, advanced package forms and pantry editing, full recipe CRUD, recurring schedules management, utility bill scanning, plant photo diagnosis and bulk actions, full chores/maintenance editing and account authentication remain future work. The native app does not automatically deduct stock when the cooking guide finishes. Receipt duplicate protection is limited to identical uploaded image bytes; rephotographing/reencoding can change the hash. Avoid importing the same physical receipt twice. Native charts interpolate between readings and exclude resets. Settings are device-local. UI/device testing and distribution are separate from implementation.

CI builds the simulator app and tests API model encoding, server origin validation and utility calculations. It does not write to the live household server. No web release is triggered.
