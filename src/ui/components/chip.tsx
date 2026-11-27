import type { ComponentChildren } from "preact";
export const Chip = ({ tone = "muted", children }: { tone?: "ok" | "warn" | "bad" | "muted" | "info"; children: ComponentChildren }) => (
  <span class={`chip chip-${tone}`}>{children}</span>
);
