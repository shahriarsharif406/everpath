# Everpath for iOS (native, SwiftUI)
STATUS: source written, NOT built, NOT run (no Mac or Xcode where it was authored). Treat as untested.
Same design as the web app: verified pack JSON -> rules engine -> optional AI choice -> validator V1-V8 -> otherwise the verified plan.
## Build (on a Mac with a recent Xcode)
1. From the repo root run `./scripts/sync-native.sh`.
2. `brew install xcodegen && cd ios && xcodegen` creates `Everpath.xcodeproj` (Firebase iOS SDK >= 12.13.0 via Swift Package Manager; hybrid works only with SPM).
3. Create a Firebase iOS app (bundle id `app.everpath.Everpath`), put `GoogleService-Info.plist` into `ios/Everpath/`. Enable AI Logic and App Check.
4. Fix any API name the compiler flags in `AiClient.swift` (written from the docs, unverified), run on an iPhone with Apple Intelligence enabled (the on-device model needs it; the iOS minimum is not stated in the docs, so check `deploymentTarget` in project.yml).
Unsupported devices get the verified plan, or the cloud model if you allow it.
