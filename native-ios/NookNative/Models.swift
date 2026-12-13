import Foundation

struct RecipeSummary: Decodable, Identifiable {
    let id: Int; let name: String; let description: String?
    let totalTimeMinutes: Int?; let servings: Int?; let calories: Int?; let proteinGrams: Double?
    let mealTypes: [String]?; let cuisines: [String]?; let imageUrl: String?
}
struct Ingredient: Decodable, Identifiable { let id: Int; let name: String; let quantity: Double?; let unit: String?; let notes: String? }
struct RecipeStep: Decodable, Identifiable { let stepNumber: Int; let instruction: String; var id: Int { stepNumber } }
struct RecipeDetail: Decodable {
    let id: Int; let name: String; let description: String?; let servings: Int?
    let ingredients: [Ingredient]; let steps: [RecipeStep]
}
struct PlannedMeal: Decodable, Identifiable {
    struct Recipe: Decodable { let id: Int; let name: String }
    let id: Int; let date: String; let mealType: String; let plannedServings: Int?; let recipe: Recipe
}
struct PlanSelection: Codable { let date: String; let mealType: String; let recipeId: Int; var externalId: String?; var servings: Int? }
struct DraftOptions: Encodable {
    let start: String; var mealTypes = ["Dinner"]; var skipDates: [String] = []; var dutyDates: [String] = []
    var maxMinutes: Int? = nil; var maxCalories: Int? = nil; var minProtein: Int? = nil
    var maxMissing = 5; var assumeStaples = true; var dutyMaxMinutes = 30; var allowRepeats = false
    var seed = 0; var includeOnline = true; var preferMissingLimit = true; var withDetails = true
    var servings = 2; var discoveryLevel = "balanced"; var preferredCuisines = ["Italian","Mediterranean","Maltese","Chinese","Japanese","Korean","Thai","Mexican","American","Indian","Greek","Middle Eastern","French","British"]
    var keepMeals: [PlanSelection] = []; var rejectedRecipeNames: [String] = []
}
struct DraftSlot: Decodable, Identifiable {
    struct Suggestion: Decodable {
        struct External: Decodable { let externalId: String; let sourceName: String }
        let recipeId: Int; let name: String; let servings: Int; let availablePercent: Double
        let missingIngredients: [String]; let unverifiedIngredients: [String]; let webRecipe: External?
    }
    let date: String; let mealType: String; let status: String; let suggestion: Suggestion?; let reason: String?
    var id: String { date + "|" + mealType }
    var selection: PlanSelection? { suggestion.map { .init(date: date, mealType: mealType, recipeId: $0.recipeId, externalId: $0.webRecipe?.externalId, servings: $0.servings) } }
}
struct PlanDraft: Decodable { let slots: [DraftSlot]; let savedCandidates: Int; let onlineCandidates: Int; let unavailableSources: [String] }
struct PlanSave: Encodable { let start: String; let entries: [PlanSelection] }
struct IDResult: Decodable { let id: Int }
struct SaveResult: Decodable { let ids: [Int]; let imported: Int }
struct PantryItem: Decodable, Identifiable {
    let id: Int; let name: String; let quantity: Double?; let unit: String?; let storageLocation: String
    let expiryDate: String?; let isLowStock: Bool; let isExpiringSoon: Bool
    let packageType: String?; let packageSize: Double?
    let shoppingCatalogItemId: Int?; let category: String?; let lowStockThreshold: Double?; let notes: String?
}
struct PantryResponse: Decodable { let itemCount: Int; let lowStockCount: Int; let expiringSoonCount: Int; let items: [PantryItem] }
struct PantryInput: Encodable { let name: String; let quantity: Double?; let unit: String?; let storageLocation: String; var shoppingCatalogItemId: Int? = nil; var packageType: String? = nil; var packageSize: Double? = nil; var category: String? = nil; var expiryDate: String? = nil; var lowStockThreshold: Double? = nil; var notes: String? = nil }
struct ShoppingItem: Codable, Identifiable { let id: Int; let name: String; let quantity: Double?; let unit: String?; let category: String?; let packageType: String?; let packageSize: Double? }
struct ShoppingResponse: Codable { var items: [ShoppingItem]; var completedItems: [ShoppingItem] }
struct ShoppingInput: Encodable { let name: String; var quantity: Double?; var unit: String?; var packageType: String? = nil; var packageSize: Double? = nil; var category: String? = nil; var notes: String? = nil }
struct Expense: Decodable, Identifiable { let id: Int; let description: String; let category: String; let amount: Double; let expenseDate: String; let paidDate: String?; let notes: String?; let dueDate: String?; let recurringExpenseId: Int? }
struct ExpenseInput: Encodable { let description: String; let category: String; let amount: Double; let expenseDate: String; let paidDate: String?; var dueDate: String? = nil; var notes: String? = nil }
struct UtilityReading: Decodable, Identifiable { let id: Int; let utilityType: String; let meterName: String; let reading: Double; let readingDate: String; var notes: String? = nil }
struct ReadingInput: Encodable { let utilityType: String; let meterName: String; let reading: Double; let readingDate: String; var notes: String? = nil }
struct Chore: Decodable, Identifiable { let id: Int; let title: String; let assignedTo: String?; let dueDate: String?; let isCompleted: Bool; let recurrence: String? }
struct Plant: Decodable, Identifiable { let id: Int; let name: String; let species: String?; let location: String?; let lastWateredAtUtc: String?; let variety: String?; let acquiredDate: String?; let notes: String?; let growingIn: String?; let rainExposure: String?; let sunExposure: String? }
struct PlantAdvice: Decodable { let title: String; let summary: String; let reasons: [String] }
struct CareInput: Encodable { let eventType: String; let occurredAtUtc: String; var notes: String? = nil }
struct Maintenance: Decodable, Identifiable { let id: Int; let title: String; let asset: String; let dueDate: String?; let lastCompletedDate: String?; let modelNumber: String?; let warrantyUntil: String?; let manualUrl: String?; let notes: String?; let intervalDays: Int? }
struct CompletionInput: Encodable { let completedDate: String; var notes: String? = nil }
struct Event: Decodable, Identifiable { let id: String; let title: String; let start: String; let end: String; let allDay: Bool }
struct ReceiptScan: Decodable {
    struct Item: Decodable { let receiptText: String; let name: String; let quantity: Double; let unit: String?; let category: String; let storageLocation: String; let isLikelyInventoryItem: Bool }
    let storeName: String?; let purchaseDate: String?; let currency: String?; let totalPaid: Double?; let receiptHash: String?; let items: [Item]
}
struct ReceiptImport: Encodable {
    struct Payment: Encodable { let description: String; let category: String; let amount: Double; let currency = "EUR" }
    struct Item: Encodable { let name: String; let quantity: Double; let unit: String?; let category: String; let storageLocation: String; let notes: String? }
    let receiptHash: String; let purchaseDate: String; let expense: Payment?; let items: [Item]
}
struct ReceiptResult: Decodable { let imported: Int; let merged: Int; let expenseId: Int?; let expenseAmount: Double?; let expenseDate: String? }
