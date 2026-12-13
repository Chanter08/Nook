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

struct RecipeScreen: View {
    let id: Int; let title: String
    var plannedServings: Int? = nil
    @EnvironmentObject private var session: NookSession
    @State private var servings = 2
    @State private var checked: Set<Int> = []
    @State private var step = 0
    @State private var cooking = false
    @State private var date = Date.now
    @State private var mealType = "Dinner"
    @State private var message: String?
    var body: some View {
        Remote(load: { api in try await api.get("/api/recipes/\(id)", as: RecipeDetail.self) }) { recipe in
            List {
                if let description = recipe.description, !description.isEmpty { Text(description) }
                Section("Ingredients") {
                    Stepper("\(servings) servings", value: $servings, in: 1...12)
                    ForEach(recipe.ingredients) { ingredient in
                        Button {
                            if !checked.insert(ingredient.id).inserted { checked.remove(ingredient.id) }
                        } label: {
                            HStack {
                                Image(systemName: checked.contains(ingredient.id) ? "checkmark.circle.fill" : "circle")
                                Text(ingredient.name).strikethrough(checked.contains(ingredient.id))
                                Spacer()
                                if let qty = ingredient.quantity {
                                    Text((qty * Double(servings) / Double(max(1, recipe.servings ?? 1))).formatted(.number.precision(.fractionLength(0...2))) + " " + (ingredient.unit ?? "")).foregroundStyle(.secondary)
                                }
                            }.foregroundStyle(.primary)
                        }.buttonStyle(.plain)
                    }
                    ActionButton(title: "Add all ingredients to shopping", symbol: "cart.badge.plus") {
                        struct Payload: Encodable { let recipeIngredientIds: [Int] }
                        _ = try await session.api().request("/api/shopping/from-recipe/\(id)", method: "POST", body: JSONEncoder().encode(Payload(recipeIngredientIds: recipe.ingredients.map(\.id))))
                        message = "Recipe ingredients sent to shopping at their original quantities."
                    }
                }
                Section("Method") {
                    ForEach(recipe.steps) { item in
                        VStack(alignment: .leading, spacing: 8) { Text("Step \(item.stepNumber)").font(.headline); Text(item.instruction) }
                    }
                    if !recipe.steps.isEmpty { Button("Start cooking guide") { step = 0; cooking = true } }
                    Text("Ingredient amounts scale with servings. Method text and shopping quantities remain as originally saved.").font(.caption).foregroundStyle(.secondary)
                }
                Section("Add to meal plan") {
                    DatePicker("Date", selection: $date, displayedComponents: .date)
                    Picker("Meal", selection: $mealType) { ForEach(["Breakfast","Lunch","Dinner","Snack"], id: \.self) { Text($0) } }
                    ActionButton(title: "Schedule recipe", symbol: "calendar.badge.plus") {
                        let _: IDResult = try await session.api().send("/api/meal-plan", body: PlanSelection(date: NookDate.day(date), mealType: mealType, recipeId: id))
                        message = "Added to your calendar at the recipe's saved serving count."
                    }
                    if let message { Text(message).font(.footnote).foregroundStyle(.secondary) }
                }
            }.onAppear { servings = min(12,max(1,plannedServings ?? recipe.servings ?? 2)) }
            .sheet(isPresented: $cooking) {
                NavigationStack {
                    VStack(alignment: .leading, spacing: 20) {
                        ProgressView(value: Double(step + 1), total: Double(max(1,recipe.steps.count)))
                        if recipe.steps.indices.contains(step) {
                            Text("Step \(step+1) of \(recipe.steps.count)").font(.headline)
                            ScrollView { Text(recipe.steps[step].instruction).font(.title2).frame(maxWidth: .infinity, alignment: .leading) }
                            HStack {
                                Button("Previous") { step -= 1 }.disabled(step == 0)
                                Spacer()
                                Button(step == recipe.steps.count - 1 ? "Finish" : "Next") {
                                    if step == recipe.steps.count - 1 { cooking = false } else { step += 1 }
                                }.buttonStyle(.borderedProminent)
                            }
                        }
                        Text("Guide only: finishing does not deduct pantry stock.").font(.caption).foregroundStyle(.secondary)
                    }.padding().navigationTitle("Cooking guide").toolbar { ToolbarItem(placement: .cancellationAction) { Button("Close") { cooking = false } } }
                }
            }
        }.navigationTitle(title).navigationBarTitleDisplayMode(.inline)
    }
}

struct WeekScreen: View {
    @State private var start = Date.now
    @State private var revision = 0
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
                                NavigationLink { RecipeScreen(id: meal.recipe.id, title: meal.recipe.name, plannedServings: meal.plannedServings) } label: {
                                    VStack(alignment: .leading) { Text(meal.recipe.name); Text(meal.mealType + (meal.plannedServings.map { " · \($0) servings" } ?? "")).font(.caption).foregroundStyle(.secondary) }
                                }
                            }
                        }
                    }
                }
            }
        }.navigationTitle("Weekly plan")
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
            Section("Planner preferences") {
                DatePicker("Start", selection: $start, in: Date.now...Calendar.current.date(byAdding: .day,value: 84,to: .now)!, displayedComponents: .date)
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
            }.disabled(draft != nil || busy)
            if let draft {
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
                                    Text("\(suggestion.servings) servings · \(suggestion.availablePercent.formatted(.number.precision(.fractionLength(0))))% available").font(.caption)
                                    if !suggestion.missingIngredients.isEmpty { Text("Missing: " + suggestion.missingIngredients.joined(separator: ", ")).font(.caption).foregroundStyle(.secondary) }
                                    if !suggestion.unverifiedIngredients.isEmpty { Text("Check: " + suggestion.unverifiedIngredients.joined(separator: ", ")).font(.caption).foregroundStyle(.orange) }
                                    if let external = suggestion.webRecipe { Text(external.sourceName).font(.caption2).foregroundStyle(.secondary) }
                                }
                            }.disabled(busy)
                        } else {
                            VStack(alignment: .leading) { Text("\(slot.date) · \(slot.mealType)").font(.caption); Text(slot.reason ?? slot.status).foregroundStyle(.secondary) }
                        }
                    }
                }
                Section {
                    Button("Regenerate remaining") { Task { await generate(reset: false) } }
                        .disabled(busy || !draft.slots.contains { $0.status == "unfilled" || ($0.suggestion != nil && !selected.contains($0.id)) })
                    Button("Regenerate all") { confirmReset = true }.disabled(busy)
                    Button("Change preferences") { draft = nil; selected = []; rejected = [] }.disabled(busy)
                    Button("Save \(selected.count) selected meals") { Task { await save() } }.disabled(busy || selected.isEmpty)
                } footer: { Text("Ticked meals stay reserved during regeneration. Rejected recipes stay excluded until a full reset.") }
            } else {
                Button("Generate week") { Task { await generate(reset: true) } }.disabled(busy || mealTypes.isEmpty)
            }
            if busy { ProgressView() }
            if let error { Text(error).foregroundStyle(.red).font(.footnote) }
            if let message { Text(message).foregroundStyle(.secondary) }
        }.navigationTitle("Auto-plan a week")
        .confirmationDialog("Replace all draft suggestions?", isPresented: $confirmReset) {
            Button("Regenerate all", role: .destructive) { Task { await generate(reset: true) } }
        }
    }
    private func generate(reset: Bool) async {
        busy = true; error = nil; message = nil
        defer { busy = false }
        var options = DraftOptions(start: NookDate.day(start))
        options.servings = servings; options.mealTypes = ["Breakfast","Lunch","Dinner","Snack"].filter { mealTypes.contains($0) }
        options.discoveryLevel = mode; options.maxMissing = maxMissing; options.includeOnline = includeOnline; options.preferMissingLimit = flexible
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
