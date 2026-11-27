import { saveAndPlan, saveProfileOnly, profile } from "../../services/state";
import type { MedicalDevice, UserProfile } from "../../types";
import { tr } from "../i18n-hook";
import { HomeCheck } from "../components/homecheck";

const CHARGE = ["wall", "car", "solar", "hand-crank"] as const;
const BACKUP = ["spare-battery", "car-charger", "generator", "power-bank", "none"] as const;
const toggle = <T,>(arr: T[] | undefined, v: T): T[] => ((arr ?? []).includes(v) ? (arr ?? []).filter((x) => x !== v) : [...(arr ?? []), v]);

export function Me() {
  const p = profile.value!;
  const save = (n: UserProfile) => void saveProfileOnly(n);
  const setDev = (id: string, patch: Partial<MedicalDevice>) => save({ ...p, devices: p.devices.map((d) => (d.id === id ? { ...d, ...patch } : d)) });
  return (
    <section aria-labelledby="me-h" class="stack">
      <div class="glass heroText"><h1 id="me-h" tabIndex={-1} class="display">{tr("me.title")}</h1></div>
      <div class="card stack">
        <label>{tr("me.name")}<input value={p.displayName ?? ""} onChange={(e) => save({ ...p, displayName: (e.target as HTMLInputElement).value })} /></label>
        <label>{tr("me.notes")}<textarea rows={3} value={p.notes ?? ""} onChange={(e) => save({ ...p, notes: (e.target as HTMLTextAreaElement).value })} /></label>
        <p class="hint">{tr("me.notes.hint")}</p>
      </div>
      <div class="card stack">
        <h2>{tr("me.contacts")}</h2><p class="hint">{tr("me.contacts.hint")}</p>
        {p.contacts.map((c, i) => (
          <div class="rowFields" key={i}>
            <input aria-label={tr("me.name")} value={c.name} onChange={(e) => save({ ...p, contacts: p.contacts.map((x, j) => (j === i ? { ...x, name: (e.target as HTMLInputElement).value } : x)) })} />
            <input aria-label={tr("me.phone")} inputMode="tel" value={c.phone} onChange={(e) => save({ ...p, contacts: p.contacts.map((x, j) => (j === i ? { ...x, phone: (e.target as HTMLInputElement).value } : x)) })} />
            <input aria-label={tr("me.relation")} value={c.relation ?? ""} onChange={(e) => save({ ...p, contacts: p.contacts.map((x, j) => (j === i ? { ...x, relation: (e.target as HTMLInputElement).value } : x)) })} />
            <button class="opt" onClick={() => save({ ...p, contacts: p.contacts.filter((_, j) => j !== i) })}>{tr("me.remove")}</button>
          </div>
        ))}
        <button class="opt" onClick={() => save({ ...p, contacts: [...p.contacts, { name: "", phone: "" }] })}>+ {tr("me.add")}</button>
      </div>
      <HomeCheck />
      {p.devices.length > 0 && (
        <div class="card stack">
          <h2>{tr("me.devices")}</h2>
          {p.devices.map((d) => (
            <fieldset class="dev" key={d.id}>
              <legend>{tr(`dev.${d.type}`)}</legend>
              <label>{tr("me.runtime")}<input type="number" min="0" step="0.5" value={d.batteryRuntimeHours ?? ""} onChange={(e) => { const v = (e.target as HTMLInputElement).value; setDev(d.id, { batteryRuntimeHours: v === "" ? undefined : Number(v), runtimeSource: d.runtimeSource ?? "user-entered" }); }} /></label>
              <p class="hint">{tr("me.runtime.hint")}</p>
              <div class="chips">{(["user-entered", "manufacturer-label"] as const).map((s) => <button class={(d.runtimeSource ?? "user-entered") === s ? "opt on" : "opt"} aria-pressed={(d.runtimeSource ?? "user-entered") === s} onClick={() => setDev(d.id, { runtimeSource: s })}>{tr(s === "user-entered" ? "me.src.user" : "me.src.label")}</button>)}</div>
              <p class="legendSm">{tr("me.charging")}</p>
              <div class="chips">{CHARGE.map((c) => <button class={d.charging?.includes(c) ? "opt on" : "opt"} aria-pressed={!!d.charging?.includes(c)} onClick={() => setDev(d.id, { charging: toggle(d.charging, c) })}>{tr(`charge.${c}`)}</button>)}</div>
              <p class="legendSm">{tr("me.backup")}</p>
              <div class="chips">{BACKUP.map((b) => <button class={d.backupPower.includes(b) ? "opt on" : "opt"} aria-pressed={d.backupPower.includes(b)} onClick={() => setDev(d.id, { backupPower: toggle(d.backupPower, b) })}>{tr(`backup.${b}`)}</button>)}</div>
              <label>{tr("me.supplier")}<input inputMode="tel" value={d.supplierPhone ?? ""} onChange={(e) => setDev(d.id, { supplierPhone: (e.target as HTMLInputElement).value })} /></label>
            </fieldset>
          ))}
        </div>
      )}
      <button class="btn" onClick={() => void saveAndPlan(p)}>{tr("home.plan")}</button>
    </section>
  );
}
