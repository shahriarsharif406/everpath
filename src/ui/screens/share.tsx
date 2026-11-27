import { useEffect, useState } from "preact/hooks";
import { buildSharePayload, SHARE_FIELDS, type ShareField, type SharePayload } from "../../core/share";
import { firebaseConfigured } from "../../ai/firebase";
import { createShare, isGoogleLinked, linkGoogle, readShare, revokeShare, ShareError } from "../../services/share";
import { loadShares } from "../../services/storage";
import { profile, shareId } from "../../services/state";
import { tr } from "../i18n-hook";

export function ShareManager() {
  const p = profile.value!;
  const [fields, setFields] = useState<ShareField[]>(["name", "needs", "contacts"]);
  const [hours, setHours] = useState(24);
  const [links, setLinks] = useState<{ id: string; expiresAt: string }[]>([]);
  const [msg, setMsg] = useState(""), [linked, setLinked] = useState(false);
  const refresh = async () => { setLinks(await loadShares()); try { setLinked(isGoogleLinked()); } catch { /* not configured */ } };
  useEffect(() => { void refresh(); }, []);
  const url = (id: string) => `${location.origin}${location.pathname}#share-${id}`;
  const run = async (f: () => Promise<unknown>) => { setMsg(""); try { await f(); } catch (e) { setMsg(e instanceof ShareError && e.code === "not-configured" ? tr("share.notconfigured") : tr("share.error")); } await refresh(); };
  return (
    <div class="card stack">
      <h2>{tr("share.title")}</h2><p class="hint">{tr("share.hint")}</p>
      {!firebaseConfigured ? <p class="hint">{tr("share.notconfigured")}</p> : <>
        <fieldset><legend>{tr("share.fields")}</legend>
          <div class="chips">{SHARE_FIELDS.map((f) => <button class={fields.includes(f) ? "opt on" : "opt"} aria-pressed={fields.includes(f)} onClick={() => setFields(fields.includes(f) ? fields.filter((x) => x !== f) : [...fields, f])}>{tr(`share.f.${f}`)}</button>)}</div>
        </fieldset>
        <fieldset><legend>{tr("share.hours")}</legend>
          <div class="chips">{[6, 24, 72, 168].map((h) => <button class={hours === h ? "opt on" : "opt"} aria-pressed={hours === h} onClick={() => setHours(h)}>{h < 48 ? `${h} h` : `${h / 24} d`}</button>)}</div>
        </fieldset>
        {!linked && <><button class="btn ghost" onClick={() => void run(linkGoogle)}>{tr("share.google")}</button><p class="hint">{tr("share.google.why")}</p></>}
        <button class="btn" disabled={!linked || !fields.length} onClick={() => void run(() => createShare(buildSharePayload(p, fields), hours))}>{tr("share.create")}</button>
        {links.length > 0 && <><h3>{tr("share.active")}</h3><ul class="phones">{links.map((l) => <li key={l.id}><code>{url(l.id)}</code> <button class="opt" onClick={() => void navigator.clipboard?.writeText(url(l.id)).then(() => setMsg(tr("share.copied"))).catch(() => {})}>{tr("share.copy")}</button> <button class="opt" onClick={() => void run(() => revokeShare(l.id))}>{tr("share.revoke")}</button></li>)}</ul></>}
      </>}
      <p class="hint" role="status">{msg}</p>
    </div>
  );
}

/** Helper view: opened from a share link, no sign-in needed. */
export function HelperView() {
  const [data, setData] = useState<SharePayload | null>(null), [err, setErr] = useState("");
  useEffect(() => { const id = shareId.value; if (!id) return setErr(tr("share.expired")); readShare(id).then((r) => setData(r.payload)).catch((e) => setErr(e instanceof ShareError && e.code === "failed" ? tr("share.error") : tr("share.expired"))); }, []);
  return (
    <section aria-labelledby="hv-h">
      <div class="glass heroText"><h1 id="hv-h" tabIndex={-1} class="display">{tr("share.helper.title")}</h1></div>
      <div class="card">
        {err && <p role="alert">{err}</p>}
        {data && <>
          {data.name && <p class="sosName">{data.name}</p>}
          {data.needs && <ul>{data.needs.map((n) => <li>{n}</li>)}</ul>}
          {data.devices && <ul>{data.devices.map((d) => <li>{tr(`dev.${d.type}`)}{d.runtimeHours ? `, ${d.runtimeHours} h` : ""}</li>)}</ul>}
          {data.home && <p>Floor {data.home.floor} · {data.home.liftAvailable ? "lift" : "no lift"} · {data.home.livesAlone ? "lives alone" : ""}</p>}
          {data.contacts && <ul class="phones">{data.contacts.map((c) => <li><a href={`tel:${c.phone}`}>{c.name}: <b>{c.phone}</b></a></li>)}</ul>}
        </>}
      </div>
    </section>
  );
}
