import { ledger, nano, plan, routerConfig } from "../../services/state";
import { LOCAL_ONLY_FIELDS } from "../../core/anonymizer";
import { tr } from "../i18n-hook";
import { firebaseConfigured } from "../../ai/firebase";
import { Chip } from "../components/chip";

export function Inspector() {
  const r = plan.value;
  const d = r?.decision;
  const l = r?.ledger;
  return (
    <section aria-labelledby="insp-h">
      <div class="glass heroText"><h1 id="insp-h" tabIndex={-1} class="display">{tr("insp.title")}</h1></div>
      {d && l && (
        <div class="card inspector">
          <dl>
            <dt>{tr("insp.route")}</dt><dd><Chip tone={d.route === "RULES_ONLY" ? "ok" : "info"}>{d.route}</Chip> <code>{d.ruleId}</code></dd>
            <dt>{tr("insp.reason")}</dt><dd>{d.reason}</dd>
            <dt>{tr("insp.complexity")}</dt><dd>{d.complexity} / {d.threshold}</dd>
            <dt>{tr("insp.nano")}</dt><dd>{nano.value}</dd>
            <dt>{tr("insp.config")}</dt><dd>{routerConfig.value.source}</dd>
          </dl>
          <div class="split">
            <div><h3>{tr("insp.sent")}</h3>{l.sentToCloud ? <ul class="tags">{l.tokensSent.map((x) => <li>{x}</li>)}</ul> : <p>{tr("insp.nothing")}</p>}</div>
            <div><h3>{tr("insp.kept")}</h3><ul class="tags kept">{[...LOCAL_ONLY_FIELDS].map((x) => <li>{x}</li>)}</ul></div>
          </div>
          {!firebaseConfigured && <p class="hint">Firebase is not configured in this build, so AI calls are switched off. See README.</p>}
          {l.violations && <p class="viol"><strong>{l.outcome}</strong>: {l.violations.join(", ")}</p>}
        </div>
      )}
      <h2>{tr("insp.ledger")}</h2>
      <ol class="ledger">
        {ledger.value.map((e) => (
          <li class="card"><time dateTime={e.at}>{new Date(e.at).toLocaleString()}</time> <Chip tone={e.sentToCloud ? "info" : "ok"}>{e.decision.route}</Chip> <code>{e.decision.ruleId}</code> <span>{e.outcome}</span>{e.test && <Chip tone="warn">{tr("insp.test")}</Chip>} <span>{e.actualSource}{e.latencyMs !== null ? ` · ${e.latencyMs} ms` : ""}</span></li>
        ))}
      </ol>
    </section>
  );
}
