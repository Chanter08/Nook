# Nook Native Android

Native Kotlin / Jetpack Compose (Material 3) client for the same .NET Nook API, not a WebView. Android 8.0+ (API 26), target/compile SDK 35. Separate application ID com.argoe.nook.android. Development branch feature/native-android; do not merge or bulk-reset this branch or feature/native-ios during web releases. No server, schema or web changes.

## Install

Open the Nook Native Android workflow for the latest branch commit, download its NookAndroid-debug artifact and extract app-debug.apk. On an Android device, open the APK and grant install-unknown-apps permission only for the trusted file manager/browser if prompted. Alternatively run adb install app-debug.apk from a computer with USB debugging enabled. No Google Play subscription or recurring seven-day signing expiry. APK is debug-signed; ephemeral runner signing keys can differ between builds. If update signatures differ, uninstall the old preview after syncing pending shopping changes, then reinstall. Local preferences/caches will be lost on uninstall; server data remains. For stable updates, configure a dedicated private signing key and increment versionCode; don't commit signing secrets.

For local builds open native-android in Android Studio with JDK 17, SDK 35 and Gradle 8.9, or run gradle :app:testDebugUnitTest :app:assembleDebug with those tools installed. The CI artifact is not a Play Store release.

Enter the existing HTTPS Nook server origin on first launch. Connect via trusted home network or Tailscale with a valid TLS certificate. Current Nook backend is not account-authenticated: do not publicly expose it. No cleartext, redirects or TLS trust bypass. API requests write to the same household as the web/iOS app. No CI tests write to the actual household.

## Functionality

- Native tab bar, Material 3 light/dark theme, connection setup, calendar, household navigation and refresh.
- Recipe library, creation and categories, serving scaling and guided method, licensed discovery with source credit, shopping ingredients, explicit cooking stock review/deductions and undo history.
- Weekly calendar and move/remove, server-side auto planner with portion count, cuisines, duty/skip days, nutrition/time/missing filters, keep/reject regeneration and online imports.
- Pantry list/filter/edit/delete/package size/expiry/low stock, add to shopping, camera and file picker for receipt photo; review merchant/total/date/category/products and import stock and/or expense, verify ledger and deep link.
- Shopping list, packages, check/uncheck offline using origin-scoped persisted snapshot and desired-state queue, retries while screen open. Adds and clearing remain online-only.
- Finances all months, receipt filter, expense CRUD and payment status, recurring schedules.
- Utility meter CRUD, 12-month consumption bars with partial coverage, configurable period and account tariff estimates matching existing web assumptions; no estimated expense is posted.
- Chore and maintenance CRUD/completion, service history; plant CRUD, weather-based advice, individual/bulk care logs, photo analysis/observations.
- Opt-in Android server push via Firebase Cloud Messaging using the same server scheduler and delivery history as web push. Per-device category preferences, Malta-time reminder hour, test notification, token refresh and category navigation. Optional local WorkManager fallback when Firebase is not configured.

## Limits

First Android implementation, not verified feature-for-feature UI parity. Home-screen widget, item-specific notification deep links, per-category schedules, iOS APNs, stable release signing, Play distribution and device/emulator interaction testing are not included. Recipes are created and recategorized, not fully edited/deleted (existing API limitation). Calendar is read-only. Original-quantity recipe shopping; manual stock deductions require explicit review. Receipt duplicate protection on exact uploaded bytes only; rephotographing/reencoding can change hash. Do not retry non-idempotent imports or adds after ambiguous response. Local queue is synced while screen is visible, not guaranteed background sync; clear completed only after queued changes synchronize. Reminder work may be delayed by Android battery restrictions or VPN status. The forecast prorates standard rates/fees and excludes annual reconciliation, eco-reduction, solar credits, arrears and invoice-specific adjustments. Existing readings remain unchanged. Unit tests cover URL/JSON contracts and utility calculations, not live API or camera.

## Firebase server push setup

1. Create a Firebase project and register Android package `com.argoe.nook.android`. Enable Firebase Cloud Messaging API (HTTP v1). Download the Android client configuration `google-services.json` into `native-android/app/` locally or set repository Actions secret `NOOK_ANDROID_GOOGLE_SERVICES_JSON` to its JSON contents. It is intentionally ignored by Git.
2. On the private .NET API host set `Firebase__ProjectId` to the Firebase project ID. Configure Application Default Credentials via `GOOGLE_APPLICATION_CREDENTIALS` pointing to a securely mounted service account JSON file with permission to send FCM messages (or workload identity). Never put server credentials in the APK, repository or build artifact. Restart the API using this branch's server build for testing; main is unchanged.
3. Build/install the configured APK (requires Google Play services). Under Household → Reminders grant notification permission, choose categories/hour and enable server push, then send a test. Local reminders are cancelled on successful registration to avoid duplicates. Disable server push before changing server. A lost registration can be cleared by disabling/re-enabling; reinstall or token deletion may be needed after lost client state. If the test fails check the server credentials, network and project match.
4. Verify on a physical device while app is foreground/background and screen locked. Open each category alert. Test token refresh, disabled categories, switching to local mode, and web delivery. Force-stopped apps may not receive messages until reopened; delivery is not guaranteed. Server sends during the selected Malta-time hour on a five-minute scan. No live FCM/device test is performed in CI.

Native registrations use a non-HTTPS discriminator in the existing push subscriptions table, retain the existing token-authenticated preferences/delete/test routes, and use the same delivery deduplication. No database migration. Firebase receives an opaque subscription ID, route, hashed event ID and generic alert, not household names/details. Nook remains private-network-only; the server needs outbound HTTPS to Google. Web Push configuration remains independent. Server-side account authentication, APNs, per-category times, and distributed scheduling are not included.
