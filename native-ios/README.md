# Nook Native — iPhone development branch

A SwiftUI client for the existing .NET Nook API, not the Capacitor wrapper. Minimum iOS 17. Separate bundle ID `com.argoe.nook.native` allows side-by-side testing. The web client and database schema are unchanged. This branch adds an optional APNs provider to the backend and Docker configuration; the production server has NOT been updated by this branch. Keep `feature/native-ios` separate from main/develop and exclude it from bulk branch alignment.

## Build and install

On a Mac with Xcode:
```sh
git fetch origin
git switch feature/native-ios
cd native-ios
brew install xcodegen
xcodegen generate
open NookNative.xcodeproj
```

Choose the NookNative scheme, select an iPhone simulator, then Run. For a real iPhone select your Apple development team for BOTH NookNative and NookWidgets in Signing & Capabilities. Enable Push Notifications for the app's App ID and the App Groups capability for both IDs. Use group `group.com.argoe.nook.native` for both targets; if changing IDs/group, change the matching entitlements, shared snapshot group and APNs server topic. Enable Developer Mode if prompted. The simulator artifact in GitHub Actions is unsigned and cannot be installed on a physical iPhone. TestFlight requires paid developer membership, signing, archive and App Store Connect setup. No signing credentials are committed.

On first launch enter the HTTPS origin of your private Nook service (not a path). The connection validates by reading the pantry. Use your trusted LAN/VPN/Tailscale HTTPS endpoint with an iOS-trusted certificate. The backend is not account-authenticated: never expose it directly to the public internet. No HTTP, redirect or TLS trust bypass. Use the same server as your web app for shared data.

## Native APNs setup

The native-only backend changes reuse existing PushSubscription and PushDelivery tables and the Malta-time reminder worker. Existing browser subscriptions continue using VAPID. Native devices register via POST /api/push/native, then use the existing token-authorized preference/test/delete routes. Registration access tokens are stored in the iPhone Keychain, not in UserDefaults. The provider sends signed ES256 JWT-authenticated HTTP/2 requests to Apple's fixed sandbox or production endpoint and caches the provider JWT for 45 minutes. A 410 response removes the expired subscription. The existing worker deduplicates successful deliveries; like web push, this is a single-host implementation rather than an exactly-once outbox. Notifications require the server to be running at the selected hour.

Apple configuration (store privately in the server's environment, never Git):
- APPLE_PUSH_TEAM_ID — Apple Developer Team ID
- APPLE_PUSH_KEY_ID — APNs key identifier
- APPLE_PUSH_PRIVATE_KEY — content of the APNs .p8 file; literal backslash-n line separators supported
- APPLE_PUSH_BUNDLE_ID — com.argoe.nook.native (must match signed app)
- APPLE_PUSH_ENVIRONMENT — development for Debug/sandbox, production for Release/TestFlight.

One environment is configured per backend deployment. Test the branch backend on an isolated database/server first; deployment to production is a separate explicit decision. Configure Apple Push capability and matching provisioning profiles, install the signed app, then Household > Push notifications > Enable / reconnect. Save category preferences and reminder hour, send a test, and verify on a physical device. An APNs acceptance response is not proof of device delivery. To disable or change server, delete the registration via the app before disconnecting. A previous lost Keychain identity may require an administrator to remove the old registration. No real Apple push credentials are included.

References: https://developer.apple.com/documentation/usernotifications/registering-your-app-with-apns and https://developer.apple.com/documentation/usernotifications/establishing-a-token-based-connection-to-apns

## Implemented

- Native tab bar/navigation, light/dark mode, server setup, loading/retry/pull-to-refresh.
- Home navigation, read-only upcoming calendar; recipe search, native recipe creation, category editor, licensed catalogue discovery and review with attribution, scalable ingredients, cooking guide, explicit pantry deductions with review and undo/history.
- Weekly plan with move/delete, planner preferences, cuisine/time/calorie/protein/duty/skip filters, selective regeneration, rejection memory, stable external IDs and explicit save.
- Pantry inventory/location/expiry flags, create/edit/delete including package size, stock threshold and notes, receipt camera/photo review, editable names/quantities and total/date/category, expense-only mode and ledger readback verification.
- Shopping list, package entry, offline persisted check/uncheck queue scoped to the server origin; retry on foreground and periodically while shopping is visible. Add remains online-only. No guaranteed background sync; do not retry non-idempotent adds/imports after an ambiguous response.
- Finance history with all-month and receipt filters, expense CRUD and recurring schedule management.
- Utilities reading CRUD, native Swift Charts, manual assumptions, tariff forecast (same simplified rates and exclusions as web).
- Chore CRUD and completion, maintenance CRUD, completion and service history; plant CRUD, advice, care history, individual and bulk logs, photo analysis/observations.
- APNs registration, four reminder categories, hour selection, test and disable, notification navigation.
- Opt-in WidgetKit widget (next meal and shopping count). App group shares only a minimal timestamped snapshot. Refresh while app is foregrounded or manually; no background server access or credentials in widget. Widget data is cleared on disconnect and opt-out.

## Limitations and verification

This is an expanded native development version, not certified full web parity. Full recipe body editing/deletion and calendar event editing are not offered by the existing server API; recipe creation and category editing are supported. ARMS bill OCR and account authentication are separate backend projects, not included. Other differences include original-quantity shopping from recipe, manual review of scaled cooking deductions, no automatic stock deduction on guide completion, no guaranteed background sync, and some web dashboard conveniences. Receipt dedupe covers identical uploaded bytes, not a second photograph or re-encoding. Some preference values are device-local. Charts interpolate consumption between readings, skip resets and do not provide actual invoice balances. Live household data, UI, camera, App Groups, signed APNs and physical iPhone testing must still be verified. No actual expenses are created by forecast calculations.

CI runs a macOS simulator compile and contract/calculation tests plus backend regressions and EF snapshot validation. APNs tests use a generated test signing key and fake HTTP handler, not a real Apple connection. No CI job writes to the live household server. No web release is triggered.
