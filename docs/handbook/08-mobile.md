# 08 — Native mobile development

[Home](../../README.md) · [Contributing](07-contributing.md)

Nook has three different mobile delivery models. Do not mix them up: the installable browser PWA; the Capacitor iOS wrapper present on main; and separate native Android/iOS applications. A backend release updates the API and hosted web client but does not publish new APKs or install an iPhone app.

## Branches and build outputs

| Client | Source branch / folder | Technology and output |
|---|---|---|
| Web/PWA | main, src/ | React; deployed Docker image |
| Capacitor iOS wrapper | main, ios/ | Web bundle inside an iOS project |
| Native Android | feature/native-android, native-android/ | Kotlin, Jetpack Compose, debug APK |
| Native iOS | feature/native-ios, native-ios/ | Swift, XcodeGen, app + widget extension |

Verified branch snapshots: Android 536575a4db0c4042f98d907e296a91df0c6d8f32; iOS 6e9e43edca431e7ac9f6b66c7c8b789767f29c15. These branches may differ from main in API contracts. Compare before merging; do not assume every web feature or bug fix is present in both clients.

## Android: build the real native APK

Prerequisites match .github/workflows/native-android.yml: JDK 17, Android SDK platform 35/build-tools 35.0.0, Gradle 8.9 (or the matching Android Studio setup). The Android app's package is com.argoe.nook.android; min SDK 26, target 35, at the reviewed revision version 0.3.1.

Use a separate worktree so you can keep the web development checkout intact:

```powershell
git fetch origin
git worktree add ../Nook-Android feature/native-android
cd ../Nook-Android/native-android
gradle --no-daemon :app:testDebugUnitTest :app:assembleDebug
```

If only the remote branch exists locally, create a local tracking branch first. The resulting app is app/build/outputs/apk/debug/app-debug.apk. This debug APK is not a Play Store release.

To build from GitHub Actions, open the Nook Native Android workflow, select feature/native-android for manual execution when available (or use its branch push triggers), then open the run's artifacts. Artifact names distinguish NookAndroid-Firebase-debug and NookAndroid-local-only-debug. Download/extract the APK, install it on the device using its normal installation permissions, or use adb install -r with USB debugging. A debug package signed with a different key may not update an existing installation; do not uninstall blindly if you need local app state.

### Android code map

Under native-android/app/src/main/java/com/argoe/nook/android:
- MainActivity.kt / SharedNookApp.kt: app entry and shared UI.
- Api.kt: NookApi HTTP client (OkHttp), origin validation, JSON parsing, uploads and HTTP failures.
- Meals.kt, Inventory.kt, Household.kt, Editors.kt: feature screens and editors.
- NativePush.kt, Reminders.kt: native notification/reminder behavior.
- NookFileChooser.kt: file selection.
- Tests: native-android/app/src/test/java/com/argoe/nook/android/NookTests.kt.

If a list is empty, check the device's configured server origin, exact API status and JSON shape, then follow parsing and UI state. NookApi has both object and list response methods; using the wrong expected shape can break a healthy endpoint. Do not route native HTTP through the Vite development proxy unless intentionally configured.

### Firebase: two distinct configurations

The Android app needs its Firebase client google-services.json. CI writes it from the private NOOK_ANDROID_GOOGLE_SERVICES_JSON secret and verifies package name com.argoe.nook.android. Local builds without it support local reminders but not configured Firebase delivery. The server independently needs the service-account credential, project ID and private read-only mount described in the [integrations guide](06-integrations.md). A client JSON file cannot replace the server service account. Do not print either configuration.

Check notification permission, device registration, token update, server subscription settings and upstream delivery separately. An APK that compiles is not proof of push delivery. Server changes and APK changes can require independent releases.

## iOS: native Swift app (not Capacitor)

feature/native-ios contains native-ios/project.yml, NookNative and NookWidgets. The XcodeGen project targets iOS 17 and includes the app com.argoe.nook.native, widget com.argoe.nook.native.widgets and unit tests. The CI runs macOS 15, installs XcodeGen, compiles an unsigned simulator app and tests it on an available iPhone simulator.

On a Mac with Xcode and XcodeGen installed:

```bash
git fetch origin
git worktree add ../Nook-iOS feature/native-ios
cd ../Nook-iOS/native-ios
xcodegen generate
xcodebuild -project NookNative.xcodeproj -scheme NookNative -configuration Debug -destination 'generic/platform=iOS Simulator' -derivedDataPath build CODE_SIGNING_ALLOWED=NO build
```

Open NookNative.xcodeproj in Xcode and choose an available simulator to run and test. GitHub Actions artifact NookNative-simulator is an unsigned simulator .app, **not an installable iPhone IPA**. Physical-device deployment needs valid signing, team/provisioning and capabilities (including matching app/widget configuration). Do not promise push delivery or App Store readiness merely because simulator CI passed.

### iOS code map

NookNative/API.swift is the HTTP boundary; Models.swift holds client contracts. Meals.swift, Cooking.swift, RecipeLibrary.swift, Inventory.swift, Plants.swift, Household.swift, Editors.swift and SmartHome.swift hold feature code. OfflineShopping.swift handles offline shopping; Notifications.swift handles notification behavior. WidgetRefresh.swift, Shared/WidgetSnapshot.swift and NookWidgets/NookWidgets.swift support widgets. Review native-ios/README.md and project.yml in that branch for signing and setup details.

### Native iOS push and widget boundary

The native-iOS branch adds an optional APNs backend provider that has **not** been deployed by the shared main release. It uses POST /api/push/native and the existing subscription preference/test/delete routes; registration access tokens are stored in Keychain. Its branch-specific server settings are APPLE_PUSH_TEAM_ID, APPLE_PUSH_KEY_ID, APPLE_PUSH_PRIVATE_KEY, APPLE_PUSH_BUNDLE_ID and APPLE_PUSH_ENVIRONMENT (development for sandbox, production for release). Do not configure production or merge the branch merely to build the app. Test its backend on isolated infrastructure first.

The real native app expects a trusted HTTPS server origin, not a path or insecure HTTP. Both signed app and widget require matching App Groups capability (group.com.argoe.nook.native); the app requires matching Push Notifications capability/provisioning for APNs. The widget shares an opt-in minimal timestamped snapshot, not server credentials. See the [native branch README](https://github.com/Chanter08/Nook/blob/feature/native-ios/native-ios/README.md) for precise setup and limitations.

## Capacitor wrapper on main

This is separate from the Swift app above. The main package has build:ios and capacitor.config.ts (app ID com.argoe.nook, webDir dist). On a Mac:

```bash
npm ci
# Configure the intended reachable client API URL before building.
npm run build:ios
npx cap sync ios
npx cap open ios
```

The VITE_API_URL is build-time; localhost on a phone does not normally mean the home server. Configure trusted network reachability. Program.cs permits capacitor://localhost and http://localhost CORS origins, but origin allowances are not authentication. Test the actual packaged runtime and API reachability before signing or distribution.

## Release checklist for either native branch

- Verify branch head and compare backend API contract against deployed main.
- Build and run native tests; check artifact name, build version and signing.
- Test on a real device over the intended LAN/Tailscale network.
- Check empty/loading/error states, shopping sync, meal/recipe data, permissions and device-specific notifications.
- Check server logs and readback after writes; do not retry mutations blindly.
- Record platform-specific limitations and keep secrets out of the repository.

No live physical-device build, signing or Firebase delivery was performed while writing this guide. These steps reflect source and workflow configuration, not a deployment certification.
