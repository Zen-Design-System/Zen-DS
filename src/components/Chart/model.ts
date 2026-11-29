import { scaleKey } from "../_shared/scale";

/*
 * The chart family's framework-free part (the web core, src/core): the data types, the palette and the area fades,
 * number formats, the axis scale, ring sizes, keyboard selection and the draw-in keys
 * (docs/research/chart-family-spec-2026-10-12.md §2–4). chartCore.tsx re-exports it for the charts; MetricCard's marks
 * and the Vue port draw from it too. What each chart draws for its props is in charts.ts; measuring in measure.ts.
 */

export interface ChartPoint {
  label: string;
  value: number;
  /** BarChart: a forecast or a period not closed yet, drawn hatched (Figma .Chart/Hatch: Border/Neutral/Pale stripes on
   *  Support/Neutral/Pale). */
  projected?: boolean;
  /** BarChart: the goal for this bar, drawn as a hatched track behind it; the Tooltip reads "value of target". */
  target?: number;
}
/** How a LineChart fills the area under its line: `area` (Figma's fade, Accent/Solid at the top to Accent/Subtle at the
 *  baseline, at 30%) or `none`. `gradient` is deprecated (the area itself is the fade) and draws the same area. */
export type ChartFill = "area" | "none" | "gradient";
export interface ChartSeries {
  id: string;
  label: string;
  /** CSS colour; defaults walk the Figma colour styles Color Chart Sector/Primary · Secondary · Tertiary … Septenary. */
  color?: string;
}
/** A LineChart comparison: a dashed line over the same periods (last year, the plan), one value per point, in order. */
export interface ChartCompare { label: string; values: number[] }
/** One period of a stacked chart: a value per series id. */
export interface ChartDatum { label: string; values: Record<string, number> }
/** @deprecated Use ChartDatum (the same shape). */
export type ChartStack = ChartDatum;
/** One share of a DonutChart, or one ring of a RadialChart. */
export interface ChartSlice { id: string; label: string; value: number; color?: string }
/** Where a chart's legend sits. Top and bottom for every chart; start and end (beside the drawing) for Donut and Radial. */
export type ChartLegendPosition = "top" | "bottom" | "start" | "end";

/** One goal of a BulletChart: what it measures, where it stands and where it should be. */
export interface ChartBullet {
  /** The goal's name ("Revenue", "New clients"). */
  label: string;
  /** Where it stands now: the bar. */
  value: number;
  /** Where it should be: the tick. */
  target: number;
  /** The value the full track stands for. Default: a round number at least 10% above the larger of value and target, so
   *  the tick never sits on the track's end (900 → 1,000, 24 → 30, 85 → 100). */
  max?: number;
}

export interface ChartComboDatum { label: string; bar: number; line: number }

/** The Figma colour styles "Color Chart Sector/Primary … Septenary", in order: Chart/Sector/Primary, Chart/Sector/Secondary,
 *  Support Cyan, Violet, Yellow and Orange Solid, Support Green Soft. Figma paints chart marks with those styles.
 *  Sectors 3–7 read `--zen-chart-sector-tertiary … -septenary` first (a Zen Studio project's theme sets them; nothing in
 *  tokens.css does), so an app without them gets exactly these colours. */
export const chartPalette = [
  "var(--zen-chart-sector-primary, #ff66d4)",
  "var(--zen-chart-sector-secondary, #111)",
  "var(--zen-chart-sector-tertiary, var(--zen-color-background-support-cyan-solid, #21b8d8))",
  "var(--zen-chart-sector-quaternary, var(--zen-color-background-support-violet-solid, #7a5af8))",
  "var(--zen-chart-sector-quinary, var(--zen-color-background-support-yellow-solid, #f5b800))",
  "var(--zen-chart-sector-senary, var(--zen-color-background-support-orange-solid, #f5832a))",
  "var(--zen-chart-sector-septenary, var(--zen-color-background-support-green-soft, #acdaae))",
] as const;

/** Figma Color on the chart sets that lead with the first two sector styles (Bar, Stack-Bar, Area, Grouped-Bar, Combo,
 *  Donut, Radial, Gauge, Funnel, Bullet; the user 2026-10-17: "dùng secondary trước, hover là primary"): `primary` keeps
 *  the palette in order; `secondary` swaps its first two — what was Color Chart Sector/Primary takes Sector/Secondary and
 *  the other way round — so a Neutral Deep chart takes the brand colour as its highlight. Sectors 3–7 stay. */
export type ChartPaletteName = "primary" | "secondary";

/** The palette slot of the item at `index`: in order, the first two swapped under `palette="secondary"`. */
export const paletteSlot = (index: number, palette: ChartPaletteName = "primary") => {
  const slot = index % chartPalette.length;
  return palette === "secondary" && slot < 2 ? 1 - slot : slot;
};

/** The sector colour at `index` of a palette (Figma Color): `sectorAt(0, "secondary")` is Chart/Sector/Secondary. */
export const sectorAt = (index: number, palette?: ChartPaletteName) => chartPalette[paletteSlot(index, palette)];

/** The colour of the series (or slice) at `index`: its own colour, else the palette in order (Figma Color: `palette`). */
export const colourAt = (item: { color?: string } | undefined, index: number, palette?: ChartPaletteName) => item?.color ?? sectorAt(index, palette);

/** "1.2K" from 1,000 up, else the value to one decimal at most (a mean of 306.666… reads "306.7"). */
export const defaultFormat = (value: number) => (Math.abs(value) >= 1000 ? `${Math.round(value / 100) / 10}K` : `${Math.round(value * 10) / 10}`);

/** A number format written as text, so a Zen Studio page (which holds literals, never functions) can set it: `compact`
 *  "128.4K" (the default), `currency` "$128.4K" in the `currency` prop's currency, `percent` "41%" (the value is already
 *  a percentage). The user 2026-10-23: a literal preset, no function-writing dialect. */
export type ChartFormatPreset = "compact" | "currency" | "percent";
/** How a chart reads its numbers: a function (`(value) => string`), or a preset a page can write as text. */
export type ChartFormat = ((value: number) => string) | ChartFormatPreset;

const SYMBOLS = new Map<string, string>();
/** A currency's narrow symbol ("$", "€", "₫"); a code with no symbol ("CHF") keeps a no-break space before the figure. */
function currencySymbol(currency: string) {
  const code = currency.toUpperCase();
  let symbol = SYMBOLS.get(code);
  if (symbol === undefined) {
    try {
      symbol = new Intl.NumberFormat("en-US", { style: "currency", currency: code, currencyDisplay: "narrowSymbol" }).formatToParts(0).find((part) => part.type === "currency")?.value ?? code;
    } catch {
      symbol = code; // not an ISO 4217 code: its letters, as written
    }
    if (/^[A-Z]{2,}$/i.test(symbol)) symbol = `${symbol}\u00a0`;
    SYMBOLS.set(code, symbol);
  }
  return symbol;
}

/** `format` as a function: the function itself, or the preset's (compact numbers as defaultFormat). A `currency` without
 *  a `format` reads as the currency preset; `currency` defaults to USD. */
export function formatOf(format: ChartFormat | undefined, currency?: string): (value: number) => string {
  if (typeof format === "function") return format;
  const preset = format ?? (currency ? "currency" : "compact");
  if (preset === "currency") {
    const symbol = currencySymbol(currency || "USD");
    return (value) => `${value < 0 ? "-" : ""}${symbol}${defaultFormat(Math.abs(value))}`;
  }
  if (preset === "percent") return (value) => `${defaultFormat(value)}%`;
  return defaultFormat;
}

/** A key that changes when the drawn values change, so the marks layer re-mounts and draws itself in again. */
export const signatureOf = (values: readonly unknown[]) => JSON.stringify(values);

/** The custom property of a mark's stagger index (`--zen-chart-i`; chart.css multiplies a motion token by it). */
export const staggerVars = (index: number) => ({ "--zen-chart-i": index });

/** A mark's style: its stagger index first, then its own properties (React's staggerStyle). */
export const staggerStyleOf = <Extra extends object>(index: number, extra?: Extra) => ({ ...staggerVars(index), ...extra });

/** The fade under an area, per palette slot (Figma Chart/Line-Chart's Trend and Chart/Area-Chart, 2026-10-14): a
 *  vertical gradient from a Solid colour at the area's highest point to its Subtle at the baseline, the whole area at 30%
 *  (chart.css). Figma binds Background/Accent, Background/Neutral and Background/Support/Cyan Solid → Subtle for the first
 *  three bands; the later slots fade their palette hue the same way (Green Soft → Green Subtle; a project's sector to its
 *  `-subtle`). */
export const chartFades = [
  ["var(--zen-color-background-accent-solid-default, #ff66d4)", "var(--zen-color-background-accent-subtle-default, rgb(255 102 212 / 12%))"],
  ["var(--zen-color-background-neutral-solid-default, #111)", "var(--zen-color-background-neutral-subtle-default, rgb(2 2 2 / 7%))"],
  [chartPalette[2], "var(--zen-chart-sector-tertiary-subtle, var(--zen-color-background-support-cyan-subtle, rgb(0 168 236 / 16%)))"],
  [chartPalette[3], "var(--zen-chart-sector-quaternary-subtle, var(--zen-color-background-support-violet-subtle, rgb(122 90 248 / 16%)))"],
  [chartPalette[4], "var(--zen-chart-sector-quinary-subtle, var(--zen-color-background-support-yellow-subtle, rgb(245 184 0 / 16%)))"],
  [chartPalette[5], "var(--zen-chart-sector-senary-subtle, var(--zen-color-background-support-orange-subtle, rgb(245 131 42 / 16%)))"],
  [chartPalette[6], "var(--zen-chart-sector-septenary-subtle, var(--zen-color-background-support-green-subtle, rgb(172 218 174 / 16%)))"],
] as const;

/** The fade of the series at `index`: the palette slot's Solid → Subtle (under `palette="secondary"` the first area takes
 *  the Neutral pair and the second the Accent pair, as Figma Area-Chart Color=Secondary), or a series' own `color` fading
 *  to 16% of itself (about the Support ramps' Subtle). */
export const fadeAt = (item: { color?: string } | undefined, index: number, palette?: ChartPaletteName) => {
  if (item?.color) return { top: item.color, bottom: item.color, bottomOpacity: 0.16 };
  const [top, bottom] = chartFades[paletteSlot(index, palette)];
  return { top, bottom, bottomOpacity: undefined };
};

/** An area fade as SVG gradient stops (ChartFade): top → bottom over the area's own bounds (objectBoundingBox,
 *  x1 0 y1 0 x2 0 y2 1), as Figma's linear gradient on the area vector. */
export const fadeStops = ({ top, bottom, bottomOpacity }: { top: string; bottom: string; bottomOpacity?: number }) => [
  { offset: "0", style: { stopColor: top } },
  { offset: "1", style: { stopColor: bottom, stopOpacity: bottomOpacity } },
];

/** A ring chart's diameter steps (Figma Donut-Chart / Radial-Chart Size; the user 2026-10-16). */
export const chartRingSizes = ["small", "medium", "large", "xlarge"] as const;
/** Small 120 · Medium 168 (default) · Large 240 · XLarge 320 px, in either spelling (`sm` … `xl`). */
export type ChartRingSize = (typeof chartRingSizes)[number] | "sm" | "md" | "lg" | "xl";
const RING_SIZE_PX: Record<(typeof chartRingSizes)[number], number> = { small: 120, medium: 168, large: 240, xlarge: 320 };

/** A ring's diameter in px and its step (which centre text it fits): a named size, or a number of px (the nearest step). */
export function ringSize(size: ChartRingSize | number | undefined): { px: number; step: (typeof chartRingSizes)[number] } {
  if (typeof size === "number") return { px: size, step: size < 144 ? "small" : size < 204 ? "medium" : size < 280 ? "large" : "xlarge" };
  const key = scaleKey(size ?? "medium", chartRingSizes);
  const step = (chartRingSizes as readonly string[]).includes(key) ? key : "medium";
  return { px: RING_SIZE_PX[step], step };
}

/** Round the axis max up to a nice scale: the smallest top a 1 · 2 · 2.5 · 5 step reaches in at most 5 steps, so the
 *  marks use the plot (Figma shows up to 6 labels: 0 … max). */
export function niceScale(max: number, steps = 5) {
  if (!(max > 0)) return { top: steps, step: 1, ticks: Array.from({ length: steps + 1 }, (_, i) => i) };
  const magnitude = 10 ** Math.floor(Math.log10(max / steps));
  const step = [1, 2, 2.5, 5, 10, 20].map((m) => m * magnitude).find((s) => Math.ceil(max / s - 1e-9) <= steps) ?? max / steps;
  const count = Math.max(1, Math.ceil(max / step - 1e-9));
  return { top: step * count, step, ticks: Array.from({ length: count + 1 }, (_, i) => i * step) };
}

/** The mean of the values a chart averages (none → no line). */
export const meanOf = (values: number[]) => (values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : undefined);

/** Which arrow keys move a one-dimensional chart's active item: ←/→ (`horizontal`) or ↑/↓ (`vertical`, rows). */
export type ChartKeys = "horizontal" | "vertical";
const STEP: Record<ChartKeys, Record<string, number>> = {
  horizontal: { ArrowRight: 1, ArrowLeft: -1 },
  vertical: { ArrowDown: 1, ArrowUp: -1 },
};

/**
 * The active item of a one-dimensional chart (React's useChartSelection, Vue's): until an item is picked (`picked`
 * undefined) it follows `initial`, so data that arrives after mount shows its default item; a pick stays, clamped into
 * the data; null is none.
 */
export const chartActive = (picked: number | null | undefined, initial: number | null, count: number) => {
  const wanted = picked === undefined ? initial : picked;
  return wanted === null || count === 0 ? null : Math.max(0, Math.min(count - 1, wanted));
};

/** The item a key picks: ←/→ (↑/↓ for rows) one step (the first or last when none is active), Home/End the ends, clamped
 *  into the data; null when the key picks nothing (the event then goes on). */
export function chartKeyTarget(key: string, active: number | null, count: number, keys: ChartKeys = "horizontal") {
  const step = STEP[keys][key];
  const next = step !== undefined ? (active === null ? (step < 0 ? count - 1 : 0) : active + step) : key === "Home" ? 0 : key === "End" ? count - 1 : null;
  if (next === null || count === 0) return null;
  return Math.max(0, Math.min(count - 1, next));
}

/** A legend's look (ChartLegend): items Spacing/Gap/Small apart for `small` (the phase-2 legends), start-aligned for
 *  `start` (Bullet, Multi-Line). */
export const chartLegendData = (gap: "xsmall" | "small" = "xsmall", align: "center" | "start" = "center") => ({
  "data-gap": gap === "small" ? ("small" as const) : undefined,
  "data-align": align === "start" ? ("start" as const) : undefined,
});

/** A chart block puts its legend (or its total column) beside the drawing: a start or end legend, DonutChart's total-start. */
export const chartBlockBeside = (legend: boolean, position: ChartLegendPosition = "bottom", layout?: string) => (legend && (position === "start" || position === "end")) || layout === "total-start";

/** The chart block's own attributes (ChartBlock): its kind, where the legend sits, the layout, whether a beside column
 *  wrapped under the ring (measure.ts watchBesideWrapped), and `palette="secondary"`, which swaps the two lead sector
 *  colours its CSS marks read (`--zen-chart-lead`, `--zen-chart-second`; chart.css). */
export const chartBlockData = ({ kind, legend, position = "bottom", layout, wrapped, palette }: { kind: string; legend: boolean; position?: ChartLegendPosition; layout?: string; wrapped: boolean; palette?: ChartPaletteName }) => ({
  "data-kind": kind,
  "data-legend": legend ? position : undefined,
  "data-layout": layout,
  "data-wrapped": chartBlockBeside(legend, position, layout) && wrapped ? ("true" as const) : undefined,
  "data-palette": palette === "secondary" ? palette : undefined,
});
