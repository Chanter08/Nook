import SwiftUI

@MainActor final class NookSession: ObservableObject {
    @Published private(set) var address = UserDefaults.standard.string(forKey: "nook.native.server") ?? ""
    func api() throws -> NookAPI { NookAPI(base: try NookAPI.server(address)) }
    func connect(_ value: String) async throws {
        let url = try NookAPI.server(value)
        let _: PantryResponse = try await NookAPI(base: url).get("/api/pantry")
        address = url.absoluteString
        UserDefaults.standard.set(address, forKey: "nook.native.server")
    }
    func disconnect() { WidgetRefresh.clear(); address = ""; UserDefaults.standard.removeObject(forKey: "nook.native.server") }
}

@main struct NookNativeApp: App {
    @UIApplicationDelegateAdaptor(NookAppDelegate.self) private var delegate
    @StateObject private var session = NookSession()
    var body: some Scene {
        WindowGroup {
            Group {
                if session.address.isEmpty { ServerSetup() }
                else { MainTabs() }
            }
            .task(id:session.address) { await NativeNotifications.shared.configure(server:session.address) }
            .environmentObject(session)
            .tint(Color(red: 0.13, green: 0.40, blue: 0.29))
        }
    }
}

struct ServerSetup: View {
    @EnvironmentObject private var session: NookSession
    @State private var address = ""
    @State private var busy = false
    @State private var error: String?
    var body: some View {
        NavigationStack {
            Form {
                Section {
                    Image(systemName: "house.fill").font(.system(size: 48)).foregroundStyle(.tint)
                    Text("Your home, in your pocket.").font(.title2.bold())
                    Text("Connect to your existing Nook server. Your household data stays on that server.")
                    TextField("https://your-nook-server", text: $address).keyboardType(.URL).textInputAutocapitalization(.never).autocorrectionDisabled()
                    Button {
                        busy = true; error = nil
                        Task {
                            defer { busy = false }
                            do { try await session.connect(address) }
                            catch { self.error = error.localizedDescription }
                        }
                    } label: { if busy { ProgressView() } else { Text("Connect to Nook") } }
                    .disabled(busy || address.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                    if let error { Text(error).foregroundStyle(.red).font(.footnote) }
                } footer: {
                    Text("Use the HTTPS address reachable over your trusted home network or Tailscale. Nook's current backend has no account authentication. Do not expose it directly to the public internet.")
                }
            }.navigationTitle("Welcome to Nook")
        }
    }
}

struct MainTabs: View {
    @EnvironmentObject private var session: NookSession
    @Environment(\.scenePhase) private var phase
    @State private var tab = 0
    @ObservedObject private var push = NativeNotifications.shared
    @State private var reminderDestination: String?
    var body: some View {
        TabView(selection:$tab) {
            NavigationStack { HomeScreen() }.tabItem { Label("Home", systemImage: "house") }.tag(0)
            NavigationStack { MealsScreen() }.tabItem { Label("Meals", systemImage: "fork.knife") }.tag(1)
            NavigationStack { PantryScreen() }.tabItem { Label("Pantry", systemImage: "cabinet") }.tag(2)
            NavigationStack { OfflineShoppingScreen() }.tabItem { Label("Shopping", systemImage: "cart") }.tag(3)
            NavigationStack { HouseholdScreen() }.tabItem { Label("Household", systemImage: "person.2") }.tag(4)
        }.task(id:phase) { if phase == .active,let api=try? session.api(){await WidgetRefresh.refresh(api)} }
        .onOpenURL { url in if url.scheme=="nooknative" && url.host=="home" {tab=0} }
        .onReceive(push.$pendingRoute) { route in
            guard let route else { return }
            if route == "/pantry" { tab = 2 }
            else if route == "/plans" { tab = 0; reminderDestination = "plans" }
            else if route == "/us" { tab = 4; reminderDestination = "household" }
            push.pendingRoute = nil
        }.sheet(isPresented:Binding(get:{reminderDestination != nil},set:{if !$0 { reminderDestination=nil }})) {
            NavigationStack {
                Group { if reminderDestination == "plans" { WeekScreen() } else { ChoresScreen() } }
                    .toolbar { ToolbarItem(placement:.cancellationAction) { Button("Close") { reminderDestination=nil } } }
            }
        }
    }
}

struct Remote<Value, Content: View>: View {
    @EnvironmentObject private var session: NookSession
    var revision = 0
    let load: (NookAPI) async throws -> Value
    @ViewBuilder let content: (Value) -> Content
    @State private var value: Value?
    @State private var failure: String?
    var body: some View {
        Group {
            if let value {
                content(value)
                    .refreshable { await reload() }
                    .safeAreaInset(edge: .bottom) {
                        if let failure { Text(failure).font(.footnote).foregroundStyle(.red).padding(8).background(.regularMaterial) }
                    }
            } else if let failure {
                ContentUnavailableView {
                    Label("Could not load", systemImage: "wifi.exclamationmark")
                } description: { Text(failure) } actions: { Button("Retry") { Task { await reload() } } }
            } else { ProgressView("Loading Nook…") }
        }.task(id: session.address + "|" + String(revision)) { await reload() }
    }
    private func reload() async {
        do { let next = try await load(session.api()); guard !Task.isCancelled else { return }; value = next; failure = nil }
        catch { guard !Task.isCancelled else { return }; failure = error.localizedDescription }
    }
}

struct ActionButton: View {
    let title: String
    var symbol: String? = nil
    let action: () async throws -> Void
    @State private var busy = false
    @State private var failure: String?
    var body: some View {
        Button {
            busy = true
            Task {
                defer { busy = false }
                do { try await action() }
                catch { failure = error.localizedDescription }
            }
        } label: {
            if busy { ProgressView() }
            else if let symbol { Label(title, systemImage: symbol) }
            else { Text(title) }
        }.disabled(busy)
        .alert("Nook", isPresented: Binding(get: { failure != nil }, set: { if !$0 { failure = nil } })) {
            Button("OK", role: .cancel) { failure = nil }
        } message: { Text(failure ?? "") }
    }
}

struct HomeScreen: View {
    var body: some View {
        List {
            Section {
                VStack(alignment: .leading, spacing: 6) {
                    Text(Date.now.formatted(.dateTime.weekday(.wide).day().month(.wide))).font(.subheadline).foregroundStyle(.secondary)
                    Text("Our home").font(.largeTitle.bold())
                    Text("Plan, cook and keep life organized.").foregroundStyle(.secondary)
                }.padding(.vertical, 8)
            }
            Section("Upcoming meals") {
                NavigationLink { WeekScreen() } label: { Label("Weekly meal plan", systemImage: "calendar") }
                NavigationLink { PlannerScreen() } label: { Label("Auto-plan a week", systemImage: "sparkles") }
            }
            Section("Today & upcoming") {
                NavigationLink { EventsScreen() } label: { Label("Calendar", systemImage: "calendar.badge.clock") }
                NavigationLink { ChoresScreen() } label: { Label("Chores", systemImage: "checklist") }
                NavigationLink { MaintenanceScreen() } label: { Label("Home maintenance", systemImage: "wrench.and.screwdriver") }
            }
            Section("Smart Home") {
                NavigationLink { NativeSmartHomeScreen() } label: { Label("Climate controls", systemImage: "fan") }
            }
            Section("Household") {
                NavigationLink { FinancesScreen() } label: { Label("Finances", systemImage: "eurosign.circle") }
                NavigationLink { UtilitiesScreen() } label: { Label("Utilities", systemImage: "chart.bar.xaxis") }
                NavigationLink { PlantsScreen() } label: { Label("Plants", systemImage: "leaf") }
            }
        }.navigationTitle("Nook").navigationBarTitleDisplayMode(.inline)
    }
}

struct HouseholdScreen: View {
    @EnvironmentObject private var session: NookSession
    @State private var confirm = false
    @State private var disconnectError: String?
    var body: some View {
        List {
            Section("Manage") {
                NavigationLink { NativeSmartHomeScreen() } label: { Label("Smart Home", systemImage: "fan") }
                NavigationLink { FinancesScreen() } label: { Label("Finances", systemImage: "eurosign.circle") }
                NavigationLink { UtilitiesScreen() } label: { Label("Utilities", systemImage: "bolt.circle") }
                NavigationLink { PlantsScreen() } label: { Label("Plants", systemImage: "leaf") }
                NavigationLink { ChoresScreen() } label: { Label("Chores", systemImage: "checklist") }
                NavigationLink { MaintenanceScreen() } label: { Label("Maintenance", systemImage: "wrench.and.screwdriver") }
            }
            Section {
                Text(session.address).font(.footnote).textSelection(.enabled)
                Button("Change server", role: .destructive) { confirm = true }
            } header: { Text("Connection") } footer: { Text("Private server connection. No account data is stored in this app.") }
            Section("Notifications") { NavigationLink { NotificationSettings() } label: { Label("Push notifications",systemImage:"bell") } }
            Section("Widgets") { NavigationLink { WidgetSettings() } label:{Label("Home Screen widgets",systemImage:"square.grid.2x2")} }
            Section("About") { LabeledContent("Native preview", value: "0.1.0") }
        }.navigationTitle("Household")
        .confirmationDialog("Disconnect from this server?", isPresented: $confirm, titleVisibility: .visible) {
            Button("Disconnect", role: .destructive) { Task { do { try await NativeNotifications.shared.disable(); session.disconnect() } catch { disconnectError = error.localizedDescription } } }
        } message: { Text("Your server data will not be deleted.") }
        .alert("Could not disconnect",isPresented:Binding(get:{disconnectError != nil},set:{if !$0 {disconnectError=nil}})) { Button("OK") {disconnectError=nil} } message:{Text(disconnectError ?? "")}
    }
}

struct EventsScreen: View {
    var body: some View {
        Remote(load: { api in try await api.get("/api/calendar/upcoming", as: [Event].self) }) { events in
            List(events) { event in VStack(alignment: .leading) { Text(event.title); Text(event.start).font(.caption).foregroundStyle(.secondary) } }
                .overlay { if events.isEmpty { ContentUnavailableView("No upcoming events", systemImage: "calendar") } }
        }.navigationTitle("Calendar")
    }
}
