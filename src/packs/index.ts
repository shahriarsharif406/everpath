import floodRaw from "./flood.v1.json";
import cycloneRaw from "./cyclone.v1.json";
import winterRaw from "./winter-power.v1.json";
import heatRaw from "./heatwave.v1.json";
import { loadPack } from "../core/pack-loader";
import type { HazardPack, HazardType, Region } from "../types";

/** Demo override: marks steps approved IN MEMORY so the AI path can be shown before human verification.
 *  Off by default. When on, the UI shows a permanent banner. Never use for a real release. */
export const DEMO_APPROVE = import.meta.env.VITE_DEMO_APPROVE_PACK === "true";

const RAW: Record<HazardType, unknown> = { flood: floodRaw, cyclone: cycloneRaw, "winter-power": winterRaw, heatwave: heatRaw };
export const HAZARDS: HazardType[] = ["flood", "cyclone", "winter-power", "heatwave"];

const cache = new Map<HazardType, HazardPack>();
export function getPack(h: HazardType): HazardPack {
  let p = cache.get(h);
  if (!p) {
    p = loadPack(JSON.parse(JSON.stringify(RAW[h])));
    if (DEMO_APPROVE) p.steps.forEach((s) => (s.reviewStatus = "approved"));
    cache.set(h, p);
  }
  return p;
}
export const hazardsForRegion = (r: Region): HazardType[] => HAZARDS.filter((h) => getPack(h).regions.includes(r));
export const defaultHazard = (r: Region): HazardType => (r === "BD" ? "cyclone" : "flood");
