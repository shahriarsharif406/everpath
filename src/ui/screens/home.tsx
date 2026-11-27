import { useEffect, useState } from "preact/hooks";
import { emergencyFor } from "../../core/emergency";
import { planSpeech } from "../../core/tts";
import { t } from "../../i18n";
import { plan, profile, hazard, currentPack } from "../../services/state";
import { loadLockedCountry } from "../../services/storage";
import { vaultStatus } from "../../services/vault";
import { currentLang, tr } from "../i18n-hook";
import { buzz, speak } from "../components/speak";
import { navigate } from "../router";
import { Widgets } from "../components/widgets";

export function Home() {
  const p = profile.value, lang = currentLang();
  const [locked, setLocked] = useState<{ country: string; region: "BD" | "EU" | "US" | "UK" } | undefined>();
  const [noVoice, setNoVoice] = useState(false);
  useEffect(() => { void loadLockedCountry().then(setLocked); }, []);
  const region = p?.region ?? locked?.region ?? "BD", country = p?.country ?? locked?.country;
  const em = emergencyFor(country, region);
  const read = () => {
    buzz();
    const steps = plan.value?.final.steps ?? [];
    const text = planSpeech(steps.map((s) => t(s.textKey, lang)), tr("plan.speech.intro"));
    setNoVoice(!speak(text, lang));
  };
  return (
    <section aria-labelledby="home-h" class="homeWrap">
      <div class="homeHero">
        <div class="glass heroText"><h1 id="home-h" tabIndex={-1} class="display">{tr("home.title")}</h1>
          {vaultStatus.value === "locked" && <p class="lede">{tr("home.locked")}</p>}
          {!p && vaultStatus.value !== "locked" && <button class="btn heroCta" onClick={() => navigate("plan")}>{tr("home.setup")}</button>}
          {!em.verified && <p class="hint light">{em.numbers.join(" / ")} · confirm locally</p>}</div>
        <div class="actionBar" role="group" aria-label={tr("home.title")}>
          <a class="big act call" href={`tel:${em.numbers[0]}`} onClick={buzz}><span class="bigIcon" aria-hidden="true">☎</span><span class="actTxt">{tr("home.call", { n: em.numbers[0]! })}{em.numbers.length > 1 && <small>{em.numbers.slice(1).join(" / ")}</small>}</span></a>
          <button class="big act" onClick={() => { buzz(); navigate("sos"); }}><span class="bigIcon" aria-hidden="true">✚</span><span class="actTxt">{tr("home.sos")}</span></button>
          {p && <button class="big act" disabled={vaultStatus.value === "locked"} onClick={() => { buzz(); navigate("plan"); }}><span class="bigIcon" aria-hidden="true">➜</span><span class="actTxt">{tr("home.plan")}</span></button>}
          {p && <button class="big act" disabled={vaultStatus.value === "locked"} onClick={read}><span class="bigIcon" aria-hidden="true">♪</span><span class="actTxt">{tr("home.read")}</span></button>}
        </div>
      </div>
      {noVoice && <div class="banner banner-warn" role="status">{tr("plan.novoice")}</div>}
      {p && vaultStatus.value !== "locked" && <><h2 class="secTitle">{tr("shell.overview")}</h2><Widgets /></>}
      <span hidden>{hazard.value}{currentPack().id}</span>
    </section>
  );
}
