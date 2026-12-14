import SwiftUI

struct NativeClimate: Decodable, Identifiable {
    let entityId: String
    let name: String
    let state: String
    let approved: Bool
    let available: Bool
    let currentTemperature: Double?
    var targetTemperature: Double?
    let minTemperature: Double?
    let maxTemperature: Double?
    let temperatureStep: Double?
    let temperatureUnit: String?
    let hvacModes: [String]
    var fanMode: String?
    let fanModes: [String]
    let hvacAction: String?
    let supportsTemperature: Bool
    var id: String { entityId }
    var on: Bool { available && state != "off" }
    var canAdjustTemperature: Bool {
        on && approved && supportsTemperature && targetTemperature != nil &&
        minTemperature != nil && maxTemperature != nil &&
        !["fan_only", "heat_cool"].contains(state) &&
        (maxTemperature ?? 0) > (minTemperature ?? 0)
    }
    var step: Double { (temperatureStep ?? 0) > 0 ? temperatureStep! : 1 }
}
struct NativeClimateSnapshot: Decodable {
    let configured: Bool
    var devices: [NativeClimate]
}
struct NativeClimateCommand: Encodable {
    let action: String
    var mode: String? = nil
    var temperature: Double? = nil
}
struct NativeFanStop: Equatable, Identifiable {
    let mode: String
    let percent: Double
    var id: String { mode }
}
enum NativeClimateMath {
    static func snap(_ value: Double, min lower: Double, max upper: Double, step: Double) -> Double {
        let increment = step.isFinite && step > 0 ? step : 1
        let count = max(0, floor((upper - lower) / increment + 1e-8))
        let index = max(0, min(count, ((value - lower) / increment).rounded()))
        return ((lower + index * increment) * 1_000_000).rounded() / 1_000_000
    }
    static func fanStops(_ modes: [String]) -> [NativeFanStop] {
        let names = modes.map { $0.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() }
        let midea = names.contains("full") && names.contains("silent")
        let presets: [String: Double] = ["low":40, "medium":60, "high":80, "full":100]
        return zip(modes, names).compactMap { pair -> NativeFanStop? in
            let (mode, name) = pair
            if ["auto","silent","quiet"].contains(name) { return nil }
            let numeric = name.hasSuffix("%") ? String(name.dropLast()).trimmingCharacters(in: .whitespaces) : name
            let percent = Double(numeric) ?? (midea ? presets[name] : nil)
            guard let percent, percent.isFinite, percent >= 0, percent <= 100, percent.rounded() == percent else { return nil }
            return NativeFanStop(mode: mode, percent: percent)
        }.sorted { $0.percent < $1.percent }
    }
    static func nearest(_ stops: [NativeFanStop], _ value: Double) -> NativeFanStop? {
        stops.min { abs($0.percent - value) < abs($1.percent - value) }
    }
    static func label(_ mode: String) -> String {
        switch mode {
        case "fan_only": return "Fan"
        case "heat_cool": return "Heat / cool"
        default: return mode.replacingOccurrences(of: "_", with: " ").capitalized
        }
    }
    static func symbol(_ mode: String) -> String {
        switch mode {
        case "cool": return "snowflake"
        case "heat": return "sun.max"
        case "dry": return "drop"
        case "fan_only": return "fan"
        case "off": return "power"
        default: return "arrow.triangle.2.circlepath"
        }
    }
    static func format(_ value: Double?, unit: String = "") -> String {
        guard let value else { return "—" }
        return value.formatted(.number.precision(.fractionLength(0...2))) + unit
    }
}

struct NativeSmartHomeScreen: View {
    @EnvironmentObject private var session: NookSession
    @Environment(\.scenePhase) private var phase
    @State private var snapshot: NativeClimateSnapshot?
    @State private var connectionError: String?
    @State private var actionError: String?
    @State private var busy: String?
    @State private var pending: NativeClimateCommand?
    @State private var revision = 0

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                if let connectionError {
                    Label(connectionError, systemImage: "wifi.exclamationmark").font(.footnote).foregroundStyle(.red)
                    Button("Retry") { Task { await refresh() } }.disabled(busy != nil)
                }
                if let actionError {
                    Text(actionError).font(.footnote).foregroundStyle(.red)
                }
                if let snapshot {
                    if !snapshot.configured {
                        ContentUnavailableView("Connect Home Assistant", systemImage: "house", description: Text("Configure Home Assistant on your Nook server. Never enter its access token in the app."))
                    } else if snapshot.devices.isEmpty {
                        ContentUnavailableView("No climate devices", systemImage: "fan", description: Text("Check your Home Assistant integration."))
                    } else {
                        ForEach(snapshot.devices) { device in
                            NativeClimateCard(device: displayed(device), disabled: busy != nil || connectionError != nil) { value in
                                submit(device.id, value)
                            }
                        }
                    }
                } else if connectionError == nil {
                    ProgressView("Connecting to Home Assistant…").frame(maxWidth: .infinity).padding()
                }
                if busy != nil { ProgressView("Applying setting — waiting for Home Assistant…").font(.footnote) }
                Text("Device status refreshes while this screen is visible. Settings are confirmed by Home Assistant.").font(.caption).foregroundStyle(.secondary)
            }.padding()
        }
        .background(Color(uiColor: .systemGroupedBackground))
        .navigationTitle("Smart Home")
        .refreshable { await refresh() }
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                Button { Task { await refresh() } } label: { Image(systemName: "arrow.clockwise") }
                    .disabled(busy != nil).accessibilityLabel("Refresh devices")
            }
        }
        .task(id: session.address + String(describing: phase)) {
            guard phase == .active else { return }
            while !Task.isCancelled {
                await refresh()
                do { try await Task.sleep(nanoseconds: 10_000_000_000) } catch { break }
            }
        }
    }

    private func displayed(_ device: NativeClimate) -> NativeClimate {
        guard busy == device.id, let pending else { return device }
        var copy = device
        if pending.action == "temperature" { copy.targetTemperature = pending.temperature }
        if pending.action == "fan_mode" { copy.fanMode = pending.mode }
        return copy
    }

    @MainActor private func refresh() async {
        guard busy == nil else { return }
        revision += 1
        let current = revision
        let origin = session.address
        do {
            let next: NativeClimateSnapshot = try await session.api().get("/api/smart-home/devices")
            guard !Task.isCancelled, current == revision, origin == session.address, busy == nil else { return }
            snapshot = next; connectionError = nil
        } catch {
            guard !Task.isCancelled, current == revision, origin == session.address, busy == nil else { return }
            connectionError = error.localizedDescription
        }
    }

    @MainActor private func submit(_ id: String, _ command: NativeClimateCommand) {
        guard busy == nil, connectionError == nil,
              snapshot?.devices.contains(where: { $0.id == id && $0.approved && $0.available }) == true,
              id.range(of: #"^climate\.[a-z0-9_]+$"#, options: .regularExpression) != nil else { return }
        revision += 1
        let origin = session.address
        busy = id; pending = command; actionError = nil
        Task {
            do {
                let data = try await session.api().request("/api/smart-home/devices/\(id)/command", method: "POST",
                    body: JSONEncoder().encode(command), headers: ["X-Nook-Smart-Home":"1"])
                let actual = try JSONDecoder().decode(NativeClimate.self, from: data)
                guard origin == session.address else { busy = nil; pending = nil; return }
                if actual.id == id, let index = snapshot?.devices.firstIndex(where: { $0.id == id }) {
                    snapshot?.devices[index] = actual
                }
            } catch {
                if origin == session.address { actionError = error.localizedDescription }
            }
            pending = nil; busy = nil
            if origin == session.address { await refresh() }
        }
    }
}

private struct NativeTemperatureArc: Shape {
    var fraction: Double
    func path(in rect: CGRect) -> Path {
        let center = CGPoint(x: rect.midX, y: rect.maxY - 16)
        let radius = max(1, min(rect.width / 2 - 18, rect.height - 32))
        var path = Path()
        let count = max(1, Int(80 * max(0, min(1, fraction))))
        for i in 0...count {
            let angle = Double.pi + Double.pi * max(0, min(1, fraction)) * Double(i) / Double(count)
            let point = CGPoint(x: center.x + radius * CGFloat(cos(angle)), y: center.y + radius * CGFloat(sin(angle)))
            if i == 0 { path.move(to: point) } else { path.addLine(to: point) }
        }
        return path
    }
}

private struct NativeTemperatureDial: View {
    let device: NativeClimate
    let disabled: Bool
    let onChange: (Double) -> Void
    @State private var draft: Double?
    @State private var dragging = false
    private var locked: Bool { disabled || !device.canAdjustTemperature }
    private var lower: Double { device.minTemperature ?? 0 }
    private var upper: Double { device.maxTemperature ?? lower }
    private var value: Double? { locked ? device.targetTemperature : (draft ?? device.targetTemperature) }
    private var fraction: Double {
        guard upper > lower, let value else { return 0 }
        return max(0, min(1, (value-lower)/(upper-lower)))
    }
    var body: some View {
        VStack(spacing: 8) {
            GeometryReader { geo in
                let center = CGPoint(x: geo.size.width/2, y: geo.size.height-16)
                let radius = max(1, min(geo.size.width/2-18, geo.size.height-32))
                let angle = Double.pi + fraction * Double.pi
                ZStack {
                    NativeTemperatureArc(fraction: 1).stroke(Color.accentColor.opacity(0.15), style: StrokeStyle(lineWidth: 13, lineCap: .round))
                    if upper > lower, value != nil {
                        NativeTemperatureArc(fraction: fraction).stroke(locked ? Color.gray : Color.accentColor, style: StrokeStyle(lineWidth: 13, lineCap: .round))
                        Circle().fill(locked ? Color.gray : Color.accentColor).overlay(Circle().stroke(.background, lineWidth: 3))
                            .frame(width: 20,height: 20)
                            .position(x: center.x + radius * CGFloat(cos(angle)), y: center.y + radius * CGFloat(sin(angle)))
                    }
                    VStack(spacing: 5) {
                        Label(NativeClimateMath.label(device.state), systemImage: NativeClimateMath.symbol(device.state))
                            .font(.caption.weight(.semibold))
                        Text(NativeClimateMath.format(value, unit: device.temperatureUnit ?? ""))
                            .font(.system(size: 38, weight: .semibold)).monospacedDigit()
                        Text("Target temperature").font(.caption).foregroundStyle(.secondary)
                    }.position(x: center.x, y: center.y-radius*0.36)
                }
                .contentShape(Rectangle())
                .gesture(DragGesture(minimumDistance: 0)
                    .onChanged { gesture in
                        guard !locked else { return }
                        if !dragging {
                            let start = gesture.startLocation
                            let distance = hypot(start.x-center.x, start.y-center.y)
                            guard abs(distance-radius) < 30, start.y <= center.y+20 else { return }
                            dragging = true
                        }
                        let point = gesture.location
                        guard hypot(point.x-center.x,point.y-center.y) >= 45 else { return }
                        let f = point.y >= center.y ? (point.x < center.x ? 0.0 : 1.0) :
                            max(0,min(1,(atan2(Double(point.y-center.y),Double(point.x-center.x))+Double.pi)/Double.pi))
                        draft = NativeClimateMath.snap(lower+f*(upper-lower), min: lower, max: upper, step: device.step)
                    }
                    .onEnded { _ in
                        let selected = draft; draft = nil; dragging = false
                        if let selected, !locked, selected != device.targetTemperature { onChange(selected) }
                    })
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("Target temperature")
                .accessibilityValue(NativeClimateMath.format(value,unit:device.temperatureUnit ?? ""))
                .accessibilityAdjustableAction { direction in
                    switch direction {
                    case .increment: adjust(1)
                    case .decrement: adjust(-1)
                    @unknown default: break
                    }
                }
            }.frame(height: 180)
            HStack {
                Text(NativeClimateMath.format(device.minTemperature,unit:device.temperatureUnit ?? ""))
                Spacer()
                Text(NativeClimateMath.format(device.maxTemperature,unit:device.temperatureUnit ?? ""))
            }.font(.caption).foregroundStyle(.secondary)
            HStack(spacing: 32) {
                Button { adjust(-1) } label: { Image(systemName: "minus.circle.fill").font(.title2) }
                    .accessibilityLabel("Lower target temperature").disabled(locked || (device.targetTemperature ?? lower) <= lower)
                Button { adjust(1) } label: { Image(systemName: "plus.circle.fill").font(.title2) }
                    .accessibilityLabel("Raise target temperature").disabled(locked || (device.targetTemperature ?? upper) >= upper)
            }.buttonStyle(.borderless)
        }
        .padding(12)
        .background(Color.accentColor.opacity(0.08), in: RoundedRectangle(cornerRadius: 22))
        .onChange(of: locked) { _, value in if value { draft = nil; dragging = false } }
    }
    private func adjust(_ direction: Double) {
        guard !locked, let target = device.targetTemperature else { return }
        let next = NativeClimateMath.snap(target + direction * device.step,min:lower,max:upper,step:device.step)
        if next != target { onChange(next) }
    }
}

private struct NativeFanControl: View {
    let device: NativeClimate
    let disabled: Bool
    let onChange: (String) -> Void
    @State private var draft: Double?
    @State private var lastManual: Double?
    private var stops: [NativeFanStop] { NativeClimateMath.fanStops(device.fanModes) }
    private var selected: NativeFanStop? { stops.first { $0.mode == device.fanMode } }
    private var extras: [String] { device.fanModes.filter { mode in !stops.contains { $0.mode == mode } } }
    private var preview: NativeFanStop? { draft.flatMap { NativeClimateMath.nearest(stops,$0) } ?? selected }
    var body: some View {
        VStack(alignment: .leading,spacing: 12) {
            HStack {
                Label("Fan speed",systemImage:"fan").font(.subheadline.weight(.semibold))
                Spacer()
                Text(preview.map { NativeClimateMath.format($0.percent,unit:"%") } ?? device.fanMode.map(NativeClimateMath.label) ?? "—")
                    .font(.subheadline.weight(.semibold)).monospacedDigit().foregroundStyle(Color.accentColor)
            }
            if let first = stops.first, let last = stops.last, first.percent < last.percent {
                Slider(value: Binding(get: {
                    draft ?? selected?.percent ?? max(first.percent,min(last.percent,lastManual ?? (first.percent+last.percent)/2))
                },set: { draft = $0 }),in:first.percent...last.percent,onEditingChanged: { editing in
                    if !editing {
                        let next = draft.flatMap { NativeClimateMath.nearest(stops,$0) }
                        draft = nil
                        if let next, !disabled, next.mode != device.fanMode { onChange(next.mode) }
                    }
                }).disabled(disabled).accessibilityLabel("Manual fan speed")
                HStack {
                    Text(NativeClimateMath.format(first.percent,unit:"%"))
                    Spacer()
                    Text(NativeClimateMath.format(last.percent,unit:"%"))
                }.font(.caption).foregroundStyle(.secondary)
                if selected == nil && draft == nil { Text("Choose a manual speed to leave the current mode.").font(.caption).foregroundStyle(.secondary) }
            } else {
                ForEach(stops) { stop in fanButton(stop.mode,NativeClimateMath.format(stop.percent,unit:"%")) }
            }
            if !extras.isEmpty {
                LazyVGrid(columns:[GridItem(.adaptive(minimum:100),spacing:8)],spacing:8) {
                    ForEach(extras,id:\.self) { mode in fanButton(mode,NativeClimateMath.label(mode)) }
                }
            }
        }
        .onAppear { lastManual = selected?.percent }
        .onChange(of: device.fanMode) { _, _ in if let selected { lastManual = selected.percent } }
        .onChange(of: disabled) { _, value in if value { draft = nil } }
    }
    private func fanButton(_ mode:String,_ title:String) -> some View {
        Button {
            draft = nil
            if mode != device.fanMode { onChange(mode) }
        } label: {
            Text(title).font(.subheadline).frame(maxWidth:.infinity,minHeight:44)
                .background(Color.accentColor.opacity(device.fanMode == mode ? 0.18 : 0.05), in:RoundedRectangle(cornerRadius:12))
        }.buttonStyle(.plain).disabled(disabled)
        .accessibilityAddTraits(device.fanMode == mode ? .isSelected : [])
    }
}

private struct NativeClimateCard: View {
    let device: NativeClimate
    let disabled: Bool
    let onCommand: (NativeClimateCommand) -> Void
    private var locked: Bool { disabled || !device.approved || !device.available }
    var body: some View {
        VStack(alignment:.leading,spacing:16) {
            HStack {
                Image(systemName:"fan").font(.title2).foregroundStyle(Color.accentColor)
                    .frame(width:48,height:48).background(Color.accentColor.opacity(0.12),in:RoundedRectangle(cornerRadius:16))
                VStack(alignment:.leading) {
                    Text(device.name).font(.headline)
                    Text(device.available ? (device.on ? NativeClimateMath.label(device.hvacAction ?? device.state) : "Off") : "Unavailable")
                        .font(.caption).foregroundStyle(.secondary)
                }
                Spacer()
                if device.on && device.hvacModes.contains("off") {
                    Button { onCommand(.init(action:"hvac_mode",mode:"off")) } label: { Image(systemName:"power").font(.title2) }
                        .buttonStyle(.borderless).disabled(locked).accessibilityLabel("Turn off")
                }
            }
            if !device.approved {
                Text("Discovered — approval required to control.").font(.subheadline)
                Text(device.entityId).font(.caption).textSelection(.enabled)
            } else {
                NativeTemperatureDial(device:device,disabled:locked) { onCommand(.init(action:"temperature",temperature:$0)) }
                LabeledContent("Room temperature",value:NativeClimateMath.format(device.currentTemperature,unit:device.temperatureUnit ?? "")).font(.subheadline)
                if !device.hvacModes.isEmpty {
                    Text("Mode").font(.subheadline.weight(.semibold))
                    LazyVGrid(columns:Array(repeating:GridItem(.flexible(),spacing:8),count:3),spacing:8) {
                        ForEach(device.hvacModes,id:\.self) { mode in
                            Button {
                                if mode != device.state { onCommand(.init(action:"hvac_mode",mode:mode)) }
                            } label: {
                                VStack(spacing:6) {
                                    Image(systemName:NativeClimateMath.symbol(mode))
                                    Text(NativeClimateMath.label(mode)).font(.caption)
                                }.frame(maxWidth:.infinity,minHeight:56)
                                 .background(Color.accentColor.opacity(device.state == mode ? 0.18 : 0.05),in:RoundedRectangle(cornerRadius:12))
                            }.buttonStyle(.plain).disabled(locked)
                             .accessibilityAddTraits(device.state == mode ? .isSelected : [])
                        }
                    }
                }
                if !device.fanModes.isEmpty {
                    Divider()
                    NativeFanControl(device:device,disabled:locked || !device.on) { onCommand(.init(action:"fan_mode",mode:$0)) }
                }
            }
        }.padding(16).background(Color(uiColor:.secondarySystemGroupedBackground),in:RoundedRectangle(cornerRadius:24))
    }
}
