import SwiftUI

struct MealsScreen: View {
    @State private var query = ""
    var body: some View {
        Remote(load: { api in try await api.get("/api/recipes", as: [RecipeSummary].self) }) { recipes in
            List {
                Section {
                    NavigationLink { WeekScreen() } label: { Label("Weekly meal plan", systemImage: "calendar") }
                    NavigationLink { PlannerScreen() } label: { Label("Auto-plan a week", systemImage: "sparkles") }
                }
                Section { NavigationLink("Discover and pantry suggestions"){DiscoverScreen()}; NavigationLink("Create recipe"){RecipeEditor()} }
                Section("Recipe library") {
                    ForEach(recipes.filter { query.isEmpty || $0.name.localizedCaseInsensitiveContains(query) }) { recipe in
                        NavigationLink { RecipeScreen(id: recipe.id, title: recipe.name) } label: {
                            VStack(alignment: .leading, spacing: 5) {
                                Text(recipe.name).font(.headline)
                                HStack {
                                    if let time = recipe.totalTimeMinutes { Label("\(time) min", systemImage: "clock") }
                                    if let calories = recipe.calories { Text("\(calories) kcal") }
                                    if let protein = recipe.proteinGrams { Text("\(protein.formatted(.number.precision(.fractionLength(0...1)))) g protein") }
                                }.font(.caption).foregroundStyle(.secondary)
                                Text((recipe.cuisines ?? []).joined(separator: " · ")).font(.caption2).foregroundStyle(.secondary)
                            }.padding(.vertical, 4)
                        }
                    }
                }
            }.searchable(text: $query, prompt: "Search recipes")
        }.navigationTitle("Meals")
    }
}

private struct ShoppingIngredients: Encodable { let recipeIngredientIds: [Int] }

struct RecipeScreen: View {
    let id: Int; let title: String
    var plannedServings: Int? = nil
    var plannedEntryId: Int? = nil
    var body: some View {
        Remote(load: { api in try await api.get("/api/recipes/\(id)", as: RecipeDetail.self) }) { recipe in
            RecipeContent(recipe: recipe, plannedServings: plannedServings, plannedEntryId: plannedEntryId)
        }.navigationTitle(title).navigationBarTitleDisplayMode(.inline)
    }
}

private struct RecipeContent: View {
    let recipe: RecipeDetail
    let plannedServings: Int?
    let plannedEntryId: Int?
    @EnvironmentObject private var session: NookSession
    @State private var servings = 2
    @State private var checked: Set<Int> = []
    @State private var cooking = false
    @State private var reviewCooking = false
    @State private var date = Date.now
    @State private var mealType = "Dinner"
    @State private var message: String?
    var body: some View {
        List {
            if let description = recipe.description, !description.isEmpty { Text(description) }
            ingredientsSection
            methodSection
            scheduleSection
        }
        .onAppear { servings = min(12,max(1,plannedServings ?? recipe.servings ?? 2)) }
        .sheet(isPresented: $cooking) { CookingGuide(steps: recipe.steps) }
        .sheet(isPresented: $reviewCooking) { CookReview(recipeId:recipe.id,plannedEntryId:plannedEntryId,servings:servings){reviewCooking=false;message="Cooking recorded and pantry updated."} }
    }
    private var ingredientsSection: some View {
        Section("Ingredients") {
            Stepper("\(servings) servings", value: $servings, in: 1...12)
            ForEach(recipe.ingredients) { ingredient in
                IngredientCheckRow(ingredient: ingredient, scale: Double(servings) / Double(max(1,recipe.servings ?? 1)), checked: checked.contains(ingredient.id)) {
                    if !checked.insert(ingredient.id).inserted { checked.remove(ingredient.id) }
                }
            }
            ActionButton(title: "Add all ingredients to shopping", symbol: "cart.badge.plus") {
                let payload = ShoppingIngredients(recipeIngredientIds: recipe.ingredients.map(\.id))
                _ = try await session.api().request("/api/shopping/from-recipe/\(recipe.id)", method: "POST", body: JSONEncoder().encode(payload))
                message = "Recipe ingredients sent to shopping at their original quantities."
            }
        }
    }
    private var methodSection: some View {
        Section("Method") {
            ForEach(recipe.steps) { item in
                VStack(alignment: .leading, spacing: 8) { Text("Step \(item.stepNumber)").font(.headline); Text(item.instruction) }
            }
            if !recipe.steps.isEmpty { Button("Start cooking guide") { cooking = true } }
            Button("Mark as cooked and review stock") { reviewCooking=true }
            NavigationLink("Cooking history") { CookingHistoryScreen(recipeId:recipe.id) }
            NavigationLink("Edit categories") { RecipeCategoryEditor(recipeId:recipe.id,current:recipe.mealTypes ?? []) }
            Text("Ingredient amounts scale with servings. Method text and shopping quantities remain as originally saved.").font(.caption).foregroundStyle(.secondary)
        }
    }
    private var scheduleSection: some View {
        Section("Add to meal plan") {
            DatePicker("Date", selection: $date, displayedComponents: .date)
            Picker("Meal", selection: $mealType) { ForEach(["Breakfast","Lunch","Dinner","Snack"], id: \.self) { Text($0) } }
            ActionButton(title: "Schedule recipe", symbol: "calendar.badge.plus") {
                let payload = PlanSelection(date: NookDate.day(date), mealType: mealType, recipeId: recipe.id)
                let _: IDResult = try await session.api().send("/api/meal-plan", body: payload)
                message = "Added to your calendar at the recipe's saved serving count."
            }
            if let message { Text(message).font(.footnote).foregroundStyle(.secondary) }
        }
    }
}
private struct IngredientCheckRow: View {
    let ingredient: Ingredient
    let scale: Double
    let checked: Bool
    let toggle: () -> Void
    private var amount: String {
        guard let quantity = ingredient.quantity else { return "" }
        return (quantity * scale).formatted(.number.precision(.fractionLength(0...2))) + " " + (ingredient.unit ?? "")
    }
    var body: some View {
        Button(action: toggle) {
            HStack {
                Image(systemName: checked ? "checkmark.circle.fill" : "circle")
                Text(ingredient.name).strikethrough(checked)
                Spacer()
                Text(amount).foregroundStyle(.secondary)
            }.foregroundStyle(.primary)
        }.buttonStyle(.plain)
        .accessibilityAddTraits(checked ? .isSelected : [])
    }
}
private struct CookingGuide: View {
    let steps: [RecipeStep]
    @Environment(\.dismiss) private var dismiss
    @State private var step = 0
    var body: some View {
        NavigationStack {
            VStack(alignment: .leading, spacing: 20) {
                ProgressView(value: Double(step + 1), total: Double(max(1,steps.count)))
                if steps.indices.contains(step) {
                    Text("Step \(step+1) of \(steps.count)").font(.headline)
                    ScrollView { Text(steps[step].instruction).font(.title2).frame(maxWidth: .infinity, alignment: .leading) }
                    HStack {
                        Button("Previous") { step -= 1 }.disabled(step == 0)
                        Spacer()
                        Button(step == steps.count - 1 ? "Finish" : "Next") {
                            if step == steps.count - 1 { dismiss() } else { step += 1 }
                        }.buttonStyle(.borderedProminent)
                    }
                }
                Text("Guide only: finishing does not deduct pantry stock.").font(.caption).foregroundStyle(.secondary)
            }.padding().navigationTitle("Cooking guide").toolbar { ToolbarItem(placement: .cancellationAction) { Button("Close") { dismiss() } } }
        }
    }
}

struct WeekScreen: View {
    @State private var start = Date.now
    @State private var revision = 0
    @State private var editMeal:PlannedMeal?
    @EnvironmentObject private var session: NookSession
    var body: some View {
        VStack {
            DatePicker("Week starting", selection: $start, displayedComponents: .date).padding(.horizontal)
                .onChange(of: start) { _,_ in revision += 1 }
            Remote(revision: revision, load: { api in try await api.get("/api/meal-plan/week?start=\(NookDate.day(start))", as: [PlannedMeal].self) }) { meals in
                List {
                    ForEach(0..<7, id: \.self) { offset in
                        let day = NookDate.day(Calendar.current.date(byAdding: .day, value: offset, to: start) ?? start)
                        Section(day) {
                            let entries = meals.filter { $0.date == day }
                            if entries.isEmpty { Text("Nothing planned").foregroundStyle(.secondary) }
                            ForEach(entries) { meal in
                                NavigationLink { RecipeScreen(id: meal.recipe.id, title: meal.recipe.name, plannedServings: meal.plannedServings, plannedEntryId:meal.id) } label: {
                                    VStack(alignment: .leading) { Text(meal.recipe.name); Text(meal.mealType + (meal.plannedServings.map { " · \($0) servings" } ?? "")).font(.caption).foregroundStyle(.secondary) }
                                }.swipeActions(edge:.trailing,allowsFullSwipe:false){Button("Manage"){editMeal=meal}.tint(.blue)}
                            }
                        }
                    }
                }
            }
        }.navigationTitle("Weekly plan")
        .sheet(item:$editMeal){meal in MealPlanEditor(meal:meal){editMeal=nil;revision+=1}}
    }
}

struct PlannerScreen: View {
    @EnvironmentObject private var session: NookSession
    @State private var start = Date.now
    @State private var servings = 2
    @State private var mealTypes: Set<String> = ["Dinner"]
    @State private var mode = "balanced"
    @State private var maxMissing = 5
    @State private var includeOnline = true
    @State private var flexible = true
    @State private var advanced = PlannerAdvanced()
    @State private var draft: PlanDraft?
    @State private var selected: Set<String> = []
    @State private var rejected: Set<String> = []
    @State private var seed = 0
    @State private var busy = false
    @State private var error: String?
    @State private var message: String?
    @State private var confirmReset = false

    var body: some View {
        List {
            preferences
            if let draft { review(draft); actions(draft) }
            else { Button("Generate week") { Task { await generate(reset: true) } }.disabled(busy || mealTypes.isEmpty) }
            if busy { ProgressView() }
            if let error { Text(error).foregroundStyle(.red).font(.footnote) }
            if let message { Text(message).foregroundStyle(.secondary) }
        }.navigationTitle("Auto-plan a week")
        .confirmationDialog("Replace all draft suggestions?", isPresented: $confirmReset) {
            Button("Regenerate all", role: .destructive) { Task { await generate(reset: true) } }
        }
    }
    private var preferences: some View {
        Section("Planner preferences") {
                DatePicker("Start", selection: $start, in: Calendar.current.startOfDay(for: .now)...(Calendar.current.date(byAdding: .day,value: 84,to: .now) ?? .now), displayedComponents: .date)
                Stepper("\(servings) servings per meal", value: $servings, in: 1...12)
                ForEach(["Breakfast","Lunch","Dinner","Snack"], id: \.self) { type in
                    Toggle(type, isOn: Binding(get: { mealTypes.contains(type) }, set: { enabled in
                        if enabled { mealTypes.insert(type) } else { mealTypes.remove(type) }
                    }))
                }
                Picker("Discovery", selection: $mode) {
                    Text("Familiar").tag("familiar"); Text("Balanced").tag("balanced"); Text("Adventurous").tag("adventurous")
                }
                Stepper("Missing ingredients: \(maxMissing)", value: $maxMissing, in: 0...20)
                Toggle("Include new recipes", isOn: $includeOnline)
                Toggle("Allow up to 3 extra missing ingredients", isOn: $flexible)
                NavigationLink("Additional planning filters") { PlannerAdvancedScreen(settings:$advanced,start:start) }
            }.disabled(draft != nil || busy)
    }
    private func review(_ draft: PlanDraft) -> some View {
        Section("Review suggestions") {
                    Text("\(draft.savedCandidates) saved · \(draft.onlineCandidates) new candidates").font(.caption).foregroundStyle(.secondary)
                    if !draft.unavailableSources.isEmpty { Text("Some recipe sources are unavailable.").font(.caption).foregroundStyle(.orange) }
                    ForEach(draft.slots) { slot in
                        if let suggestion = slot.suggestion {
                            Toggle(isOn: Binding(get: { selected.contains(slot.id) }, set: { keep in
                                if keep { selected.insert(slot.id) } else { selected.remove(slot.id) }
                            })) {
                                VStack(alignment: .leading, spacing: 5) {
                                    Text("\(slot.date) · \(slot.mealType)").font(.caption).foregroundStyle(.secondary)
                                    Text(suggestion.name).font(.headline)
                                    Text("\(suggestion.servings) servings · \(Int(suggestion.availablePercent.rounded()))% available").font(.caption)
                                    if !suggestion.missingIngredients.isEmpty { Text("Missing: " + suggestion.missingIngredients.joined(separator: ", ")).font(.caption).foregroundStyle(.secondary) }
                                    if !suggestion.unverifiedIngredients.isEmpty { Text("Check: " + suggestion.unverifiedIngredients.joined(separator: ", ")).font(.caption).foregroundStyle(.orange) }
                                    if let external = suggestion.webRecipe { Text(external.sourceName).font(.caption2).foregroundStyle(.secondary) }
                                }
                            }.disabled(busy)
                            if let web=suggestion.webRecipe { NavigationLink("Review new recipe"){ExternalReview(web:web,allowImport:false)}.disabled(busy) }
                        } else {
                            VStack(alignment: .leading) { Text("\(slot.date) · \(slot.mealType)").font(.caption); Text(slot.reason ?? slot.status).foregroundStyle(.secondary) }
                        }
                    }
                }
    }
    private func actions(_ plan: PlanDraft) -> some View {
        Section {
                    Button("Regenerate remaining") { Task { await generate(reset: false) } }
                        .disabled(busy || !plan.slots.contains { $0.status == "unfilled" || ($0.suggestion != nil && !selected.contains($0.id)) })
                    Button("Regenerate all") { confirmReset = true }.disabled(busy)
                    Button("Change preferences") { self.draft = nil; selected = []; rejected = [] }.disabled(busy)
                    Button("Save \(selected.count) selected meals") { Task { await save() } }.disabled(busy || selected.isEmpty)
                } footer: { Text("Ticked meals stay reserved during regeneration. Rejected recipes stay excluded until a full reset.") }
    }
    private func generate(reset: Bool) async {
        busy = true; error = nil; message = nil
        defer { busy = false }
        var options = DraftOptions(start: NookDate.day(start))
        options.servings = servings; options.mealTypes = ["Breakfast","Lunch","Dinner","Snack"].filter { mealTypes.contains($0) }
        options.discoveryLevel = mode; options.maxMissing = maxMissing; options.includeOnline = includeOnline; options.preferMissingLimit = flexible
        let validDays = Set((0..<7).map { NookDate.day(Calendar.current.date(byAdding:.day,value:$0,to:start) ?? start) })
        options.skipDates = Array(advanced.skipDates.intersection(validDays)).sorted(); options.dutyDates = Array(advanced.dutyDates.intersection(validDays)).sorted()
        options.maxMinutes = advanced.maxMinutes == 0 ? nil:advanced.maxMinutes; options.maxCalories = advanced.maxCalories == 0 ? nil:advanced.maxCalories; options.minProtein = advanced.minProtein == 0 ? nil:advanced.minProtein
        options.assumeStaples=advanced.assumeStaples; options.allowRepeats=advanced.allowRepeats;options.dutyMaxMinutes=advanced.dutyMaxMinutes;options.preferredCuisines=Array(advanced.cuisines).sorted()
        seed += 1; options.seed = seed
        var exclusions = reset ? Set<String>() : rejected
        if let draft, !reset {
            options.keepMeals = draft.slots.filter { selected.contains($0.id) }.compactMap(\.selection)
            for slot in draft.slots where !selected.contains(slot.id) { if let name = slot.suggestion?.name { exclusions.insert(name) } }
        }
        options.rejectedRecipeNames = Array(exclusions).sorted()
        do {
            let result: PlanDraft = try await session.api().send("/api/meal-plan/weekly-draft", body: options)
            draft = result; selected = Set(result.slots.filter { $0.suggestion != nil }.map(\.id)); rejected = exclusions
        } catch { self.error = error.localizedDescription }
    }
    private func save() async {
        guard let draft else { return }
        busy = true; error = nil
        defer { busy = false }
        do {
            let result: SaveResult = try await session.api().send("/api/meal-plan/weekly-save", body: PlanSave(start: NookDate.day(start), entries: draft.slots.filter { selected.contains($0.id) }.compactMap(\.selection)))
            message = "Saved \(result.ids.count) meals, including \(result.imported) new recipes."
            self.draft = nil; selected = []; rejected = []
        } catch { self.error = error.localizedDescription }
    }
}

private struct PlannerAdvanced {
    var maxMinutes=0;var maxCalories=0;var minProtein=0;var dutyMaxMinutes=30
    var assumeStaples=true;var allowRepeats=false
    var skipDates: Set<String> = [];var dutyDates: Set<String> = []
    var cuisines=Set(DraftOptions(start:"").preferredCuisines)
}
private struct PlannerAdvancedScreen:View {
    @Binding var settings:PlannerAdvanced
    let start:Date
    @EnvironmentObject private var session:NookSession
    @State private var notice=""
    var body:some View {
        Form {
            Section("Nutrition and time"){
                Stepper(settings.maxMinutes==0 ? "Any time":"Maximum \(settings.maxMinutes) min",value:$settings.maxMinutes,in:0...240,step:15)
                Stepper(settings.maxCalories==0 ? "Any calories":"Maximum \(settings.maxCalories) kcal",value:$settings.maxCalories,in:0...2000,step:100)
                Stepper(settings.minProtein==0 ? "Any protein":"Minimum \(settings.minProtein) g protein",value:$settings.minProtein,in:0...100,step:5)
                Toggle("Allow repeats",isOn:$settings.allowRepeats);Toggle("Assume staples",isOn:$settings.assumeStaples)
            }
            Section("Duty days"){
                Stepper("Duty maximum \(settings.dutyMaxMinutes) min",value:$settings.dutyMaxMinutes,in:15...120,step:5)
                ActionButton(title:"Load duty days from calendar"){
                    let events:[Event]=try await session.api().get("/api/calendar/upcoming")
                    settings.dutyDates=Set(events.filter{$0.title.range(of:"\\bduty\\b",options:[.regularExpression,.caseInsensitive]) != nil}.map{String($0.start.prefix(10))})
                    notice="Duty days loaded. Review the dates below."
                }
                Text(notice).font(.caption)
                ForEach(0..<7,id:\.self){offset in
                    let day=NookDate.day(Calendar.current.date(byAdding:.day,value:offset,to:start) ?? start)
                    Toggle("Duty · "+day,isOn:member(day,$settings.dutyDates))
                    Toggle("Skip · "+day,isOn:member(day,$settings.skipDates))
                }
            }
            Section("Preferred cuisines"){
                ForEach(DraftOptions(start:"").preferredCuisines,id:\.self){cuisine in Toggle(cuisine,isOn:member(cuisine,$settings.cuisines))}
            }
        }.navigationTitle("Planning filters")
    }
    private func member(_ key:String,_ values:Binding<Set<String>>)->Binding<Bool>{
        Binding(get:{values.wrappedValue.contains(key)},set:{enabled in var next=values.wrappedValue;if enabled{next.insert(key)}else{next.remove(key)};values.wrappedValue=next})
    }
}

private struct MealPlanEditor:View {
    let meal:PlannedMeal;let done:()->Void
    @EnvironmentObject private var session:NookSession
    @Environment(\.dismiss) private var dismiss
    @State private var date=Date.now
    struct Move:Encodable {let date:String}
    var body:some View {
        NavigationStack {
            Form{
                Text(meal.recipe.name).font(.headline)
                DatePicker("Move to date",selection:$date,displayedComponents:.date)
                ActionButton(title:"Move planned meal"){
                    _ = try await session.api().request("/api/meal-plan/\(meal.id)/move",method:"PATCH",body:JSONEncoder().encode(Move(date:NookDate.day(date))))
                    done()
                }
                ConfirmDelete(title:"planned "+meal.recipe.name){_ = try await session.api().request("/api/meal-plan/\(meal.id)",method:"DELETE");done()}
            }.navigationTitle("Manage meal").toolbar{ToolbarItem(placement:.cancellationAction){Button("Close"){dismiss()}}}
            .onAppear{date=NookDate.date(meal.date) ?? .now}
        }
    }
}
