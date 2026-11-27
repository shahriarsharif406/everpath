import type { NanoStatus } from "../types";

interface LanguageModelStatic {
  availability(opts?: unknown): Promise<"available" | "downloadable" | "downloading" | "unavailable">;
  create(opts?: unknown): Promise<unknown>;
}
const LM = (): LanguageModelStatic | undefined => (globalThis as unknown as { LanguageModel?: LanguageModelStatic }).LanguageModel;

/** Guarded: returns "unsupported" where the Prompt API does not exist (phones, Firefox, Safari, old Chrome). */
export async function getNanoStatus(): Promise<NanoStatus> {
  const lm = LM();
  if (!lm) return "unsupported";
  try {
    return await lm.availability({ expectedInputs: [{ type: "text", languages: ["en"] }], expectedOutputs: [{ type: "text", languages: ["en"] }] });
  } catch {
    return "unsupported";
  }
}

/** Needs a user gesture (click). Triggers the one-time model download. */
export async function downloadNano(onProgress?: (ratio: number) => void): Promise<NanoStatus> {
  const lm = LM();
  if (!lm) return "unsupported";
  try {
    await lm.create({
      expectedInputs: [{ type: "text", languages: ["en"] }],
      expectedOutputs: [{ type: "text", languages: ["en"] }],
      monitor(m: EventTarget) { m.addEventListener("downloadprogress", (e) => onProgress?.((e as unknown as { loaded: number }).loaded)); },
    });
  } catch { /* status below tells the truth */ }
  return getNanoStatus();
}
