import SwiftUI
import PhotosUI
import UIKit

private struct PlantInput:Encodable {
    let name:String;let species:String?;let variety:String?;let location:String?;let acquiredDate:String?
    let notes:String?;let growingIn:String?;let rainExposure:String?;let sunExposure:String?
}
struct PlantEditor:View {
    let item:Plant?
    let done:()->Void
    @EnvironmentObject private var session:NookSession
    @Environment(\.dismiss) private var dismiss
    @State private var name=""
    @State private var species=""
    @State private var variety=""
    @State private var location=""
    @State private var notes=""
    @State private var growing=""
    @State private var rain=""
    @State private var sun=""
    @State private var acquired=Date.now
    @State private var hasAcquired=false
    private func clean(_ s:String)->String?{s.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty ? nil:s.trimmingCharacters(in:.whitespacesAndNewlines)}
    var body:some View {
        NavigationStack {
            Form {
                TextField("Plant name",text:$name);TextField("Species",text:$species);TextField("Variety",text:$variety);TextField("Location",text:$location)
                Picker("Growing in",selection:$growing){Text("Unknown").tag("");Text("Pot").tag("pot");Text("Ground").tag("ground")}
                Picker("Rain exposure",selection:$rain){Text("Unknown").tag("");ForEach(["exposed","sheltered","indoor"],id:\.self){Text($0.capitalized).tag($0)}}
                Picker("Sun exposure",selection:$sun){Text("Unknown").tag("");ForEach(["full","partial","shade"],id:\.self){Text($0.capitalized).tag($0)}}
                Toggle("Acquired date",isOn:$hasAcquired)
                if hasAcquired{DatePicker("Acquired",selection:$acquired,in:...Date.now,displayedComponents:.date)}
                TextField("Notes",text:$notes,axis:.vertical)
                ActionButton(title:"Save plant"){
                    guard let n=clean(name) else{throw NookAPI.Failure.server(400,"Enter a plant name.")}
                    let input=PlantInput(name:n,species:clean(species),variety:clean(variety),location:clean(location),acquiredDate:hasAcquired ? NookDate.day(acquired):nil,notes:clean(notes),growingIn:clean(growing),rainExposure:clean(rain),sunExposure:clean(sun))
                    _ = try await session.api().request(item.map{"/api/plants/\($0.id)"} ?? "/api/plants",method:item == nil ? "POST":"PUT",body:JSONEncoder().encode(input))
                    done()
                }
                if let item {ConfirmDelete(title:item.name){_ = try await session.api().request("/api/plants/\(item.id)",method:"DELETE");done()}}
            }.navigationTitle(item == nil ? "Add plant":"Edit plant")
            .toolbar{ToolbarItem(placement:.cancellationAction){Button("Close"){dismiss()}}}
            .onAppear{if let item{name=item.name;species=item.species ?? "";variety=item.variety ?? "";location=item.location ?? "";notes=item.notes ?? "";growing=item.growingIn ?? "";rain=item.rainExposure ?? "";sun=item.sunExposure ?? "";hasAcquired=item.acquiredDate != nil;acquired=item.acquiredDate.flatMap(NookDate.date) ?? .now}}
        }
    }
}
struct BulkPlantCare:View {
    let plants:[Plant]
    let done:()->Void
    @EnvironmentObject private var session:NookSession
    @Environment(\.dismiss) private var dismiss
    @State private var selected:Set<Int> = []
    @State private var event="Watered"
    @State private var notes=""
    @State private var date=Date.now
    struct Input:Encodable {let plantIds:[Int];let eventType:String;let occurredAtUtc:String;let notes:String?}
    var body:some View {
        NavigationStack{
            Form {
                Section("Plants"){ForEach(plants){p in Toggle(p.name,isOn:Binding(get:{selected.contains(p.id)},set:{if $0{selected.insert(p.id)}else{selected.remove(p.id)}}))}}
                Picker("Care event",selection:$event){ForEach(["Watered","Fed","Pruned","Repotted","Treated","Moved","Other"],id:\.self){Text($0)}}
                DatePicker("Date and time",selection:$date,in:...Date.now)
                TextField("Notes",text:$notes,axis:.vertical)
                ActionButton(title:"Log care for \(selected.count) plants"){
                    let input=Input(plantIds:Array(selected),eventType:event,occurredAtUtc:ISO8601DateFormatter().string(from:date),notes:notes.isEmpty ? nil:notes)
                    _ = try await session.api().request("/api/plants/care/bulk",method:"POST",body:JSONEncoder().encode(input));done()
                }.disabled(selected.isEmpty)
            }.navigationTitle("Bulk care").toolbar{ToolbarItem(placement:.cancellationAction){Button("Close"){dismiss()}}}
        }
    }
}
private struct PlantDetail:Decodable {
    struct Observation:Decodable,Identifiable {let id:Int;let observedAtUtc:String;let notes:String?;let issueSummary:String?;let imageUrl:String?}
    struct Care:Decodable,Identifiable {let id:Int;let eventType:String;let occurredAtUtc:String;let notes:String?}
    let plant:Plant;let observations:[Observation];let careEvents:[Care]
}
struct PlantHistory:View {
    let id:Int
    var body:some View {
        Remote(load:{api in try await api.get("/api/plants/\(id)",as:PlantDetail.self)}){detail in
            List{
                Section("Observations"){ForEach(detail.observations){o in VStack(alignment:.leading){Text(o.observedAtUtc).font(.caption);Text(o.notes ?? "");if let issue=o.issueSummary{Text(issue)}}}}
                Section("Care history"){ForEach(detail.careEvents){c in VStack(alignment:.leading){Text(c.eventType);Text(c.occurredAtUtc).font(.caption);if let notes=c.notes{Text(notes).font(.caption)}}}}
            }
        }.navigationTitle("Plant history")
    }
}
private struct PlantAnalysis:Decodable {
    struct Identification:Decodable {let commonName:String?;let scientificName:String?;let variety:String?;let confidence:Double;let notes:String}
    let identification:Identification;let status:String;let summary:String;let possibleIssues:[String];let suggestedActions:[String];let urgent:Bool
}
struct PlantPhotoScreen:View {
    let plant:Plant;let done:()->Void
    @EnvironmentObject private var session:NookSession
    @Environment(\.dismiss) private var dismiss
    @State private var photo:PhotosPickerItem?
    @State private var jpeg:Data?
    @State private var camera=false
    @State private var analysis:PlantAnalysis?
    @State private var notes=""
    @State private var issue=""
    var body:some View{
        NavigationStack{
            Form{
                Section("Photo"){
                    PhotosPicker(selection:$photo,matching:.images){Label("Choose plant photo",systemImage:"photo")}
                    if UIImagePickerController.isSourceTypeAvailable(.camera){Button("Take photo"){camera=true}}
                    if let jpeg,let image=UIImage(data:jpeg){Image(uiImage:image).resizable().scaledToFit().frame(maxHeight:200)}
                    ActionButton(title:"Analyze photo",symbol:"sparkles"){
                        guard let jpeg else{return}
                        let data=try await session.api().multipart("/api/plants/analyze",fields:["plantName":plant.name,"species":plant.species ?? ""],imageField:"image",jpeg:jpeg)
                        analysis=try JSONDecoder().decode(PlantAnalysis.self,from:data)
                    }.disabled(jpeg == nil)
                }
                if let analysis{
                    Section("Suggested identification and care"){
                        Text(analysis.identification.commonName ?? "Uncertain identification").font(.headline)
                        Text(analysis.identification.scientificName ?? "")
                        Text(analysis.summary)
                        ForEach(analysis.possibleIssues,id:\.self){Text($0).font(.caption)}
                        ForEach(analysis.suggestedActions,id:\.self){Text($0)}
                        Text("AI suggestions are uncertain; review before acting.").font(.caption).foregroundStyle(.secondary)
                        Button("Use summary in observation"){notes=analysis.summary;issue=analysis.possibleIssues.joined(separator:"; ")}
                    }
                }
                Section("Record observation"){
                    TextField("Notes",text:$notes,axis:.vertical);TextField("Issue summary",text:$issue,axis:.vertical)
                    ActionButton(title:"Save observation"){
                        _ = try await session.api().multipart("/api/plants/\(plant.id)/observations",fields:["observedAtUtc":ISO8601DateFormatter().string(from:.now),"notes":notes,"issueSummary":issue],imageField:"image",jpeg:jpeg)
                        done()
                    }
                }
            }.navigationTitle("Plant observation")
            .toolbar{ToolbarItem(placement:.cancellationAction){Button("Close"){dismiss()}}}
            .task(id:photo){if let data=try? await photo?.loadTransferable(type:Data.self),let image=UIImage(data:data){jpeg=image.jpegData(compressionQuality:0.8);analysis=nil}}
            .fullScreenCover(isPresented:$camera){CameraCapture{image in jpeg=image?.jpegData(compressionQuality:0.8);analysis=nil;camera=false}.ignoresSafeArea()}
        }
    }
}
extension NookAPI {
    func multipart(_ path:String,fields:[String:String],imageField:String,jpeg:Data?) async throws -> Data {
        let boundary=UUID().uuidString
        var body=Data()
        for (key,value) in fields.sorted(by:{$0.key<$1.key}){
            body.append(Data("--\(boundary)\r\nContent-Disposition: form-data; name=\"\(key)\"\r\n\r\n\(value)\r\n".utf8))
        }
        if let jpeg {
            body.append(Data("--\(boundary)\r\nContent-Disposition: form-data; name=\"\(imageField)\"; filename=\"photo.jpg\"\r\nContent-Type: image/jpeg\r\n\r\n".utf8))
            body.append(jpeg);body.append(Data("\r\n".utf8))
        }
        body.append(Data("--\(boundary)--\r\n".utf8))
        return try await request(path,method:"POST",body:body,contentType:"multipart/form-data; boundary=\(boundary)")
    }
}
