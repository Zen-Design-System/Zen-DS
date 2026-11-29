import { typographyStyles, type TypographyStyleName } from "../../tokens/typography.generated";
import type { IconName } from "../../icons/generated/names";
// The icons it names draw at once: the core set registers them (npm run icons:check).
import "../Icon/core";
import { scaleKey } from "../_shared/scale";
import type { ZenLabels } from "../_shared/labels";
import type { CardColor, CardTheme } from "../Card/model";
import { colourAt, defaultFormat, signatureOf, staggerVars } from "../Chart/model";
import type { DockIconTheme } from "../DockIcon/model";
import { trendParts } from "./trend";

/*
 * The MetricWidget folder's framework-free part (the web core, src/core): Metric's sizes and text styles, the trend
 * badge's look and how a one-string trend label splits, and what a MetricCard draws for its type (the tile, the goal,
 * the marks' geometry and shares). React's components and the Vue port both draw from it
 * (tools/code-languages/vue-parity.mjs).
 */

export { trendParts } from "./trend";

export const metricSizes = ["xsmall", "small", "medium", "large", "xlarge"] as const;
/** CSS / Figma key (the `data-size` value). */
type MetricSizeKey = (typeof metricSizes)[number];
/** Short (canonical) or long Figma spelling — both render the same. */
export type MetricSize = "xs" | "sm" | "md" | "lg" | "xl" | "xsmall" | "small" | "medium" | "large" | "xlarge";
export type MetricTrendDirection = "positive" | "negative" | "normal";
/** Figma Metric-Trend Content: the badge's family on the fill under it. */
export type MetricTrendContent = "default" | "inverse" | "on-color";
/** The content family a Solid card's fill asks of its parts (Card's card-content.ts). */
type CardContentFamily = "inverse" | "on-accent" | "on-color" | "on-bright";

/** Figma Metric-Inline label and number text styles per Size. */
const labelStyle: Record<MetricSizeKey, TypographyStyleName> = { xlarge: "Body/Base/Regular", large: "Body/Base/Regular", medium: "Body/Small/Regular", small: "Body/Small/Regular", xsmall: "Caption/Regular" };
const valueStyle: Record<MetricSizeKey, TypographyStyleName> = { xlarge: "Display/4", large: "Heading/1", medium: "Heading/3", small: "Heading/4", xsmall: "Heading/Subheading" };

/** A Metric's size key and its layout: XLarge/Large stack the icon above the text, Medium–XSmall put it on the left. */
export function metricModel(size: MetricSize) {
  const key = scaleKey(size, metricSizes);
  const stacked = key === "xlarge" || key === "large";
  return {
    size: key,
    stacked,
    /** Title-Highlight draws a title row at XLarge–Medium, the Caption label inside the content at Small/XSmall. */
    titled: stacked || key === "medium",
    labelClass: `zen-metric__label ${typographyStyles[labelStyle[key]]}`,
    valueClass: `zen-metric__value ${typographyStyles[valueStyle[key]]}`,
  };
}

/** Title-Highlight's Dock-Icon size: `iconSize` when given, else Large at XLarge/Large and Medium below. */
export const metricDockSize = (iconSize: string | undefined, stacked: boolean): "large" | "medium" =>
  iconSize ? (iconSize === "lg" || iconSize === "large" ? "large" : "medium") : stacked ? "large" : "medium";

export const metricTitleClass = `zen-metric__title ${typographyStyles["Body/Extra/Medium"]}`;
export const metricCaptionLabelClass = `zen-metric__label ${typographyStyles["Caption/Regular"]}`;
export const metricTrendSubLabelClass = `zen-metric-trend__sub-label ${typographyStyles["Body/Small/Regular"]}`;

/**
 * The trend badge's look: its Content (the enclosing Solid card's family unless `content` is set), theme, background
 * and arrow.
 */
export function metricTrendModel(trend: MetricTrendDirection, content: MetricTrendContent | undefined, card: CardContentFamily | null) {
  const family: MetricTrendContent = content ?? (card === "inverse" ? "inverse" : card ? "on-color" : "default");
  const icon: IconName | null = trend === "positive" ? "icon-arrow-circle-up-solid" : trend === "negative" ? "icon-arrow-circle-down-solid" : null;
  return {
    content: family,
    theme: family !== "default" ? family : trend === "positive" ? ("green" as const) : trend === "negative" ? ("red" as const) : ("neutral" as const),
    background: family === "default" && trend === "normal" ? ("subtle" as const) : ("solid" as const),
    icon,
    /** The wrapper's `data-content`: only outside a Solid card, which re-points the Sub-Label's ink itself. */
    dataContent: !card && family !== "default" ? family : undefined,
  };
}

/**
 * The badge's figure and the Sub-Label: `subLabel` when given; else a text label starting with a figure is split
 * ("+9% vs. August" → 9% · vs. August). `signed`: the figure carries its own sign, so the arrow stays unnamed.
 */
export function metricTrendText<Node>(trend: MetricTrendDirection, label: Node | string, subLabel: Node | undefined, text: string | undefined) {
  const given = subLabel !== undefined && subLabel !== null && (subLabel as unknown) !== false && (subLabel as unknown) !== "";
  const parts = !given && text !== undefined ? trendParts(trend, text) : null;
  const figure = parts ? parts.label : label;
  const words = given ? subLabel : parts?.subLabel || null;
  return { figure, words, signed: typeof figure === "string" && /^[+\-−]/.test(figure.trim()) };
}

/* ── MetricCard ──────────────────────────────────────────────────────────────────────────────────────────────────── */

/** Figma Metric-Card Type (6643:64008): what the card draws under its title and number. */
export const metricCardTypes = ["kpi", "sparkline", "spark-bars", "goal-progress", "comparison", "category-bar", "hero", "tile"] as const;
export type MetricCardType = (typeof metricCardTypes)[number];

/** The Metric size each Figma Metric-Card type draws. */
const typeSize: Record<Exclude<MetricCardType, "kpi" | "comparison" | "tile">, MetricSize> = { sparkline: "lg", "spark-bars": "lg", "goal-progress": "lg", "category-bar": "lg", hero: "xl" };

/**
 * What a MetricCard draws around its Metric: the Card's theme (Type=Hero a Brand Pale fill by default, else Shadow), colour
 * and default spacing (a tile Small; the card passes `spacing ?? defaultSpacing`, the form Studio's part props read), the
 * `data-type`, the Metric size of a KPI (Large in Title-Highlight, XLarge in Icon-Highlight) and of the typed cards, and
 * the hero trend's Badge look (Figma overrides it to On-Color Solid, a white pill, unless the card is Solid, where the
 * trend follows the card).
 */
export function metricCardModel({ type, theme, color, variant, size }: { type: MetricCardType; theme?: CardTheme; color?: CardColor; variant: "icon-highlight" | "title-highlight"; size?: MetricSize }) {
  const hero = type === "hero";
  const tone: CardTheme = theme ?? (hero ? "pale" : "shadow");
  return {
    hero,
    theme: tone,
    color: color ?? (hero && tone === "pale" ? ("brand" as const) : undefined),
    defaultSpacing: type === "tile" ? ("sm" as const) : undefined,
    dataType: type === "kpi" ? undefined : type,
    heroBadge: hero && tone !== "solid" ? { theme: "on-color" as const, background: "solid" as const } : null,
    kpiSize: size ?? (variant === "title-highlight" ? ("lg" as const) : ("xl" as const)),
    typedSize: type === "kpi" || type === "comparison" || type === "tile" ? undefined : typeSize[type],
  };
}

export const metricCardTitleClass = `zen-metric-card__title ${typographyStyles["Body/Extra/Medium"]}`;
export const metricCardColumnValueClass = `zen-metric-card__column-value ${typographyStyles["Heading/1"]}`;
export const metricCardHeroValueClass = `zen-metric-card__hero-value ${typographyStyles["Display/1"]}`;

/**
 * Figma Metric-Tile (16104:4826) Size: Medium (two-up: Body/Small/Medium, Display/4, Dock-Icon Medium) or Small
 * (three-up: Caption/Medium, Heading/3, Dock-Icon Small); the Metric spellings below Medium draw Small. The Dock-Icon
 * follows the card's fill unless `iconTheme` is set: Inverse on Solid Neutral, On-Color on Accent and the hues.
 */
export function metricTileModel(size: MetricSize | undefined, iconTheme: DockIconTheme | undefined, card: CardContentFamily | null) {
  const small = size === "sm" || size === "small" || size === "xs" || size === "xsmall";
  return {
    size: small ? ("small" as const) : ("medium" as const),
    iconTheme: iconTheme ?? (card === "inverse" ? ("inverse" as const) : card ? ("on-color" as const) : ("neutral" as const)),
    labelClass: `zen-metric-tile__label ${typographyStyles[small ? "Caption/Medium" : "Body/Small/Medium"]}`,
    numberClass: `zen-metric-tile__number ${typographyStyles[small ? "Heading/3" : "Display/4"]}`,
  };
}

/**
 * Goal-Progress: the share reached (0 without a target), the bar's label (the goal's own, else "of {target} goal") and
 * its value (the goal's own, else the rounded share, past 100% too: "112%").
 */
export function metricGoalModel<Node>(goal: { value: number; target: number; label?: Node; valueLabel?: Node }, format: (value: number) => string, labels: ZenLabels) {
  const percent = goal.target > 0 ? (goal.value / goal.target) * 100 : 0;
  return { percent, label: goal.label ?? labels.metricGoalOf(format(goal.target)), valueLabel: goal.valueLabel ?? `${Math.round(percent)}%` };
}

/* ── MetricCard's marks: the sparkline, the spark bars and the category bar ─────────────────────────────────────── */

/** The finite values of a series, in order. */
export const finiteValues = (values: readonly number[] | undefined) => (values ?? []).filter((value) => Number.isFinite(value));

/** The accessible name of a series: `label`, else "Trend over 12 periods: from 61 to 106, low 61, high 106". */
export function metricSeriesName(labels: ZenLabels, values: readonly number[], format: (value: number) => string = defaultFormat, label?: string) {
  if (label) return label;
  if (!values.length) return labels.noData;
  return labels.metricSeries(values.length, format(values[0]), format(values[values.length - 1]), format(Math.min(...values)), format(Math.max(...values)));
}

/** Figma's Sparkline frame (Type=Sparkline 15480:89548 and Type=Hero 15481:2047, both 64 tall since 2026-10-14). */
const SPARK_HEIGHT = 64;
/** The line keeps 4px clear of the frame's top and bottom (Figma Line y 4, h 56). */
const INSET = 4;

/**
 * A sparkline's paths in a 100 × 64 box: the line through the values (one value draws a flat line) and the area under
 * it to the frame's bottom; `points` 0 draws no marks. `key` changes with the values, so the marks draw in again.
 */
export function sparklineModel(raw: readonly number[] | undefined) {
  const values = finiteValues(raw);
  const height = SPARK_HEIGHT;
  const drawn = values.length === 1 ? [values[0], values[0]] : values;
  const min = Math.min(...drawn);
  const span = Math.max(...drawn) - min;
  const y = (value: number) => INSET + (span > 0 ? 1 - (value - min) / span : 0.5) * (height - 2 * INSET);
  const points = drawn.map((value, index) => [(index / Math.max(1, drawn.length - 1)) * 100, y(value)] as const);
  const line = points.map(([px, py], index) => `${index ? "L" : "M"} ${px} ${py}`).join(" ");
  return { points: points.length, key: signatureOf(values), viewBox: `0 0 100 ${height}`, line, area: `${line} L 100 ${height} L 0 ${height} Z` };
}

/** Spark bars: each bar's height (a share of the largest value) and stagger index; the last is the current period. */
export function sparkBarsModel(raw: readonly number[] | undefined) {
  const values = finiteValues(raw);
  const max = Math.max(0, ...values);
  return {
    key: signatureOf(values),
    bars: values.map((value, index) => ({ current: index === values.length - 1, style: { ...staggerVars(index), height: `${max > 0 ? (Math.max(0, value) / max) * 100 : 0}%` } })),
  };
}

/** One share of a Category-Bar MetricCard. */
export interface MetricCategory {
  /** Stable key (React key and the row's identity). */
  id: string;
  /** The category's name (Figma .Chart/Legend-Item label, Caption/Regular). */
  label: string;
  /** Its amount, a number in the card's unit: the segment's length and the row's share come from it. */
  value: number;
  /** CSS colour of its segment and dot; defaults walk the chart palette (Color Chart Sector/Primary, Secondary, …). */
  color?: string;
}

/** Whole-number shares of `values` that add up to 100 (largest remainder), so the rows never read 99% or 101%. */
export function sharesOf(values: readonly number[]) {
  const positive = values.map((value) => (Number.isFinite(value) ? Math.max(0, value) : 0));
  const total = positive.reduce((sum, value) => sum + value, 0);
  if (!(total > 0)) return positive.map(() => 0);
  const exact = positive.map((value) => (value / total) * 100);
  const shares = exact.map(Math.floor);
  const order = exact.map((value, index) => [value - Math.floor(value), index] as const).sort((a, b) => b[0] - a[0]);
  for (let left = 100 - shares.reduce((sum, value) => sum + value, 0), i = 0; left > 0 && i < order.length; left--, i++) shares[order[i][1]] += 1;
  return shares;
}

export const metricCategoryNameClass = `zen-metric-categories__name ${typographyStyles["Caption/Regular"]}`;
export const metricCategoryAmountClass = `zen-metric-categories__amount ${typographyStyles["Body/Small/Medium"]}`;
export const metricCategoryShareClass = `zen-metric-categories__share ${typographyStyles["Body/Small/Regular"]}`;

/**
 * A category bar: a segment per positive category (its length the amount, its colour the palette's in order) and a row
 * per category (the colour, the formatted amount and the whole-number share).
 */
export function categoryBarModel(categories: readonly MetricCategory[] | undefined, format: (value: number) => string = defaultFormat) {
  const list = categories ?? [];
  const shares = sharesOf(list.map((item) => item.value));
  return {
    key: signatureOf(list.map((item) => item.value)),
    segments: list.flatMap((item, index) => (Number.isFinite(item.value) && item.value > 0 ? [{ id: item.id, style: { ...staggerVars(index), flexGrow: item.value, background: colourAt(item, index) } }] : [])),
    rows: list.map((item, index) => ({ id: item.id, label: item.label, color: colourAt(item, index), amount: format(item.value), share: `${shares[index]}%` })),
  };
}
