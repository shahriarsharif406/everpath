import type { Lang, UserProfile } from "../types";
import { t } from "../i18n";

export interface SosCard { name?: string; needs: string[]; devices: string[]; contacts: { name: string; phone: string; relation?: string }[]; language: Lang }

const NEED_KEY: Record<string, (v: string) => string> = {
  mobility: (v) => `opt.${v}`, vision: (v) => `opt.${v}`, hearing: (v) => `opt.${v}`, speech: (v) => `opt.${v === "none" ? "none-speech" : v === "limited" ? "limited-speech" : v}`, cognitive: (v) => `opt.${v}`,
};

/** Human-readable card for a helper or first responder. Never includes notes or device labels. */
export function sosCard(p: UserProfile, lang: Lang = p.language): SosCard {
  const needs: string[] = [];
  for (const [k, v] of Object.entries(p.needs)) if (v) needs.push(t(NEED_KEY[k]!(v), lang));
  return {
    name: p.displayName, needs, devices: p.devices.map((d) => t(`dev.${d.type}`, lang)),
    contacts: p.contacts.filter((c) => c.name.trim() && c.phone.trim()), language: p.language,
  };
}
