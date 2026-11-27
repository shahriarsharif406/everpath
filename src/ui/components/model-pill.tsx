import { useState } from "preact/hooks";
import { installNano, nano, nanoProgress } from "../../services/state";
import { tr } from "../i18n-hook";

export function ModelPill() {
  const [open, setOpen] = useState(false);
  const ready = nano.value === "available";
  const can = nano.value === "downloadable" || nano.value === "downloading";
  return (
    <div class="pillWrap noprint">
      <button class={ready ? "pill ok" : "pill"} aria-expanded={open} onClick={() => setOpen(!open)}>
        <span aria-hidden="true">{ready ? "●" : "○"}</span> {ready ? tr("status.model.ready") : tr("status.model.none")}
      </button>
      {open && (
        <div class="card sheet" role="dialog" aria-label={tr("status.model")}>
          <p><strong>{tr("status.model")}:</strong> <code>{nano.value}</code></p>
          <p class="hint">{tr("status.model.why")}</p>
          {can && <button class="btn" onClick={() => void installNano()}>{nanoProgress.value !== null ? `${Math.round(nanoProgress.value * 100)}%` : tr("status.model.get")}</button>}
          {nano.value === "unsupported" && <p class="hint">{tr("set.nano.unsupported")}</p>}
        </div>
      )}
    </div>
  );
}
