import data from "../data/emergency-numbers.json";
import type { Region } from "../types";

export interface EmergencyInfo { numbers: string[]; countryName?: string; verified: boolean }

export const COUNTRIES: { code: string; name: string; region: Region }[] = [
  { code: "BD", name: "Bangladesh", region: "BD" }, { code: "US", name: "United States", region: "US" }, { code: "CA", name: "Canada", region: "US" },
  { code: "GB", name: "United Kingdom", region: "UK" }, { code: "DE", name: "Germany", region: "EU" }, { code: "FR", name: "France", region: "EU" },
  { code: "NL", name: "Netherlands", region: "EU" }, { code: "BE", name: "Belgium", region: "EU" }, { code: "ES", name: "Spain", region: "EU" },
  { code: "IT", name: "Italy", region: "EU" }, { code: "AT", name: "Austria", region: "EU" }, { code: "IE", name: "Ireland", region: "EU" },
  { code: "PL", name: "Poland", region: "EU" }, { code: "SE", name: "Sweden", region: "EU" },
];

/** Country first, then region, never empty. `verified` is true only after a human fills verifiedOn in the data file. */
export function emergencyFor(country: string | undefined, region: Region): EmergencyInfo {
  const c = country ? (data.byCountry as Record<string, { numbers: string[]; name: string }>)[country] : undefined;
  const verified = data.verifiedOn !== null;
  if (c) return { numbers: c.numbers, countryName: c.name, verified };
  return { numbers: (data.byRegion as Record<Region, string[]>)[region], verified };
}
