# Hosting (Firebase Hosting, free tier) — your steps
Judges must be able to test free until Dec 10-16.
1. `npm i -g firebase-tools && firebase login`
2. In `.env` put the Firebase web config, `VITE_RECAPTCHA_SITE_KEY`, then `npm run build`.
3. `firebase deploy --only hosting,firestore:rules` (firebase.json is already set; SPA fallback and caching are configured).
4. In the Firebase console: AI Logic enabled; App Check (reCAPTCHA v3) registered for the hosting domain; add the hosting domain under Auth authorized domains.
5. Open the live link in Chrome: Settings -> AI connection test; send the link to the Nano-laptop person.
Quota guard: each browser session may make at most 12 cloud AI calls (src/core/quota.ts). After that, or on a 429, the app shows the verified plan with a notice. Change the number in one line if needed.
