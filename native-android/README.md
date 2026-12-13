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
- Opt-in Android local notifications through WorkManager for meals, due chores, pantry and calendar. Time approximate; requires connection and Android permission. No FCM or backend push credentials required.

## Limits

First Android implementation, not verified feature-for-feature UI parity. Native remote Firebase Cloud Messaging, home-screen widget, notification deep links, stable release signing, Play distribution and device/emulator interaction testing are not included. Recipes are created and recategorized, not fully edited/deleted (existing API limitation). Calendar is read-only. Original-quantity recipe shopping; manual stock deductions require explicit review. Receipt duplicate protection on exact uploaded bytes only; rephotographing/reencoding can change hash. Do not retry non-idempotent imports or adds after ambiguous response. Local queue is synced while screen is visible, not guaranteed background sync; clear completed only after queued changes synchronize. Reminder work may be delayed by Android battery restrictions or VPN status. The forecast prorates standard rates/fees and excludes annual reconciliation, eco-reduction, solar credits, arrears and invoice-specific adjustments. Existing readings remain unchanged. Unit tests cover URL/JSON contracts and utility calculations, not live API or camera.
