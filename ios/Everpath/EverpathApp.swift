import SwiftUI
import FirebaseCore

final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool { FirebaseApp.configure(); return true }  // needs GoogleService-Info.plist
}

@main struct EverpathApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var delegate
    var body: some Scene { WindowGroup { PlanView() } }
}

struct PlanView: View {
    @State private var hazard = "flood"
    @State private var tags: Set<String> = ["Floor_2plus", "Lift_No", "Alone_Yes", "Region_BD", "Mobility_WheelchairManual"]  // demo profile; onboarding UI is next
    @State private var plan: BasePlan?
    @State private var note = "Verified plan (works offline, no AI)."

    private func load<T: Decodable>(_ name: String, as: T.Type) -> T? {
        guard let u = Bundle.main.url(forResource: name, withExtension: "json"), let d = try? Data(contentsOf: u) else { return nil }
        return try? JSONDecoder().decode(T.self, from: d)
    }
    private var text: [String: String] { load("\(hazard).en", as: [String: String].self) ?? [:] }
    private var base: BasePlan? { load("\(hazard).v1", as: Pack.self).map { buildBasePlan(tags: tags, pack: $0) } }

    var body: some View {
        let shown = plan ?? base
        VStack(alignment: .leading, spacing: 12) {
            Text("Everpath").font(.largeTitle.bold())
            Picker("Hazard", selection: $hazard) { ForEach(["flood", "cyclone", "winter-power", "heatwave"], id: \.self) { Text($0) } }.pickerStyle(.segmented)
                .onChange(of: hazard) { _, _ in plan = nil; note = "Verified plan (works offline, no AI)." }
            Button("Refine with on-device AI") {
                guard let b = base else { return }
                Task {
                    guard planHealthy(b, now: Date()) else { note = "Pack content needs review or has expired. AI disabled for safety."; return }
                    do {
                        let raw = try await runHybrid(prompt: buildPrompt(tokens: Array(tags), base: b), cloudModelName: "gemini-3.5-flash-lite", allowCloud: false)
                        let v = validateAiOutput(raw, base: b); plan = v.plan
                        note = v.ok ? "AI-refined on this device." : "AI output rejected: \(v.violations.joined(separator: ", ")). Verified plan shown."
                    } catch { note = "AI unavailable on this device. Verified plan shown." }
                }
            }.buttonStyle(.borderedProminent)
            Text(note).font(.footnote)
            List(shown?.steps ?? [], id: \.stepId) { s in Text("\(s.phase) · \(text[s.textKey] ?? s.textKey)") }
        }.padding()
    }
}
