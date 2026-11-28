package app.everpath

import org.json.JSONArray
import org.json.JSONObject

// Port of src/core (rules engine, validator V1-V8, router R0-R12). Same JSON packs, same rules. NOT yet built or run: see ../README.md

val PHASES = listOf("T-48h", "T-24h", "T-6h", "now", "after")
val PRIORITY = mapOf("critical" to 0, "high" to 1, "normal" to 2)
val REASON_CODES = listOf("matches-mobility", "matches-sensory", "matches-device", "matches-home", "simplified", "default")

data class PlanStep(
    val stepId: String, val variantId: String, val textKey: String, val phase: String, val priority: String,
    val mandatory: Boolean, val fixedOrder: Boolean, val reviewStatus: String, val expiresOn: String,
    val eligibleVariantIds: List<String>, val variantTextKeys: Map<String, String>,
)
data class BasePlan(val packId: String, val steps: List<PlanStep>)

private fun JSONArray?.strings(): List<String>? = this?.let { a -> (0 until a.length()).map { a.getString(it) } }

fun buildBasePlan(tags: Set<String>, pack: JSONObject, minPhase: String? = null): BasePlan {
    val min = minPhase?.let { PHASES.indexOf(it) } ?: 0
    val steps = pack.getJSONArray("steps")
    val list = (0 until steps.length()).map { it to steps.getJSONObject(it) }.filter { (_, s) ->
        val need = s.optJSONArray("appliesIf").strings()
        (need == null || need.isEmpty() || need.any { it in tags }) && PHASES.indexOf(s.getString("phase")) >= min
    }.sortedWith(compareBy({ PHASES.indexOf(it.second.getString("phase")) }, { PRIORITY[it.second.getString("priority")] ?: 2 }, { it.first }))
    return BasePlan(pack.getString("id"), list.map { (_, s) ->
        val vs = s.getJSONArray("variants")
        val all = (0 until vs.length()).map { vs.getJSONObject(it) }
        val eligible = all.filter { v -> v.optJSONArray("appliesIf").strings()?.all { it in tags } ?: true }
        val chosen = eligible.lastOrNull() ?: all.first()
        PlanStep(
            s.getString("id"), chosen.getString("id"), chosen.getString("textKey"), s.getString("phase"), s.getString("priority"),
            s.getBoolean("mandatory"), s.getBoolean("fixedOrder"), s.getString("reviewStatus"), s.getString("expiresOn"),
            eligible.map { it.getString("id") }, eligible.associate { it.getString("id") to it.getString("textKey") },
        )
    })
}

fun planHealthy(plan: BasePlan, nowMs: Long): Boolean = plan.steps.all { s ->
    val end = java.time.LocalDate.parse(s.expiresOn.take(10)).plusDays(1).atStartOfDay(java.time.ZoneOffset.UTC).toInstant().toEpochMilli()
    s.reviewStatus == "approved" && nowMs <= end
}

data class Validation(val ok: Boolean, val plan: BasePlan, val violations: List<String>)

fun validateAiOutput(raw: String, base: BasePlan): Validation {
    fun reject(v: List<String>) = Validation(false, base, v)
    if (raw.length > 20_000) return reject(listOf("V8:too-large"))
    val sel = try { JSONObject(raw).getJSONArray("selections") } catch (e: Exception) { return reject(listOf("V1:bad-shape")) }
    if (sel.length() > 50) return reject(listOf("V8:too-many-selections"))
    val byId = base.steps.associateBy { it.stepId }
    val seen = HashSet<String>(); val ordered = ArrayList<Pair<PlanStep, String>>(); val v = ArrayList<String>()
    for (i in 0 until sel.length()) {
        val s = sel.optJSONObject(i)
        val sid = s?.optString("stepId"); val vid = s?.optString("variantId"); val rc = s?.optString("reasonCode")
        if (s == null || sid.isNullOrEmpty() || vid.isNullOrEmpty() || rc.isNullOrEmpty()) return reject(listOf("V1:bad-selection"))
        val step = byId[sid]
        if (step == null) { v.add("V2:unknown-step:$sid"); continue }
        if (!seen.add(sid)) { v.add("V6:duplicate:$sid"); continue }
        if (vid !in step.eligibleVariantIds) v.add("V3:ineligible-variant:$sid/$vid")
        if (rc !in REASON_CODES) v.add("V7:bad-reason:$rc")
        ordered.add(step to vid)
    }
    base.steps.filter { it.mandatory && it.stepId !in seen }.forEach { v.add("V4:dropped:${it.stepId}") }
    if (seen.size == base.steps.size) ordered.forEachIndexed { i, (st, _) -> if (st.fixedOrder && base.steps.indexOf(st) != i) v.add("V5:moved-fixed:${st.stepId}") }
    else if (base.steps.filter { it.fixedOrder && it.stepId in seen }.map { it.stepId } != ordered.filter { it.first.fixedOrder }.map { it.first.stepId }) v.add("V5:moved-fixed:relative-order")
    for (i in 1 until ordered.size) {
        val a = ordered[i - 1].first; val b = ordered[i].first
        if (PHASES.indexOf(b.phase) < PHASES.indexOf(a.phase)) v.add("V5:phase-order:${b.stepId}")
        else if (a.phase == b.phase && (PRIORITY[b.priority] ?: 2) < (PRIORITY[a.priority] ?: 2)) v.add("V5:priority-order:${b.stepId}")
    }
    if (v.isNotEmpty()) return reject(v)
    return Validation(true, BasePlan(base.packId, ordered.map { (st, vid) -> st.copy(variantId = vid, textKey = st.variantTextKeys[vid] ?: st.textKey) }), emptyList())
}

enum class Route { RULES_ONLY, PREFER_ON_DEVICE, ONLY_IN_CLOUD }
data class Decision(val route: Route, val ruleId: String, val reason: String)

/** Simplified router for the mobile build: on-device first (Gemini Nano), cloud only with consent, always a verified plan underneath. */
fun decideRoute(aiOn: Boolean, packHealthy: Boolean, batterySaver: Boolean, online: Boolean, cloudConsent: Boolean, failures: Int): Decision = when {
    !aiOn -> Decision(Route.RULES_ONLY, "R0", "AI is turned off. Showing verified plan only.")
    !packHealthy -> Decision(Route.RULES_ONLY, "R1", "Pack content needs review or has expired. AI disabled for safety.")
    batterySaver -> Decision(Route.RULES_ONLY, "R2", "Battery saver: skipping AI to save power.")
    failures >= 2 -> Decision(Route.RULES_ONLY, "R3", "AI output failed safety checks twice. Using verified plan.")
    !online && !cloudConsent -> Decision(Route.PREFER_ON_DEVICE, "R4", "Offline: on-device model only; nothing leaves this device.")
    cloudConsent -> Decision(Route.PREFER_ON_DEVICE, "R10", "On-device first; cloud fallback allowed by you.")
    else -> Decision(Route.PREFER_ON_DEVICE, "R10", "On-device first for privacy. No cloud.")
}
