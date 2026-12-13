import SwiftUI
import WidgetKit

struct NookEntry: TimelineEntry {
    let date: Date
    let snapshot: NookWidgetSnapshot?
}
struct NookProvider: TimelineProvider {
    func placeholder(in context: Context) -> NookEntry { .init(date:.now,snapshot:.init(nextMeal:"Chicken shawarma",mealDate:"Dinner",shoppingCount:5,updated:.now)) }
    func getSnapshot(in context: Context,completion:@escaping (NookEntry)->Void) {completion(.init(date:.now,snapshot:NookWidgetSnapshot.read()))}
    func getTimeline(in context: Context,completion:@escaping (Timeline<NookEntry>)->Void) {
        completion(Timeline(entries:[.init(date:.now,snapshot:NookWidgetSnapshot.read())],policy:.after(.now.addingTimeInterval(3600))))
    }
}
struct NookWidgetView: View {
    let entry: NookEntry
    var body: some View {
        VStack(alignment:.leading,spacing:8) {
            Label("Nook",systemImage:"house.fill").font(.headline).foregroundStyle(.green)
            if let snapshot=entry.snapshot {
                if Date.now.timeIntervalSince(snapshot.updated)>86400 {Text("Open Nook to refresh").font(.caption).foregroundStyle(.secondary)}
                if let meal=snapshot.nextMeal {Text(meal).font(.headline).lineLimit(2).privacySensitive()}
                else {Text("No upcoming meal").font(.subheadline)}
                if let date=snapshot.mealDate {Text(date).font(.caption).foregroundStyle(.secondary)}
                if let count=snapshot.shoppingCount {Label("\(count) to buy",systemImage:"cart").font(.caption).privacySensitive()}
                Spacer(minLength:0)
                Text(snapshot.updated,style:.relative).font(.caption2).foregroundStyle(.secondary)
            } else {
                Text("Open Nook and enable widgets.").font(.caption)
            }
        }.frame(maxWidth:.infinity,maxHeight:.infinity,alignment:.topLeading)
         .containerBackground(for:.widget){Color(.systemBackground)}
         .widgetURL(URL(string:"nooknative://home"))
    }
}
@main struct NookWidgets: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind:"NookHousehold",provider:NookProvider()){NookWidgetView(entry:$0)}
            .configurationDisplayName("Your household")
            .description("Upcoming meal and shopping count from the most recent refresh.")
            .supportedFamilies([.systemSmall,.systemMedium])
    }
}
