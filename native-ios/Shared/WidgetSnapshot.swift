import Foundation

struct NookWidgetSnapshot: Codable {
    let nextMeal: String?
    let mealDate: String?
    let shoppingCount: Int?
    let updated: Date
    static let group = "group.com.argoe.nook.native"
    static let key = "widget.snapshot"
    static func read() -> Self? {
        guard let data=UserDefaults(suiteName:group)?.data(forKey:key) else{return nil}
        return try? JSONDecoder().decode(Self.self,from:data)
    }
    static func write(_ value: Self?) {
        guard let defaults=UserDefaults(suiteName:group) else{return}
        if let value,let data=try? JSONEncoder().encode(value){defaults.set(data,forKey:key)}
        else {defaults.removeObject(forKey:key)}
    }
}
