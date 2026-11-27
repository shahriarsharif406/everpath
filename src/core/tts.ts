import type { Lang } from "../types";

export const LANG_TAG: Record<Lang, string> = { en: "en", bn: "bn", de: "de", nl: "nl" };
export interface VoiceLike { lang: string; name: string }

/** Prefers an exact regional voice (bn-BD) then any voice of the language. Returns undefined when none exists. */
export function pickVoice<T extends VoiceLike>(voices: T[], lang: Lang): T | undefined {
  const want = lang === "bn" ? "bn-BD" : lang;
  const norm = (s: string) => s.replace("_", "-").toLowerCase();
  return voices.find((v) => norm(v.lang) === norm(want)) ?? voices.find((v) => norm(v.lang).startsWith(LANG_TAG[lang]));
}
export const planSpeech = (texts: string[], intro: string): string => [intro, ...texts.map((x, i) => `${i + 1}. ${x}`)].join("\n");
