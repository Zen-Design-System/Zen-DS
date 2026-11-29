import { scaleKey } from "../_shared/scale";

/*
 * ColorSwatch's framework-free part (the web core, src/core): its sizes and what its one `<span>` renders for a colour,
 * a size and a name. React's ColorSwatch and the Vue port both draw from it (tools/code-languages/vue-parity.mjs).
 */

export const colorSwatchSizes = ["small", "medium", "large"] as const;
type ColorSwatchSizeKey = (typeof colorSwatchSizes)[number];
/** Short (canonical) or long Figma spelling — both render the same. */
export type ColorSwatchSize = "sm" | "md" | "lg" | "small" | "medium" | "large";

/**
 * The swatch's own attributes, which win over the caller's: the `data-size` key, `role="img"` and the name when it is
 * named (else hidden from assistive technology, as decoration), and the colour as `--zen-swatch-color`.
 */
export function colorSwatchRoot({ color, size, ariaLabel }: { color: string; size: ColorSwatchSize; ariaLabel?: string }): {
  size: ColorSwatchSizeKey;
  role: "img" | undefined;
  "aria-label": string | undefined;
  "aria-hidden": true | undefined;
  colorStyle: { "--zen-swatch-color": string };
} {
  return {
    size: scaleKey(size, colorSwatchSizes),
    role: ariaLabel ? "img" : undefined,
    "aria-label": ariaLabel,
    "aria-hidden": ariaLabel ? undefined : true,
    colorStyle: { "--zen-swatch-color": color },
  };
}
