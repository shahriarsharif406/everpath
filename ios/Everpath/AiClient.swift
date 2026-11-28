import FirebaseAILogic

/// Hybrid call: Apple's on-device model first (needs Apple Intelligence), Gemini cloud only if allowed. Returns raw JSON text for Core.validateAiOutput.
/// The API names below come from the Firebase AI Logic hybrid iOS docs and are UNVERIFIED until built on a Mac.
func runHybrid(prompt: String, cloudModelName: String, allowCloud: Bool) async throws -> String {
    let ai = FirebaseAI.firebaseAI(backend: .googleAI())
    let cloud = ai.geminiModel(name: cloudModelName)
    let system = FirebaseAI.SystemLanguageModel.default
    let hybrid = allowCloud ? HybridModel(primary: system, secondary: cloud) : HybridModel(primary: system, secondary: nil)  // CHECK: the docs show both args; nil secondary may not compile
    let session = ai.generativeModelSession(model: hybrid)   // new session per request: single turn
    let response = try await session.respond(to: prompt)
    return response.content
}
