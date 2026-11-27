import { signal, computed } from "@preact/signals";
import { defaultProfile } from "../core/profile";
import { runPlan, type AiRunner, type EnvState, type PlanResult } from "../core/orchestrator";
import type { AlertSignal, Checklist, HazardPack, HazardType, NanoStatus, Phase, PrivacyLedgerEntry, UserProfile } from "../types";
import { makeAiRunner } from "../ai/hybrid-client";
import { downloadNano, getNanoStatus } from "../ai/model-status";
import { firebaseConfigured, initAppCheck, loadRouterConfig, localRouterConfig } from "../ai/firebase";
import type { RouterConfig } from "../core/router";
import { defaultHazard, getPack, hazardsForRegion } from "../packs";
import { readEnv } from "./env";
import { appendLedger, eraseLocal, loadChecklist, loadFailures, loadLedger, loadProfile, loadSosPublic, saveChecklist, saveFailures, saveProfile, saveSosPublic } from "./storage";
import { initVault, vaultStatus } from "./vault";
import { sosCard } from "../core/sos";
import { analytics } from "./analytics";
import { deleteAllShares, signOutFirebase } from "./share";

import { canUseCloud, makeQuota, noteCloudCall, isQuotaError } from "../core/quota";
export const cloudQuota = makeQuota();
export const quotaNotice = signal<string | null>(null);

export type ScreenId = "home" | "plan" | "me" | "how" | "settings" | "sos" | "share";

export const profile = signal<UserProfile | null>(null);
export const plan = signal<PlanResult | null>(null);
export const ledger = signal<PrivacyLedgerEntry[]>([]);
export const nano = signal<NanoStatus>("unsupported");
export const nanoProgress = signal<number | null>(null);
export const aiEnabledUser = signal(true);
export const busy = signal(false);
export const routerConfig = signal<{ config: RouterConfig; source: "remote-config" | "local-default" }>({ config: localRouterConfig, source: "local-default" });
export const screen = signal<ScreenId>("home");
export const shareId = signal<string | null>(null);
export const activeHazard = signal<HazardType | null>(null);
export const checklist = signal<Checklist>({});
export const phaseFilter = signal<Phase | "all">("all");
export const alertSignal = signal<AlertSignal | null>(null);
export const batterySaverActive = signal(false);

export interface TestOverrides { on: boolean; online?: boolean; nano?: NanoStatus; batteryLevel?: number; rttMs?: number; mockAi: boolean; injectUnsafe: boolean }
export const testMode = signal<TestOverrides>({ on: false, mockAi: false, injectUnsafe: false });

export const hazard = computed<HazardType>(() => activeHazard.value ?? defaultHazard(profile.value?.region ?? "BD"));
export const currentPack = (): HazardPack => getPack(hazard.value);
export const availableHazards = computed(() => hazardsForRegion(profile.value?.region ?? "BD"));

export async function boot() {
  initAppCheck();
  await initVault();
  if (vaultStatus.value === "unlocked") await loadAll();
  nano.value = await getNanoStatus();
  routerConfig.value = await loadRouterConfig();
  if (profile.value) await refreshPlan();
}

/** Called after the vault opens (at boot or after PIN unlock). */
export async function loadAll() {
  const [p, l, c] = await Promise.all([loadProfile(), loadLedger(), loadChecklist()]);
  profile.value = p ?? null; ledger.value = l; checklist.value = c;
  if (p) { analytics.setConsent(p.consent.analytics ?? false); }
}
export async function afterUnlock() { await loadAll(); if (profile.value) await refreshPlan(); }

export async function saveAndPlan(p: UserProfile) {
  const next = { ...p, updatedAt: new Date().toISOString() };
  profile.value = next;
  await saveProfile(next);
  await syncSosPublic();
  await refreshPlan();
}
export async function saveProfileOnly(p: UserProfile) {
  const next = { ...p, updatedAt: new Date().toISOString() };
  profile.value = next; await saveProfile(next); await syncSosPublic();
}
export const newProfile = (): UserProfile => defaultProfile(crypto.randomUUID(), new Date().toISOString());

export async function syncSosPublic() {
  const p = profile.value; if (!p) return;
  await saveSosPublic(p.prefs.sosWhileLocked ? sosCard(p) : null);
}

export async function toggleStep(stepId: string, done: boolean) {
  const key = `${hazard.value}:${stepId}`;
  checklist.value = { ...checklist.value, [key]: done };
  await saveChecklist(checklist.value);
}

export function setHazard(h: HazardType) { activeHazard.value = h; void refreshPlan(); }

function mockRunner(unsafe: boolean): AiRunner {
  return async (_route, _prompt, _schema) => {
    const base = plan.value?.base;
    const sel = unsafe ? [{ stepId: "does-not-exist", variantId: "x", reasonCode: "default" }]
      : (base?.steps ?? []).map((s) => ({ stepId: s.stepId, variantId: s.variantId, reasonCode: "default" }));
    return { json: JSON.stringify({ selections: sel }), inferenceSource: "ON_DEVICE", latencyMs: 1 };
  };
}

export async function refreshPlan() {
  const p = profile.value;
  if (!p) return;
  busy.value = true;
  try {
    const failures = await loadFailures();
    const { config, source } = routerConfig.value;
    const t = testMode.value;
    const real = await readEnv({ nano: nano.value, aiEnabledUser: aiEnabledUser.value, aiEnabledRemote: config.ai_enabled && firebaseConfigured, validationFailures: failures, configSource: source, batterySaver: p.prefs.batterySaver });
    const env: EnvState = !t.on ? real : {
      ...real, online: t.online ?? real.online, nano: t.nano ?? real.nano, rttMs: t.rttMs ?? real.rttMs,
      battery: t.batteryLevel !== undefined ? { level: t.batteryLevel, charging: false } : real.battery,
      aiEnabledRemote: t.mockAi ? true : real.aiEnabledRemote,
    };
    const mock = t.on && (t.mockAi || t.injectUnsafe);
    const base0 = makeAiRunner(() => config.cloud_model);
    const guarded: AiRunner = async (route, prompt, schema, timeoutMs) => {
      const cloudy = route === "PREFER_IN_CLOUD" || route === "ONLY_IN_CLOUD";
      if (cloudy && !canUseCloud(cloudQuota)) { quotaNotice.value = "quota"; throw new Error("quota: session cloud limit reached"); }
      try { const r = await base0(route, prompt, schema, timeoutMs); if (r.inferenceSource === "IN_CLOUD") noteCloudCall(cloudQuota); return r; }
      catch (e) { if (isQuotaError(e)) quotaNotice.value = "quota"; throw e; }
    };
    const aiRun = mock ? mockRunner(t.injectUnsafe) : guarded;
    // base plan is needed by the mock, so seed it with a quick rules-only pass
    if (mock && !plan.value) plan.value = await runPlan({ profile: p, pack: currentPack(), signal: alertSignal.value, env: { ...env, aiEnabledUser: false }, config, aiRun });
    const res = await runPlan({ profile: p, pack: currentPack(), signal: alertSignal.value, env, config, aiRun });
    if (t.on) res.ledger = { ...res.ledger, test: true };
    if (t.on && mock) res.notice = res.notice ?? undefined;
    plan.value = res;
    batterySaverActive.value = p.prefs.batterySaver || res.decision.ruleId === "R2";
    await saveFailures(res.ledger.outcome === "ai-rejected" ? failures + 1 : res.ledger.outcome === "ai-accepted" ? 0 : failures);
    await appendLedger(res.ledger);
    ledger.value = await loadLedger();
    analytics.track("plan_built");
    analytics.track("route_taken", { route: res.decision.route });
    if (res.ledger.outcome === "ai-rejected") analytics.track("validator_reject", { codes: (res.ledger.violations ?? []).map((v) => v.split(":")[0]).join(",") });
  } finally { busy.value = false; }
}

export function setTestSignal(phase: Phase | null) {
  alertSignal.value = phase ? {
    id: `test-${phase}`, source: "TEST", hazard: hazard.value, region: profile.value?.region ?? "BD", phase, severity: "warning", label: "TEST, not a real warning",
    issuedAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 6 * 3_600_000).toISOString(),
  } : null;
  phaseFilter.value = phase ?? "all";
  void refreshPlan();
}

export async function installNano() {
  nanoProgress.value = 0;
  nano.value = await downloadNano((r) => (nanoProgress.value = r));
  nanoProgress.value = null;
  await refreshPlan();
}

export async function wipe() {
  try { await deleteAllShares(); } catch { /* offline or not configured */ }
  await signOutFirebase();
  await eraseLocal();
  await initVault();
  profile.value = null; plan.value = null; ledger.value = []; checklist.value = {}; alertSignal.value = null; activeHazard.value = null;
  screen.value = "home";
}
export { loadSosPublic };
