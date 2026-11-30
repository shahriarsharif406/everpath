import { initializeApp, type FirebaseApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaEnterpriseProvider, type AppCheck } from "firebase/app-check";
import { getAuth, signInAnonymously } from "firebase/auth";
import { fetchAndActivate, getRemoteConfig, getValue } from "firebase/remote-config";
import type { RouterConfig } from "../core/router";
import defaults from "../../config/router.defaults.json";

const env = import.meta.env;

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: env.VITE_FIREBASE_APP_ID as string | undefined,
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID as string | undefined,
};

/** True only when a real Firebase project is configured. Without it the app runs rules-only. */
export const firebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId);

let app: FirebaseApp | null = null;
let appCheck: AppCheck | null = null;

export function getFirebaseApp(): FirebaseApp | null {
  if (!firebaseConfigured) return null;
  if (!app) app = initializeApp(firebaseConfig);
  return app;
}

/** App Check is required by AI Logic. The debug token is read from the environment and never committed. */
export function initAppCheck(): AppCheck | null {
  const a = getFirebaseApp();
  if (!a) return null;
  if (appCheck) return appCheck;
  if (import.meta.env.DEV && env.VITE_APPCHECK_DEBUG) {
    // Value "true" makes the SDK print a fresh token to register in the console; any other value is used as the token.
    (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: string | boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN =
      env.VITE_APPCHECK_DEBUG === "true" ? true : (env.VITE_APPCHECK_DEBUG as string);
  }
  const key = env.VITE_RECAPTCHA_SITE_KEY as string | undefined;
  if (!key) return null;
  appCheck = initializeAppCheck(a, { provider: new ReCaptchaEnterpriseProvider(key), isTokenAutoRefreshEnabled: true });
  return appCheck;
}

export async function ensureSignedIn(): Promise<void> {
  const a = getFirebaseApp();
  if (!a) return;
  const auth = getAuth(a);
  if (!auth.currentUser) await signInAnonymously(auth);
}

export const localRouterConfig = defaults as RouterConfig;

/** Remote Config with a hard fallback to the bundled defaults. */
export async function loadRouterConfig(): Promise<{ config: RouterConfig; source: "remote-config" | "local-default" }> {
  const a = getFirebaseApp();
  if (!a) return { config: localRouterConfig, source: "local-default" };
  try {
    const rc = getRemoteConfig(a);
    rc.settings.minimumFetchIntervalMillis = 3_600_000;
    rc.defaultConfig = { router_config: JSON.stringify(localRouterConfig) };
    await Promise.race([fetchAndActivate(rc), new Promise((_, rej) => setTimeout(() => rej(new Error("rc-timeout")), 3000))]);
    const parsed = JSON.parse(getValue(rc, "router_config").asString()) as Partial<RouterConfig>;
    return { config: { ...localRouterConfig, ...parsed }, source: "remote-config" };
  } catch {
    return { config: localRouterConfig, source: "local-default" };
  }
}
