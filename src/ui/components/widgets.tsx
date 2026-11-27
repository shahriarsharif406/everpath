import { readiness } from "../../core/readiness";
import { t } from "../../i18n";
import { checklist, currentPack, hazard, plan, profile } from "../../services/state";
import { currentLang, tr } from "../i18n-hook";
import { navigate } from "../router";

export function useReadiness() {
  const p = profile.value, r = plan.value;
  if (!p || !r) return null;
  const pack = currentPack(), lang = currentLang();
  return readiness(p, r.final, hazard.value, checklist.value, (id) => t(`${pack.id}.${id}.default`, lang));
}

export function Ring({ pct }: { pct: number }) {
  const R = 42, C = 2 * Math.PI * R;
  return (
    <svg class="ring" viewBox="0 0 100 100" role="img" aria-label={`${pct}%`}>
      <circle cx="50" cy="50" r={R} fill="none" stroke="var(--lav-t)" stroke-width="12" />
      <circle cx="50" cy="50" r={R} fill="none" stroke="url(#rg)" stroke-width="12" stroke-linecap="round" stroke-dasharray={`${(C * pct) / 100} ${C}`} transform="rotate(-90 50 50)" />
      <defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22D3A5" /><stop offset="1" stop-color="#FFC93C" /></linearGradient></defs>
      <text x="50" y="56" text-anchor="middle" class="ringTxt">{pct}%</text>
    </svg>
  );
}

/** Dashboard widgets used on Home and in the Plan right rail. */
export function Widgets() {
  const p = profile.value, r = plan.value, rd = useReadiness(), lang = currentLang();
  if (!p || !r || !rd) return null;
  const next = r.final.steps.find((s) => !checklist.value[`${hazard.value}:${s.stepId}`]);
  return (
    <div class="widgets">
      <section class="card w wRing" aria-label={tr("plan.ready")}>
        <Ring pct={rd.score} />
        <div><h3>{tr("plan.ready")}</h3><p class="hint">{rd.explanation}</p></div>
      </section>
      <section class="card w" aria-label={tr("shell.next")}>
        <h3>{tr("shell.next")}</h3>
        <p class="wBig">{next ? t(next.textKey, lang) : tr("shell.nonext")}</p>
        <button class="opt" onClick={() => navigate("plan")}>{tr("home.plan")}</button>
      </section>
      <section class="card w" aria-label={tr("shell.devices")}>
        <h3>{tr("shell.devices")}</h3>
        {p.devices.length === 0 ? <p class="hint">{tr("shell.nodev")}</p> : <ul class="wList">{p.devices.map((d) => <li><b>{tr(`dev.${d.type}`)}</b><span>{d.batteryRuntimeHours ? tr("shell.runtime", { h: d.batteryRuntimeHours }) : tr("shell.noruntime")}</span></li>)}</ul>}
        <button class="link" onClick={() => navigate("me")}>{tr("shell.add")}</button>
      </section>
      <section class="card w" aria-label={tr("shell.helpers")}>
        <h3>{tr("shell.helpers")}</h3>
        {p.contacts.filter((c) => c.name && c.phone).length === 0 ? <p class="hint">{tr("shell.nohelp")}</p> : <ul class="wList">{p.contacts.filter((c) => c.name && c.phone).map((c) => <li><b>{c.name}</b><a href={`tel:${c.phone}`}>{c.phone}</a></li>)}</ul>}
        <button class="link" onClick={() => navigate("me")}>{tr("shell.add")}</button>
      </section>
    </div>
  );
}
