import floodRaw from "../../src/packs/flood.v1.json";
import { defaultProfile } from "../../src/core/profile";
import { loadPack } from "../../src/core/pack-loader";
import type { HazardPack, UserProfile } from "../../src/types";

export const NOW = new Date("2026-11-23T10:00:00Z");
const iso = NOW.toISOString();

export function profileA(): UserProfile {
  return {
    ...defaultProfile("a", iso), region: "BD", country: "BD", language: "en",
    needs: { mobility: "wheelchair-manual" }, home: { floor: 2, liftAvailable: false, livesAlone: true, pets: false },
  };
}
export function profileB(): UserProfile {
  return {
    ...profileA(), id: "b", needs: { mobility: "wheelchair-manual", hearing: "deaf" },
    devices: [{ id: "d1", type: "ventilator", backupPower: ["spare-battery"] }],
  };
}
export function profileC(): UserProfile {
  return { ...defaultProfile("c", iso), region: "EU", country: "DE", language: "de" };
}

/** The shipped flood pack with every step approved (as after human verification). */
export function approvedFlood(): HazardPack {
  const pack = loadPack(JSON.parse(JSON.stringify(floodRaw)));
  pack.steps.forEach((s) => (s.reviewStatus = "approved"));
  return pack;
}
