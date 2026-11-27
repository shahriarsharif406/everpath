import type { HazardType, NanoStatus, Phase } from "../types";

export const MAX_ALERT_CHARS = 600;
export const ALERT_HAZARDS: (HazardType | "none")[] = ["cyclone", "flood", "winter-power", "heatwave", "none"];
export const ALERT_LEVELS = ["watch", "warning", "emergency", "all-clear", "unknown"] as const;
export const ALERT_TIMES = ["over_48h", "24_to_48h", "6_to_24h", "under_6h", "now", "unknown"] as const;
export type AlertLevel = (typeof ALERT_LEVELS)[number];
export type AlertTime = (typeof ALERT_TIMES)[number];
export interface AlertReading { hazard: HazardType | "none"; level: AlertLevel; time: AlertTime }

const PHASES: Phase[] = ["T-48h", "T-24h", "T-6h", "now", "after"];
export const phaseIndex = (p: Phase) => PHASES.indexOf(p);

/** Text is public official wording, but we still strip phone numbers and e-mail addresses before it can leave the device. */
export function redactForCloud(text: string): string {
  return text.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]").replace(/\+?\d[\d\s().-]{6,}\d/g, "[number]").slice(0, MAX_ALERT_CHARS);
}

export function buildAlertPrompt(text: string): string {
  return [
    "You classify ONE official warning message. You never give advice and never invent details.",
    `Message: """${text.slice(0, MAX_ALERT_CHARS)}"""`,
    `hazard: one of ${ALERT_HAZARDS.join(", ")} (cyclone = cyclone, hurricane, typhoon; flood = flood; winter-power = snow, ice, winter storm, power outage; heatwave = heat; none if unclear).`,
    `level: one of ${ALERT_LEVELS.join(", ")}.`,
    `time: when the hazard is expected: ${ALERT_TIMES.join(", ")}. Use unknown if the message does not say.`,
    'Reply with JSON only: {"hazard":"cyclone","level":"warning","time":"6_to_24h"}',
  ].join("\n");
}

export const alertJsonSchema = {
  type: "object",
  properties: { hazard: { type: "string", enum: ALERT_HAZARDS }, level: { type: "string", enum: [...ALERT_LEVELS] }, time: { type: "string", enum: [...ALERT_TIMES] } },
  required: ["hazard", "level", "time"],
} as const;

export function validateAlertReading(raw: unknown): { ok: true; reading: AlertReading } | { ok: false; reason: string } {
  if (typeof raw === "string" && raw.length > 1000) return { ok: false, reason: "too-large" };
  let d: unknown = raw;
  if (typeof raw === "string") { try { d = JSON.parse(raw); } catch { return { ok: false, reason: "not-json" }; } }
  const o = d as Partial<AlertReading> | null;
  if (!o || typeof o !== "object") return { ok: false, reason: "bad-shape" };
  if (!ALERT_HAZARDS.includes(o.hazard as never) || !(ALERT_LEVELS as readonly string[]).includes(o.level as string) || !(ALERT_TIMES as readonly string[]).includes(o.time as string)) return { ok: false, reason: "unknown-value" };
  return { ok: true, reading: o as AlertReading };
}

/** Deterministic keyword reader. Works offline with no AI and is the cross-check for the model. English + Bangla keywords. */
export function ruleReadAlert(text: string): Partial<AlertReading> {
  const t = text.toLowerCase();
  const out: Partial<AlertReading> = {};
  const hz: [HazardType, RegExp][] = [
    ["cyclone", /cyclone|hurricane|typhoon|storm surge|ঘূর্ণিঝড়|সংকেত/],
    ["flood", /flood|flash flood|বন্যা|জলোচ্ছ্বাস/],
    ["heatwave", /heat ?wave|extreme heat|heat warning|তাপপ্রবাহ/],
    ["winter-power", /blizzard|winter storm|ice storm|snow|freezing|power (cut|outage)|blackout|বিদ্যুৎ বিভ্রাট/],
  ];
  const hits = hz.filter(([, re]) => re.test(t)).map(([h]) => h);
  if (hits.length === 1) out.hazard = hits[0];
  if (/all[ -]clear|has ended|is over|lifted|cancelled|নিরাপদ/.test(t)) out.level = "all-clear";
  else if (/evacuate now|take shelter now|immediate|life[- ]threatening|emergency|take cover/.test(t)) { out.level = "emergency"; out.time = "now"; }
  else if (/warning|signal no|সংকেত/.test(t)) out.level = "warning";
  else if (/watch|advisory|alert/.test(t)) out.level = "watch";
  const h = t.match(/(?:within|in|next)\s+(\d{1,3})\s*(?:hours|hrs|h)\b/);
  if (h && !out.time) { const n = Number(h[1]); out.time = n > 48 ? "over_48h" : n > 24 ? "24_to_48h" : n > 6 ? "6_to_24h" : "under_6h"; }
  return out;
}

export function phaseFromReading(r: AlertReading): Phase | null {
  if (r.level === "all-clear") return "after";
  switch (r.time) {
    case "over_48h": case "24_to_48h": return "T-48h";
    case "6_to_24h": return "T-24h";
    case "under_6h": return "T-6h";
    case "now": return "now";
    default: return r.level === "emergency" ? "now" : null;
  }
}

export interface AlertSuggestion {
  hazard: HazardType | null; phase: Phase | null; severity: "watch" | "warning" | "emergency";
  disagreement: boolean;            // model and keyword reader disagree on the hazard -> user must pick
  wouldLowerStage: boolean;         // suggestion is earlier than the stage already applied -> default is keep current
}

/** Merge model reading with the keyword reader. The model can never make the plan LESS urgent without the user choosing it. */
export function suggestFromReading(model: AlertReading | null, rule: Partial<AlertReading>, current: Phase | null, available: HazardType[]): AlertSuggestion {
  let hazard: HazardType | null = null, disagreement = false;
  const m: HazardType | null = model && model.hazard !== "none" ? (model.hazard as HazardType) : null, r: HazardType | null = (rule.hazard as HazardType | undefined) ?? null;
  if (m && r && m !== r) disagreement = true;
  hazard = disagreement ? null : (m ?? r);
  if (hazard && !available.includes(hazard)) hazard = null;
  const merged: AlertReading = { hazard: hazard ?? "none", level: model?.level && model.level !== "unknown" ? model.level : (rule.level ?? "unknown"), time: model?.time && model.time !== "unknown" ? model.time : (rule.time ?? "unknown") };
  // urgency wins: if either reader says emergency/now, take the more urgent reading
  if (rule.level === "emergency") { merged.level = "emergency"; merged.time = "now"; }
  const phase = phaseFromReading(merged);
  const severity = merged.level === "emergency" ? "emergency" : merged.level === "warning" ? "warning" : "watch";
  const wouldLowerStage = !!(phase && current && phaseIndex(phase) < phaseIndex(current));
  return { hazard, phase, severity, disagreement, wouldLowerStage };
}

export type AlertRoute = { route: "ON_DEVICE" | "IN_CLOUD" | "RULES_ONLY"; reason: string };
export function decideAlertRoute(i: { nano: NanoStatus; online: boolean; aiEnabledUser: boolean; aiEnabledRemote: boolean; cloudConsent: boolean }): AlertRoute {
  if (!i.aiEnabledUser) return { route: "RULES_ONLY", reason: "AI is turned off. Using keyword reading only." };
  if (i.nano === "available") return { route: "ON_DEVICE", reason: "Read on this device. Works offline." };
  if (i.online && i.aiEnabledRemote && i.cloudConsent) return { route: "IN_CLOUD", reason: "No on-device model. Sending only the warning text (numbers removed)." };
  return { route: "RULES_ONLY", reason: "No AI available. Using keyword reading only." };
}
