import { t } from "../i18n";
import { profile } from "../services/state";
import type { Lang } from "../types";

export const currentLang = (): Lang => profile.value?.language ?? (navigator.language.startsWith("bn") ? "bn" : "en");
/** tr("onb.step", {n: 2}) with {placeholders}. Reads the signal so components re-render on language change. */
export function tr(key: string, vars?: Record<string, string | number>): string {
  let s = t(key, currentLang());
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
  return s;
}
