package app.everpath

import com.google.firebase.Firebase
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.GenerativeBackend
import com.google.firebase.ai.type.PublicPreviewAPI
import com.google.firebase.ai.ondevice.OnDeviceConfig   // CHECK imports against the Firebase AI Logic Android reference before compiling
import com.google.firebase.ai.ondevice.InferenceMode

/** Hybrid call: Gemini Nano on a supported phone, cloud only if the app allows it. Returns raw JSON text; Core.validateAiOutput decides if it is used. */
@OptIn(PublicPreviewAPI::class)
suspend fun runHybrid(prompt: String, cloudModelName: String, allowCloud: Boolean): String? {
    val mode = if (allowCloud) InferenceMode.PREFER_ON_DEVICE else InferenceMode.ONLY_ON_DEVICE
    val model = Firebase.ai(backend = GenerativeBackend.googleAI())
        .generativeModel(modelName = cloudModelName, onDeviceConfig = OnDeviceConfig(mode = mode))
    return model.generateContent(prompt).text
}

fun buildPrompt(tokens: List<String>, base: BasePlan): String {
    val steps = base.steps.mapIndexed { i, s ->
        "${i + 1}. stepId=${s.stepId} phase=${s.phase} priority=${s.priority}${if (s.mandatory) " MANDATORY" else ""}${if (s.fixedOrder) " FIXED" else ""} variants=[${s.eligibleVariantIds.joinToString(",")}]"
    }.joinToString("\n")
    return listOf(
        "You select among pre-approved emergency-plan variants. You never write instructions.",
        "User situation tokens: ${tokens.joinToString(", ")}",
        "Steps (keep MANDATORY steps; keep FIXED steps at their position; keep phase order):", steps,
        "For each step you keep, choose one variantId from its list and one reasonCode from: ${REASON_CODES.joinToString(", ")}.",
        "Reply with JSON only: {\"selections\":[{\"stepId\":\"...\",\"variantId\":\"...\",\"reasonCode\":\"...\"}]}",
    ).joinToString("\n")
}
