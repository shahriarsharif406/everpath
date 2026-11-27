/** Opt-in analytics. Nothing is imported, initialised or sent until the user consents.
 *  Events carry no profile data: plan_built, route_taken{route}, validator_reject{codes}. */
export type AnalyticsLoader = () => Promise<{ log: (name: string, params?: Record<string, string | number>) => void; setEnabled: (on: boolean) => void } | null>;

export function createAnalytics(loader: AnalyticsLoader) {
  let client: Awaited<ReturnType<AnalyticsLoader>> = null;
  let consent = false;
  return {
    get consented() { return consent; },
    async setConsent(on: boolean) {
      consent = on;
      if (on && !client) client = await loader();
      client?.setEnabled(on);
    },
    track(name: "plan_built" | "route_taken" | "validator_reject", params?: Record<string, string | number>) {
      if (consent && client) client.log(name, params);
    },
  };
}

export const analytics = createAnalytics(async () => {
  const { getFirebaseApp, firebaseConfig } = await import("../ai/firebase");
  const app = getFirebaseApp();
  if (!app || !firebaseConfig.measurementId) return null;
  const mod = await import("firebase/analytics");
  if (!(await mod.isSupported())) return null;
  const a = mod.getAnalytics(app);
  return { log: (n, p) => mod.logEvent(a, n, p), setEnabled: (on) => mod.setAnalyticsCollectionEnabled(a, on) };
});
