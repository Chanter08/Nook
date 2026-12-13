import SwiftUI
import CryptoKit

@MainActor final class OfflineShopping: ObservableObject {
    struct Snapshot: Codable {
        var list: ShoppingResponse
        var pending: [Int:Bool]
        var updated: Date
    }
    @Published private(set) var snapshot: Snapshot?
    @Published private(set) var offline = false
    @Published private(set) var syncing = false
    @Published private(set) var error: String?
    private var origin: String?
    private var key: String? { origin.map { "nook.native.shopping."+SHA256.hash(data:Data($0.utf8)).map { String(format:"%02x",$0) }.joined() } }
    func configure(_ server: String) {
        guard origin != server else { return }
        origin = server; snapshot = nil; error = nil; offline = false
        if let key, let data = UserDefaults.standard.data(forKey:key) { snapshot = try? JSONDecoder().decode(Snapshot.self,from:data) }
    }
    private func persist() {
        if let key, let snapshot, let data = try? JSONEncoder().encode(snapshot) { UserDefaults.standard.set(data,forKey:key) }
    }
    func set(_ id: Int, completed: Bool) {
        guard var current = snapshot else { return }
        guard let item = (current.list.items+current.list.completedItems).first(where:{$0.id == id}) else { return }
        current.list.items.removeAll{$0.id==id}; current.list.completedItems.removeAll{$0.id==id}
        if completed { current.list.completedItems.append(item) } else { current.list.items.append(item) }
        current.pending[id]=completed
        snapshot=current; persist()
    }
    func sync(_ api: NookAPI) async {
        guard !syncing else { return }
        let server = origin
        syncing=true; defer {syncing=false}
        do {
            // Complete/restore are idempotent desired-state operations. Do not retry add or receipt writes.
            let queued = snapshot?.pending ?? [:]
            for (id,completed) in queued.sorted(by:{$0.key<$1.key}) {
                do { _ = try await api.request("/api/shopping/items/\(id)/\(completed ? "complete":"uncomplete")",method:"PATCH") }
                catch NookAPI.Failure.server(let code,_) where code == 404 {
                    // Item may have been cleared by the other household member.
                    error = "An item was removed on the server."
                }
                guard origin==server else {return}
                if snapshot?.pending[id] == completed { snapshot?.pending.removeValue(forKey:id);persist() }
            }
            var list: ShoppingResponse = try await api.get("/api/shopping")
            guard origin==server else {return}
            let pending = snapshot?.pending ?? [:]
            for (id,completed) in pending {
                if let item = (list.items+list.completedItems).first(where:{$0.id==id}) {
                    list.items.removeAll{$0.id==id};list.completedItems.removeAll{$0.id==id}
                    if completed {list.completedItems.append(item)} else {list.items.append(item)}
                }
            }
            snapshot = Snapshot(list:list,pending:pending,updated:.now)
            offline=false;persist()
        } catch { guard origin==server else{return};offline=true; self.error=error.localizedDescription }
    }
}

struct OfflineShoppingScreen: View {
    @EnvironmentObject private var session: NookSession
    @Environment(\.scenePhase) private var phase
    @StateObject private var store = OfflineShopping()
    @State private var add = false
    var body: some View {
        List {
            if let snapshot=store.snapshot {
                Section {
                    if store.offline { Label("Offline — saved list",systemImage:"wifi.slash").foregroundStyle(.orange) }
                    if !snapshot.pending.isEmpty { Text("\(snapshot.pending.count) change(s) waiting to sync").font(.caption) }
                    Text("Last updated \(snapshot.updated.formatted(date:.abbreviated,time:.shortened))").font(.caption).foregroundStyle(.secondary)
                }
                Section("To buy · \(snapshot.list.items.count)") {
                    ForEach(snapshot.list.items) {item in
                        Button { change(item.id,true) } label: { Label(item.name+(item.quantity.map{" · "+$0.formatted()+" "+(item.unit ?? "")} ?? ""),systemImage:"circle") }
                    }
                }
                Section("Completed") {
                    ForEach(snapshot.list.completedItems) { item in Button {change(item.id,false)} label:{Label(item.name,systemImage:"checkmark.circle.fill")} }
                }
            } else if store.syncing { ProgressView() }
            else { ContentUnavailableView("No saved shopping list",systemImage:"cart",description:Text("Connect to your server to download the list first.")) }
            if let error=store.error {Text(error).font(.caption).foregroundStyle(.secondary)}
        }.navigationTitle("Shopping")
        .toolbar { ToolbarItem(placement:.primaryAction) {Button {add=true} label:{Label("Add",systemImage:"plus")}.disabled(store.offline || store.syncing || store.snapshot==nil)} }
        .refreshable {await sync()}
        .task(id:session.address) {store.configure(session.address);await sync()}
        .task(id:phase) {
            guard phase == .active else {return}
            while !Task.isCancelled {
                await sync()
                try? await Task.sleep(for:.seconds(30))
            }
        }
        .sheet(isPresented:$add) {AddStockScreen(pantry:false) {add=false;Task {await sync()}}}
    }
    private func sync() async { if let api=try? session.api(){await store.sync(api)} }
    private func change(_ id:Int,_ complete:Bool) {store.set(id,completed:complete);Task {await sync()}}
}
