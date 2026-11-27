import { pickVoice } from "../../core/tts";
import type { Lang } from "../../types";

export const ttsSupported = () => typeof speechSynthesis !== "undefined" && typeof SpeechSynthesisUtterance !== "undefined";
/** Returns false when no voice exists for the language (UI then shows the "no voice" note). */
export function speak(text: string, lang: Lang): boolean {
  if (!ttsSupported()) return false;
  const voice = pickVoice(speechSynthesis.getVoices(), lang);
  if (!voice && lang === "bn") return false;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = lang;
  speechSynthesis.speak(u);
  return true;
}
export const stopSpeaking = () => { if (ttsSupported()) speechSynthesis.cancel(); };
export const buzz = () => { try { navigator.vibrate?.(40); } catch { /* unsupported */ } };
