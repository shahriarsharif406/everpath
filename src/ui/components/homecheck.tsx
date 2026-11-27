import { useState } from "preact/hooks";
import { aiEnabledUser, cloudQuota, nano, profile, routerConfig, saveAndPlan } from "../../services/state";
import { HOME_TAGS, buildHomePrompt, decideHomeRoute, homeJsonSchema, validateHomeCheck, type HomeTag } from "../../core/homecheck";
import { canUseCloud, isQuotaError, noteCloudCall } from "../../core/quota";
import { runStructured } from "../../ai/hybrid-client";
import { firebaseConfigured } from "../../ai/firebase";
import { downscalePhoto } from "../../services/photo";
import { tr } from "../i18n-hook";

const SHORT: Record<HomeTag, string> = { Home_NarrowDoor: "narrow", Home_EntryStep: "step", Home_ClutterPath: "clutter", Home_LooseRug: "rug", Home_HeavyHigh: "heavy", Home_GlassNearBed: "glass" };

export function HomeCheck() {
  const p = profile.value!;
  const [picked, setPicked] = useState<HomeTag[]>((p.homeCheck?.tags as HomeTag[]) ?? []);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<{ base64: string; mimeType: string } | null>(null);
  const [method, setMethod] = useState<"photo-on-device" | "photo-cloud" | "checklist">(p.homeCheck?.method ?? "checklist");
  const route = decideHomeRoute({ nano: nano.value, online: navigator.onLine, aiEnabledUser: aiEnabledUser.value, aiEnabledRemote: firebaseConfigured && routerConfig.value.config.ai_enabled, batterySaver: p.prefs.batterySaver });

  const run = async (img: { base64: string; mimeType: string }, mode: "ON_DEVICE" | "IN_CLOUD") => {
    setBusy(true); setMsg(tr("hc.reading"));
    try {
      const r = await runStructured({ mode, prompt: buildHomePrompt(), image: img, schema: homeJsonSchema, cloudModel: routerConfig.value.config.cloud_model, timeoutMs: 30_000 });
      if (r.inferenceSource === "IN_CLOUD") noteCloudCall(cloudQuota);
      const v = validateHomeCheck(r.json);
      if (!v.ok) setMsg(tr("hc.rejected"));
      else if (!v.photoClear) setMsg(tr("hc.unclear"));
      else { setPicked([...new Set([...picked, ...v.tags])]); setMethod(r.inferenceSource === "ON_DEVICE" ? "photo-on-device" : "photo-cloud"); setMsg(tr(v.tags.length ? "hc.found" : "hc.none", { n: v.tags.length })); }
    } catch (e) { setMsg(isQuotaError(e) ? tr("hc.quota") : tr("hc.error")); }
    finally { setBusy(false); setPending(null); }
  };

  const onFile = async (e: Event) => {
    const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return;
    try {
      const img = await downscalePhoto(f);
      if (route.route === "ON_DEVICE") await run(img, "ON_DEVICE");
      else if (route.route === "CLOUD_NEEDS_CONSENT") { if (canUseCloud(cloudQuota)) { setPending(img); setMsg(route.reason); } else setMsg(tr("hc.quota")); }
      else setMsg(route.reason);
    } catch { setMsg(tr("hc.error")); }
    (e.target as HTMLInputElement).value = "";
  };
  const toggle = (t: HomeTag) => setPicked(picked.includes(t) ? picked.filter((x) => x !== t) : [...picked, t]);
  const save = () => { void saveAndPlan({ ...p, homeCheck: { tags: picked, checkedAt: new Date().toISOString(), method } }); setMsg(tr("hc.saved")); };

  return (
    <div class="card stack" aria-labelledby="hc-h">
      <h2 id="hc-h">{tr("hc.title")}</h2>
      <p class="hint">{tr("hc.hint")}</p>
      <p class="hint" role="note">{route.route === "ON_DEVICE" ? tr("hc.route.device") : route.route === "CLOUD_NEEDS_CONSENT" ? tr("hc.route.cloud") : tr("hc.route.manual")}</p>
      {route.route !== "MANUAL" && <label class="opt">{tr("hc.photo")}<input type="file" accept="image/*" capture="environment" disabled={busy} onChange={onFile} style="position:absolute;opacity:0;width:1px;height:1px" /></label>}
      {pending && <div class="stack" role="alertdialog" aria-label={tr("hc.consent")}>
        <p>{tr("hc.consent")}</p>
        <div class="chips"><button class="opt on" onClick={() => void run(pending, "IN_CLOUD")}>{tr("hc.send")}</button><button class="opt" onClick={() => { setPending(null); setMsg(""); }}>{tr("hc.cancel")}</button></div>
      </div>}
      <fieldset><legend>{tr("hc.confirm")}</legend>
        {HOME_TAGS.map((t) => <label class="check" key={t}><input type="checkbox" checked={picked.includes(t)} onChange={() => toggle(t)} />{tr(`hc.tag.${SHORT[t]}`)}</label>)}
      </fieldset>
      <div class="chips"><button class="opt on" onClick={save} disabled={busy}>{tr("hc.save")}</button></div>
      <p class="hint" aria-live="polite">{msg}</p>
    </div>
  );
}
