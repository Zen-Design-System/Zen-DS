import { typographyStyles } from "../../tokens/typography.generated";
import { scaleKey } from "../_shared/scale";

/*
 * SliderField's framework-free part (the web core, src/core): themes, sizes, the number's steps and text, what the keys
 * do, the pointer's value and the field's state. React's SliderField and the Vue port both draw from it
 * (tools/code-languages/vue-parity.mjs).
 */

export const sliderFieldThemes = ["neutral", "accent"] as const;
export const sliderFieldSizes = ["small", "medium"] as const;
export type SliderFieldTheme = (typeof sliderFieldThemes)[number];
/** CSS / Figma key (the `data-size` value). */
export type SliderFieldSizeKey = (typeof sliderFieldSizes)[number];
/** Short (canonical) or long Figma spelling — both render the same. */
export type SliderFieldSize = "sm" | "md" | "small" | "medium";

/** The label, the number and the typed number's text style (Body/Base/Medium). */
export const sliderFieldTextClass = typographyStyles["Body/Base/Medium"];

/** A press turns into a scrub once the pointer moves this far (px): from then on the fill follows it. */
export const SLIDER_FIELD_SCRUB_DISTANCE = 3;

const decimalsOf = (step: number) => (String(step).split(".")[1] ?? "").length;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** The field's number rules for a min, max and step: snapping, clamping, the default text and the fill's ratio. */
export function sliderFieldScale({ min, max, step, formatValue }: { min: number; max: number; step: number; formatValue?: (value: number) => string }) {
  const decimals = decimalsOf(step);
  return {
    /** A number on the step's grid inside min–max (what arrows, scrubbing and typing set). */
    snap: (next: number) => clamp(Number((Math.round((next - min) / step) * step + min).toFixed(decimals)), min, max),
    /** A controlled value inside min–max (not snapped). */
    clamp: (value: number) => clamp(value, min, max),
    /** The number's text: `formatValue`, else the number with the step's decimals. */
    format: formatValue ?? ((number: number) => number.toFixed(decimals)),
    /** How much of the field the fill covers (0 when the range is empty). */
    ratio: (current: number) => (max > min ? (current - min) / (max - min) : 0),
  };
}

/** The `data-size` key from either spelling. */
export const sliderFieldSize = (size: SliderFieldSize): SliderFieldSizeKey => scaleKey(size, sliderFieldSizes);

/**
 * What a key does on the slider: `{ value }` to set (arrows a step, Shift ten; Page Up / Down ten steps; Home / End the
 * limits; the value is snapped by the caller), `{ type: true }` to start typing (Enter, F2), else null.
 */
export function sliderFieldKey(key: string, shift: boolean, { current, min, max, step }: { current: number; min: number; max: number; step: number }): { value: number } | { type: true } | null {
  const big = shift ? 10 : 1;
  const moves: Record<string, number> = { ArrowRight: step * big, ArrowUp: step * big, ArrowLeft: -step * big, ArrowDown: -step * big, PageUp: step * 10, PageDown: -step * 10 };
  if (key in moves) return { value: current + moves[key] };
  if (key === "Home") return { value: min };
  if (key === "End") return { value: max };
  if (key === "Enter" || key === "F2") return { type: true };
  return null;
}

/** The number under the pointer: the fill spans the whole field (label included), so it is read against the field's box. */
export const sliderFieldPointerValue = (clientX: number, box: { left: number; width: number }, min: number, max: number) =>
  min + clamp((clientX - box.left) / box.width, 0, 1) * (max - min);

/** A typed number (a comma reads as the decimal point), or null when it is not one. */
export function sliderFieldParse(draft: string): number | null {
  const number = Number.parseFloat(draft.replace(",", "."));
  return Number.isFinite(number) ? number : null;
}

/** Figma State: Disabled, Typing (the fill hides), Dragging, else Default. */
export const sliderFieldState = ({ disabled, typing, dragging }: { disabled: boolean; typing: boolean; dragging: boolean }) =>
  disabled ? "disabled" : typing ? "typing" : dragging ? "dragging" : "default";
