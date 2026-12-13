import SwiftUI
import WidgetKit

@MainActor enum WidgetRefresh {
    static func clear() {NookWidgetSnapshot.write(nil);WidgetCenter.shared.reloadAllTimelines()}
    static func refresh(_ api:NookAPI) async {
        guard UserDefaults.standard.bool(forKey:"nook.native.widgets.enabled") else {clear();return}
        async let plan = try? api.get("/api/meal-plan/week?start="+NookDate.day(),as:[PlannedMeal].self)
        async let shopping = try? api.get("/api/shopping",as:ShoppingResponse.self)
        let (meals,items)=await(plan,shopping)
        guard !Task.isCancelled,UserDefaults.standard.bool(forKey:"nook.native.widgets.enabled"),
              UserDefaults.standard.string(forKey:"nook.native.server")==api.base.absoluteString else{return}
        guard meals != nil,items != nil else{return}
        let meal=meals?.sorted{a,b in a.date==b.date ? order(a.mealType)<order(b.mealType):a.date<b.date}.first
        NookWidgetSnapshot.write(.init(nextMeal:meal?.recipe.name,mealDate:meal.map{$0.date+" · "+$0.mealType},shoppingCount:items?.items.count,updated:.now))
        WidgetCenter.shared.reloadAllTimelines()
    }
    private static func order(_ type:String)->Int {["Breakfast","Lunch","Dinner","Snack"].firstIndex(of:type) ?? 4}
}
struct WidgetSettings: View {
    @EnvironmentObject private var session:NookSession
    @AppStorage("nook.native.widgets.enabled") private var enabled=false
    var body:some View {
        Form {
            Toggle("Share meal and shopping summary with widgets",isOn:$enabled)
            Text("The widget displays an opted-in snapshot refreshed when Nook is open. It does not have server credentials or background network access. Household details may be visible on your Home Screen.").font(.caption).foregroundStyle(.secondary)
            ActionButton(title:"Refresh widget"){await WidgetRefresh.refresh(try session.api())}.disabled(!enabled)
        }.navigationTitle("Widgets")
        .onChange(of:enabled){_,value in
            if value {Task {if let api=try? session.api(){await WidgetRefresh.refresh(api)}}}
            else {WidgetRefresh.clear()}
        }
    }
}
