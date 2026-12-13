import SwiftUI
import UIKit
import UserNotifications
import Security

struct PushPreferences: Codable {
    let id: String
    var mealsEnabled: Bool
    var choresEnabled: Bool
    var eventsEnabled: Bool
    var pantryEnabled: Bool
    var reminderHour: Int
}
private struct PushIdentity: Codable {
    let id: String
    let token: String
    let server: String
    let environment: String
}
private struct PushRegistration: Decodable {
    let id: String
    let token: String
    let preferences: PushPreferences
}
private struct NativeRegistration: Encodable {
    let deviceToken: String
    let environment: String
    let id: String?
}
private enum PushKeychain {
    static let query: [String:Any] = [kSecClass as String:kSecClassGenericPassword,kSecAttrService as String:"com.argoe.nook.native.push",kSecAttrAccount as String:"registration"]
    static func read() -> PushIdentity? {
        var q = query; q[kSecReturnData as String] = true; q[kSecMatchLimit as String] = kSecMatchLimitOne
        var item: CFTypeRef?
        guard SecItemCopyMatching(q as CFDictionary,&item) == errSecSuccess, let data = item as? Data else { return nil }
        return try? JSONDecoder().decode(PushIdentity.self,from:data)
    }
    static func save(_ identity: PushIdentity) throws {
        let data = try JSONEncoder().encode(identity)
        let updated = SecItemUpdate(query as CFDictionary,[kSecValueData as String:data] as CFDictionary)
        if updated == errSecItemNotFound {
            var q = query; q[kSecValueData as String] = data; q[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
            guard SecItemAdd(q as CFDictionary,nil) == errSecSuccess else { throw NookAPI.Failure.server(500,"Could not store notification credentials.") }
        } else if updated != errSecSuccess { throw NookAPI.Failure.server(500,"Could not update notification credentials.") }
    }
    static func clear() { SecItemDelete(query as CFDictionary) }
}

@MainActor final class NativeNotifications: ObservableObject {
    static let shared = NativeNotifications()
    @Published var preferences: PushPreferences?
    @Published var status = "Not enabled"
    @Published var pendingRoute: String?
    @Published var busy = false
    private var activeServer: String?
    private var requestedServer: String?
    private var identity = PushKeychain.read()
    private var enabled: Bool { identity != nil }
    private var environment: String {
        #if DEBUG
        return "development"
        #else
        return "production"
        #endif
    }
    func configure(server: String) async {
        activeServer = server.isEmpty ? nil : server
        guard let identity, identity.server == server, identity.environment == environment else {
            preferences = nil; status = "Not enabled"; return
        }
        let settings = await UNUserNotificationCenter.current().notificationSettings()
        guard settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional || settings.authorizationStatus == .ephemeral else {
            status = "Notifications are disabled in iPhone Settings."; return
        }
        await refresh()
        requestedServer = server
        UIApplication.shared.registerForRemoteNotifications()
    }
    func enable(server: String) async {
        guard !busy else { return }
        busy = true; status = "Requesting notification permission…"
        do {
            if let identity, identity.server != server || identity.environment != environment {
                throw NookAPI.Failure.server(409,"Disable the previous server registration first.")
            }
            guard try await UNUserNotificationCenter.current().requestAuthorization(options:[.alert,.badge,.sound]) else {
                status = "Permission denied. Enable Nook in iPhone Settings."; busy = false; return
            }
            activeServer = server; requestedServer = server
            status = "Registering with Apple…"
            UIApplication.shared.registerForRemoteNotifications()
        } catch { status = error.localizedDescription; busy = false }
    }
    func received(_ token: Data) async {
        guard let server = requestedServer, activeServer == server else { return }
        requestedServer = nil
        busy = true; defer { busy = false }
        do {
            let api = NookAPI(base:try NookAPI.server(server))
            let hex = token.map { String(format:"%02x",$0) }.joined()
            let old = identity?.server == server && identity?.environment == environment ? identity : nil
            func register(_ old: PushIdentity?) async throws -> PushRegistration {
                let body = try JSONEncoder().encode(NativeRegistration(deviceToken:hex,environment:environment,id:old?.id))
                let data = try await api.request("/api/push/native",method:"POST",body:body,headers:old.map { ["X-Push-Token":$0.token] } ?? [:])
                return try JSONDecoder().decode(PushRegistration.self,from:data)
            }
            let registration: PushRegistration
            do { registration = try await register(old) }
            catch NookAPI.Failure.server(let code, _) where code == 404 && old != nil { registration = try await register(nil) }
            let next = PushIdentity(id:registration.id,token:registration.token,server:server,environment:environment)
            try PushKeychain.save(next)
            identity = next; preferences = registration.preferences; status = "Registered with Nook. Send a test notification to verify delivery."
        } catch { status = error.localizedDescription }
    }
    func registrationFailed(_ error: Error) { requestedServer = nil; busy = false; status = "Apple registration failed: "+error.localizedDescription }
    private func request(_ suffix: String = "", method: String = "GET", body: Data? = nil) async throws -> Data {
        guard let identity else { throw NookAPI.Failure.server(400,"Enable notifications first.") }
        let api = NookAPI(base:try NookAPI.server(identity.server))
        return try await api.request("/api/push/subscriptions/"+identity.id+suffix,method:method,body:body,headers:["X-Push-Token":identity.token])
    }
    func refresh() async {
        do { preferences = try JSONDecoder().decode(PushPreferences.self,from:await request()); status = "Registered with Nook." }
        catch { status = error.localizedDescription }
    }
    func save(_ value: PushPreferences) async throws {
        preferences = try JSONDecoder().decode(PushPreferences.self,from:await request(method:"PUT",body:JSONEncoder().encode(value)))
        status = "Preferences saved."
    }
    func test() async throws {
        _ = try await request("/test",method:"POST")
        status = "Test accepted by APNs; check your notification centre."
    }
    func disable() async throws {
        requestedServer = nil
        if identity != nil {
            do { _ = try await request(method:"DELETE") }
            catch NookAPI.Failure.server(let code, _) where code == 404 || code == 410 {}
        }
        UIApplication.shared.unregisterForRemoteNotifications()
        PushKeychain.clear(); identity = nil; preferences = nil; status = "Not enabled"
    }
}

final class NookAppDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(_ application: UIApplication,didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey:Any]? = nil) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        return true
    }
    func application(_ application: UIApplication,didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        Task { @MainActor in await NativeNotifications.shared.received(deviceToken) }
    }
    func application(_ application: UIApplication,didFailToRegisterForRemoteNotificationsWithError error: Error) {
        Task { @MainActor in NativeNotifications.shared.registrationFailed(error) }
    }
    func userNotificationCenter(_ center: UNUserNotificationCenter,willPresent notification: UNNotification) async -> UNNotificationPresentationOptions { [.banner,.list,.sound] }
    func userNotificationCenter(_ center: UNUserNotificationCenter,didReceive response: UNNotificationResponse) async {
        let route = response.notification.request.content.userInfo["url"] as? String ?? "/"
        await MainActor.run { NativeNotifications.shared.pendingRoute = route }
    }
}

struct NotificationSettings: View {
    @EnvironmentObject private var session: NookSession
    @ObservedObject private var push = NativeNotifications.shared
    @State private var draft: PushPreferences?
    var body: some View {
        Form {
            Section("Native notifications") {
                Text(push.status).font(.footnote)
                Button("Enable / reconnect notifications") { Task { await push.enable(server:session.address) } }.disabled(push.busy)
                if push.busy { ProgressView() }
                Button("Open iPhone Settings") { if let url = URL(string:UIApplication.openSettingsURLString) { UIApplication.shared.open(url) } }
            }
            if draft != nil {
                Section("Reminders") {
                    Toggle("Meal plan",isOn:binding(\.mealsEnabled))
                    Toggle("Chores",isOn:binding(\.choresEnabled))
                    Toggle("Events tomorrow",isOn:binding(\.eventsEnabled))
                    Toggle("Pantry expiry",isOn:binding(\.pantryEnabled))
                    Stepper("Reminder hour: \(draft?.reminderHour ?? 9):00",value:Binding(get:{draft?.reminderHour ?? 9},set:{draft?.reminderHour=$0}),in:0...23)
                    Text("Reminder time uses Europe/Malta. Alerts may appear on your lock screen.").font(.caption).foregroundStyle(.secondary)
                    ActionButton(title:"Save preferences") { if let draft { try await push.save(draft) } }
                    ActionButton(title:"Send test notification") { try await push.test() }
                }
            }
            Section { ActionButton(title:"Disable notifications") { try await push.disable() } }
        }.navigationTitle("Notifications")
        .onReceive(push.$preferences) { draft = $0 }
    }
    private func binding(_ key: WritableKeyPath<PushPreferences,Bool>) -> Binding<Bool> {
        Binding(get:{draft?[keyPath:key] ?? false},set:{draft?[keyPath:key]=$0})
    }
}
