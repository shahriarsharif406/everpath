import type { LifeDevice, UserProfile } from "../types";

const LIFE_DEVICES: LifeDevice[] = ["ventilator", "oxygen", "dialysis-home", "powered-wheelchair", "other-powered-medical"];

/** score = (# need categories) + 2 x (# distinct life-sustaining device types). Floor/alone/pets add nothing. */
export function complexityScore(p: UserProfile): number {
  const needCount = Object.values(p.needs).filter(Boolean).length;
  const life = new Set(p.devices.map((d) => d.type).filter((t): t is LifeDevice => LIFE_DEVICES.includes(t as LifeDevice)));
  return needCount + 2 * life.size;
}
