import SwiftUI

struct CookPreview: Decodable {
    struct Ingredient: Decodable, Identifiable {
        let recipeIngredientId: Int; let name: String; let requiredQuantity: Double?; let unit: String?
        let suggestedPantryItemId: Int?; let suggestedQuantity: Double?
        var id: Int { recipeIngredientId }
    }
    struct Stock: Decodable, Identifiable {
        let id: Int; let name: String; let quantity: Double?; let unit: String?; let storageLocation: String
        var label: String { name+" · "+(quantity.map{$0.formatted()} ?? "unknown")+" "+(unit ?? "")+" · "+storageLocation }
    }
    let servings: Double; let ingredients: [Ingredient]; let pantryItems: [Stock]
}
struct CookInput: Encodable {
    struct Item: Encodable { let recipeIngredientId: Int; let pantryItemId: Int?; let quantity: Double }
    let servings: Double; let mealPlanEntryId: Int?; let items: [Item]
}
struct CookHistory: Decodable, Identifiable {
    let id: Int; let cookedAtUtc: String; let undoneAtUtc: String?; let servings: Double
}
struct CookReview: View {
    let recipeId: Int; let plannedEntryId: Int?; let servings: Int
    let done: () -> Void
    @EnvironmentObject private var session: NookSession
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        NavigationStack {
            Remote(load:{api in try await api.get("/api/recipes/\(recipeId)/cook/preview?servings=\(servings)",as:CookPreview.self)}) { preview in
                CookDeductionForm(recipeId:recipeId,plannedEntryId:plannedEntryId,preview:preview,done:done)
            }.navigationTitle("Review pantry deductions")
             .toolbar {ToolbarItem(placement:.cancellationAction){Button("Close"){dismiss()}}}
        }
    }
}
private struct CookDeductionForm: View {
    let recipeId: Int; let plannedEntryId: Int?; let preview: CookPreview; let done: () -> Void
    @EnvironmentObject private var session: NookSession
    @State private var choices: [Int:Int] = [:]
    @State private var quantities: [Int:String] = [:]
    @State private var initialized = false
    var body: some View {
        Form {
            Section {Text("\(preview.servings.formatted()) servings"); Text("Review actual quantities in pantry units. Nothing changes until confirmed.").font(.caption)}
            ForEach(preview.ingredients) { ingredient in
                Section(ingredient.name) {
                    if let required=ingredient.requiredQuantity {Text("Recipe requires \(required.formatted()) \(ingredient.unit ?? "")").font(.caption)}
                    Picker("Pantry item",selection:Binding(get:{choices[ingredient.id] ?? 0},set:{ value in choices[ingredient.id]=value;quantities[ingredient.id]="0"})) {
                        Text("Skip deduction").tag(0)
                        ForEach(preview.pantryItems.filter{($0.quantity ?? 0)>0}) {Text($0.label).tag($0.id)}
                    }
                    if (choices[ingredient.id] ?? 0)>0 {
                        TextField("Actual pantry amount used",text:Binding(get:{quantities[ingredient.id] ?? "0"},set:{quantities[ingredient.id]=$0})).keyboardType(.decimalPad)
                    }
                }
            }
            ActionButton(title:"Confirm cooked and deduct stock",symbol:"checkmark.circle") {
                var items:[CookInput.Item]=[]
                for ingredient in preview.ingredients {
                    let id=choices[ingredient.id] ?? 0
                    if id==0 {items.append(.init(recipeIngredientId:ingredient.id,pantryItemId:nil,quantity:0))}
                    else {
                        guard let qty=Double(quantities[ingredient.id] ?? ""),qty.isFinite,qty>0,abs((qty*100).rounded()-qty*100)<0.000001 else {throw NookAPI.Failure.server(400,"Review all selected pantry quantities.")}
                        items.append(.init(recipeIngredientId:ingredient.id,pantryItemId:id,quantity:qty))
                    }
                }
                let _: IDResult=try await session.api().send("/api/recipes/\(recipeId)/cook",body:CookInput(servings:preview.servings,mealPlanEntryId:plannedEntryId,items:items))
                done()
            }
        }.onAppear {
            guard !initialized else{return}; initialized=true
            for i in preview.ingredients {choices[i.id]=i.suggestedPantryItemId ?? 0;quantities[i.id]=String(i.suggestedQuantity ?? 0)}
        }
    }
}
struct CookingHistoryScreen: View {
    let recipeId: Int
    @EnvironmentObject private var session: NookSession
    @State private var revision=0
    @State private var undoId:Int?
    @State private var error:String?
    var body: some View {
        Remote(revision:revision,load:{api in try await api.get("/api/recipes/\(recipeId)/cooks",as:[CookHistory].self)}) { history in
            List {
                ForEach(history) { record in
                    VStack(alignment:.leading) {
                        Text(record.cookedAtUtc);Text("\(record.servings.formatted()) servings").font(.caption)
                        if record.undoneAtUtc==nil {Button("Undo and restore stock",role:.destructive){undoId=record.id}}
                        else {Text("Undone").foregroundStyle(.secondary)}
                    }
                }
                if let error {Text(error).foregroundStyle(.red)}
                if history.isEmpty {Text("No cooking history.")}
            }
        }.navigationTitle("Cooking history")
        .confirmationDialog("Undo cooking and restore deducted pantry quantities?",isPresented:Binding(get:{undoId != nil},set:{if !$0{undoId=nil}})) {
            Button("Restore stock",role:.destructive) {
                guard let id=undoId else{return};undoId=nil
                Task {do {_ = try await session.api().request("/api/recipes/cooks/\(id)/undo",method:"POST");revision+=1} catch {self.error=error.localizedDescription}}
            }
        }
    }
}
