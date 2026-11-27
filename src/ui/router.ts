import { screen, shareId, type ScreenId } from "../services/state";

const ASCII: ScreenId[] = ["home", "plan", "me", "how", "settings", "sos"];
export function parseHash(h: string): { screen: ScreenId; shareId: string | null } {
  const x = h.replace(/^#/, "");
  if (x.startsWith("share-")) return { screen: "share", shareId: x.slice(6) || null };
  return { screen: (ASCII as string[]).includes(x) ? (x as ScreenId) : "home", shareId: null };
}
export function navigate(s: ScreenId) { location.hash = `#${s}`; }
export function applyHash() {
  const r = parseHash(location.hash);
  screen.value = r.screen; shareId.value = r.shareId;
  scrollTo({ top: 0 });
  queueMicrotask(() => (document.querySelector("main h1") as HTMLElement | null)?.focus());
}
export function initRouter() { addEventListener("hashchange", applyHash); applyHash(); }
