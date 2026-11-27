import { useState } from "preact/hooks";
import { aiEnabledUser, installNano, nano, nanoProgress, profile, refreshPlan, saveAndPlan, saveProfileOnly, wipe, ledger, checklist, testMode, setTestSignal, alertSignal } from "../../services/state";
import { analytics } from "../../services/analytics";
import { buildExport } from "../../core/export";
import { validPin } from "../../core/lock";
import { disablePin, enablePin, lockNow, pinEnabled } from "../../services/vault";
import { tr } from "../i18n-hook";
import { ShareManager } from "./share";
import type { Phase, Route } from "../../types";
import { makeAiRunner } from "../../ai/hybrid-client";
import { firebaseConfigured } from "../../ai/firebase";
import { routerConfig } from "../../services/state";

function PinBox() {
  const [a, setA] = useState(""), [b, setB] = useState(""), [msg, setMsg] = useState("");
  const p = profile.value!;
  if (pinEnabled.value) return (
    <div class="stack">
      <div class="row tight"><button class="btn ghost" onClick={lockNow}>{tr("lock.now")}</button></div>
      <label>{tr("lock.pin")}<input type="password" inputMode="numeric" value={a} maxLength={6} onInput={(e) => setA((e.target as HTMLInputElement).value.replace(/\D/g, ""))} /></label>
      <button class="opt" onClick={async () => { setMsg((await disablePin(a)) ? "" : tr("lock.wrong")); setA(""); }}>{tr("lock.disable")}</button>
      <label class="check"><input type="checkbox" checked={!!p.prefs.sosWhileLocked} onChange={(e) => void saveProfileOnly({ ...p, prefs: { ...p.prefs, sosWhileLocked: (e.target as HTMLInputElement).checked } })} />{tr("lock.sosPublic")}</label>
      <p class="hint" role="status">{msg}</p>
    </div>
  );
  return (
    <div class="stack">
      <h3>{tr("lock.enable")}</h3><p class="hint">{tr("lock.warn")}</p>
      <label>{tr("lock.pin")}<input type="password" inputMode="numeric" value={a} maxLength={6} onInput={(e) => setA((e.target as HTMLInputElement).value.replace(/\D/g, ""))} /></label>
      <label>{tr("lock.confirm")}<input type="password" inputMode="numeric" value={b} maxLength={6} onInput={(e) => setB((e.target as HTMLInputElement).value.replace(/\D/g, ""))} /></label>
      <button class="btn" onClick={async () => { if (!validPin(a)) return setMsg(tr("lock.bad")); if (a !== b) return setMsg(tr("lock.nomatch")); await enablePin(a); setA(""); setB(""); setMsg(""); }}>{tr("lock.set")}</button>
      <p class="hint" role="status">{msg}</p>
    </div>
  );
}

function ConnectionTest() {
  const [out, setOut] = useState("");
  const run = async (route: Exclude<Route, "RULES_ONLY">) => {
    setOut("…");
    try {
      const r = await makeAiRunner(() => routerConfig.value.config.cloud_model)(route, 'Reply with JSON {"ok":true}', {} as never, 20000);
      setOut(`${route}: ${r.inferenceSource} · ${r.latencyMs} ms · ${r.json.slice(0, 120)}`);
    } catch (e) { setOut(`${route}: ${e instanceof Error ? e.message : String(e)}`); }
  };
  return (
    <div class="card stack">
      <h2>{tr("conn.title")}</h2><p class="hint">{firebaseConfigured ? tr("conn.hint") : tr("share.notconfigured")}</p>
      <div class="chips">{(["ONLY_IN_CLOUD", "ONLY_ON_DEVICE", "PREFER_ON_DEVICE"] as const).map((r) => <button class="opt" disabled={!firebaseConfigured} onClick={() => void run(r)}>{r}</button>)}</div>
      <pre class="hint" role="status" aria-live="polite">{out}</pre>
    </div>
  );
}

function TestPanel() {
  const t = testMode.value;
  const set = (patch: Partial<typeof t>) => { testMode.value = { ...t, ...patch }; void refreshPlan(); };
  const chk = (label: string, on: boolean, patch: Partial<typeof t>) => <label class="check"><input type="checkbox" checked={on} disabled={!t.on} onChange={() => set(patch)} />{label}</label>;
  return (
    <div class="card stack" aria-labelledby="test-h">
      <h2 id="test-h">{tr("test.title")}</h2><p class="hint">{tr("test.hint")}</p>
      <label class="check"><input type="checkbox" checked={t.on} onChange={(e) => { const on = (e.target as HTMLInputElement).checked; testMode.value = on ? { ...t, on } : { on: false, mockAi: false, injectUnsafe: false }; if (!on) setTestSignal(null); else void refreshPlan(); }} />{tr("test.on")}</label>
      {chk(tr("test.offline"), t.online === false, { online: t.online === false ? undefined : false })}
      {chk(tr("test.nano"), t.nano === "available", { nano: t.nano === "available" ? undefined : "available" })}
      {chk(tr("test.battery"), t.batteryLevel === 0.1, { batteryLevel: t.batteryLevel === 0.1 ? undefined : 0.1 })}
      {chk(tr("test.mock"), t.mockAi, { mockAi: !t.mockAi })}
      {chk(tr("test.unsafe"), t.injectUnsafe, { injectUnsafe: !t.injectUnsafe })}
      <div class="chips">{(["T-48h", "T-24h", "T-6h", "now", "after"] as Phase[]).map((ph) => <button class="opt" disabled={!t.on} onClick={() => setTestSignal(ph)}>{tr("test.signal")}: {tr(`phase.${ph}`)}</button>)}
        {alertSignal.value && <button class="opt" onClick={() => setTestSignal(null)}>{tr("test.clear")}</button>}</div>
    </div>
  );
}

export function Settings() {
  const p = profile.value!;
  const [json, setJson] = useState("");
  const setPrefs = (patch: Partial<typeof p.prefs>) => void saveAndPlan({ ...p, prefs: { ...p.prefs, ...patch } });
  const doExport = () => {
    const text = JSON.stringify(buildExport(p, ledger.value, checklist.value, new Date()), null, 2);
    try {
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "application/json" })); a.download = "everpath-export.json"; a.click();
    } catch { /* sandboxed: fall through to copy box */ }
    setJson(text);
  };
  return (
    <section aria-labelledby="set-h" class="stack">
      <div class="glass heroText"><h1 id="set-h" tabIndex={-1} class="display">{tr("set.title")}</h1></div>
      <div class="card stack">
        <fieldset><legend>{tr("set.text")}</legend>
          <div class="chips">{([1, 1.25, 1.5, 2] as const).map((s) => <button class={p.prefs.textScale === s ? "opt on" : "opt"} aria-pressed={p.prefs.textScale === s} onClick={() => setPrefs({ textScale: s })}>{s * 100}%</button>)}</div>
        </fieldset>
        <label class="check"><input type="checkbox" checked={p.prefs.highContrast} onChange={(e) => setPrefs({ highContrast: (e.target as HTMLInputElement).checked })} />{tr("set.contrast")}</label>
        <label class="check"><input type="checkbox" checked={p.prefs.simpleLanguage} onChange={(e) => setPrefs({ simpleLanguage: (e.target as HTMLInputElement).checked })} />{tr("set.simple")}</label>
        <label class="check"><input type="checkbox" checked={p.prefs.reducedMotion} onChange={(e) => setPrefs({ reducedMotion: (e.target as HTMLInputElement).checked })} />{tr("set.motion")}</label>
        <label class="check"><input type="checkbox" checked={p.prefs.batterySaver} onChange={(e) => setPrefs({ batterySaver: (e.target as HTMLInputElement).checked })} />🔋 Battery saver</label>
        <fieldset><legend>{tr("onb.language")}</legend>
          <div class="chips">{(["en", "bn"] as const).map((l) => <button class={p.language === l ? "opt on" : "opt"} aria-pressed={p.language === l} onClick={() => void saveAndPlan({ ...p, language: l })}>{l === "en" ? "English" : "বাংলা"}</button>)}</div>
        </fieldset>
      </div>
      <div class="card stack">
        <label class="check"><input type="checkbox" checked={aiEnabledUser.value} onChange={(e) => { aiEnabledUser.value = (e.target as HTMLInputElement).checked; void refreshPlan(); }} />{tr("set.ai")}</label>
        <label class="check"><input type="checkbox" checked={p.consent.cloudAi} onChange={(e) => void saveAndPlan({ ...p, consent: { ...p.consent, cloudAi: (e.target as HTMLInputElement).checked, decidedAt: new Date().toISOString() } })} />{tr("set.cloud")}</label>
        <div>
          <strong>{tr("set.nano")}:</strong> <code>{nano.value}</code>
          {nano.value === "unsupported" && <p class="hint">{tr("set.nano.unsupported")}</p>}
          {(nano.value === "downloadable" || nano.value === "downloading") && <button class="btn" onClick={() => void installNano()}>{nanoProgress.value !== null ? `${Math.round(nanoProgress.value * 100)}%` : tr("set.nano.get")}</button>}
        </div>
        <label class="check"><input type="checkbox" checked={p.consent.analytics} onChange={(e) => { const on = (e.target as HTMLInputElement).checked; void analytics.setConsent(on); void saveProfileOnly({ ...p, consent: { ...p.consent, analytics: on, decidedAt: new Date().toISOString() } }); }} />{tr("data.analytics")}</label>
        <p class="hint">{tr("data.analytics.hint")}</p>
      </div>
      <div class="card stack"><PinBox /></div>
      <ShareManager />
      <ConnectionTest />
      <TestPanel />
      <div class="card stack">
        <button class="btn ghost" onClick={doExport}>{tr("data.export")}</button>
        {json && <><textarea readOnly rows={6} value={json} aria-label="JSON" /><button class="opt" onClick={() => void navigator.clipboard?.writeText(json).catch(() => {})}>{tr("data.copy")}</button></>}
      </div>
      <button class="btn danger" onClick={() => { if (confirm(tr("set.erase.confirm"))) void wipe(); }}>{tr("data.erase.all")}</button>
    </section>
  );
}
