import type { HazardType, UserProfile } from "../types";

/** Closed allow-list. Nothing outside this set may ever be produced by profileToTags(). */
export const TAG_ALLOW_LIST = [
  "Mobility_WheelchairManual", "Mobility_WheelchairPowered", "Mobility_Walker", "Mobility_LimitedStairs",
  "Vision_Low", "Vision_Blind", "Hearing_HardOfHearing", "Hearing_Deaf", "Speech_Limited", "Speech_None",
  "Cognitive_SimpleLanguage", "Cognitive_SupportPerson",
  "Device_Ventilator", "Device_Oxygen", "Device_DialysisHome", "Device_PoweredWheelchair", "Device_OtherPowered",
  "Floor_Ground", "Floor_1", "Floor_2plus", "Lift_Yes", "Lift_No", "Alone_Yes", "Alone_No", "Pets_Yes",
  "Region_BD", "Region_EU", "Region_US", "Region_UK",
  "Home_NarrowDoor", "Home_EntryStep", "Home_ClutterPath", "Home_LooseRug", "Home_HeavyHigh", "Home_GlassNearBed",
] as const;

export const HAZARD_TOKENS: Record<HazardType, string> = {
  flood: "Hazard_Flood", cyclone: "Hazard_Cyclone", "winter-power": "Hazard_WinterPower", heatwave: "Hazard_Heatwave",
};

const MOBILITY: Record<string, string> = {
  "wheelchair-manual": "Mobility_WheelchairManual", "wheelchair-powered": "Mobility_WheelchairPowered",
  walker: "Mobility_Walker", "limited-stairs": "Mobility_LimitedStairs",
};
const VISION: Record<string, string> = { low: "Vision_Low", blind: "Vision_Blind" };
const HEARING: Record<string, string> = { "hard-of-hearing": "Hearing_HardOfHearing", deaf: "Hearing_Deaf" };
const SPEECH: Record<string, string> = { limited: "Speech_Limited", none: "Speech_None" };
const COGNITIVE: Record<string, string> = {
  "needs-simple-language": "Cognitive_SimpleLanguage", "needs-support-person": "Cognitive_SupportPerson",
};
const DEVICE: Record<string, string> = {
  ventilator: "Device_Ventilator", oxygen: "Device_Oxygen", "dialysis-home": "Device_DialysisHome",
  "powered-wheelchair": "Device_PoweredWheelchair", "other-powered-medical": "Device_OtherPowered",
};

/** Tags describing the user's STATED situation. Safe to send (anonymized) to the cloud. */
export function profileToTags(p: UserProfile): string[] {
  const t = new Set<string>();
  const n = p.needs;
  if (n.mobility && MOBILITY[n.mobility]) t.add(MOBILITY[n.mobility]!);
  if (n.vision && VISION[n.vision]) t.add(VISION[n.vision]!);
  if (n.hearing && HEARING[n.hearing]) t.add(HEARING[n.hearing]!);
  if (n.speech && SPEECH[n.speech]) t.add(SPEECH[n.speech]!);
  if (n.cognitive && COGNITIVE[n.cognitive]) t.add(COGNITIVE[n.cognitive]!);
  for (const d of p.devices) if (DEVICE[d.type]) t.add(DEVICE[d.type]!);
  t.add(p.home.floor <= 0 ? "Floor_Ground" : p.home.floor === 1 ? "Floor_1" : "Floor_2plus");
  t.add(p.home.liftAvailable ? "Lift_Yes" : "Lift_No");
  t.add(p.home.livesAlone ? "Alone_Yes" : "Alone_No");
  if (p.home.pets) t.add("Pets_Yes");
  t.add(`Region_${p.region}`);
  for (const h of p.homeCheck?.tags ?? []) if ((TAG_ALLOW_LIST as readonly string[]).includes(h) && h.startsWith("Home_")) t.add(h);
  return [...t];
}

/** Tags used for local rule matching only: also honours the simple-language display preference. */
export function matchingTags(p: UserProfile): string[] {
  const t = new Set(profileToTags(p));
  if (p.prefs.simpleLanguage) t.add("Cognitive_SimpleLanguage");
  return [...t];
}

export function defaultProfile(id: string, now: string): UserProfile {
  return {
    schemaVersion: 1, id, region: "EU", country: "DE", language: "en", needs: {}, devices: [],
    home: { floor: 0, liftAvailable: false, livesAlone: false, pets: false }, contacts: [],
    consent: { cloudAi: false, analytics: false, decidedAt: now },
    prefs: { highContrast: false, textScale: 1, simpleLanguage: false, reducedMotion: false, batterySaver: false, tts: false },
    updatedAt: now,
  };
}
