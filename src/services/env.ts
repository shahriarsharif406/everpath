import type { EnvState } from "../core/orchestrator";

interface NetInfo { effectiveType?: string; rtt?: number }
interface BatteryMgr { level: number; charging: boolean }

export async function readEnv(partial: Pick<EnvState, "nano" | "aiEnabledUser" | "aiEnabledRemote" | "validationFailures" | "configSource" | "batterySaver">): Promise<EnvState> {
  const nav = navigator as Navigator & { connection?: NetInfo; getBattery?: () => Promise<BatteryMgr> };
  let battery: EnvState["battery"];
  try {
    const b = await nav.getBattery?.();
    if (b) battery = { level: b.level, charging: b.charging };
  } catch { /* not available */ }
  return { ...partial, online: navigator.onLine, effectiveType: nav.connection?.effectiveType, rttMs: nav.connection?.rtt, battery };
}
