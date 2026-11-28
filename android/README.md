# Everpath for Android (native, Kotlin + Jetpack Compose)
STATUS: source written, NOT built, NOT run (the authoring sandbox cannot reach Google Maven or Gradle). Treat every line as untested until you have built it.
Same safety design as the web app: verified pack JSON -> rules engine -> optional AI choice among pre-approved variants -> validator V1-V8 -> otherwise the verified plan.
## Build
1. `./scripts/sync-native.sh` (from the repo root) copies packs and texts into `app/src/main/assets`.
2. Create a Firebase Android app (package `app.everpath`), download `google-services.json` into `android/app/`. Enable AI Logic, add App Check (Debug provider for testing).
3. Open `android/` in Android Studio, let Gradle sync, fix any import the compiler flags (the Firebase imports in `AiClient.kt` are from docs and unverified), run on a device.
## On-device AI needs
A phone that supports Gemini Nano through ML Kit / AICore (recent Pixel or other supported flagship; minSdk 26). Unsupported phones automatically get the verified plan. Record the demo on a supported phone and show the screen while airplane mode is on.
