import SwiftUI
import Charts

struct FinancesScreen: View {
    @EnvironmentObject private var session: NookSession
    @State private var month = String(NookDate.day().prefix(7))
    @State private var receiptsOnly = false
    @State private var revision = 0
    @State private var add = false
    @State private var edit:Expense?
    var body: some View {
        Remote(revision: revision, load: { api in try await api.get("/api/household/expenses", as: [Expense].self) }) { expenses in
            let visible = expenses.filter { (month.isEmpty || $0.expenseDate.hasPrefix(month)) && (!receiptsOnly || ($0.notes?.contains("Recorded from a reviewed shopping receipt.") ?? false)) }
            List {
                Section {
                    Text(visible.reduce(0) { $0 + $1.amount }.formatted(.currency(code: "EUR"))).font(.largeTitle.bold())
                    Text(month.isEmpty ? "All months" : month).foregroundStyle(.secondary)
                    Picker("Month", selection: $month) {
                        Text("All months").tag("")
                        ForEach(Array(Set(expenses.map { String($0.expenseDate.prefix(7)) } + [String(NookDate.day().prefix(7))])).sorted().reversed(), id: \.self) { Text($0).tag($0) }
                    }
                    Toggle("Receipt expenses only", isOn: $receiptsOnly)
                }
                Section { NavigationLink("Recurring expenses") {RecurringScreen()} }
                Section("Expenses") {
                    ForEach(visible) { expense in
                        VStack(alignment: .leading, spacing: 5) {
                            HStack { Text(expense.description).font(.headline); Spacer(); Text(expense.amount.formatted(.currency(code: "EUR"))).fontWeight(.semibold) }
                            Text(expense.category + " · " + expense.expenseDate).font(.caption).foregroundStyle(.secondary)
                            Text(expense.paidDate == nil ? "Unpaid" : "Paid").font(.caption).foregroundStyle(expense.paidDate == nil ? Color.orange : Color.secondary)
                            if let notes = expense.notes { Text(notes).font(.caption).foregroundStyle(.secondary) }
                            Button("Edit expense"){edit=expense}.buttonStyle(.borderless)
                        }
                    }
                    if visible.isEmpty { Text("No expenses match these filters.").foregroundStyle(.secondary) }
                }
            }
        }.navigationTitle("Finances").toolbar { ToolbarItem(placement: .primaryAction) { Button { add = true } label: { Label("Add expense", systemImage: "plus") } } }
        .sheet(isPresented: $add) { ExpenseForm { revision += 1; add = false } }
        .sheet(item:$edit){item in ExpenseForm(item:item){revision+=1;edit=nil}}
    }
}

struct ExpenseForm: View {
    var item:Expense? = nil
    let done: () -> Void
    @EnvironmentObject private var session: NookSession
    @Environment(\.dismiss) private var dismiss
    @State private var description = ""
    @State private var category = "Groceries"
    @State private var amount = ""
    @State private var date = Date.now
    @State private var paid = true
    @State private var paidDate = Date.now
    @State private var due = Date.now
    @State private var hasDue = false
    @State private var notes = ""
    var body: some View {
        NavigationStack {
            Form {
                TextField("Description", text: $description)
                TextField("Amount (€)", text: $amount).keyboardType(.decimalPad)
                Picker("Category", selection: $category) { ForEach(["Groceries","Electricity & water","Internet & subscriptions","Home maintenance","Pets","Household","Other"], id: \.self) { Text($0) } }
                DatePicker("Expense date", selection: $date, displayedComponents: .date)
                Toggle("Paid", isOn: $paid)
                if paid{DatePicker("Paid on",selection:$paidDate,displayedComponents:.date)}
                Toggle("Has due date",isOn:$hasDue)
                if hasDue{DatePicker("Due",selection:$due,displayedComponents:.date)}
                TextField("Notes",text:$notes,axis:.vertical)
                ActionButton(title: "Save expense") {
                    guard let total = Double(amount), total.isFinite, total >= 0, !description.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { throw NookAPI.Failure.server(400,"Enter a valid description and EUR amount.") }
                    let _: Expense = try await session.api().send(item.map{"/api/household/expenses/\($0.id)"} ?? "/api/household/expenses",method:item == nil ? "POST":"PUT", body: ExpenseInput(description: description, category: category, amount: total, expenseDate: NookDate.day(date), paidDate: paid ? NookDate.day(paidDate) : nil,dueDate:hasDue ? NookDate.day(due):nil,notes:notes.isEmpty ? nil:notes))
                    done()
                }
                if let item { ConfirmDelete(title:item.description){_ = try await session.api().request("/api/household/expenses/\(item.id)",method:"DELETE");done()} }
            }.onAppear{if let item{description=item.description;category=item.category;amount=String(item.amount);date=NookDate.date(item.expenseDate) ?? .now;paid=item.paidDate != nil;paidDate=item.paidDate.flatMap(NookDate.date) ?? .now;hasDue=item.dueDate != nil;due=item.dueDate.flatMap(NookDate.date) ?? .now;notes=item.notes ?? ""}}.navigationTitle(item == nil ? "Add expense":"Edit expense").toolbar { ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } } }
        }
    }
}

// Same simplified planning rates as the web dashboard, not an actual ARMS invoice.
enum UtilityEstimate {
    static func rate(_ readings: [UtilityReading]) -> Double? {
        let sorted = readings.sorted { $0.readingDate == $1.readingDate ? $0.id > $1.id : $0.readingDate > $1.readingDate }
        guard let a = sorted.first, let b = sorted.first(where: { $0.readingDate != a.readingDate }) else { return nil }
        let days = NookDate.days(b.readingDate,a.readingDate)
        guard days > 0, a.reading >= b.reading else { return nil }
        return (a.reading-b.reading)/Double(days)
    }
    static func electricity(_ usage: Double, days: Int, residents: Int, fee: Double) -> Double {
        let fraction = Double(days)/365
        let rates = residents > 0 ? [0.1047,0.1298,0.1607,0.342,0.6076] : [0.1365,0.1673,0.2023,0.418,0.686]
        let widths = [2000.0,4000,4000,10000,Double.infinity]
        var left = max(0,usage), total = fee*fraction
        for (width,rate) in zip(widths,rates) { let units = min(left,width*fraction); total += units*rate; left -= units }
        return total
    }
    static func water(_ usage: Double, days: Int, residents: Int, fee: Double) -> Double {
        let fraction = Double(days)/365
        let first = min(max(0,usage),33*Double(max(1,residents))*fraction)
        return first*(residents > 0 ? 1.3965 : 2.185) + max(0,usage-first)*5.1395 + fee*fraction
    }
    struct Month: Identifiable {
        let id: String; let usage: Double?; let covered: Int; let days: Int
    }
    static func months(_ rows: [UtilityReading], now: Date = .now) -> [Month] {
        let calendar = Calendar.current
        let sorted = Dictionary(grouping: rows, by: \.readingDate).values.compactMap { $0.max(by: { $0.id < $1.id }) }.sorted { $0.readingDate < $1.readingDate }
        let periods = zip(sorted,sorted.dropFirst()).compactMap { pair -> (Date, Date, Double, Int)? in
            let (a,b) = pair
            guard let start = NookDate.date(a.readingDate), let end = NookDate.date(b.readingDate), b.reading >= a.reading else { return nil }
            let duration = calendar.dateComponents([.day],from: start,to: end).day ?? 0
            return duration > 0 ? (start,end,b.reading-a.reading,duration) : nil
        }
        guard let thisMonth = calendar.dateInterval(of: .month,for: now)?.start else { return [] }
        return (-11...0).compactMap { offset in
            guard let start = calendar.date(byAdding: .month,value: offset,to: thisMonth), let end = calendar.date(byAdding: .month,value: 1,to: start) else { return nil }
            let days = calendar.dateComponents([.day],from: start,to: end).day ?? 0
            var usage = 0.0, covered = 0
            for (a,b,amount,duration) in periods {
                let overlap = max(0,calendar.dateComponents([.day],from: max(a,start),to: min(b,end)).day ?? 0)
                covered += overlap; usage += amount*Double(overlap)/Double(duration)
            }
            return Month(id: String(NookDate.day(start).prefix(7)),usage: covered > 0 ? usage : nil,covered: covered,days: days)
        }
    }
}

struct UtilitiesScreen: View {
    @AppStorage("nook.native.utility.days") private var days = 60
    @AppStorage("nook.native.utility.residents") private var residents = 2
    @AppStorage("nook.native.utility.electricityFee") private var electricityFee = 65.0
    @AppStorage("nook.native.utility.waterFee") private var waterFee = 59.0
    @State private var electricMeter = ""
    @State private var waterMeter = ""
    @State private var manualElectricity = ""
    @State private var manualWater = ""
    @State private var revision = 0
    @State private var add = false
    @State private var editReading:UtilityReading?
    var body: some View {
        Remote(revision: revision, load: { api in try await api.get("/api/household/readings", as: [UtilityReading].self) }) { readings in
            let electricNames = Array(Set(readings.filter { $0.utilityType == "Electricity" }.map(\.meterName))).sorted()
            let waterNames = Array(Set(readings.filter { $0.utilityType == "Water" }.map(\.meterName))).sorted()
            let eMeter = electricNames.contains(electricMeter) ? electricMeter : electricNames.first(where: { $0.lowercased() == "main" }) ?? electricNames.first ?? ""
            let wMeter = waterNames.contains(waterMeter) ? waterMeter : waterNames.first(where: { $0.lowercased() == "main" }) ?? waterNames.first ?? ""
            let eRows = readings.filter { $0.utilityType == "Electricity" && $0.meterName == eMeter }
            let wRows = readings.filter { $0.utilityType == "Water" && $0.meterName == wMeter }
            let eUsage = assumed(manualElectricity, rows: eRows)
            let wUsage = assumed(manualWater, rows: wRows)
            List {
                Section("Estimated \(days)-day bill") {
                    if let eUsage, let wUsage {
                        Text((UtilityEstimate.electricity(eUsage,days: days,residents: residents,fee: electricityFee) + UtilityEstimate.water(wUsage,days: days,residents: residents,fee: waterFee)).formatted(.currency(code: "EUR"))).font(.largeTitle.bold())
                    } else { Text("Add readings or enter assumed usage for both utilities.").foregroundStyle(.secondary) }
                    if let eUsage { LabeledContent("Electricity · \(eUsage.formatted(.number.precision(.fractionLength(0...1)))) kWh",value: UtilityEstimate.electricity(eUsage,days: days,residents: residents,fee: electricityFee).formatted(.currency(code: "EUR"))) }
                    if let wUsage { LabeledContent("Water · \(wUsage.formatted(.number.precision(.fractionLength(0...2)))) m³",value: UtilityEstimate.water(wUsage,days: days,residents: residents,fee: waterFee).formatted(.currency(code: "EUR"))) }
                    Text("Planning only. Prorated tariff bands and service charges. Excludes eco-reductions, solar credits, annual reconciliation and other adjustments.").font(.caption).foregroundStyle(.secondary)
                }
                Section("Bill assumptions") {
                    Picker("Billing days", selection: $days) { ForEach([30,60,90,180,365],id: \.self) { Text("\($0)").tag($0) } }
                    Stepper("Registered residents: \(residents)",value: $residents,in: 0...20)
                    Picker("Electricity service",selection: $electricityFee) { Text("Single phase · €65").tag(65.0); Text("Three phase 40A · €140").tag(140.0); Text("Three phase 60A · €195").tag(195.0) }
                    TextField("Annual water fee",value: $waterFee,format: .number).keyboardType(.decimalPad)
                    TextField("Assumed electricity kWh",text: $manualElectricity).keyboardType(.decimalPad)
                    TextField("Assumed water m³",text: $manualWater).keyboardType(.decimalPad)
                    Text("Blank usage assumptions use the latest valid daily average. Confirm account details.").font(.caption).foregroundStyle(.secondary)
                }
                Section("Electricity") {
                    Picker("Meter", selection: Binding(get: { eMeter },set: { electricMeter = $0 })) { if electricNames.isEmpty { Text("No meter").tag("") }; ForEach(electricNames,id: \.self) { Text($0).tag($0) } }
                    UsageGraph(rows:eRows,unit:"kWh",color:.orange)
                }
                Section("Water") {
                    Picker("Meter", selection: Binding(get: { wMeter },set: { waterMeter = $0 })) { if waterNames.isEmpty { Text("No meter").tag("") }; ForEach(waterNames,id: \.self) { Text($0).tag($0) } }
                    UsageGraph(rows:wRows,unit:"m³",color:.blue)
                }
                Section("Reading history") {
                    ForEach(readings) { r in Button{editReading=r}label:{VStack(alignment: .leading) { Text("\(r.utilityType) · \(r.meterName)"); Text("\(r.readingDate) · \(r.reading.formatted())").font(.caption).foregroundStyle(.secondary) }} }
                }
            }
        }.navigationTitle("Utilities")
        .toolbar { ToolbarItem(placement: .primaryAction) { Button { add = true } label: { Label("Add reading",systemImage:"plus") } } }
        .sheet(isPresented: $add) { ReadingForm { revision += 1; add = false } }
        .sheet(item:$editReading){item in ReadingForm(item:item){revision+=1;editReading=nil}}
    }
    private func assumed(_ manual: String, rows: [UtilityReading]) -> Double? {
        if manual.isEmpty { return UtilityEstimate.rate(rows).map { $0*Double(days) } }
        guard let amount = Double(manual), amount.isFinite, amount >= 0 else { return nil }
        return amount
    }
}
struct UsageGraph: View {
    let rows: [UtilityReading]; let unit: String; let color: Color
    var body: some View {
        let months = UtilityEstimate.months(rows)
        VStack(alignment: .leading) {
            if months.contains(where: { $0.usage != nil }) {
                Chart(months) { month in
                    if let usage = month.usage {
                        BarMark(x: .value("Month",month.id),y: .value(unit,usage)).foregroundStyle(color.opacity(month.covered < month.days ? 0.5 : 1))
                    }
                }.chartXScale(domain: months.map(\.id)).chartXAxis { AxisMarks(values: .automatic(desiredCount: 4)) }.frame(height: 180)
                Text("Partial months use lighter bars. Usage is distributed across elapsed days between readings; missing months are unknown.").font(.caption).foregroundStyle(.secondary)
                DisclosureGroup("Monthly values") { ForEach(months) { m in LabeledContent(m.id, value: m.usage.map { $0.formatted(.number.precision(.fractionLength(0...2)))+" "+unit+" · \(m.covered)/\(m.days)d" } ?? "Unknown") } }
            } else { Text("Add two dated readings to see usage.").foregroundStyle(.secondary) }
        }
    }
}
struct ReadingForm: View {
    var item:UtilityReading? = nil
    let done: () -> Void
    @EnvironmentObject private var session: NookSession
    @Environment(\.dismiss) private var dismiss
    @State private var utility = "Electricity"
    @State private var meter = "Main"
    @State private var reading = ""
    @State private var notes=""
    @State private var date = Date.now
    var body: some View {
        NavigationStack {
            Form {
                Picker("Utility",selection:$utility) { Text("Electricity"); Text("Water") }
                TextField("Meter name",text:$meter)
                TextField(utility == "Electricity" ? "Cumulative kWh" : "Cumulative m³",text:$reading).keyboardType(.decimalPad)
                DatePicker("Reading date",selection:$date,in: ...Date.now,displayedComponents:.date)
                TextField("Notes",text:$notes,axis:.vertical)
                ActionButton(title:"Save reading") {
                    guard let value = Double(reading), value.isFinite,value >= 0,!meter.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty else { throw NookAPI.Failure.server(400,"Enter a valid meter reading.") }
                    let _: UtilityReading = try await session.api().send(item.map{"/api/household/readings/\($0.id)"} ?? "/api/household/readings",method:item == nil ? "POST":"PUT",body:ReadingInput(utilityType:utility,meterName:meter,reading:value,readingDate:NookDate.day(date),notes:notes.isEmpty ? nil:notes))
                    done()
                }
                if let item{ConfirmDelete(title:item.meterName+" reading"){_ = try await session.api().request("/api/household/readings/\(item.id)",method:"DELETE");done()}}
            }.onAppear{if let item{utility=item.utilityType;meter=item.meterName;reading=String(item.reading);date=NookDate.date(item.readingDate) ?? .now;notes=item.notes ?? ""}}.navigationTitle(item == nil ? "Add reading":"Edit reading").toolbar { ToolbarItem(placement:.cancellationAction) { Button("Cancel") { dismiss() } } }
        }
    }
}
struct ChoresScreen: View {
    @EnvironmentObject private var session: NookSession
    @State private var revision = 0
    @State private var add=false
    @State private var edit:Chore?
    var body: some View {
        Remote(revision:revision,load:{ api in try await api.get("/api/chores",as:[Chore].self) }) { rows in
            List(rows) { chore in
                VStack(alignment:.leading,spacing:4) {
                    ActionButton(title:chore.title,symbol:chore.isCompleted ? "checkmark.circle.fill":"circle") {
                        _ = try await session.api().request("/api/chores/\(chore.id)/\(chore.isCompleted ? "restore":"complete")",method:"PATCH")
                        revision += 1
                    }
                    Text([chore.assignedTo,chore.dueDate].compactMap{$0}.joined(separator:" · ")).font(.caption).foregroundStyle(.secondary)
                    Button("Edit"){edit=chore}.buttonStyle(.borderless)
                }
            }.overlay { if rows.isEmpty { ContentUnavailableView("No chores",systemImage:"checklist") } }
        }.navigationTitle("Chores")
        .toolbar{ToolbarItem(placement:.primaryAction){Button{add=true}label:{Image(systemName:"plus")}}}
        .sheet(isPresented:$add){ChoreEditor(item:nil){revision+=1;add=false}}
        .sheet(item:$edit){item in ChoreEditor(item:item){revision+=1;edit=nil}}
    }
}
struct MaintenanceScreen: View {
    @EnvironmentObject private var session: NookSession
    @State private var revision = 0
    @State private var add=false
    @State private var edit:Maintenance?
    var body: some View {
        Remote(revision:revision,load:{api in try await api.get("/api/household/maintenance",as:[Maintenance].self)}) { tasks in
            List(tasks) { task in
                VStack(alignment:.leading,spacing:6) {
                    Text(task.title).font(.headline); Text(task.asset).font(.caption)
                    if let due = task.dueDate { Text("Due \(due)").font(.caption).foregroundStyle(.secondary) }
                    Button("Edit"){edit=task}.buttonStyle(.borderless)
                    if let completed = task.lastCompletedDate { Text("Last completed \(completed)").font(.caption) }
                    ActionButton(title:"Mark completed",symbol:"checkmark.circle") {
                        _ = try await session.api().request("/api/household/maintenance/\(task.id)/complete",method:"POST",body:JSONEncoder().encode(CompletionInput(completedDate:NookDate.day())))
                        revision += 1
                    }
                }
            }.overlay { if tasks.isEmpty { ContentUnavailableView("No maintenance tasks",systemImage:"wrench") } }
        }.navigationTitle("Maintenance")
        .toolbar{ToolbarItem(placement:.primaryAction){Button{add=true}label:{Image(systemName:"plus")}}}
        .sheet(isPresented:$add){MaintenanceEditor(item:nil){revision+=1;add=false}}
        .sheet(item:$edit){item in MaintenanceEditor(item:item){revision+=1;edit=nil}}
    }
}
struct PlantsScreen: View {
    @State private var revision=0
    @State private var add=false
    @State private var edit:Plant?
    @State private var bulk=false
    var body: some View {
        Remote(revision:revision,load:{api in try await api.get("/api/plants",as:[Plant].self)}) { plants in
            List {
                Section { Button("Log bulk care"){bulk=true}.disabled(plants.isEmpty) }
                ForEach(plants) { plant in
                NavigationLink { PlantScreen(plant:plant) } label: {
                    VStack(alignment:.leading) { Text(plant.name).font(.headline); Text([plant.species,plant.location].compactMap{$0}.joined(separator:" · ")).font(.caption).foregroundStyle(.secondary) }
                }
                .swipeActions(edge:.trailing,allowsFullSwipe:false){Button("Edit"){edit=plant}.tint(.blue)}
                }
            }.sheet(isPresented:$bulk){BulkPlantCare(plants:plants){bulk=false;revision+=1}}.overlay { if plants.isEmpty { ContentUnavailableView("No plants",systemImage:"leaf") } }
        }.navigationTitle("Plants")
        .toolbar{ToolbarItem(placement:.primaryAction){Button{add=true}label:{Image(systemName:"plus")}}}
        .sheet(isPresented:$add){PlantEditor(item:nil){revision+=1;add=false}}
        .sheet(item:$edit){item in PlantEditor(item:item){revision+=1;edit=nil}}
    }
}
struct PlantScreen: View {
    let plant: Plant
    @EnvironmentObject private var session: NookSession
    @State private var revision = 0
    @State private var notice: String?
    @State private var photo=false
    var body: some View {
        Remote(revision:revision,load:{api in try await api.get("/api/plants/\(plant.id)/advice",as:PlantAdvice.self)}) { advice in
            List {
                Section("Care advice") { Text(advice.title).font(.headline); Text(advice.summary); ForEach(advice.reasons.indices,id:\.self) { i in Text(advice.reasons[i]).font(.caption) } }
                Section { NavigationLink("Observation and care history"){PlantHistory(id:plant.id)}; Button("Photo diagnosis / observation"){photo=true} }
                Section("Log care") {
                    ForEach(["Watered","Fed","Pruned","Repotted","Treated","Moved","Other"],id:\.self) { event in
                        ActionButton(title:event) {
                            let _: IDResult = try await session.api().send("/api/plants/\(plant.id)/care",body:CareInput(eventType:event,occurredAtUtc:ISO8601DateFormatter().string(from:.now)))
                            notice = event+" recorded."; revision += 1
                        }
                    }
                    if let notice { Text(notice).font(.caption) }
                }
            }
        }.navigationTitle(plant.name)
        .sheet(isPresented:$photo){PlantPhotoScreen(plant:plant){photo=false;revision+=1}}
    }
}
