import { useState } from "preact/hooks";
import { activeHazard, availableHazards, busy, checklist, currentPack, hazard, phaseFilter, plan, profile, setHazard, toggleStep, alertSignal, batterySaverActive, quotaNotice } from "../../services/state";
import { PHASE_ORDER, type PlanStep } from "../../core/rules-engine";
import { stepExpiryState } from "../../core/expiry";
import { readiness } from "../../core/readiness";
import { planSpeech } from "../../core/tts";
import { t } from "../../i18n";
import { AlertReader } from "../components/alertreader";
import { tr, currentLang } from "../i18n-hook";
import { Chip } from "../components/chip";
import { speak, stopSpeaking, ttsSupported } from "../components/speak";
import { Widgets } from "../components/widgets";

function StepCard({ s, n, lang, onNoVoice }: { s: PlanStep; n: number; lang: ReturnType<typeof currentLang>; onNoVoice: (b: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const pack = currentPack();
  const exp = stepExpiryState(s, new Date());
  const done = !!checklist.value[`${hazard.value}:${s.stepId}`];
  const sources = s.sourceIds.map((id) => pack.sources.find((x) => x.id === id)).filter(Boolean);
  return (
    <li class={`step pri-${s.priority}${done ? " done" : ""}`} data-phase={s.phase} style={{ "--n": n } as never}>
      <span class="dot" aria-hidden="true" />
      <article class="card tilt">
        <p class="stepText"><span class="num" aria-hidden="true">{String(n + 1).padStart(2, "0")}</span>{t(s.textKey, lang)}</p>
        <div class="meta">
          <label class="check inline"><input type="checkbox" checked={done} onChange={(e) => void toggleStep(s.stepId, (e.target as HTMLInputElement).checked)} />{tr("plan.done")}</label>
          <Chip tone={s.reviewStatus === "approved" ? "ok" : "warn"}>{tr(`status.${s.reviewStatus}`)}</Chip>
          {exp !== "valid" && <Chip tone={exp === "expired" ? "bad" : "warn"}>{tr(`status.${exp}`)}</Chip>}
          {s.explanationKeys.length > 0 && <button class="link" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? tr("plan.hide") : tr("plan.why")}</button>}
          {ttsSupported() && <button class="link" onClick={() => onNoVoice(!speak(t(s.textKey, lang), lang))}>{tr("plan.listen")}</button>}
        </div>
        {open && <div class="why">{s.explanationKeys.map((k) => <p>{t(k, lang)}</p>)}</div>}
        {sources.length > 0 && (
          <p class="src">{sources.map((x) => (x!.url.startsWith("TODO-verify") ? <span>{x!.authority}</span> : <a href={x!.url} target="_blank" rel="noopener noreferrer">{x!.authority}</a>))}</p>
        )}
      </article>
    </li>
  );
}

export function PlanScreen() {
  const r = plan.value, p = profile.value!;
  const lang = currentLang();
  const [noVoice, setNoVoice] = useState(false);
  const [showWhy, setShowWhy] = useState(false);
  if (!r) return <div role="status" aria-busy="true"><p class="lede">{tr("plan.building")}</p><div class="skel card" /><div class="skel card" /><div class="skel card" /></div>;
  const pack = currentPack();
  const unverified = r.final.steps.some((s) => s.reviewStatus !== "approved");
  const expiring = r.final.steps.some((s) => stepExpiryState(s, new Date()) === "expiring");
  const src = r.ledger.actualSource;
  const badge = src === "ON_DEVICE" && r.ledger.outcome === "ai-accepted" ? ["info", tr("plan.source.on-device")] : src === "IN_CLOUD" && r.ledger.outcome === "ai-accepted" ? ["info", tr("plan.source.cloud")] : ["ok", tr("plan.source.rules")];
  const rd = readiness(p, r.final, hazard.value, checklist.value, (id) => t(`${pack.id}.${id}.default`, lang));
  const filter = phaseFilter.value;
  const phases = PHASE_ORDER.filter((ph) => filter === "all" || ph === filter);
  let n = 0;
  return (
    <section aria-labelledby="plan-h">
      <div class="glass heroText">
        <h1 id="plan-h" tabIndex={-1} class="display">{t(pack.title.textKey, lang)}</h1>
        <div class="meta"><Chip tone={badge[0] as "ok" | "info"}>{badge[1]}</Chip>{r.ledger.test && <Chip tone="warn">{tr("test.label")}</Chip>}{batterySaverActive.value && <Chip tone="muted">🔋</Chip>}{busy.value && <Chip tone="muted">…</Chip>}</div>
        <p class="lede">{t(pack.disclaimerKey, lang)}</p>
      </div>
      <div class="card stack noprint">
        <fieldset><legend>{tr("plan.hazard")}</legend>
          <div class="chips">{availableHazards.value.map((h) => <button class={hazard.value === h ? "opt on" : "opt"} aria-pressed={hazard.value === h} onClick={() => setHazard(h)}>{t(`${h}.title`, lang)}</button>)}</div>
        </fieldset>
        <fieldset><legend>{tr("plan.phase")}</legend>
          <div class="chips">{(["all", ...PHASE_ORDER] as const).map((ph) => <button class={filter === ph ? "opt on" : "opt"} aria-pressed={filter === ph} onClick={() => (phaseFilter.value = ph)}>{ph === "all" ? tr("plan.phase.all") : tr(`phase.${ph}`)}</button>)}</div>
        </fieldset>
        {alertSignal.value && <Chip tone="warn">{tr("plan.signal")}: {alertSignal.value.source === "READER" ? tr("ar.confirmed") : tr("plan.signal.test")} ({alertSignal.value.phase})</Chip>}
        <div class="readiness" role="group" aria-label={tr("plan.ready")}>
          <div class="meter"><span style={{ width: `${rd.score}%` }} /></div>
          <strong>{tr("plan.ready")}: {rd.score}%</strong>
          <button class="link" aria-expanded={showWhy} onClick={() => setShowWhy(!showWhy)}>{tr("plan.ready.why")}</button>
        </div>
        {showWhy && <div class="why"><p>{rd.explanation}</p><ul>{rd.items.map((i) => <li>{i.done ? "✓" : "○"} {i.label} ×{i.weight}</li>)}</ul></div>}
        <div class="row tight">
          {ttsSupported() && <button class="opt" onClick={() => setNoVoice(!speak(planSpeech(r.final.steps.map((s) => t(s.textKey, lang)), tr("plan.speech.intro")), lang))}>{tr("plan.listen.all")}</button>}
          {ttsSupported() && <button class="opt" onClick={stopSpeaking}>{tr("plan.stop")}</button>}
          <button class="opt" onClick={() => window.print()}>{tr("plan.print")}</button>
        </div>
        {quotaNotice.value && <div class="banner banner-warn" role="status">{tr("quota.notice")}</div>}
        {noVoice && <div class="banner banner-warn" role="status">{tr("plan.novoice")}</div>}
      </div>
      <AlertReader />
      <div class="split2"><div class="mainCol">
      {unverified && <div class="banner banner-warn" role="note">{tr("unverified.banner")}</div>}
      {expiring && <div class="banner banner-warn" role="note">{tr("plan.expiring")}</div>}
      {r.notice && <div class="banner banner-warn" role="status">{r.notice}</div>}
      <ol class="path">
        {phases.map((ph) => {
          const steps = r.final.steps.filter((s) => s.phase === ph);
          if (!steps.length) return null;
          return (
            <li class="phase" key={ph}>
              <h2 class="phaseTitle"><span class="ph-n">{PHASE_ORDER.indexOf(ph) + 1}</span>{tr(`phase.${ph}`)}</h2>
              <ol class="steps">{steps.map((s) => <StepCard key={s.stepId} s={s} n={n++} lang={lang} onNoVoice={setNoVoice} />)}</ol>
            </li>
          );
        })}
      </ol>
      </div><aside class="rail noprint"><Widgets /></aside></div>
      <p class="printOnly">{pack.sources.map((x) => `${x.authority}: ${x.url}`).join(" · ")}</p>
      <span hidden>{String(activeHazard.value)}</span>
    </section>
  );
}
