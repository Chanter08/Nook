import SwiftUI

struct RecipePayload: Codable {
    struct Ingredient: Codable { var name:String; var quantity:Double?;var unit:String?;var notes:String? }
    struct Step: Codable {var instruction:String}
    var name:String;var description:String?;var prepTimeMinutes:Int?;var cookTimeMinutes:Int?;var servings:Int?
    var imageUrl:String?;var calories:Double?;var proteinGrams:Double?;var carbohydrateGrams:Double?;var fatGrams:Double?
    var mealTypes:[String];var cuisines:[String];var ingredients:[Ingredient];var steps:[Step]
    static let empty=Self(name:"",servings:2,mealTypes:["Dinner"],cuisines:[],ingredients:[.init(name:"")],steps:[.init(instruction:"")])
}
struct ExternalRecipe:Decodable {
    let externalId:String;let sourceName:String;let sourceUrl:String;let license:String;let licenseUrl:String
    let recipe:RecipePayload;let canImport:Bool?;let attribution:String?;let hasIngredientData:Bool?
    var credit:String {"Recipe data: "+sourceName+" — "+sourceUrl+" · "+license+" ("+licenseUrl+"). Reviewed in Nook; source recipe: "+externalId+(attribution.map{" · "+$0} ?? "")}
}
struct RecipeSuggestion:Decodable,Identifiable {
    let recipeId:Int;let name:String;let servings:Int;let availablePercent:Double
    let missingIngredients:[String];let unverifiedIngredients:[String];let webRecipe:ExternalRecipe?
    var id:String {webRecipe?.externalId ?? "saved:\(recipeId)"}
}
struct SuggestionResponse:Decodable {let results:[RecipeSuggestion];let unavailableSources:[String]}
struct RecipeOptions:Decodable {let mealTypes:[String];let cuisines:[String]}
struct DiscoverScreen:View {
    @EnvironmentObject private var session:NookSession
    @State private var query=""
    @State private var mode="available"
    @State private var source="all"
    @State private var missing=5
    @State private var external=true
    @State private var busy=false
    @State private var error:String?
    @State private var results:[RecipeSuggestion]=[]
    @State private var unavailable:[String]=[]
    @State private var offset=0
    @State private var searched=false
    var body:some View {
        List {
            filters
            if busy{ProgressView()}
            if let error{Text(error).foregroundStyle(.red).font(.caption)}
            if !unavailable.isEmpty{Text("Unavailable sources: "+unavailable.joined(separator:", ")).foregroundStyle(.orange).font(.caption)}
            Section("Suggestions") {
                ForEach(results){result in SuggestionRow(result:result)}
                if searched && results.isEmpty && !busy{Text("No matching recipes.")}
                if !results.isEmpty{Button("Load more"){Task{await search(more:true)}}.disabled(busy)}
            }
        }.navigationTitle("Discover recipes")
    }
    private var filters:some View {
        Section("Search and pantry matching"){
            TextField("Recipe or ingredient",text:$query)
            Picker("Sort",selection:$mode){Text("Available ingredients").tag("available");Text("Use expiring stock").tag("expiry");Text("Quick meals").tag("quick");Text("Variety").tag("variety");Text("Explore").tag("discover")}
            Toggle("Include online recipes",isOn:$external)
            if external{Picker("Source",selection:$source){ForEach(["all","everyday","open-corpus","forkue","publishers","unitools"],id:\.self){Text($0).tag($0)}}}
            Stepper("Missing ingredients: \(missing)",value:$missing,in:0...20)
            Button("Find recipes"){Task{await search(more:false)}}.disabled(busy)
        }
    }
    private func search(more:Bool) async {
        busy=true;error=nil;defer{busy=false}
        if !more{offset=0}
        var url=URLComponents();url.path="/api/meal-plan/suggestions"
        url.queryItems=[.init(name:"date",value:NookDate.day()),.init(name:"today",value:NookDate.day()),.init(name:"mode",value:mode),.init(name:"source",value:source),.init(name:"maxMissing",value:String(missing)),.init(name:"external",value:external ? "true":"false"),.init(name:"q",value:query),.init(name:"offset",value:String(offset)),.init(name:"withSources",value:"true"),.init(name:"includeNearMatches",value:"true")]
        do{
            guard let path=url.string else{throw NookAPI.Failure.invalidResponse}
            let response:SuggestionResponse=try await session.api().get(path)
            if more{let known=Set(results.map(\.id));results+=response.results.filter{!known.contains($0.id)}}else{results=response.results}
            unavailable=response.unavailableSources;offset+=response.results.count;searched=true
        }catch{self.error=error.localizedDescription}
    }
}
private struct SuggestionRow:View {
    let result:RecipeSuggestion
    var body:some View {
        VStack(alignment:.leading,spacing:6){
            if let web=result.webRecipe {
                NavigationLink{ExternalReview(web:web)}label:{Text(result.name).font(.headline)}
                Text(web.sourceName).font(.caption).foregroundStyle(.secondary)
                if web.hasIngredientData == false{Text("Publisher post · pantry coverage unavailable").font(.caption)}
            }else{
                NavigationLink{RecipeScreen(id:result.recipeId,title:result.name)}label:{Text(result.name).font(.headline)}
            }
            if result.webRecipe?.hasIngredientData != false {
                Text("\(Int(result.availablePercent.rounded()))% available · \(result.servings) servings").font(.caption)
                if !result.missingIngredients.isEmpty{Text("Missing: "+result.missingIngredients.joined(separator:", ")).font(.caption).foregroundStyle(.secondary)}
                if !result.unverifiedIngredients.isEmpty{Text("Check: "+result.unverifiedIngredients.joined(separator:", ")).font(.caption).foregroundStyle(.orange)}
            }
        }
    }
}
struct ExternalReview:View {
    let web:ExternalRecipe
    var allowImport=true
    var body:some View {
        List {
            Section {Text(web.recipe.name).font(.title2.bold());Text(web.credit).font(.caption)}
            if let url=URL(string:web.sourceUrl),url.scheme=="https"{Link("Open source",destination:url)}
            Section("Ingredients"){ForEach(web.recipe.ingredients.indices,id:\.self){i in
                let ingredient=web.recipe.ingredients[i]
                Text((ingredient.quantity.map{$0.formatted()+" "} ?? "")+(ingredient.unit.map{$0+" "} ?? "")+ingredient.name)
            }}
            Section("Method"){ForEach(web.recipe.steps.indices,id:\.self){i in Text("\(i+1). "+web.recipe.steps[i].instruction)}}
            if allowImport && web.canImport != false && !web.recipe.ingredients.isEmpty && !web.recipe.steps.isEmpty{
                NavigationLink("Review and save recipe"){RecipeEditor(initial:withCredit())}
            }else if web.canImport == false {Text("This source permits linking, not importing a complete recipe.").font(.caption)}
        }.navigationTitle("Recipe review")
    }
    private func withCredit()->RecipePayload{
        var payload=web.recipe
        payload.description=[payload.description,web.credit].compactMap{$0}.joined(separator:"\n\n")
        return payload
    }
}
struct RecipeEditor:View {
    @EnvironmentObject private var session:NookSession
    @Environment(\.dismiss) private var dismiss
    @State private var draft:RecipePayload
    @State private var options:RecipeOptions?
    @State private var savedId:Int?
    @State private var error:String?
    init(initial:RecipePayload = .empty){_draft=State(initialValue:initial)}
    var body:some View {
        Form {
            identity
            ingredientFields
            stepFields
            categories
            if let savedId{NavigationLink("Open saved recipe"){RecipeScreen(id:savedId,title:draft.name)}}
            else {ActionButton(title:"Save recipe"){
                guard !draft.name.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty,
                      draft.ingredients.contains(where:{!$0.name.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty}),
                      draft.steps.contains(where:{!$0.instruction.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty})
                else{throw NookAPI.Failure.server(400,"Enter a recipe name, ingredients and method.")}
                let result:IDResult=try await session.api().send("/api/recipes",body:draft);savedId=result.id
            }}
            if let error {Text(error).foregroundStyle(.red).font(.caption)}
        }.navigationTitle("New recipe").disabled(savedId != nil && false)
        .task{do{options=try await session.api().get("/api/recipes/options")}catch{self.error=error.localizedDescription}}
    }
    private var identity:some View{
        Section("Recipe"){
            TextField("Name",text:$draft.name)
            TextField("Description",text:Binding(get:{draft.description ?? ""},set:{draft.description=$0}),axis:.vertical)
            Stepper("Servings: \(draft.servings ?? 2)",value:Binding(get:{draft.servings ?? 2},set:{draft.servings=$0}),in:1...100)
            TextField("Prep minutes",value:$draft.prepTimeMinutes,format:.number).keyboardType(.numberPad)
            TextField("Cook minutes",value:$draft.cookTimeMinutes,format:.number).keyboardType(.numberPad)
            TextField("Calories per serving",value:$draft.calories,format:.number).keyboardType(.decimalPad)
            TextField("Protein (g)",value:$draft.proteinGrams,format:.number).keyboardType(.decimalPad)
            TextField("Carbohydrate (g)",value:$draft.carbohydrateGrams,format:.number).keyboardType(.decimalPad)
            TextField("Fat (g)",value:$draft.fatGrams,format:.number).keyboardType(.decimalPad)
            TextField("Image URL",text:Binding(get:{draft.imageUrl ?? ""},set:{draft.imageUrl=$0.isEmpty ? nil:$0})).keyboardType(.URL)
        }.disabled(savedId != nil)
    }
    private var ingredientFields:some View{
        Section("Ingredients"){
            ForEach(draft.ingredients.indices,id:\.self){i in
                VStack{
                    TextField("Ingredient",text:$draft.ingredients[i].name)
                    TextField("Quantity",value:$draft.ingredients[i].quantity,format:.number).keyboardType(.decimalPad)
                    TextField("Unit",text:Binding(get:{draft.ingredients[i].unit ?? ""},set:{draft.ingredients[i].unit=$0}))
                    TextField("Notes",text:Binding(get:{draft.ingredients[i].notes ?? ""},set:{draft.ingredients[i].notes=$0}))
                }
            }.onDelete{draft.ingredients.remove(atOffsets:$0)}
            Button("Add ingredient"){draft.ingredients.append(.init(name:""))}
        }.disabled(savedId != nil)
    }
    private var stepFields:some View{
        Section("Method"){
            ForEach(draft.steps.indices,id:\.self){i in TextField("Step \(i+1)",text:$draft.steps[i].instruction,axis:.vertical)}.onDelete{draft.steps.remove(atOffsets:$0)}
            Button("Add step"){draft.steps.append(.init(instruction:""))}
        }.disabled(savedId != nil)
    }
    private var categories:some View{
        Section("Categories and cuisines"){
            DisclosureGroup("Meal categories"){ForEach(options?.mealTypes ?? ["Breakfast","Lunch","Dinner","Snack"],id:\.self){type in
                Toggle(type,isOn:Binding(get:{draft.mealTypes.contains(type)},set:{enabled in if enabled{draft.mealTypes.append(type)}else{draft.mealTypes.removeAll{$0==type}}}))
            }}
            DisclosureGroup("Cuisines"){ForEach(options?.cuisines ?? [],id:\.self){cuisine in
                Toggle(cuisine,isOn:Binding(get:{draft.cuisines.contains(cuisine)},set:{enabled in if enabled{draft.cuisines.append(cuisine)}else{draft.cuisines.removeAll{$0==cuisine}}}))
            }}
        }.disabled(savedId != nil)
    }
}
struct RecipeCategoryEditor:View {
    let recipeId:Int
    let current:[String]
    @EnvironmentObject private var session:NookSession
    @State private var selected:Set<String>=[]
    @State private var message=""
    struct Input:Encodable {let categories:[String]}
    var body:some View{
        Remote(load:{api in try await api.get("/api/recipes/options",as:RecipeOptions.self)}){options in
            Form{
                ForEach(options.mealTypes,id:\.self){type in Toggle(type,isOn:Binding(get:{selected.contains(type)},set:{if $0{selected.insert(type)}else{selected.remove(type)}}))}
                ActionButton(title:"Save categories"){let _: [String]=try await session.api().send("/api/recipes/\(recipeId)/categories",method:"PUT",body:Input(categories:Array(selected)));message="Categories saved."}
                Text(message).font(.caption)
            }.onAppear{selected=Set(current)}
        }.navigationTitle("Recipe categories")
    }
}
