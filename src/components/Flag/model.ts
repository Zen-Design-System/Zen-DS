import { scaleKey } from "../_shared/scale";

/*
 * Flag's framework-free part (the web core, src/core): sizes, the flag data loaded once on first use, the placeholder
 * circle, and what the root `<svg>` renders. React's Flag and the Vue port both draw from it and share one loaded copy
 * (tools/code-languages/vue-parity.mjs).
 */

export const flagSizes = ["small", "medium", "large"] as const;
type FlagSizeKey = (typeof flagSizes)[number];
/** Short (canonical) or long Figma spelling — both render the same. */
export type FlagSize = "sm" | "md" | "lg" | "small" | "medium" | "large";

// The 260 flags (≈330 KB of SVG) load once, on first use, so apps that never show a flag don't ship them.
let flagData: Record<string, string> | null = null;
let loading: Promise<Record<string, string>> | null = null;

/** Loads the flag data (once); resolves to the markup of every flag by its Figma name. */
export const loadFlags = () => (loading ??= import("./flagData").then((module) => (flagData = module.default)));

/** True once the flag data has loaded. */
export const flagsLoaded = () => flagData !== null;

/** The flag's markup when the data has loaded and knows the name, else null. */
export const loadedFlag = (name: string): string | null => flagData?.[name] ?? null;

/** Until the flag data has loaded, the same circle shows in Neutral/Subtle. */
export const flagPlaceholder = '<circle cx="12" cy="12" r="12" class="zen-flag__placeholder"/>';

/** The root `<svg>`'s own attributes (they win over the caller's) and its inner markup. */
export function flagModel({ size, label, markup }: { size: FlagSize; label?: string; markup: string | null }) {
  const key: FlagSizeKey = scaleKey(size, flagSizes);
  return {
    attributes: {
      "data-size": key,
      "data-loading": markup ? undefined : "true",
      viewBox: "0 0 24 24",
      role: label ? "img" : undefined,
      "aria-label": label,
      "aria-hidden": label ? undefined : true,
      focusable: "false",
    } as const,
    // Trusted, generated markup (scripts/build-flags.mjs rejects scripts, handlers and foreign objects).
    html: markup ?? flagPlaceholder,
  };
}
