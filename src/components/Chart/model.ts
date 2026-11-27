/*
 * The chart family's framework-free part (the web core, src/core): the palette, number formats and the draw-in keys
 * (docs/research/chart-family-spec-2026-10-12.md §2–3). chartCore.tsx re-exports it for the charts; MetricCard's marks
 * (React and the Vue port) draw from it too.
 */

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
