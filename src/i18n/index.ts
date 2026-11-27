import type { Lang } from "../types";

type Dict = Record<string, unknown>;

const packModules = import.meta.glob("./packs/*.json", { eager: true, import: "default" }) as Record<string, Dict>;
const uiModules = import.meta.glob("./ui.*.json", { eager: true, import: "default" }) as Record<string, Dict>;

function index(mods: Record<string, Dict>, re: RegExp) {
  const out: Record<string, Dict> = {};
  for (const [path, mod] of Object.entries(mods)) {
    const m = re.exec(path);
    if (m) out[m[1]!] = { ...(out[m[1]!] ?? {}), ...mod };
  }
  return out;
}

/** Merged dictionaries per language: pack texts + UI strings. */
export const dictionaries: Record<string, Dict> = (() => {
  const packs = index(packModules, /\.\/packs\/[a-z0-9-]+\.([a-z]+)\.json$/);
  const ui = index(uiModules, /\.\/ui\.([a-z]+)\.json$/);
  const langs = new Set([...Object.keys(packs), ...Object.keys(ui)]);
  return Object.fromEntries([...langs].map((l) => [l, { ...(ui[l] ?? {}), ...(packs[l] ?? {}) }]));
})();

/** t(): requested language -> verified English -> the key itself (never blank, never AI-translated). */
export function t(key: string, lang: Lang = "en", dicts: Record<string, Dict> = dictionaries): string {
  const pick = (l: string) => {
    const v = dicts[l]?.[key];
    return typeof v === "string" && v.trim() ? v : undefined;
  };
  const hit = pick(lang);
  if (hit) return hit;
  const en = pick("en");
  if (en) {
    if (lang !== "en" && typeof console !== "undefined") console.warn(`[i18n] missing "${key}" for ${lang}; using English`);
    return en;
  }
  return key;
}
