import { useEffect } from "preact/hooks";
import { alertSignal, batterySaverActive, hazard, plan, profile, saveAndPlan, screen } from "../services/state";
import { lockNow, pinEnabled, vaultStatus } from "../services/vault";
import { DEMO_APPROVE } from "../services/pack";
import { emergencyFor } from "../core/emergency";
import { currentPack } from "../services/state";
import { t } from "../i18n";
import { currentLang, tr } from "./i18n-hook";
import { Onboarding } from "./screens/onboarding";
import { PlanScreen } from "./screens/plan";
import { Inspector } from "./screens/inspector";
import { Settings } from "./screens/settings";
import { Home } from "./screens/home";
import { Sos } from "./screens/sos";
import { Me } from "./screens/me";
import { LockScreen } from "./screens/lock";
import { HelperView } from "./screens/share";
import { Scene3D } from "./components/scene3d";
import { ModelPill } from "./components/model-pill";
import { Chip } from "./components/chip";
import { navigate, initRouter } from "./router";

const ICON = {
  home: "M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z", plan: "M4 6h16M4 12h10M4 18h16", me: "M12 12a4 4 0 100-8 4 4 0 000 8zm-8 9a8 8 0 0116 0",
  how: "M12 3v4m0 10v4M3 12h4m10 0h4M7 7l2.5 2.5m5 5L17 17M17 7l-2.5 2.5m-5 5L7 17", settings: "M5 8h14M5 16h14M9 5v6m6 2v6", sos: "M12 5v14M5 12h14",
} as const;
const TABS = ["home", "plan", "me", "how", "settings"] as const;
const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d={d} /></svg>;
const Brand = () => <div class="brand"><svg viewBox="0 0 48 48" aria-hidden="true" width="28" height="28"><path d="M8 40 C 16 28, 14 20, 24 16 S 34 8, 40 6" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" /><circle cx="40" cy="6" r="4" fill="currentColor" /></svg><span>{tr("app.name")}</span></div>;

export function App() {
  const p = profile.value;
  useEffect(() => { initRouter(); }, []);
  useEffect(() => {
    const r = document.documentElement;
    r.lang = p?.language ?? "en";
    r.dataset.contrast = p?.prefs.highContrast ? "high" : "normal";
    r.dataset.motion = p?.prefs.reducedMotion || batterySaverActive.value || matchMedia("(prefers-reduced-motion: reduce)").matches ? "reduce" : "full";
    r.style.setProperty("--scale", String(p?.prefs.textScale ?? 1));
  }, [p?.language, p?.prefs.highContrast, p?.prefs.reducedMotion, p?.prefs.textScale, batterySaverActive.value]);

  const locked = vaultStatus.value === "locked";
  const s = screen.value;
  const helper = s === "share";
  let body;
  if (s === "share") body = <HelperView />;
  else if (s === "sos") body = <Sos />;
  else if (locked) body = <><Home /><LockScreen /></>;
  else if (s === "home") body = <Home />;
  else if (!p) body = <Onboarding />;
  else body = s === "plan" ? <PlanScreen /> : s === "me" ? <Me /> : s === "how" ? <Inspector /> : <Settings />;

  const em = emergencyFor(p?.country, p?.region ?? "BD");
  const pack = currentPack(), lang = currentLang();
  const pending = !DEMO_APPROVE && pack.steps.some((x) => x.reviewStatus !== "approved");
  const title = s === "sos" ? tr("sos.title") : s === "share" ? tr("share.helper.title") : tr(`nav.${s}`);
  const showNav = !!p && !locked && !helper;

  return (
    <>
      <Scene3D />
      <a class="skip" href="#main">Skip to content</a>
      {DEMO_APPROVE && <div class="banner banner-demo" role="status">{tr("demo.banner")}</div>}
      <div class={showNav ? "shell" : "shell noSide"}>
        {showNav && (
          <aside class="side">
            <div class="sideBrand"><Brand /></div>
            <nav class="nav" aria-label={tr("shell.nav")}>
              {TABS.map((id) => (
                <button class={s === id ? "navItem on" : "navItem"} aria-current={s === id ? "page" : undefined} onClick={() => navigate(id)}>
                  <Icon d={ICON[id]} /><span>{tr(`nav.${id}`)}</span>
                </button>
              ))}
            </nav>
            <div class="sideExtra">
              <button class="navItem sosBtn" onClick={() => navigate("sos")}><Icon d={ICON.sos} /><span>{tr("home.sos")}</span></button>
              <div class="privacyCard"><strong>🔒 {tr("shell.privacy")}</strong><small>{tr("shell.privacy.sub")}</small></div>
              <ModelPill />
            </div>
          </aside>
        )}
        <div class="col">
          <header class="bar">
            <div class="barBrand"><Brand /></div>
            <h2 class="barTitle">{title}</h2>
            <div class="barChips">
              {p && !locked && <Chip tone="info">{t(`${hazard.value}.title`, lang)}</Chip>}
              {alertSignal.value && <Chip tone="warn">TEST</Chip>}
              {plan.value && !locked && <Chip tone={plan.value.ledger.actualSource === "NONE" ? "ok" : "info"}>{plan.value.decision.route === "RULES_ONLY" ? tr("plan.source.rules") : plan.value.decision.route}</Chip>}
            </div>
            <div class="barActions">
              {p && !locked && <div class="langSw" role="group" aria-label={tr("onb.language")}>{(["en", "bn"] as const).map((l) => <button class={p.language === l ? "on" : ""} aria-pressed={p.language === l} onClick={() => void saveAndPlan({ ...p, language: l })}>{l === "en" ? "EN" : "বাং"}</button>)}</div>}
              {p && !locked && pinEnabled.value && <button class="iconBtn" onClick={lockNow} aria-label={tr("lock.now")} title={tr("lock.now")}>🔒</button>}
              <a class="callBtn" href={`tel:${em.numbers[0]}`}>☎ {tr("shell.call", { n: em.numbers[0]! })}</a>
            </div>
          </header>
          <main id="main">{body}</main>
          <footer class="foot2">
            <p>{tr("footer.disclaimer")}</p>
            <ul>
              <li><b>{tr("shell.pack")}:</b> {pack.id} v{pack.version} · {pending ? tr("shell.verify") : tr("shell.verified")}</li>
              <li>✓ {tr("shell.offline")}</li>
              <li><button class="link light" onClick={() => navigate("how")}>{tr("nav.how")}</button> · <button class="link light" onClick={() => navigate("sos")}>{tr("home.sos")}</button></li>
            </ul>
          </footer>
        </div>
      </div>
    </>
  );
}
