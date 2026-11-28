package app.everpath

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch
import org.json.JSONObject

class MainActivity : ComponentActivity() {
    private fun asset(name: String) = assets.open(name).bufferedReader().use { it.readText() }
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { MaterialTheme { Surface(Modifier.fillMaxSize()) { PlanScreen() } } }
    }

    @Composable fun PlanScreen() {
        var hazard by remember { mutableStateOf("flood") }
        var tags by remember { mutableStateOf(setOf("Floor_2plus", "Lift_No", "Alone_Yes", "Region_BD", "Mobility_WheelchairManual")) } // demo profile; onboarding UI is next
        val pack = remember(hazard) { JSONObject(asset("packs/$hazard.v1.json")) }
        val text = remember(hazard) { JSONObject(asset("packs/$hazard.en.json")) }
        val base = remember(hazard, tags) { buildBasePlan(tags, pack) }
        var plan by remember(base) { mutableStateOf(base) }
        var note by remember(base) { mutableStateOf("Verified plan (works offline, no AI).") }
        val scope = rememberCoroutineScope()
        Column(Modifier.padding(16.dp)) {
            Text("Everpath", style = MaterialTheme.typography.headlineMedium)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("flood", "cyclone", "winter-power", "heatwave").forEach { h -> FilterChip(selected = hazard == h, onClick = { hazard = h }, label = { Text(h) }) }
            }
            Button(onClick = {
                scope.launch {
                    val d = decideRoute(true, planHealthy(base, System.currentTimeMillis()), false, true, false, 0)
                    if (d.route == Route.RULES_ONLY) { note = d.reason; return@launch }
                    runCatching { runHybrid(buildPrompt(tags.toList(), base), "gemini-3.5-flash-lite", false) }
                        .onSuccess { raw -> val v = validateAiOutput(raw ?: "", base); plan = v.plan; note = if (v.ok) "AI-refined on this device. ${d.reason}" else "AI output rejected: ${v.violations.joinToString()}. Verified plan shown." }
                        .onFailure { note = "AI unavailable on this phone. Verified plan shown." }
                }
            }) { Text("Refine with on-device AI") }
            Text(note)
            LazyColumn { items(plan.steps) { s -> Card(Modifier.fillMaxWidth().padding(vertical = 4.dp)) { Text("${s.phase} · ${text.optString(s.textKey, s.textKey)}", Modifier.padding(12.dp)) } } }
        }
    }
}
