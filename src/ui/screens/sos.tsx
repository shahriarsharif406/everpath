import { useEffect, useState } from "preact/hooks";
import { sosCard, type SosCard } from "../../core/sos";
import { profile } from "../../services/state";
import { loadSosPublic } from "../../services/storage";
import { vaultStatus } from "../../services/vault";
import { tr } from "../i18n-hook";

export function Sos() {
  const [card, setCard] = useState<SosCard | null | undefined>(undefined);
  const p = profile.value;
  useEffect(() => { if (p && vaultStatus.value === "unlocked") setCard(sosCard(p)); else void loadSosPublic().then((c) => setCard(c ?? null)); }, [p, vaultStatus.value]);
  const empty = !card || (!card.needs.length && !card.contacts.length && !card.devices.length);
  return (
    <section aria-labelledby="sos-h" class="sosPage">
      <div class="glass heroText"><h1 id="sos-h" tabIndex={-1} class="display">{tr("sos.title")}</h1><p class="lede">{tr("sos.show")}</p></div>
      <div class="card sosCard">
        {card?.name && <p class="sosName">{card.name}</p>}
        {empty ? <p>{tr("sos.empty")}</p> : <>
          {card!.needs.length > 0 && <><h2>{tr("sos.needs")}</h2><ul>{card!.needs.map((n) => <li>{n}</li>)}</ul></>}
          {card!.devices.length > 0 && <><h2>{tr("sos.devices")}</h2><ul>{card!.devices.map((n) => <li>{n}</li>)}</ul></>}
          {card!.contacts.length > 0 && <><h2>{tr("sos.contacts")}</h2><ul class="phones">{card!.contacts.map((c) => <li><a href={`tel:${c.phone}`}>{c.name}{c.relation ? ` (${c.relation})` : ""}: <b>{c.phone}</b></a></li>)}</ul></>}
        </>}
      </div>
      <button class="btn noprint" onClick={() => window.print()}>{tr("sos.print")}</button>
    </section>
  );
}
