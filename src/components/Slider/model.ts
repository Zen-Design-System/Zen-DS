import { typographyStyles } from "../../tokens/typography.generated";
import { scaleKey } from "../_shared/scale";

/*
 * Slider's framework-free part (the web core, src/core): themes, sizes, and what the root, the track and the limits
 * render for a set of props. React's Slider and the Vue port both draw from it (tools/code-languages/vue-parity.mjs).
 * Keyboard, pointer drag and the screen-reader value come from the native range input both render.
 */

export const sliderThemes = ["neutral", "accent", "white"] as const;
export const sliderSizes = ["small", "medium", "large"] as const;
export type SliderTheme = (typeof sliderThemes)[number];
/** CSS / Figma key (the `data-size` value). */
type SliderSizeKey = (typeof sliderSizes)[number];
/** Short (canonical) or long Figma spelling — both render the same. */
export type SliderSize = "sm" | "md" | "lg" | "small" | "medium" | "large";

/** The min/max labels under the rail (Caption/Regular). */
export const sliderLimitsClass = `zen-slider__limits ${typographyStyles["Caption/Regular"]}`;

/**
 * The `data-size` key, the drawn theme (White has no Small: it draws Neutral), the value clamped to min–max, the filled
 * ratio (0 when the range is empty) and whether the track shows its icon (Medium and Large only).
 */
export function sliderModel({ value, min, max, size, theme }: { value: number; min: number; max: number; size: SliderSize; theme: SliderTheme }): {
  size: SliderSizeKey;
  theme: SliderTheme;
  current: number;
  ratio: number;
  showsIcon: boolean;
} {
  const key = scaleKey(size, sliderSizes);
  const current = Math.min(max, Math.max(min, value));
  const ratio = max > min ? (current - min) / (max - min) : 0;
  return { size: key, theme: theme === "white" && key === "small" ? "neutral" : theme, current, ratio, showsIcon: key !== "small" };
}
