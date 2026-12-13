import SwiftUI
import PhotosUI
import UIKit

private func quantityText(_ value: Double?, _ unit: String?) -> String {
    value.map { $0.formatted(.number.precision(.fractionLength(0...2))) + " " + (unit ?? "") } ?? "In stock"
}
struct PantryScreen: View {
    @EnvironmentObject private var session: NookSession
    @State private var revision = 0
    @State private var query = ""
    @State private var location = "All"
    @State private var showAdd = false
    @State private var editItem: PantryItem?
    @State private var showReceipt = false
    @State private var notice: String?
    var body: some View {
        Remote(revision: revision, load: { api in try await api.get("/api/pantry", as: PantryResponse.self) }) { pantry in
            List {
                Section {
                    HStack {
                        VStack(alignment: .leading) { Text("\(pantry.itemCount)").font(.title.bold()); Text("Items").font(.caption) }
                        Spacer()
                        VStack(alignment: .leading) { Text("\(pantry.lowStockCount)").font(.title.bold()); Text("Low stock").font(.caption) }
                        Spacer()
                        VStack(alignment: .leading) { Text("\(pantry.expiringSoonCount)").font(.title.bold()); Text("Expiring").font(.caption) }
                    }
                    Picker("Location", selection: $location) { ForEach(["All","Pantry","Fridge","Freezer","Cleaning","Bathroom","Pet","Medicine","Other"], id: \.self) { Text($0) } }
                    Button { showReceipt = true } label: { Label("Scan receipt", systemImage: "doc.viewfinder") }
                    if let notice { Text(notice).font(.footnote); NavigationLink("Open finances") { FinancesScreen() } }
                }
                ForEach(pantry.items.filter { (location == "All" || $0.storageLocation == location) && (query.isEmpty || $0.name.localizedCaseInsensitiveContains(query)) }) { item in
                    Button { editItem=item } label: { VStack(alignment: .leading, spacing: 5) {
                        Text(item.name).font(.headline)
                        Text(quantityText(item.quantity,item.unit) + " · " + item.storageLocation).font(.subheadline).foregroundStyle(.secondary)
                        if let expiry = item.expiryDate { Text("Expires \(expiry)").font(.caption) }
                        if item.isLowStock || item.isExpiringSoon { Text(item.isLowStock ? "Low stock" : "Expiring soon").font(.caption).foregroundStyle(.orange) }
                        if let type=item.packageType,let size=item.packageSize {Text("Package: "+type+" · "+size.formatted()).font(.caption)}
                    }.foregroundStyle(.primary) }
                }
            }.searchable(text: $query)
        }.navigationTitle("Pantry")
        .toolbar { ToolbarItem(placement: .primaryAction) { Button { showAdd = true } label: { Label("Add item", systemImage: "plus") } } }
        .sheet(isPresented: $showAdd) { PantryEditor(item:nil) { revision += 1; showAdd = false } }
        .sheet(item:$editItem){item in PantryEditor(item:item){revision += 1;editItem=nil}}
        .sheet(isPresented: $showReceipt) { ReceiptScreen { result, verified in
            revision += 1
            notice = "Imported \(result.imported + result.merged) items." + (result.expenseId.map { " Expense #\($0) " + (verified ? "verified in Finances." : "reported saved; ledger verification unavailable. Do not reimport.") } ?? "")
            showReceipt = false
        } }
    }
}

struct AddStockScreen: View {
    let pantry: Bool
    let done: () -> Void
    @EnvironmentObject private var session: NookSession
    @Environment(\.dismiss) private var dismiss
    @State private var name = ""
    @State private var quantity = ""
    @State private var unit = "each"
    @State private var location = "Pantry"
    @State private var package = ""
    @State private var packageSize = ""
    @State private var category = "Groceries"
    @State private var notes = ""
    var body: some View {
        NavigationStack {
            Form {
                TextField("Product name", text: $name)
                TextField("Quantity (optional)", text: $quantity).keyboardType(.decimalPad)
                TextField("Unit", text: $unit)
                TextField("Category",text:$category)
                TextField("Package type (optional)",text:$package)
                TextField("Package size",text:$packageSize).keyboardType(.decimalPad)
                TextField("Notes",text:$notes,axis:.vertical)
                if pantry { Picker("Location", selection: $location) { ForEach(["Pantry","Fridge","Freezer","Cleaning","Bathroom","Pet","Medicine","Other"], id: \.self) { Text($0) } } }
                ActionButton(title: "Save") {
                    let cleaned = name.trimmingCharacters(in: .whitespacesAndNewlines)
                    guard !cleaned.isEmpty, quantity.isEmpty || (Double(quantity).map { $0.isFinite && $0 >= 0 } ?? false) else { throw NookAPI.Failure.server(400,"Enter a product name and valid quantity.") }
                    if pantry {
                        let _: PantryItem = try await session.api().send("/api/pantry/items", body: PantryInput(name: cleaned, quantity: Double(quantity), unit: unit, storageLocation: location))
                    } else {
                        let _: IDResult = try await session.api().send("/api/shopping/items", body: ShoppingInput(name: cleaned, quantity: Double(quantity), unit: unit, packageType:package.isEmpty ? nil:package, packageSize:Double(packageSize), category:category, notes:notes.isEmpty ? nil:notes))
                    }
                    done()
                }
            }.navigationTitle(pantry ? "Add pantry item" : "Add shopping item")
                .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } } }
        }
    }
}

struct ShoppingScreen: View {
    @EnvironmentObject private var session: NookSession
    @State private var revision = 0
    @State private var showAdd = false
    var body: some View {
        Remote(revision: revision, load: { api in try await api.get("/api/shopping", as: ShoppingResponse.self) }) { shopping in
            List {
                Section("To buy · \(shopping.items.count)") {
                    if shopping.items.isEmpty { Text("Nothing to buy").foregroundStyle(.secondary) }
                    ForEach(shopping.items) { item in
                        ActionButton(title: item.name + " · " + quantityText(item.quantity,item.unit), symbol: "circle") {
                            _ = try await session.api().request("/api/shopping/items/\(item.id)/complete", method: "PATCH")
                            revision += 1
                        }
                    }
                }
                Section("Completed · \(shopping.completedItems.count)") {
                    ForEach(shopping.completedItems) { item in
                        ActionButton(title: item.name, symbol: "checkmark.circle.fill") {
                            _ = try await session.api().request("/api/shopping/items/\(item.id)/uncomplete", method: "PATCH")
                            revision += 1
                        }.foregroundStyle(.secondary)
                    }
                }
                Text("Changes are synchronized with the shared server. An internet or private-network connection is required.").font(.caption).foregroundStyle(.secondary)
            }
        }.navigationTitle("Shopping")
            .toolbar { ToolbarItem(placement: .primaryAction) { Button { showAdd = true } label: { Label("Add", systemImage: "plus") } } }
            .sheet(isPresented: $showAdd) { AddStockScreen(pantry: false) { revision += 1; showAdd = false } }
    }
}

struct ReceiptScreen: View {
    let done: (ReceiptResult, Bool) -> Void
    @EnvironmentObject private var session: NookSession
    @Environment(\.dismiss) private var dismiss
    @State private var photo: PhotosPickerItem?
    @State private var jpeg: Data?
    @State private var camera = false
    @State private var scan: ReceiptScan?
    @State private var selected: Set<Int> = []
    @State private var names: [String] = []
    @State private var amounts: [String] = []
    @State private var addStock = true
    @State private var recordExpense = true
    @State private var merchant = ""
    @State private var amount = ""
    @State private var category = "Groceries"
    @State private var purchaseDate = Date.now
    @State private var busy = false
    @State private var error: String?
    var body: some View {
        NavigationStack {
            Form {
                if scan == nil {
                    Section {
                        PhotosPicker(selection: $photo, matching: .images) { Label("Choose receipt photo", systemImage: "photo") }.disabled(busy)
                        if UIImagePickerController.isSourceTypeAvailable(.camera) { Button { camera = true } label: { Label("Take receipt photo", systemImage: "camera") }.disabled(busy) }
                        if let jpeg, let image = UIImage(data: jpeg) {
                            Image(uiImage: image).resizable().scaledToFit().frame(maxHeight: 220)
                            Button("Analyze receipt") { Task { await analyze(jpeg) } }.disabled(busy)
                        }
                    } footer: { Text("The photo is sent to your Nook server for analysis. Review the detected total and products before importing.") }
                }
                if let scan {
                    Section("Expense") {
                        Toggle("Record paid expense", isOn: $recordExpense)
                        if recordExpense {
                            TextField("Store or description", text: $merchant)
                            TextField("Total paid (EUR)", text: $amount).keyboardType(.decimalPad)
                            Picker("Category", selection: $category) { ForEach(["Groceries","Household","Pets","Home maintenance","Other"], id: \.self) { Text($0) } }
                            if scan.currency?.uppercased() != "EUR" || scan.totalPaid == nil { Text("Confirm the actual EUR total manually; no conversion is assumed.").foregroundStyle(.orange).font(.caption) }
                        }
                        DatePicker("Purchase date", selection: $purchaseDate, in: ...Date.now, displayedComponents: .date)
                    }
                    Section("Pantry") {
                        Toggle("Add products to pantry", isOn: $addStock)
                        if addStock {
                            ForEach(scan.items.indices, id: \.self) { i in
                                Toggle(isOn: Binding(get: { selected.contains(i) }, set: { keep in if keep { selected.insert(i) } else { selected.remove(i) } })) {
                                    VStack(alignment: .leading) {
                                        TextField("Product", text: $names[i])
                                        TextField("Quantity", text: $amounts[i]).keyboardType(.decimalPad)
                                        Text(scan.items[i].storageLocation + " · " + (scan.items[i].unit ?? "each")).font(.caption).foregroundStyle(.secondary)
                                    }
                                }
                            }
                        }
                        Text("Already imported your stock? Turn off pantry import to record only the expense.").font(.caption).foregroundStyle(.secondary)
                    }
                    Button("Confirm import") { Task { await save(scan) } }.disabled(busy || (!recordExpense && (!addStock || selected.isEmpty)))
                }
                if busy { ProgressView() }
                if let error { Text(error).font(.footnote).foregroundStyle(.red) }
            }.navigationTitle("Scan receipt")
                .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Close") { dismiss() }.disabled(busy) } }
                .interactiveDismissDisabled(busy)
                .task(id: photo) {
                    if let data = try? await photo?.loadTransferable(type: Data.self), let image = UIImage(data: data) { jpeg = image.jpegData(compressionQuality: 0.85); error = nil }
                }
                .fullScreenCover(isPresented: $camera) { CameraCapture { image in jpeg = image?.jpegData(compressionQuality: 0.85); camera = false }.ignoresSafeArea() }
        }
    }
    private func analyze(_ jpeg: Data) async {
        busy = true; error = nil; defer { busy = false }
        do {
            let result = try await session.api().scan(jpeg)
            scan = result; names = result.items.map(\.name); amounts = result.items.map { String($0.quantity) }
            selected = Set(result.items.indices.filter { result.items[$0].isLikelyInventoryItem })
            merchant = result.storeName ?? "Shopping receipt"
            amount = result.currency?.uppercased() == "EUR" ? result.totalPaid.map { String(format: "%.2f",$0) } ?? "" : ""
            purchaseDate = result.purchaseDate.flatMap(NookDate.date) ?? .now
        } catch { self.error = error.localizedDescription }
    }
    private func save(_ scan: ReceiptScan) async {
        guard let hash = scan.receiptHash else { error = "Update your server to support receipt references."; return }
        let payment: ReceiptImport.Payment?
        if recordExpense {
            guard let total = Double(amount), total.isFinite, total >= 0, !merchant.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { error = "Enter a valid EUR total and store."; return }
            payment = .init(description: merchant, category: category, amount: total)
        } else { payment = nil }
        var items: [ReceiptImport.Item] = []
        if addStock {
            for i in selected.sorted() {
                guard let quantity = Double(amounts[i]), quantity.isFinite, quantity >= 0, !names[i].trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { error = "Check all selected product names and quantities."; return }
                let item = scan.items[i]
                items.append(.init(name: names[i], quantity: quantity, unit: item.unit, category: item.category, storageLocation: item.storageLocation, notes: item.receiptText))
            }
        }
        busy = true; error = nil; defer { busy = false }
        do {
            let api = try session.api()
            let result: ReceiptResult = try await api.send("/api/pantry/receipt/import", body: ReceiptImport(receiptHash: hash, purchaseDate: NookDate.day(purchaseDate), expense: payment, items: items))
            let ledger: [Expense]? = try? await api.get("/api/household/expenses")
            done(result, result.expenseId.map { id in ledger?.contains { $0.id == id } ?? false } ?? false)
        } catch { self.error = error.localizedDescription }
    }
}

struct CameraCapture: UIViewControllerRepresentable {
    let done: (UIImage?) -> Void
    func makeCoordinator() -> Coordinator { Coordinator(done: done) }
    func makeUIViewController(context: Context) -> UIImagePickerController {
        let picker = UIImagePickerController(); picker.sourceType = .camera; picker.delegate = context.coordinator; return picker
    }
    func updateUIViewController(_ uiViewController: UIImagePickerController, context: Context) {}
    final class Coordinator: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
        let done: (UIImage?) -> Void
        init(done: @escaping (UIImage?) -> Void) { self.done = done }
        func imagePickerControllerDidCancel(_ picker: UIImagePickerController) { done(nil) }
        func imagePickerController(_ picker: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) { done(info[.originalImage] as? UIImage) }
    }
}
