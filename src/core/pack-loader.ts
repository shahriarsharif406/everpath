import Ajv from "ajv";
import schema from "../packs/pack.schema.json";
import type { HazardPack } from "../types";

const ajv = new Ajv({ allErrors: true });
const validate = ajv.compile(schema);

export class PackError extends Error {}

/** Parses and structurally validates a pack; also checks cross-references. Throws PackError with a readable message. */
export function loadPack(raw: unknown): HazardPack {
  if (!validate(raw)) {
    throw new PackError("Invalid pack: " + (validate.errors ?? []).map((e) => `${e.instancePath || "/"} ${e.message}`).join("; "));
  }
  const pack = raw as unknown as HazardPack;
  const sourceIds = new Set(pack.sources.map((s) => s.id));
  const stepIds = new Set<string>();
  for (const s of pack.steps) {
    if (stepIds.has(s.id)) throw new PackError(`Invalid pack: duplicate step id ${s.id}`);
    stepIds.add(s.id);
    if (s.variants[0]?.id !== "default") throw new PackError(`Invalid pack: step ${s.id} variants[0] must be "default"`);
    for (const id of s.sourceIds) if (!sourceIds.has(id)) throw new PackError(`Invalid pack: step ${s.id} references unknown source ${id}`);
  }
  return pack;
}
