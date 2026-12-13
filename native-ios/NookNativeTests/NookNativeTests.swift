import XCTest
@testable import NookNative

final class NookNativeTests: XCTestCase {
    func testServerRequiresHTTPSOrigin() throws {
        XCTAssertEqual(try NookAPI.server("https://nook.example.test").host, "nook.example.test")
        XCTAssertThrowsError(try NookAPI.server("http://nook.example.test"))
        XCTAssertThrowsError(try NookAPI.server("https://name:password@nook.example.test"))
        XCTAssertThrowsError(try NookAPI.server("https://nook.example.test/path"))
    }
    func testKeepSelectionPreservesExternalIdentityAndPortions() throws {
        let json = """
        {"date":"2026-12-14","mealType":"Dinner","status":"suggested","suggestion":{"recipeId":0,"name":"Chicken","servings":3,"availablePercent":80,"missingIngredients":[],"unverifiedIngredients":[],"webRecipe":{"externalId":"everyday:chicken","sourceName":"Nook Everyday","sourceUrl":"","license":"Original","licenseUrl":"","recipe":{"name":"Chicken","mealTypes":["Dinner"],"cuisines":[],"ingredients":[{"name":"Chicken","quantity":300,"unit":"g"}],"steps":[{"instruction":"Cook until done."}]}}}}
        """
        let slot = try JSONDecoder().decode(DraftSlot.self, from: Data(json.utf8))
        XCTAssertEqual(slot.selection?.externalId, "everyday:chicken")
        XCTAssertEqual(slot.selection?.servings, 3)
        XCTAssertEqual(slot.id, "2026-12-14|Dinner")
    }
    func testReceiptExpenseOnlyEncodesEmptyStock() throws {
        let receipt = ReceiptImport(receiptHash: String(repeating: "A", count: 64), purchaseDate: "2026-12-12", expense: .init(description: "Shop", category: "Groceries", amount: 25.75), items: [])
        let body = try XCTUnwrap(JSONSerialization.jsonObject(with: JSONEncoder().encode(receipt)) as? [String: Any])
        XCTAssertEqual((body["items"] as? [Any])?.count, 0)
        XCTAssertEqual((body["expense"] as? [String:Any])?["currency"] as? String, "EUR")
    }
    func testProgressiveElectricityAndWaterRates() {
        XCTAssertEqual(UtilityEstimate.electricity(6000, days: 365, residents: 2, fee: 65), 2000*0.1047+4000*0.1298+65, accuracy: 0.0001)
        XCTAssertEqual(UtilityEstimate.water(70, days: 365, residents: 2, fee: 59), 66*1.3965+4*5.1395+59, accuracy: 0.0001)
    }
    func testMeterResetDoesNotPredictNegativeUsage() {
        let rows = [UtilityReading(id: 1, utilityType: "Electricity", meterName: "Main", reading: 100, readingDate: "2026-01-01"), UtilityReading(id: 2, utilityType: "Electricity", meterName: "Main", reading: 50, readingDate: "2026-02-01")]
        XCTAssertNil(UtilityEstimate.rate(rows))
    }
    func testMonthlyCoverageAndUnknownMonths() throws {
        let rows = [UtilityReading(id: 1, utilityType: "Water", meterName: "Main", reading: 100, readingDate: "2026-01-20"), UtilityReading(id: 2, utilityType: "Water", meterName: "Main", reading: 131, readingDate: "2026-02-20")]
        let months = UtilityEstimate.months(rows, now: try XCTUnwrap(NookDate.date("2026-03-01")))
        let january = try XCTUnwrap(months.first { $0.id == "2026-01" })
        XCTAssertEqual(january.covered, 12)
        XCTAssertEqual(try XCTUnwrap(january.usage), 12, accuracy: 0.0001)
        XCTAssertNil(months.last?.usage)
    }
}
