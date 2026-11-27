import { useState } from "preact/hooks";
import type { LifeDevice, Region, UserProfile } from "../../types";
import { newProfile, saveAndPlan } from "../../services/state";
import { navigate } from "../router";
import { tr } from "../i18n-hook";

const OPTS = {
  mobility: ["wheelchair-manual", "wheelchair-powered", "walker", "limited-stairs"],
  vision: ["low", "blind"], hearing: ["hard-of-hearing", "deaf"], speech: ["limited", "none"],
  cognitive: ["needs-simple-language", "needs-support-person"],
} as const;
const DEVICES: LifeDevice[] = ["ventilator", "oxygen", "dialysis-home", "powered-wheelchair", "other-powered-medical"];
const REGIONS: Region[] = ["BD", "EU", "US", "UK"];
const COUNTRY: Record<Region, string> = { BD: "BD", EU: "DE", US: "US", UK: "GB" };

export function Onboarding() {
  const [step, setStep] = useState(1);
  const [p, setP] = useState<UserProfile>(() => {
    const base = newProfile();
    return navigator.language.startsWith("bn") ? { ...base, language: "bn", region: "BD", country: "BD" } : base;
  });
  const set = (patch: Partial<UserProfile>) => setP((x) => ({ ...x, ...patch }));
  const setNeed = (k: keyof typeof OPTS, v: string | undefined) => setP((x) => ({ ...x, needs: { ...x.needs, [k]: v } }));
  const toggleDevice = (type: LifeDevice) =>
    setP((x) => ({ ...x, devices: x.devices.some((d) => d.type === type) ? x.devices.filter((d) => d.type !== type) : [...x.devices, { id: crypto.randomUUID(), type, backupPower: ["none"] }] }));

  return (
    <>
    <div class="flyGap short" aria-hidden="true" />
    <section class="card onb" aria-labelledby="onb-h">
      <h1 id="onb-h" class="display">{tr("onb.title")}</h1>
      <p class="lede">{tr("onb.sub")}</p>
      <div class="pathline" role="progressbar" aria-valuemin={1} aria-valuemax={4} aria-valuenow={step} aria-label={tr("onb.step", { n: step })}>
        {[1, 2, 3, 4].map((n) => <span class={n < step ? "node done" : n === step ? "node cur" : "node"} />)}
      </div>
      <h2>{tr(`onb.q${step}`)}</h2>

      {step === 1 && (
        <div class="stack">
          <label>{tr("onb.name")}<input value={p.displayName ?? ""} onInput={(e) => set({ displayName: (e.target as HTMLInputElement).value || undefined })} autocomplete="given-name" /></label>
          <fieldset><legend>{tr("onb.region")}</legend>
            <div class="chips">{REGIONS.map((r) => <button type="button" class={p.region === r ? "opt on" : "opt"} aria-pressed={p.region === r} onClick={() => set({ region: r, country: COUNTRY[r], language: r === "BD" ? "bn" : p.language })}>{tr(`region.${r}`)}</button>)}</div>
          </fieldset>
          <fieldset><legend>{tr("onb.language")}</legend>
            <div class="chips">{(["en", "bn"] as const).map((l) => <button type="button" class={p.language === l ? "opt on" : "opt"} aria-pressed={p.language === l} onClick={() => set({ language: l })}>{l === "en" ? "English" : "বাংলা"}</button>)}</div>
          </fieldset>
        </div>
      )}

      {step === 2 && (
        <div class="stack">
          {(Object.keys(OPTS) as (keyof typeof OPTS)[]).map((k) => (
            <fieldset key={k}><legend>{tr(`need.${k}`)}</legend>
              <div class="chips">
                <button type="button" class={!p.needs[k] ? "opt on" : "opt"} aria-pressed={!p.needs[k]} onClick={() => setNeed(k, undefined)}>{tr("need.none")}</button>
                {OPTS[k].map((v) => <button type="button" class={p.needs[k] === v ? "opt on" : "opt"} aria-pressed={p.needs[k] === v} onClick={() => setNeed(k, v)}>{tr(`opt.${v}`)}</button>)}
              </div>
            </fieldset>
          ))}
        </div>
      )}

      {step === 3 && (
        <div class="stack">
          <fieldset><legend>{tr("dev.title")}</legend>
            <div class="chips">{DEVICES.map((d) => { const on = p.devices.some((x) => x.type === d); return <button type="button" class={on ? "opt on" : "opt"} aria-pressed={on} onClick={() => toggleDevice(d)}>{tr(`dev.${d}`)}</button>; })}</div>
          </fieldset>
          <label>{tr("home.floor")}<input type="number" min={0} max={60} value={p.home.floor} onInput={(e) => set({ home: { ...p.home, floor: Math.max(0, Number((e.target as HTMLInputElement).value) || 0) } })} /></label>
          {(["liftAvailable", "livesAlone", "pets"] as const).map((k) => (
            <label class="check"><input type="checkbox" checked={p.home[k]} onChange={(e) => set({ home: { ...p.home, [k]: (e.target as HTMLInputElement).checked } })} />{tr(k === "liftAvailable" ? "home.lift" : k === "livesAlone" ? "home.alone" : "home.pets")}</label>
          ))}
        </div>
      )}

      {step === 4 && (
        <div class="stack">
          <fieldset class="stack"><legend>{tr("me.contacts")}</legend><p class="hint">{tr("me.contacts.hint")}</p>
            <div class="rowFields">
              <input aria-label={tr("me.name")} placeholder={tr("me.name")} value={p.contacts[0]?.name ?? ""} onInput={(e) => set({ contacts: [{ ...(p.contacts[0] ?? { phone: "" }), name: (e.target as HTMLInputElement).value }] })} />
              <input aria-label={tr("me.phone")} placeholder={tr("me.phone")} inputMode="tel" value={p.contacts[0]?.phone ?? ""} onInput={(e) => set({ contacts: [{ ...(p.contacts[0] ?? { name: "" }), phone: (e.target as HTMLInputElement).value }] })} />
            </div></fieldset>
          <p>{tr("priv.body")}</p>
          <div class="chips">
            <button type="button" class={p.consent.cloudAi ? "opt on" : "opt"} aria-pressed={p.consent.cloudAi} onClick={() => set({ consent: { ...p.consent, cloudAi: true, decidedAt: new Date().toISOString() } })}>{tr("priv.allow")}</button>
            <button type="button" class={!p.consent.cloudAi ? "opt on" : "opt"} aria-pressed={!p.consent.cloudAi} onClick={() => set({ consent: { ...p.consent, cloudAi: false, decidedAt: new Date().toISOString() } })}>{tr("priv.deny")}</button>
          </div>
        </div>
      )}

      <div class="row">
        {step > 1 && <button class="btn ghost" onClick={() => setStep(step - 1)}>{tr("onb.back")}</button>}
        {step < 4 ? <button class="btn" onClick={() => setStep(step + 1)}>{tr("onb.next")}</button> : <button class="btn" onClick={() => void saveAndPlan(p).then(() => navigate("plan"))}>{tr("onb.finish")}</button>}
      </div>
    </section>
    </>
  );
}
