import { typographyStyles } from "../../tokens/typography.generated";
import type { ZenLabels } from "../_shared/labels";
import type { ColorOption } from "../ColorSelector/model";
import { colorFormats, formatChannels, hexToHsb, hexToRgb, normalizeHex, type ColorFormat, type Hsb } from "./color";

/*
 * ColorPicker's framework-free part (the web core, src/core): the colour maths (color.ts: hex, RGB, HSB and HSL, the
 * Format channels and their parsing, re-exported here), the value as the picker keeps it, the Saturation area's keys,
 * pointer and attributes, the Format's options and channel fields, the saved colours, the root's role and name, and
 * the popover's DOM lookups. React's ColorPicker and the Vue port both draw from it (tools/code-languages/vue-parity.mjs).
 */

export * from "./color";

const FORMAT_LABELS: Record<ColorFormat, string> = { hex: "Hex", rgb: "RGB", hsl: "HSL", hsb: "HSB" };
/** The Format select's options (Hex · RGB · HSL · HSB). */
export const colorPickerFormatOptions = colorFormats.map((key) => ({ value: key, label: FORMAT_LABELS[key] }));

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** A controlled value as the picker keeps it, `"#RRGGBB"` (black when it is no colour); undefined when uncontrolled. */
export const colorPickerValue = (value: string | undefined) => (value === undefined ? undefined : normalizeHex(value) ?? "#000000");
/** The first value when uncontrolled, `"#RRGGBB"` (black when it is no colour). */
export const colorPickerDefaultValue = (defaultValue: string) => normalizeHex(defaultValue) ?? "#000000";
/** The HSB the picker starts from for a value. */
export const colorPickerInitialHsb = (hex: string): Hsb => hexToHsb(hex) ?? { h: 0, s: 0, b: 0 };
/** A grey has no hue: it keeps the one the picker shows, so the hue slider does not jump to red. */
export const colorPickerKeepHue = (next: Hsb, current: Hsb): Hsb => (next.s === 0 ? { ...next, h: current.h } : next);

/** The Saturation area as a 2D slider: ← → saturation, ↑ ↓ brightness (Shift for 10 steps), Home/End, Page Up/Down. */
export function colorPickerAreaKey(hsb: Hsb, key: string, shiftKey: boolean): Hsb | null {
  const step = shiftKey ? 0.1 : 0.01;
  const moves: Record<string, Partial<Hsb>> = {
    ArrowRight: { s: clamp(hsb.s + step) }, ArrowLeft: { s: clamp(hsb.s - step) },
    ArrowUp: { b: clamp(hsb.b + step) }, ArrowDown: { b: clamp(hsb.b - step) },
    Home: { s: 0 }, End: { s: 1 }, PageUp: { b: clamp(hsb.b + 0.1) }, PageDown: { b: clamp(hsb.b - 0.1) },
  };
  const move = moves[key];
  return move ? { ...hsb, ...move } : null;
}

/** A pointer at (x, y) on the area's box: saturation grows to the right, brightness upwards. */
export function colorPickerAreaPoint(hsb: Hsb, box: { left: number; top: number; width: number; height: number }, clientX: number, clientY: number): Hsb {
  return { ...hsb, s: clamp((clientX - box.left) / box.width), b: clamp(1 - (clientY - box.top) / box.height) };
}

/** What the area renders: its slider value and text, the hue it is painted with and where the handle sits. */
export function colorPickerArea(hsb: Hsb, labels: ZenLabels): {
  label: string;
  valueNow: number;
  valueText: string;
  hueStyle: { "--zen-color-picker-hue": string };
  handleStyle: { left: string; top: string };
} {
  const saturation = Math.round(hsb.s * 100);
  const brightness = Math.round(hsb.b * 100);
  return {
    label: labels.saturationBrightness,
    valueNow: saturation,
    valueText: labels.saturationBrightnessValue(saturation, brightness),
    hueStyle: { "--zen-color-picker-hue": `hsl(${Math.round(hsb.h)} 100% 50%)` },
    handleStyle: { left: `${hsb.s * 100}%`, top: `${(1 - hsb.b) * 100}%` },
  };
}

/** The Format's channel fields: the letter inside each, its accessible name and the value it shows. */
export function colorPickerChannels(hsb: Hsb, format: ColorFormat, labels: ZenLabels): { key: string; letter: string; name: string; value: string }[] {
  const channelNames: Record<ColorFormat, [string, string][]> = {
    hex: [["#", labels.hexValue]],
    rgb: [["R", labels.red], ["G", labels.green], ["B", labels.blue]],
    hsl: [["H", labels.hue], ["S", labels.saturation], ["L", labels.lightness]],
    hsb: [["H", labels.hue], ["S", labels.saturation], ["B", labels.brightness]],
  };
  const channels = formatChannels(hsb, format);
  return channelNames[format].map(([letter, name], index) => ({ key: `${format}-${letter}-${index}`, letter, name, value: channels[index] }));
}

/** A hex colour's check contrast on a ColorSelector swatch: a light colour takes the dark check. */
export function colorPickerContrast(hex: string): ColorOption["contrast"] {
  const rgb = hexToRgb(hex);
  if (!rgb) return undefined;
  const luminance = (0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b) / 255;
  return luminance > 0.6 ? "dark" : "light";
}

/** The saved colours as `"#RRGGBB"`; anything that is no colour is dropped. */
export const colorPickerSaved = (savedColors: string[]) => savedColors.map((color) => normalizeHex(color)).filter((color): color is string => Boolean(color));
/** The saved colours as ColorSelector swatches. */
export const colorPickerSavedOptions = (saved: string[]): ColorOption[] => saved.map((color) => ({ value: color, label: color, contrast: colorPickerContrast(color) }));
/** The saved row's label (Body/Small/Medium). */
export const colorPickerSavedLabelClass = `zen-color-picker__saved-label ${typographyStyles["Body/Small/Medium"]}`;

/** The root's role and name: a dialog as a popover, a group inline; `aria-labelledby` wins over the name. */
export function colorPickerRoot({ inline, ariaLabel, ariaLabelledBy, labels }: { inline: boolean; ariaLabel?: string; ariaLabelledBy?: string; labels: ZenLabels }): {
  role: "group" | "dialog";
  "aria-label": string | undefined;
  "aria-labelledby": string | undefined;
  "data-placement": "inline" | "popover";
} {
  return {
    role: inline ? "group" : "dialog",
    "aria-label": ariaLabelledBy ? undefined : ariaLabel ?? labels.chooseColour,
    "aria-labelledby": ariaLabelledBy,
    "data-placement": inline ? "inline" : "popover",
  };
}

/** The box the popover sits under (DOM): a field's input box, else the anchor itself. */
export const colorPickerAnchorBox = (anchor: HTMLElement | null | undefined): HTMLElement | null => anchor?.querySelector<HTMLElement>(".zen-input__control") ?? anchor ?? null;

/** A pointer-down outside the picker and its anchor (DOM): light dismiss. */
export const colorPickerIsOutside = (target: Node | null, root: HTMLElement | null, anchor: HTMLElement | null | undefined) =>
  Boolean(target) && !root?.contains(target) && !anchor?.contains(target);

/** Where Escape sends focus (DOM): the anchor's first control, when focus is inside the picker (a click outside keeps it). */
export const colorPickerReturnTarget = (root: HTMLElement | null, anchor: HTMLElement | null | undefined): HTMLElement | null | undefined =>
  root?.contains(document.activeElement) ? anchor?.querySelector<HTMLElement>("input, button, [tabindex]:not([tabindex='-1'])") : null;
