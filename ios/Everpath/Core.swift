import Foundation

// Port of src/core (rules engine, validator V1-V8, router). Same JSON packs. NOT yet built or run: see ../README.md
let PHASES = ["T-48h", "T-24h", "T-6h", "now", "after"]
let PRIORITY = ["critical": 0, "high": 1, "normal": 2]
let REASON_CODES = ["matches-mobility", "matches-sensory", "matches-device", "matches-home", "simplified", "default"]

struct Variant: Decodable { let id: String; let textKey: String; let appliesIf: [String]? }
struct PackStep: Decodable {
    let id: String, phase: String, priority: String
    let mandatory: Bool, fixedOrder: Bool
    let appliesIf: [String]?
    let variants: [Variant]
    let reviewStatus: String, expiresOn: String
}
struct Pack: Decodable { let id: String; let steps: [PackStep] }

struct PlanStep {
    var stepId: String, variantId: String, textKey: String, phase: String, priority: String
    var mandatory: Bool, fixedOrder: Bool, reviewStatus: String, expiresOn: String
    var eligibleVariantIds: [String]; var variantTextKeys: [String: String]
}
struct BasePlan { var packId: String; var steps: [PlanStep] }

func buildBasePlan(tags: Set<String>, pack: Pack, minPhase: String? = nil) -> BasePlan {
    let min = minPhase.flatMap { PHASES.firstIndex(of: $0) } ?? 0
    let kept = pack.steps.enumerated().filter { (_, s) in
        (s.appliesIf == nil || s.appliesIf!.isEmpty || s.appliesIf!.contains(where: tags.contains)) && (PHASES.firstIndex(of: s.phase) ?? 0) >= min
    }.sorted { a, b in
        let pa = PHASES.firstIndex(of: a.element.phase) ?? 0, pb = PHASES.firstIndex(of: b.element.phase) ?? 0
        if pa != pb { return pa < pb }
        let ra = PRIORITY[a.element.priority] ?? 2, rb = PRIORITY[b.element.priority] ?? 2
        if ra != rb { return ra < rb }
        return a.offset < b.offset
    }
    return BasePlan(packId: pack.id, steps: kept.map { (_, s) in
        let eligible = s.variants.filter { v in (v.appliesIf ?? []).allSatisfy(tags.contains) }
        let chosen = eligible.last ?? s.variants[0]
        return PlanStep(stepId: s.id, variantId: chosen.id, textKey: chosen.textKey, phase: s.phase, priority: s.priority, mandatory: s.mandatory,
                        fixedOrder: s.fixedOrder, reviewStatus: s.reviewStatus, expiresOn: s.expiresOn, eligibleVariantIds: eligible.map { $0.id },
                        variantTextKeys: Dictionary(uniqueKeysWithValues: eligible.map { ($0.id, $0.textKey) }))
    })
}

func planHealthy(_ plan: BasePlan, now: Date) -> Bool {
    let f = ISO8601DateFormatter(); f.formatOptions = [.withFullDate]
    return plan.steps.allSatisfy { s in
        guard s.reviewStatus == "approved", let d = f.date(from: String(s.expiresOn.prefix(10))) else { return false }
        return now <= d.addingTimeInterval(86_400)
    }
}

struct Validation { let ok: Bool; let plan: BasePlan; let violations: [String] }

func validateAiOutput(_ raw: String, base: BasePlan) -> Validation {
    func reject(_ v: [String]) -> Validation { Validation(ok: false, plan: base, violations: v) }
    if raw.count > 20_000 { return reject(["V8:too-large"]) }
    guard let data = raw.data(using: .utf8), let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any], let sel = obj["selections"] as? [[String: Any]] else { return reject(["V1:bad-shape"]) }
    if sel.count > 50 { return reject(["V8:too-many-selections"]) }
    let byId = Dictionary(uniqueKeysWithValues: base.steps.map { ($0.stepId, $0) })
    var seen = Set<String>(), ordered: [(PlanStep, String)] = [], v: [String] = []
    for s in sel {
        guard let sid = s["stepId"] as? String, let vid = s["variantId"] as? String, let rc = s["reasonCode"] as? String else { return reject(["V1:bad-selection"]) }
        guard let step = byId[sid] else { v.append("V2:unknown-step:\(sid)"); continue }
        if !seen.insert(sid).inserted { v.append("V6:duplicate:\(sid)"); continue }
        if !step.eligibleVariantIds.contains(vid) { v.append("V3:ineligible-variant:\(sid)/\(vid)") }
        if !REASON_CODES.contains(rc) { v.append("V7:bad-reason:\(rc)") }
        ordered.append((step, vid))
    }
    for s in base.steps where s.mandatory && !seen.contains(s.stepId) { v.append("V4:dropped:\(s.stepId)") }
    if seen.count == base.steps.count {
        for (i, o) in ordered.enumerated() where o.0.fixedOrder && base.steps.firstIndex(where: { $0.stepId == o.0.stepId }) != i { v.append("V5:moved-fixed:\(o.0.stepId)") }
    } else {
        let a = base.steps.filter { $0.fixedOrder && seen.contains($0.stepId) }.map { $0.stepId }
        let b = ordered.filter { $0.0.fixedOrder }.map { $0.0.stepId }
        if a != b { v.append("V5:moved-fixed:relative-order") }
    }
    if ordered.count > 1 { for i in 1..<ordered.count {
        let a = ordered[i - 1].0, b = ordered[i].0
        if (PHASES.firstIndex(of: b.phase) ?? 0) < (PHASES.firstIndex(of: a.phase) ?? 0) { v.append("V5:phase-order:\(b.stepId)") }
        else if a.phase == b.phase && (PRIORITY[b.priority] ?? 2) < (PRIORITY[a.priority] ?? 2) { v.append("V5:priority-order:\(b.stepId)") }
    } }
    if !v.isEmpty { return reject(v) }
    return Validation(ok: true, plan: BasePlan(packId: base.packId, steps: ordered.map { (st, vid) in var c = st; c.variantId = vid; c.textKey = st.variantTextKeys[vid] ?? st.textKey; return c }), violations: [])
}

func buildPrompt(tokens: [String], base: BasePlan) -> String {
    let steps = base.steps.enumerated().map { (i, s) in
        "\(i + 1). stepId=\(s.stepId) phase=\(s.phase) priority=\(s.priority)\(s.mandatory ? " MANDATORY" : "")\(s.fixedOrder ? " FIXED" : "") variants=[\(s.eligibleVariantIds.joined(separator: ","))]"
    }.joined(separator: "\n")
    return ["You select among pre-approved emergency-plan variants. You never write instructions.",
            "User situation tokens: \(tokens.joined(separator: ", "))",
            "Steps (keep MANDATORY steps; keep FIXED steps at their position; keep phase order):", steps,
            "For each step you keep, choose one variantId from its list and one reasonCode from: \(REASON_CODES.joined(separator: ", ")).",
            "Reply with JSON only: {\"selections\":[{\"stepId\":\"...\",\"variantId\":\"...\",\"reasonCode\":\"...\"}]}"].joined(separator: "\n")
}
