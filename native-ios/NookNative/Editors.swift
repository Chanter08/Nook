import SwiftUI

struct ConfirmDelete: View {
    let title: String; let action: () async throws -> Void
    @State private var confirm=false
    @State private var error:String?
    var body: some View {
        Button("Delete",role:.destructive){confirm=true}
        .confirmationDialog("Delete \(title)?",isPresented:$confirm,titleVisibility:.visible) {
            Button("Delete",role:.destructive){Task{do{try await action()}catch{self.error=error.localizedDescription}}}
        }.alert("Delete failed",isPresented:Binding(get:{error != nil},set:{if !$0{error=nil}})){Button("OK"){error=nil}}message:{Text(error ?? "")}
    }
}
private func nonempty(_ value:String)->String? {
    let trimmed=value.trimmingCharacters(in:.whitespacesAndNewlines)
    return trimmed.isEmpty ? nil : trimmed
}
private func positive(_ value:String)->Double? {Double(value).flatMap{$0.isFinite && $0>=0 ? $0:nil}}

struct PantryEditor: View {
    let item: PantryItem?
    let done: () -> Void
    @EnvironmentObject private var session:NookSession
    @Environment(\.dismiss) private var dismiss
    @State private var name=""
    @State private var quantity=""
    @State private var unit="each"
    @State private var category="Groceries"
    @State private var location="Pantry"
    @State private var package=""
    @State private var size=""
    @State private var threshold=""
    @State private var notes=""
    @State private var hasExpiry=false
    @State private var expiry=Date.now
    @State private var loaded=false
    var body:some View {
        NavigationStack {
            Form {
                TextField("Product",text:$name)
                TextField("Quantity (blank if unknown)",text:$quantity).keyboardType(.decimalPad)
                TextField("Unit",text:$unit)
                TextField("Category",text:$category)
                Picker("Storage",selection:$location){ForEach(["Pantry","Fridge","Freezer","Cleaning","Bathroom","Pet","Medicine","Other"],id:\.self){Text($0)}}
                Section("Package") {
                    TextField("Package type (can, bag, box…)",text:$package)
                    TextField("Size of each package",text:$size).keyboardType(.decimalPad)
                }
                Section("Stock and expiry") {
                    TextField("Low stock threshold",text:$threshold).keyboardType(.decimalPad)
                    Toggle("Has expiry date",isOn:$hasExpiry)
                    if hasExpiry {DatePicker("Expiry",selection:$expiry,displayedComponents:.date)}
                    TextField("Notes",text:$notes,axis:.vertical)
                }
                ActionButton(title:"Save pantry item") {
                    guard let n=nonempty(name),quantity.isEmpty || positive(quantity) != nil,
                          threshold.isEmpty || positive(threshold) != nil,
                          (package.isEmpty && size.isEmpty) || (!package.isEmpty && (positive(size) ?? 0)>0)
                    else {throw NookAPI.Failure.server(400,"Review name, quantities and package size.")}
                    let input=PantryInput(name:n,quantity:positive(quantity),unit:nonempty(unit),storageLocation:location,shoppingCatalogItemId:item?.shoppingCatalogItemId,packageType:nonempty(package),packageSize:positive(size),category:nonempty(category),expiryDate:hasExpiry ? NookDate.day(expiry):nil,lowStockThreshold:positive(threshold),notes:nonempty(notes))
                    let path=item.map{"/api/pantry/items/\($0.id)"} ?? "/api/pantry/items"
                    let _: PantryItem=try await session.api().send(path,method:item == nil ? "POST":"PUT",body:input)
                    done()
                }
                if let item {ConfirmDelete(title:item.name){_ = try await session.api().request("/api/pantry/items/\(item.id)",method:"DELETE");done()}}
            }.navigationTitle(item == nil ? "Add product":"Edit product")
                .toolbar{ToolbarItem(placement:.cancellationAction){Button("Close"){dismiss()}}}
                .onAppear {
                    guard !loaded else{return};loaded=true
                    if let item {
                        name=item.name;quantity=item.quantity.map{String($0)} ?? "";unit=item.unit ?? "";location=item.storageLocation;category=item.category ?? "";package=item.packageType ?? "";size=item.packageSize.map{String($0)} ?? "";threshold=item.lowStockThreshold.map{String($0)} ?? "";notes=item.notes ?? ""
                        if let d=item.expiryDate.flatMap(NookDate.date){hasExpiry=true;expiry=d}
                    }
                }
        }
    }
}

struct ChoreEditor: View {
    let item:Chore?
    let done:()->Void
    @EnvironmentObject private var session:NookSession
    @Environment(\.dismiss) private var dismiss
    @State private var title=""
    @State private var person=""
    @State private var recurrence="None"
    @State private var due=Date.now
    @State private var hasDue=true
    struct Input:Encodable {let title:String;let assignedTo:String?;let dueDate:String?;let recurrence:String}
    var body:some View {
        NavigationStack {
            Form {
                TextField("Chore",text:$title);TextField("Assigned to",text:$person)
                Picker("Repeat",selection:$recurrence){ForEach(["None","Daily","Weekly","Monthly"],id:\.self){Text($0)}}
                Toggle("Due date",isOn:$hasDue)
                if hasDue{DatePicker("Due",selection:$due,displayedComponents:.date)}
                ActionButton(title:"Save"){
                    guard let name=nonempty(title) else{throw NookAPI.Failure.server(400,"Enter a chore title.")}
                    let _:Chore=try await session.api().send(item.map{"/api/chores/\($0.id)"} ?? "/api/chores",method:item == nil ? "POST":"PUT",body:Input(title:name,assignedTo:nonempty(person),dueDate:hasDue ? NookDate.day(due):nil,recurrence:recurrence));done()
                }
                if let item{ConfirmDelete(title:item.title){_ = try await session.api().request("/api/chores/\(item.id)",method:"DELETE");done()}}
            }.navigationTitle(item == nil ? "New chore":"Edit chore")
             .toolbar{ToolbarItem(placement:.cancellationAction){Button("Close"){dismiss()}}}
             .onAppear{if let item{title=item.title;person=item.assignedTo ?? "";recurrence=item.recurrence ?? "None";hasDue=item.dueDate != nil;due=item.dueDate.flatMap(NookDate.date) ?? .now}}
        }
    }
}
struct MaintenanceEditor:View {
    let item:Maintenance?
    let done:()->Void
    @EnvironmentObject private var session:NookSession
    @Environment(\.dismiss) private var dismiss
    @State private var title=""
    @State private var asset=""
    @State private var model=""
    @State private var manual=""
    @State private var notes=""
    @State private var interval=""
    @State private var hasDue=true
    @State private var hasWarranty=false
    @State private var due=Date.now
    @State private var warranty=Date.now
    struct Input:Encodable {let title:String;let asset:String;let modelNumber:String?;let warrantyUntil:String?;let manualUrl:String?;let notes:String?;let dueDate:String?;let intervalDays:Int?}
    var body:some View {
        NavigationStack {
            Form {
                TextField("Task",text:$title);TextField("Appliance or asset",text:$asset)
                TextField("Model number",text:$model);TextField("Manual URL",text:$manual).keyboardType(.URL).textInputAutocapitalization(.never)
                Toggle("Due date",isOn:$hasDue);if hasDue{DatePicker("Due",selection:$due,displayedComponents:.date)}
                Toggle("Warranty",isOn:$hasWarranty);if hasWarranty{DatePicker("Warranty ends",selection:$warranty,displayedComponents:.date)}
                TextField("Repeat every days (optional)",text:$interval).keyboardType(.numberPad)
                TextField("Notes",text:$notes,axis:.vertical)
                ActionButton(title:"Save maintenance"){
                    guard let name=nonempty(title),let assetName=nonempty(asset),interval.isEmpty || (Int(interval).map{(1...3650).contains($0)} ?? false) else {throw NookAPI.Failure.server(400,"Enter a task, asset and valid interval.")}
                    let input=Input(title:name,asset:assetName,modelNumber:nonempty(model),warrantyUntil:hasWarranty ? NookDate.day(warranty):nil,manualUrl:nonempty(manual),notes:nonempty(notes),dueDate:hasDue ? NookDate.day(due):nil,intervalDays:Int(interval))
                    let _:Maintenance=try await session.api().send(item.map{"/api/household/maintenance/\($0.id)"} ?? "/api/household/maintenance",method:item == nil ? "POST":"PUT",body:input);done()
                }
                if let item{
                    NavigationLink("Service history"){MaintenanceHistory(id:item.id)}
                    ConfirmDelete(title:item.title){_ = try await session.api().request("/api/household/maintenance/\(item.id)",method:"DELETE");done()}
                }
            }.navigationTitle(item == nil ? "Add maintenance":"Edit maintenance").toolbar{ToolbarItem(placement:.cancellationAction){Button("Close"){dismiss()}}}
            .onAppear{if let item{title=item.title;asset=item.asset;model=item.modelNumber ?? "";manual=item.manualUrl ?? "";notes=item.notes ?? "";interval=item.intervalDays.map{String($0)} ?? "";hasDue=item.dueDate != nil;due=item.dueDate.flatMap(NookDate.date) ?? .now;hasWarranty=item.warrantyUntil != nil;warranty=item.warrantyUntil.flatMap(NookDate.date) ?? .now}}
        }
    }
}
private struct MaintenanceHistory:View {
    struct Entry:Decodable,Identifiable {let id:Int;let completedDate:String;let notes:String?}
    let id:Int
    var body:some View {
        Remote(load:{api in try await api.get("/api/household/maintenance/\(id)/history",as:[Entry].self)}){rows in
            List(rows){r in VStack(alignment:.leading){Text(r.completedDate);Text(r.notes ?? "").font(.caption)}}
        }.navigationTitle("Service history")
    }
}

struct RecurringExpense:Codable,Identifiable {
    let id:Int;let description:String;let category:String;let amount:Double;let nextDate:String;let isActive:Bool
}
struct RecurringScreen:View {
    @State private var revision=0
    @State private var add=false
    @State private var edit:RecurringExpense?
    var body:some View {
        Remote(revision:revision,load:{api in try await api.get("/api/household/recurring-expenses",as:[RecurringExpense].self)}){rows in
            List {
                ForEach(rows){item in Button{edit=item}label:{VStack(alignment:.leading){Text(item.description).font(.headline);Text(item.amount.formatted(.currency(code:"EUR"))+" / month · "+(item.isActive ? item.nextDate:"Paused")).font(.caption).foregroundStyle(.secondary)}}}
                if rows.isEmpty{Text("No recurring expenses.").foregroundStyle(.secondary)}
            }
        }.navigationTitle("Recurring expenses")
         .toolbar{ToolbarItem(placement:.primaryAction){Button{add=true}label:{Image(systemName:"plus")}}}
         .sheet(isPresented:$add){RecurringEditor(item:nil){revision+=1;add=false}}
         .sheet(item:$edit){item in RecurringEditor(item:item){revision+=1;edit=nil}}
    }
}
private struct RecurringEditor:View {
    let item:RecurringExpense?;let done:()->Void
    @EnvironmentObject private var session:NookSession
    @Environment(\.dismiss) private var dismiss
    @State private var title=""
    @State private var category="Internet & subscriptions"
    @State private var amount=""
    @State private var date=Calendar.current.date(byAdding:.month
    @State private var value:1
    @State private var to:.now) ?? .now
    @State private var active=true
    struct Input:Encodable {let description:String;let category:String;let amount:Double;let nextDate:String;let isActive:Bool}
    var body:some View {
        NavigationStack {
            Form {
                TextField("Description",text:$title);TextField("Category",text:$category);TextField("Monthly amount (€)",text:$amount).keyboardType(.decimalPad)
                if item==nil{DatePicker("First billing month",selection:$date,in:Date.now...,displayedComponents:.date)}
                Toggle("Active schedule",isOn:$active)
                Text("Bills are created on the first day of each month. Editing the schedule does not change previously created bills.").font(.caption).foregroundStyle(.secondary)
                ActionButton(title:"Save schedule"){
                    guard let name=nonempty(title),let cat=nonempty(category),let total=positive(amount) else {throw NookAPI.Failure.server(400,"Review the description, category and amount.")}
                    let next=item?.nextDate ?? String(NookDate.day(date).prefix(7))+"-01"
                    let _:RecurringExpense=try await session.api().send(item.map{"/api/household/recurring-expenses/\($0.id)"} ?? "/api/household/recurring-expenses",method:item == nil ? "POST":"PUT",body:Input(description:name,category:cat,amount:total,nextDate:next,isActive:active));done()
                }
            }.navigationTitle("Recurring expense").toolbar{ToolbarItem(placement:.cancellationAction){Button("Close"){dismiss()}}}
            .onAppear{if let item{title=item.description;category=item.category;amount=String(item.amount);active=item.isActive}}
        }
    }
}
