import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode, InferenceSource, Schema, type GenerativeModel } from "firebase/ai";
import type { AiRunner } from "../core/orchestrator";
import type { Route } from "../types";
import { getFirebaseApp, initAppCheck, ensureSignedIn } from "./firebase";

const MODE: Record<Exclude<Route, "RULES_ONLY">, (typeof InferenceMode)[keyof typeof InferenceMode]> = {
  ONLY_ON_DEVICE: InferenceMode.ONLY_ON_DEVICE,
  PREFER_ON_DEVICE: InferenceMode.PREFER_ON_DEVICE,
  PREFER_IN_CLOUD: InferenceMode.PREFER_IN_CLOUD,
  ONLY_IN_CLOUD: InferenceMode.ONLY_IN_CLOUD,
};

const cache = new Map<string, GenerativeModel>();

function modelFor(route: Exclude<Route, "RULES_ONLY">, cloudModel: string, schema: object): GenerativeModel {
  const key = `${route}|${cloudModel}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const app = getFirebaseApp();
  if (!app) throw new Error("firebase-not-configured");
  initAppCheck();
  const ai = getAI(app, { backend: new GoogleAIBackend() });
  const jsonSchema = Schema.object({
    properties: {
      selections: Schema.array({
        items: Schema.object({
          properties: { stepId: Schema.string(), variantId: Schema.string(), reasonCode: Schema.string() },
        }),
      }),
    },
  });
  void schema; // the strict per-pack enum schema is enforced again by our validator (V1-V8)
  const m = getGenerativeModel(ai, {
    mode: MODE[route],
    onDeviceParams: { createOptions: { expectedInputs: [{ type: "text", languages: ["en"] }], expectedOutputs: [{ type: "text", languages: ["en"] }] } },
    inCloudParams: { model: cloudModel, generationConfig: { responseMimeType: "application/json", responseSchema: jsonSchema, temperature: 0 } },
  });
  cache.set(key, m);
  return m;
}

export function makeAiRunner(getCloudModel: () => string): AiRunner {
  return async (route, prompt, schema, timeoutMs) => {
    await ensureSignedIn();
    const model = modelFor(route, getCloudModel(), schema);
    const started = performance.now();
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const result = await model.generateContent(prompt, { signal: ctl.signal });
      const src = result.response.inferenceSource;
      return {
        json: result.response.text(),
        inferenceSource: src === InferenceSource.ON_DEVICE ? "ON_DEVICE" : "IN_CLOUD",
        latencyMs: Math.round(performance.now() - started),
      };
    } finally {
      clearTimeout(timer);
    }
  };
}
