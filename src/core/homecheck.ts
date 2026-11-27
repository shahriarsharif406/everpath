import type { NanoStatus } from "../types";

/** Closed list. The model may ONLY return tags from this list; it never writes instructions. */
export const HOME_TAGS = ["Home_NarrowDoor", "Home_EntryStep", "Home_ClutterPath", "Home_LooseRug", "Home_HeavyHigh", "Home_GlassNearBed"] as const;
export type HomeTag = (typeof HOME_TAGS)[number];
export const isHomeTag = (x: unknown): x is HomeTag => typeof x === "string" && (HOME_TAGS as readonly string[]).includes(x);

export const MAX_PHOTO_EDGE = 512;       // keeps the image well inside the on-device 9216-token input cap
export const MAX_PHOTO_BYTES = 400_000;

const DEFINITIONS: Record<HomeTag, string> = {
  Home_NarrowDoor: "a doorway or passage that looks narrow for a wheelchair or walker",
  Home_EntryStep: "a step, threshold or stairs at an entrance or exit",
  Home_ClutterPath: "boxes, furniture or objects blocking the way to a door",
  Home_LooseRug: "a loose rug, mat or cable on the floor that could cause a trip",
  Home_HeavyHigh: "heavy objects on high shelves or tall furniture that could fall",
  Home_GlassNearBed: "a large window or glass next to a bed or chair",
};

export function buildHomePrompt(): string {
  return [
    "You look at ONE photo of a room in a home. You only tag clearly visible safety issues. You never give advice.",
    "Allowed tags:",
    ...HOME_TAGS.map((t) => `- ${t}: ${DEFINITIONS[t]}`),
    'If the photo is not a room, is dark or blurry, set "photo_clear" to false and "tags" to [].',
    "If you are not sure about a tag, leave it out.",
    'Reply with JSON only: {"photo_clear": true, "tags": ["Home_ClutterPath"]}',
  ].join("\n");
}

export const homeJsonSchema = {
  type: "object",
  properties: { photo_clear: { type: "boolean" }, tags: { type: "array", maxItems: HOME_TAGS.length, items: { type: "string", enum: [...HOME_TAGS] } } },
  required: ["photo_clear", "tags"],
} as const;

export type HomeResult = { ok: true; tags: HomeTag[]; photoClear: boolean } | { ok: false; reason: string };

/** Validates model output. Anything outside the closed list is rejected as a whole (no partial trust). */
export function validateHomeCheck(raw: unknown): HomeResult {
  if (typeof raw === "string" && raw.length > 2000) return { ok: false, reason: "too-large" };
  let data: unknown = raw;
  if (typeof raw === "string") { try { data = JSON.parse(raw); } catch { return { ok: false, reason: "not-json" }; } }
  const d = data as { tags?: unknown; photo_clear?: unknown } | null;
  if (!d || typeof d !== "object" || !Array.isArray(d.tags)) return { ok: false, reason: "bad-shape" };
  if (d.tags.length > HOME_TAGS.length * 2) return { ok: false, reason: "too-many" };
  if (!d.tags.every(isHomeTag)) return { ok: false, reason: "unknown-tag" };
  const photoClear = d.photo_clear !== false;
  return { ok: true, tags: photoClear ? [...new Set(d.tags)] : [], photoClear };
}

export type HomeRoute =
  | { route: "ON_DEVICE"; reason: string }
  | { route: "CLOUD_NEEDS_CONSENT"; reason: string }
  | { route: "MANUAL"; reason: string };

/** Photos stay on the device whenever Nano can read them. A cloud copy only ever happens after an explicit per-photo tap. */
export function decideHomeRoute(i: { nano: NanoStatus; online: boolean; aiEnabledUser: boolean; aiEnabledRemote: boolean; batterySaver: boolean }): HomeRoute {
  if (!i.aiEnabledUser) return { route: "MANUAL", reason: "AI is turned off. Use the checklist." };
  if (i.batterySaver) return { route: "MANUAL", reason: "Battery saver is on. Use the checklist." };
  if (i.nano === "available") return { route: "ON_DEVICE", reason: "Your photo is read on this device. It is never uploaded." };
  if (i.online && i.aiEnabledRemote) return { route: "CLOUD_NEEDS_CONSENT", reason: "This device cannot read photos itself. You can send this one photo to Google AI, or use the checklist." };
  return { route: "MANUAL", reason: "No on-device model and no cloud. Use the checklist." };
}
