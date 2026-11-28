import { useState } from "preact/hooks";
import { aiEnabledUser, alertSignal, availableHazards, cloudQuota, hazard, nano, profile, refreshPlan, routerConfig, setHazard } from "../../services/state";
import { alertJsonSchema, buildAlertPrompt, decideAlertRoute, redactForCloud, ruleReadAlert, suggestFromReading, validateAlertReading, MAX_ALERT_CHARS, type AlertReading, type AlertSuggestion } from "../../core/alertreader";
import { canUseCloud, isQuotaError, noteCloudCall } from "../../core/quota";
import { runStructured } from "../../ai/hybrid-client";
import { firebaseConfigured } from "../../ai/firebase";
import { tr } from "../i18n-hook";
import type { HazardType } from "../../types";

export function AlertReader() {
  const p = profile.value!;
  const [text, setText] = useState("");
  const [sug, setSug] = useState<AlertSuggestion | null>(null);
  const [pickH, setPickH] = useState<HazardType | "">("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const read = async () => {
    const clean = text.trim().slice(0, MAX_ALERT_CHARS); if (!clean) return;
    setBusy(true); setMsg(""); setSug(null);
    const rule = ruleReadAlert(clean);
    const route = decideAlertRoute({ nano: nano.value, online: navigator.onLine, aiEnabledUser: aiEnabledUser.value, aiEnabledRemote: firebaseConfigured && routerConfig.value.config.ai_enabled, cloudConsent: p.consent.cloudAi });
    let model: AlertReading | null = null;
    try {
      if (route.route !== "RULES_ONLY" && (route.route === "ON_DEVICE" || canUseCloud(cloudQuota))) {
        const r = await runStructured({ mode: route.route, prompt: buildAlertPrompt(route.route === "IN_CLOUD" ? redactForCloud(clean) : clean), schema: alertJsonSchema, cloudModel: routerConfig.value.config.cloud_model, timeoutMs: 20_000 });
        if (r.inferenceSource === "IN_CLOUD") noteCloudCall(cloudQuota);
        const v = validateAlertReading(r.json); if (v.ok) model = v.reading;
      }
      setMsg(route.reason);
    } catch (e) { setMsg(isQuotaError(e) ? tr("ar.quota") : tr("ar.fallback")); }
    const s = suggestFromReading(model, rule, alertSignal.value?.phase ?? null, availableHazards.value);
    setSug(s); setPickH(s.hazard ?? ""); setBusy(false);
  };

  const apply = () => {
    if (!sug) return;
    const hz = (sug.hazard ?? pickH) as HazardType | ""; if (!hz || !sug.phase) return;
    if (hz !== hazard.value) setHazard(hz);
    alertSignal.value = { id: `reader-${Date.now()}`, source: "READER", hazard: hz, region: p.region, phase: sug.phase, severity: sug.severity, issuedAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 12 * 3_600_000).toISOString(), label: "From a warning you pasted. Confirmed by you." };
    void refreshPlan(); setSug(null); setText(""); setMsg(tr("ar.applied"));
  };

  return (
    <details class="card stack noprint" open={!!sug || !!msg}>
      <summary><h2 id="ar-h" style="display:inline">{tr("ar.title")}</h2></summary>
      <p class="hint">{tr("ar.hint")}</p>
      <label>{tr("ar.paste")}<textarea rows={3} maxLength={MAX_ALERT_CHARS} value={text} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} /></label>
      <div class="chips"><button class="opt on" disabled={busy || !text.trim()} onClick={() => void read()}>{tr("ar.read")}</button></div>
      {sug && <div class="stack" role="group" aria-label={tr("ar.result")}>
        {sug.disagreement && <p role="alert">{tr("ar.disagree")}</p>}
        {!sug.hazard && <label>{tr("ar.pickhazard")}<select value={pickH} onChange={(e) => setPickH((e.target as HTMLSelectElement).value as HazardType)}><option value="">–</option>{availableHazards.value.map((h) => <option value={h}>{tr(`ar.h.${h}`)}</option>)}</select></label>}
        <p>{sug.phase ? tr("ar.phase", { phase: tr(`phase.${sug.phase}`) }) : tr("ar.nophase")}</p>
        {sug.wouldLowerStage && <p role="alert">{tr("ar.lower")}</p>}
        <div class="chips"><button class="opt on" disabled={!sug.phase || !(sug.hazard ?? pickH)} onClick={apply}>{tr("ar.apply")}</button><button class="opt" onClick={() => setSug(null)}>{tr("ar.cancel")}</button></div>
      </div>}
      <p class="hint" aria-live="polite">{msg}</p>
    </details>
  );
}
