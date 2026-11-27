import { useEffect, useState } from "preact/hooks";
import { afterUnlock } from "../../services/state";
import { lockInfo, unlock } from "../../services/vault";
import { remainingMs } from "../../core/lock";
import { tr } from "../i18n-hook";

export function LockScreen() {
  const [pin, setPin] = useState(""), [msg, setMsg] = useState(""), [now, setNow] = useState(Date.now());
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, []);
  const wait = Math.ceil(remainingMs(lockInfo.value, now) / 1000);
  const submit = async (e: Event) => {
    e.preventDefault();
    const r = await unlock(pin);
    if (r.ok) { setPin(""); await afterUnlock(); return; }
    setPin(""); setMsg(r.reason === "delayed" ? tr("lock.wait", { s: Math.ceil((r.waitMs ?? 0) / 1000) }) : tr("lock.wrong"));
  };
  return (
    <form class="card stack lockForm" onSubmit={submit} aria-labelledby="lock-h">
      <h1 id="lock-h" tabIndex={-1} class="display dark">{tr("lock.title")}</h1>
      <label>{tr("lock.pin")}<input type="password" inputMode="numeric" autocomplete="off" value={pin} maxLength={6} disabled={wait > 0} onInput={(e) => setPin((e.target as HTMLInputElement).value.replace(/\D/g, ""))} /></label>
      <p role="alert" class="hint">{wait > 0 ? tr("lock.wait", { s: wait }) : msg}</p>
      <button class="btn" type="submit" disabled={wait > 0 || pin.length < 4}>{tr("lock.unlock")}</button>
    </form>
  );
}
