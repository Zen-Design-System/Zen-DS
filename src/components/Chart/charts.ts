import type { ZenLabels } from "../_shared/labels";
import { typographyStyles } from "../../tokens/typography.generated";
import {
  chartFades, colourAt, fadeAt, formatOf, meanOf, niceScale, ringSize, sectorAt, signatureOf, staggerStyleOf,
  type ChartBullet, type ChartComboDatum, type ChartCompare, type ChartDatum, type ChartFormat, type ChartFormatPreset, type ChartPaletteName, type ChartPoint, type ChartRingSize, type ChartSeries, type ChartSlice,
} from "./model";

/*
 * What each chart draws for a set of props (the web core): scales and ticks, paths, the marks' places and styles, the
 * active item's Tooltip and the screen-reader summary. React's charts (Chart.tsx, BarChart.tsx …) and the Vue port turn
 * these into markup; neither computes a number of its own.
 */

type Format = (value: number) => string;

/** One item of a chart's legend (ChartLegend): a 12px dot in `color` before its label. */
export interface ChartLegendItem<Label = string> { id: string; label: Label; color: string }
/** A Tooltip line for several series: each value after its series dot (SeriesValues). */
export interface ChartSeriesValue { id: string; color: string; value: string }
/** The active item's Tooltip: a text, the values of several series, or none. */
export type ChartTip = string | ChartSeriesValue[] | null;
/** The average line (showAverage): its value and the tag's text. */
export interface ChartAverage { value: number; label: string }

/** The summary with the average after it (showAverage), and the line's value and tag. */
function withAverage(summary: string, mean: number | undefined, format: Format, t: ZenLabels) {
  return {
    summary: mean === undefined ? summary : `${summary}; ${t.chartAverageLong(format(mean))}`,
    average: mean === undefined ? undefined : { value: mean, label: t.chartAverage(format(mean)) } as ChartAverage,
  };
}

/* ── the cartesian frame (PlotFrame) ───────────────────────────────────────────────────────────────────────────────── */

/** A Y label's place: its share of the plot between the Tooltip lane on top and the X lane below. */
export const chartYStyle = (share: number) => ({ bottom: `calc(var(--zen-chart-lane-bottom) + (100% - var(--zen-chart-lane-top) - var(--zen-chart-lane-bottom)) * ${share})` });

/**
 * The cartesian frame shared by the line, bar, stack, area, grouped and combo charts (PlotFrame): the plot's height (a
 * stretched Chart Card adds its grow), the Y labels and gridlines at each tick, the average line, and a sector per X value
 * (the active one marked `accent` or `neutral`).
 */
export function plotFrameModel({ labels, ticks, top, format, height, active, activeLine, average }: { labels: string[]; ticks: number[]; top: number; format: Format; height: number; active: number | null; activeLine: "accent" | "neutral"; average?: ChartAverage }) {
  return {
    dense: labels.length > 8,
    style: { "--zen-chart-height": `calc(${height}px + var(--zen-chart-grow, 0px))`, "--zen-chart-base": `${height}px`, "--zen-chart-count": labels.length },
    yTicks: ticks.map((tick) => ({ tick, text: format(tick), style: chartYStyle(tick / top) })),
    grid: ticks.map((tick) => ({ tick, base: tick === 0, style: { bottom: `${(tick / top) * 100}%` } })),
    average: average ? { label: average.label, style: { bottom: `${(average.value / top) * 100}%` } } : undefined,
    sectors: labels.map((label, index) => ({ key: label + index, index, label, active: index === active ? activeLine : undefined })),
  };
}

/* ── LineChart ─────────────────────────────────────────────────────────────────────────────────────────────────────── */

/** Smooth (Figma's curve: a horizontal tangent at each point) or straight segments through the points. */
export function linePath(pts: readonly (readonly [number, number])[], curve: "smooth" | "linear") {
  return pts.map(([x, y], i) => {
    if (i === 0) return `M ${x} ${y}`;
    if (curve === "linear") return `L ${x} ${y}`;
    const [px, py] = pts[i - 1];
    const cx = (px + x) / 2;
    return `C ${cx} ${py} ${cx} ${y} ${x} ${y}`;
  }).join(" ");
}

/** The legend and Tooltip dots of the line and its comparison (the lines themselves are drawn in chart.css):
 *  Background/Accent/Solid and Background/Neutral/Solid, as the user's Figma legend. */
const LINE_SWATCH = "var(--zen-color-background-accent-solid-default, #ff66d4)";
const COMPARE_SWATCH = "var(--zen-color-background-neutral-solid-default, #111)";

/** A dot's place on the plot (x, y in % of it). */
const dotStyle = ([x, y]: readonly [number, number]) => ({ left: `${x}%`, top: `${y}%` });

/**
 * LineChart: the scale over the line and its comparison, the paths (each line runs in level from the plot's left edge to
 * its first point, as Figma's Chart-Visual), the area under the line, the active dots, the Tooltip, the legend (with a
 * comparison) and the summary.
 */
export function lineChartModel({ data, label, compare, format, ariaLabel, curve, showLegend, showAverage }: { data: ChartPoint[]; label?: string; compare?: ChartCompare; format: Format; ariaLabel: string; curve: "smooth" | "linear"; showLegend: boolean; showAverage: boolean }, active: number | null, t: ZenLabels) {
  const values = data.map((d) => d.value);
  const compared = compare ? data.map((_, i) => compare.values[i] ?? 0) : undefined;
  const signature = signatureOf([values, compared ?? null]);
  const { top, ticks } = niceScale(Math.max(0, ...values, ...(compared ?? [])));
  const n = Math.max(1, data.length);
  const pointsOf = (list: number[]) => list.map((v, i) => [((i + 0.5) / n) * 100, 100 - (v / top) * 100] as const);
  const pts = pointsOf(values);
  // Figma's Chart-Visual spans from the plot's left edge: each line runs in level from x 0 to its first point.
  const leadIn = (list: readonly (readonly [number, number])[]) => (list.length ? [[0, list[0][1]] as const, ...list] : list);
  const path = linePath(leadIn(pts), curve);
  const area = pts.length ? `${path} L ${pts[pts.length - 1][0]} 100 L 0 100 Z` : "";
  const comparePts = compared ? pointsOf(compared) : undefined;
  const name = label ?? ariaLabel;
  const current = active === null ? undefined : data[active];
  const position = current ? ` (${t.chartPoint(active! + 1, data.length)})` : "";
  const tooltip: ChartTip = !current ? null : compared
    ? [{ id: "value", color: LINE_SWATCH, value: format(current.value) }, { id: "compare", color: COMPARE_SWATCH, value: format(compared[active!]) }]
    : format(current.value);
  const overview = !data.length ? t.noData : compared
    ? data.map((d, i) => `${d.label}: ${name} ${format(d.value)}, ${compare!.label} ${format(compared[i])}`).join("; ")
    : data.map((d) => `${d.label} ${format(d.value)}`).join(", ");
  const summary = !current ? overview : compared
    ? `${current.label}: ${name} ${format(current.value)}, ${compare!.label} ${format(compared[active!])}${position}`
    : `${current.label}: ${format(current.value)}${position}`;
  // Start-aligned, as Figma Chart/Multi-Line-Chart's Legend (15426:2587 and the other Sector variants: MIN).
  const legend: ChartLegendItem[] | undefined = compare && showLegend ? [{ id: "value", label: name, color: LINE_SWATCH }, { id: "compare", label: compare.label, color: COMPARE_SWATCH }] : undefined;
  return {
    signature, top, ticks, tooltip, legend,
    labels: data.map((d) => d.label),
    ...withAverage(summary, showAverage ? meanOf(values) : undefined, format, t),
    fade: { top: chartFades[0][0], bottom: chartFades[0][1] },
    path, area,
    comparePath: comparePts ? linePath(leadIn(comparePts), curve) : undefined,
    // The active dots sit in the wiped layer, so each appears as the line reaches it.
    compareDot: active !== null && comparePts ? dotStyle(comparePts[active]) : undefined,
    dot: active !== null && pts[active] ? dotStyle(pts[active]) : undefined,
  };
}

/* ── StackBarChart ─────────────────────────────────────────────────────────────────────────────────────────────────── */

/** StackBarChart: the column totals and their scale, a column per period with its segments (bottom first, empty ones
 *  left out), the legend, the Tooltip (the active total) and the summary. */
export function stackBarChartModel({ data, series, format, showLegend, showAverage, palette }: { data: ChartDatum[]; series: ChartSeries[]; format: Format; showLegend: boolean; showAverage: boolean; palette: ChartPaletteName }, active: number | null, t: ZenLabels) {
  const totals = data.map((d) => series.reduce((sum, s) => sum + (d.values[s.id] ?? 0), 0));
  const { top, ticks } = niceScale(Math.max(0, ...totals));
  const current = active === null ? undefined : data[active];
  const legend: ChartLegendItem[] | undefined = showLegend ? series.map((s, si) => ({ id: s.id, label: s.label, color: colourAt(s, si, palette) })) : undefined;
  const summary = current ? `${current.label}: ${t.chartTotal(format(totals[active!]))}; ${series.map((s) => `${s.label} ${format(current.values[s.id] ?? 0)}`).join(", ")}` : data.length ? data.map((d, i) => `${d.label} ${t.chartTotal(format(totals[i]))}`).join(", ") : t.noData;
  return {
    signature: totals.join(","), top, ticks, legend,
    labels: data.map((d) => d.label),
    tooltip: (current ? format(totals[active!]) : null) as ChartTip,
    ...withAverage(summary, showAverage ? meanOf(totals) : undefined, format, t),
    columns: data.map((d, i) => ({
      key: d.label + i,
      active: i === active,
      style: staggerStyleOf(i, { height: `${(totals[i] / top) * 100}%` }),
      segments: series.flatMap((s, si) => {
        const v = d.values[s.id] ?? 0;
        return v > 0 ? [{ id: s.id, style: { flexGrow: v, background: colourAt(s, si, palette) } }] : [];
      }),
    })),
  };
}

/* ── BarChart ──────────────────────────────────────────────────────────────────────────────────────────────────────── */

/** BarChart's default active bar and keys: none on vertical bars (←/→), the last bar that isn't projected on horizontal
 *  ones (↑/↓). */
export function barChartSelection(data: ChartPoint[], orientation: "vertical" | "horizontal", initialIndex: number | undefined) {
  const lastClosed = data.reduce((found, d, i) => (d.projected ? found : i), data.length - 1);
  const horizontal = orientation === "horizontal";
  return { initial: initialIndex ?? (horizontal ? lastClosed : null), keys: horizontal ? ("vertical" as const) : ("horizontal" as const) };
}

/** BarChart: the scale over the bars and their targets, each bar's length and its target track, the colours, the
 *  average (of the bars that aren't projected), the Tooltip ("value of target · projected") and the summary. */
export function barChartModel({ data, format, color, activeColor, showAverage }: { data: ChartPoint[]; format: Format; color?: string; activeColor?: string; showAverage: boolean }, active: number | null, t: ZenLabels) {
  const signature = signatureOf(data.map((d) => [d.value, d.target ?? null, d.projected ?? false]));
  const { top, ticks } = niceScale(Math.max(0, ...data.map((d) => Math.max(d.value, d.target ?? 0))));
  const current = active === null ? undefined : data[active];
  const valueText = (d: ChartPoint) => `${d.target !== undefined ? t.chartOfTarget(format(d.value), format(d.target)) : format(d.value)}${d.projected ? ` · ${t.chartProjected}` : ""}`;
  const mean = showAverage ? meanOf(data.filter((d) => !d.projected).map((d) => d.value)) : undefined;
  const average: ChartAverage | undefined = mean === undefined ? undefined : { value: mean, label: t.chartAverage(format(mean)) };
  const overview = data.length ? data.map((d) => `${d.label} ${valueText(d)}`).join(", ") : t.noData;
  const summary = `${current ? `${current.label}: ${valueText(current)} (${t.chartPoint(active! + 1, data.length)})` : overview}${mean === undefined ? "" : `; ${t.chartAverageLong(format(mean))}`}`;
  const pct = (v: number) => `${(v / top) * 100}%`;
  return {
    signature, top, ticks, average, summary,
    labels: data.map((d) => d.label),
    tooltip: (current ? valueText(current) : null) as ChartTip,
    colours: { ...(color ? { "--zen-chart-bar": color } : null), ...(activeColor ? { "--zen-chart-bar-active": activeColor } : null) },
    bars: data.map((d, i) => ({ key: d.label + i, index: i, label: d.label, value: format(d.value), active: i === active, projected: Boolean(d.projected), target: d.target !== undefined ? pct(d.target) : undefined, length: pct(d.value) })),
    /** Horizontal bars: the value axis under the rows and its gridlines, and the average rule running down the plot. */
    axis: ticks.map((tick) => ({ tick, base: tick === 0, text: format(tick), at: pct(tick) })),
    averageDown: average ? { left: pct(average.value), "--zen-chart-anchor": average.value / top } : undefined,
  };
}

/* ── DonutChart ────────────────────────────────────────────────────────────────────────────────────────────────────── */

const DONUT_RING = 22; // % of the diameter
const DONUT_GAP_PX = 2; // Spacing/Gap/3XSmall (the user, 2026-10-26: tighter than the first 4px)
const DONUT_CORNER_PX = 4;

/**
 * One slice as a filled path: an annular sector between `from` and `to` (radians, clockwise from 12 o'clock) whose two
 * cut edges stay parallel to the slice's boundary radii, `halfGap` away from them, with every corner rounded by
 * `corner`. The outline is drawn inset by `corner` and stroked `2 × corner` wide with round joins in the same colour,
 * so the painted shape keeps the full radii and gap and gets round corners (viewBox units, centre 50 50).
 */
export function slicePath(from: number, to: number, outer: number, inner: number, halfGap: number, corner: number) {
  const ro = outer - corner;
  const ri = inner + corner;
  const h = halfGap + corner;
  const edge = (r: number) => {
    const shift = Math.asin(Math.min(1, h / r));
    const a = from + shift;
    const b = to - shift;
    return b > a ? [a, b] : [(from + to) / 2, (from + to) / 2];
  };
  const at = (r: number, a: number) => `${(50 + r * Math.sin(a)).toFixed(3)} ${(50 - r * Math.cos(a)).toFixed(3)}`;
  const [oa, ob] = edge(ro);
  const [ia, ib] = edge(ri);
  return `M ${at(ro, oa)} A ${ro} ${ro} 0 ${ob - oa > Math.PI ? 1 : 0} 1 ${at(ro, ob)} L ${at(ri, ib)} A ${ri} ${ri} 0 ${ib - ia > Math.PI ? 1 : 0} 0 ${at(ri, ia)} Z`;
}

/** The centre figure's text style per ring step: Small shows the figure alone (Body/Base/Bold), XLarge Display/4. */
const ringFigureClass = (step: ReturnType<typeof ringSize>["step"]) => typographyStyles[step === "small" ? "Body/Base/Bold" : step === "xlarge" ? "Display/4" : "Heading/4"];

/**
 * DonutChart: each slice's share and start, its path (or one full ring when a single slice is drawn), the % pills, the
 * centre (or start column) figure and caption (the active slice's while one is picked), the legend and the summary.
 * `value` and `label` are the caller's nodes (text or a framework's node).
 */
export function donutChartModel<Node>({ data, format, size, value, label, showPercent, showLegend, palette }: { data: ChartSlice[]; format: Format; size: ChartRingSize | number; value?: Node; label?: Node; showPercent: boolean; showLegend: boolean; palette: ChartPaletteName }, active: number | null, t: ZenLabels) {
  const total = data.reduce((sum, d) => sum + Math.max(0, d.value), 0);
  const r = 50 - DONUT_RING / 2;
  const { px, step } = ringSize(size);
  const unit = 100 / px; // px → viewBox units (100 = the diameter)
  let start = 0;
  const slices = data.map((d, i) => {
    const share = total > 0 ? (Math.max(0, d.value) / total) * 100 : 0;
    const slice = { d, i, share, start, colour: colourAt(d, i, palette), percent: Math.round(share) };
    start += share;
    return slice;
  });
  const current = active === null ? undefined : slices[active];
  const summary = total <= 0 ? t.noData : current
    ? `${current.d.label}: ${format(current.d.value)}, ${current.percent}% (${t.chartPoint(current.i + 1, data.length)})`
    : `${t.total} ${format(total)}; ${slices.map((s) => `${s.d.label} ${s.percent}%`).join(", ")}`;
  const drawn = slices.filter((s) => s.share > 0);
  return {
    step, summary,
    legend: (showLegend ? slices.map((s) => ({ id: s.d.id, label: s.d.label, color: s.colour })) : undefined) as ChartLegendItem[] | undefined,
    figure: current ? format(current.d.value) : value ?? format(total),
    caption: current ? current.d.label : label ?? t.total,
    picked: Boolean(current),
    style: { "--zen-chart-size": `calc(${px}px + var(--zen-chart-grow, 0px))` },
    figureClass: ringFigureClass(step),
    signature: signatureOf(data.map((d) => d.value)),
    /** The draw-in: a ring that sweeps clockwise from 12 o'clock uncovers the slices (reduced motion: it fades). */
    sweep: { r, strokeWidth: DONUT_RING + 2 },
    /** One slice drawn: a full ring. */
    ring: drawn.length === 1 ? { index: drawn[0].i, r, strokeWidth: DONUT_RING, active: drawn[0].i === active, style: { stroke: drawn[0].colour } } : undefined,
    // Straight 2px gaps and 4px round corners: the path is inset by the corner and stroked back out with round joins.
    paths: drawn.length === 1 ? [] : drawn.map((s) => ({
      id: s.d.id, index: s.i, active: s.i === active,
      strokeWidth: DONUT_CORNER_PX * unit * 2,
      d: slicePath((s.start / 100) * Math.PI * 2, ((s.start + s.share) / 100) * Math.PI * 2, 50, 50 - DONUT_RING, (DONUT_GAP_PX / 2) * unit, DONUT_CORNER_PX * unit),
      style: { fill: s.colour, stroke: s.colour },
    })),
    pills: showPercent ? slices.filter((s) => s.share >= 6).map((s) => {
      const angle = ((s.start + s.share / 2) / 100) * Math.PI * 2 - Math.PI / 2;
      return { id: s.d.id, text: `${s.percent}%`, dim: Boolean(current && s.i !== active), style: { left: `${50 + r * Math.cos(angle)}%`, top: `${50 + r * Math.sin(angle)}%` } };
    }) : [],
  };
}

/* ── RadialChart and GaugeChart ────────────────────────────────────────────────────────────────────────────────────── */

/** A ring or gauge reading: `format` (or a `currency`), else the share of `max` in whole percent ("43%"). */
export const shareFormat = (format: ChartFormat | undefined, currency: string | undefined, max: number): Format =>
  format !== undefined || currency ? formatOf(format, currency) : ((v: number) => `${Number.isFinite(v / max) ? Math.round((v / max) * 100) : 0}%`);

/** Ring width and the gap between rings, in px (Figma Radial-Chart; Small is thinner so four rings still fit). */
const RINGS = { small: { ring: 6, gap: 4 }, regular: { ring: 10, gap: 8 } };

/** RadialChart: a ring per measure (outer first) with its dotted track and its arc, the centre figure and caption (the
 *  active ring's while one is picked), the legend and the summary. */
export function radialChartModel<Node>({ data, max, format, currency, size, value, label, showLegend, palette }: { data: ChartSlice[]; max: number; format?: ChartFormat; currency?: string; size: ChartRingSize | number; value?: Node; label?: Node; showLegend: boolean; palette: ChartPaletteName }, active: number | null, t: ZenLabels) {
  const show = shareFormat(format, currency, max);
  const { px, step } = ringSize(size);
  const { ring: RING_PX, gap: GAP_PX } = step === "small" ? RINGS.small : RINGS.regular;
  const k = 100 / px; // px → viewBox units
  const rings = data.map((d, i) => ({ d, i, colour: colourAt(d, i, palette), r: 50 - k * (RING_PX / 2 + i * (RING_PX + GAP_PX)), share: Number.isFinite(d.value / max) ? Math.max(0, Math.min(100, (d.value / max) * 100)) : 0 }));
  const current = active === null ? undefined : rings[active];
  const lead = rings[0];
  const summary = !lead ? t.noData : current
    ? `${current.d.label}: ${show(current.d.value)} (${t.chartPoint(current.i + 1, data.length)})`
    : rings.map((ring) => `${ring.d.label} ${show(ring.d.value)}`).join(", ");
  return {
    step, summary,
    legend: (showLegend ? rings.map((ring) => ({ id: ring.d.id, label: ring.d.label, color: ring.colour })) : undefined) as ChartLegendItem[] | undefined,
    figure: current ? show(current.d.value) : value ?? (lead ? show(lead.d.value) : ""),
    caption: current ? current.d.label : label ?? lead?.d.label,
    picked: Boolean(current),
    style: { "--zen-chart-size": `calc(${px}px + var(--zen-chart-grow, 0px))` },
    figureClass: ringFigureClass(step),
    signature: signatureOf(data.map((d) => d.value)),
    tracks: rings.map((ring) => ({ id: ring.d.id, r: ring.r, strokeWidth: k * 2, style: { strokeDasharray: `0 ${k * 6}` } })),
    arcs: rings.filter((ring) => ring.share > 0).map((ring) => ({
      id: ring.d.id, index: ring.i, r: ring.r, strokeWidth: k * RING_PX, active: ring.i === active,
      style: staggerStyleOf(ring.i, { stroke: ring.colour, strokeDasharray: `${ring.share} ${100 - ring.share + 1}` }),
    })),
  };
}

/** Figma Gauge: the tick runs 4px past both edges of the ring, 3px wide, at the default 240px width. */
const TICK_OVERSHOOT_PX = 4;
const TICK_PX = 3;

/** GaugeChart: the reading (a value that isn't a number reads 0; a target that isn't one is no target), the value arc's
 *  dash, the target tick, the figure and caption, the end labels, the meter's value text and the legend. `caption` is the
 *  caller's node. */
export function gaugeChartModel<Node>({ value: valueProp, max, target: targetProp, actualLabel, targetLabel, caption, size, format, currency, showLegend, palette }: { value: number; max: number; target?: number; actualLabel?: string; targetLabel?: string; caption?: Node; size: number; format?: ChartFormat; currency?: string; showLegend?: boolean; palette: ChartPaletteName }, t: ZenLabels) {
  // A reading that isn't a number reads 0 (aria-valuenow must be one); a target that isn't a number is no target.
  const value = Number.isFinite(valueProp) ? valueProp : 0;
  const target = targetProp !== undefined && Number.isFinite(targetProp) ? targetProp : undefined;
  const show = shareFormat(format, currency, max);
  const shareOf = (v: number) => (Number.isFinite(v / max) ? Math.max(0, Math.min(1, v / max)) : 0);
  const share = shareOf(value);
  const targetName = targetLabel ?? t.chartTarget;
  const valueName = actualLabel ?? t.chartActual;
  const targetText = target === undefined ? undefined : `${targetName} ${show(target)}`;
  const k = 100 / size; // px → viewBox units (the ring is 100 wide)
  const tick = target === undefined ? undefined : (() => {
    const angle = Math.PI * (1 - shareOf(target));
    const at = (r: number) => ({ x: 50 + r * Math.cos(angle), y: 50 - r * Math.sin(angle) });
    return { from: at(40 - TICK_OVERSHOOT_PX * k), to: at(50 + TICK_OVERSHOOT_PX * k), strokeWidth: TICK_PX * k };
  })();
  return {
    value, tick,
    signature: signatureOf([value, max, target ?? null]),
    figure: show(value),
    caption: caption ?? targetText ?? actualLabel,
    ends: [show(0), show(max)],
    valueNow: Math.max(0, Math.min(max, value)),
    valueText: [`${actualLabel ? `${actualLabel} ` : ""}${show(value)}`, typeof caption === "string" ? caption : targetText].filter(Boolean).join(", "),
    arc: share > 0 ? { style: { strokeDasharray: `${share * 100} ${101 - share * 100}` } } : undefined,
    style: { "--zen-chart-size": `calc(${size}px + 2 * var(--zen-chart-grow, 0px))` },
    legend: ((showLegend ?? target !== undefined)
      ? [{ id: "value", label: valueName, color: sectorAt(0, palette) }, ...(target === undefined ? [] : [{ id: "target", label: targetName, color: sectorAt(1, palette) }])]
      : undefined) as ChartLegendItem[] | undefined,
  };
}

/* ── HeatmapChart ──────────────────────────────────────────────────────────────────────────────────────────────────── */

/** The heatmap's 5 steps of the Support/Brand ramp: Pale · Soft · Solid · Rich · Deep. */
export const heatmapLevels = [0, 1, 2, 3, 4] as const;
const levelOf = (value: number, max: number) => (value <= 0 || max <= 0 ? 0 : Math.min(4, Math.floor((value / max) * 5)));

/** The cell a key moves the heatmap to: the arrows in 2D (from the first row, before its first cell, when none is
 *  active), Home/End to the row's first and last cell; null when the key moves nothing. */
export function heatmapKeyTarget(key: string, active: readonly [number, number] | null, rows: number, columns: number): [number, number] | null {
  const [r, c] = active ?? [0, -1];
  const moves: Record<string, [number, number]> = { ArrowRight: [r, c + 1], ArrowLeft: [r, c - 1], ArrowDown: [r + 1, Math.max(0, c)], ArrowUp: [r - 1, Math.max(0, c)], Home: [r, 0], End: [r, columns - 1] };
  const next = moves[key];
  if (!next || !rows || !columns) return null;
  return [Math.max(0, Math.min(rows - 1, next[0])), Math.max(0, Math.min(columns - 1, next[1]))];
}

/** HeatmapChart: each cell's level (a fifth of `max` each) and Tooltip text, the active row and column, and the summary
 *  (the active cell, else the highest). */
export function heatmapChartModel({ rows, columns, values, format, max: maxProp }: { rows: string[]; columns: string[]; values: number[][]; format: Format; max?: number }, active: readonly [number, number] | null, t: ZenLabels) {
  const valueAt = (r: number, c: number) => values[r]?.[c] ?? 0;
  const flat = rows.flatMap((_, r) => columns.map((__, c) => ({ r, c, v: valueAt(r, c) })));
  const max = maxProp ?? Math.max(0, ...flat.map((cell) => cell.v));
  const peak = flat.reduce<(typeof flat)[number] | undefined>((best, cell) => (!best || cell.v > best.v ? cell : best), undefined);
  const cellText = (r: number, c: number) => `${columns[c]}, ${rows[r]}: ${format(valueAt(r, c))}`;
  return {
    summary: !flat.length ? t.noData : active ? cellText(active[0], active[1]) : peak ? `${t.chartHighest}: ${cellText(peak.r, peak.c)}` : t.noData,
    style: { "--zen-chart-columns": columns.length, "--zen-chart-rows": rows.length },
    signature: signatureOf(values),
    columns: columns.map((column, c) => ({ key: column + c, label: column, active: active?.[1] === c })),
    rows: rows.map((row, r) => ({
      key: row + r, label: row, active: active?.[0] === r,
      cells: columns.map((column, c) => {
        const on = active?.[0] === r && active[1] === c;
        return { key: column + c, row: r, column: c, level: levelOf(valueAt(r, c), max), active: on, style: staggerStyleOf(r + c), tip: on ? `${column} ${row} · ${format(valueAt(r, c))}` : undefined };
      }),
    })),
  };
}

/* ── BarList, BulletChart, FunnelChart ─────────────────────────────────────────────────────────────────────────────── */

/** BarList: each row's share of the leader (its bar's length), its value and the summary of the active row. */
export function barListModel({ data, format }: { data: ChartPoint[]; format: Format }, active: number | null, t: ZenLabels) {
  const leader = Math.max(0, ...data.map((d) => d.value));
  const share = (value: number) => (leader > 0 ? Math.max(0, Math.min(1, value / leader)) : 0);
  const current = active === null ? undefined : data[active];
  return {
    summary: current ? `${current.label}: ${format(current.value)} (${t.chartPoint(active! + 1, data.length)})` : t.noData,
    style: { "--zen-chart-count": data.length },
    signature: signatureOf(data.map((d) => [d.label, d.value])),
    rows: data.map((d, i) => ({ key: d.label + i, index: i, label: d.label, value: format(d.value), active: i === active, style: staggerStyleOf(i, { "--zen-chart-share": share(d.value) }) })),
  };
}

/** How a BulletChart reads a row's value and target: the caller's function (it gets the row too), or a preset. */
export const bulletFormat = (format: ((value: number, row: ChartBullet) => string) | ChartFormatPreset | undefined, currency: string | undefined) => {
  const preset = typeof format === "function" ? null : formatOf(format, currency);
  return (value: number, row: ChartBullet) => (typeof format === "function" ? format(value, row) : preset!(value));
};

/** BulletChart: each row's scale (`max`, else a round number past 110% of the larger of value and target), the actual's
 *  and the target's share of the track, the "actual of target" reading, the legend and the summary. */
export function bulletChartModel({ data, format, currency, actualLabel, targetLabel, showLegend, palette }: { data: ChartBullet[]; format?: ((value: number, row: ChartBullet) => string) | ChartFormatPreset; currency?: string; actualLabel?: string; targetLabel?: string; showLegend: boolean; palette: ChartPaletteName }, active: number | null, t: ZenLabels) {
  const show = bulletFormat(format, currency);
  const rows = data.map((d, i) => {
    const max = d.max ?? niceScale(Math.max(d.value, d.target) * 1.1).top;
    const share = (v: number) => (max > 0 && Number.isFinite(v / max) ? Math.max(0, Math.min(1, v / max)) : 0);
    return { d, i, actual: share(d.value), target: share(d.target), reading: t.chartOfTarget(show(d.value, d), show(d.target, d)) };
  });
  const current = active === null ? undefined : rows[active];
  return {
    picked: Boolean(current),
    summary: !rows.length ? t.noData : current
      ? `${current.d.label}: ${current.reading} (${t.chartPoint(current.i + 1, rows.length)})`
      : rows.map((row) => `${row.d.label} ${row.reading}`).join(", "),
    legend: (showLegend ? [{ id: "actual", label: actualLabel ?? t.chartActual, color: sectorAt(0, palette) }, { id: "target", label: targetLabel ?? t.chartTarget, color: sectorAt(1, palette) }] : undefined) as ChartLegendItem[] | undefined,
    style: { "--zen-chart-count": rows.length },
    signature: signatureOf(rows.map((row) => [row.actual, row.target])),
    rows: rows.map((row) => ({ key: row.d.label + row.i, index: row.i, label: row.d.label, reading: row.reading, active: row.i === active, actual: row.actual > 0, trackStyle: { "--zen-chart-actual": row.actual, "--zen-chart-target": row.target }, style: staggerStyleOf(row.i) })),
  };
}

/** FunnelChart: each stage's share of the first (its bar's width and the % at the end), the last stage marked, and the
 *  summary (the active stage's count and share, else every stage). */
export function funnelChartModel({ data, format }: { data: ChartPoint[]; format: Format }, active: number | null, t: ZenLabels) {
  const first = data[0];
  const shareOf = (v: number) => (first && first.value > 0 ? Math.max(0, Math.min(100, (v / first.value) * 100)) : 0);
  const shareText = (v: number) => `${Math.round(shareOf(v))}%`;
  const current = active === null ? undefined : data[active];
  return {
    picked: Boolean(current),
    summary: !first ? t.noData : current
      ? `${current.label}: ${format(current.value)}${active! > 0 ? `, ${t.chartShareOf(shareText(current.value), first.label)}` : ""} (${t.chartPoint(active! + 1, data.length)})`
      : data.map((d) => `${d.label} ${format(d.value)} (${shareText(d.value)})`).join(", "),
    style: { "--zen-chart-count": data.length },
    signature: signatureOf(data.map((d) => d.value)),
    stages: data.map((d, i) => ({ key: d.label + i, index: i, label: d.label, value: format(d.value), share: shareText(d.value), active: i === active, last: i === data.length - 1 && i > 0, bar: d.value > 0 ? staggerStyleOf(i, { width: `${shareOf(d.value)}%` }) : undefined })),
  };
}

/* ── AreaChart, GroupedBarChart, ComboChart ────────────────────────────────────────────────────────────────────────── */

type Point = readonly [number, number];
const pathOf = (pts: readonly Point[]) => pts.map(([x, y], i) => `${i ? "L" : "M"} ${x} ${y}`).join(" ");

/** AreaChart: the running totals (one series: its value over the baseline), the scale, each band's line and area with its
 *  fade, the active period's rule and dots, the Tooltip beside the top dot, the legend and the summary. */
export function areaChartModel({ data, series, type, format, showLegend, palette }: { data: ChartDatum[]; series: ChartSeries[]; type: "area" | "stacked"; format: Format; showLegend?: boolean; palette: ChartPaletteName }, active: number | null, t: ZenLabels) {
  const stacked = type === "stacked";
  const drawn = stacked ? series : series.slice(0, 1);
  // The running total under and at the top of each series, per period (one series: its value over the baseline).
  const tops = drawn.map((_, si) => data.map((d) => drawn.slice(0, si + 1).reduce((sum, s) => sum + Math.max(0, d.values[s.id] ?? 0), 0)));
  const totals = tops.length ? tops[tops.length - 1] : data.map(() => 0);
  const signature = signatureOf([type, drawn.map((s) => s.id), tops]);
  const { top, ticks } = niceScale(Math.max(0, ...totals));
  const n = Math.max(1, data.length);
  const pointsOf = (list: number[]): Point[] => list.map((v, i) => [((i + 0.5) / n) * 100, 100 - (v / top) * 100]);
  const lines = tops.map(pointsOf);
  const bands = lines.map((upper, si) => {
    if (!upper.length) return "";
    const lower = si ? [...lines[si - 1]].reverse() : [[upper[upper.length - 1][0], 100], [upper[0][0], 100]] as Point[];
    return `${pathOf(upper)} ${lower.map(([x, y]) => `L ${x} ${y}`).join(" ")} Z`;
  });
  const current = active === null ? undefined : data[active];
  const position = current ? ` (${t.chartPoint(active! + 1, data.length)})` : "";
  const valueOf = (s: ChartSeries) => format(current?.values[s.id] ?? 0);
  const overview = !data.length || !drawn.length ? t.noData : data.map((d, i) => `${d.label} ${stacked ? t.chartTotal(format(totals[i])) : format(d.values[drawn[0].id] ?? 0)}`).join(", ");
  const summary = !current || !drawn.length ? overview : stacked
    ? `${current.label}: ${t.chartTotal(format(totals[active!]))}; ${drawn.map((s) => `${s.label} ${valueOf(s)}`).join(", ")}${position}`
    : `${current.label}: ${valueOf(drawn[0])}${position}`;
  const legendOn = showLegend ?? drawn.length > 1;
  const peak = active !== null && lines.length ? lines[lines.length - 1][active] : undefined;
  return {
    signature, top, ticks, summary,
    labels: data.map((d) => d.label),
    legend: (legendOn && drawn.length ? drawn.map((s, si) => ({ id: s.id, label: s.label, color: colourAt(s, si, palette) })) : undefined) as ChartLegendItem[] | undefined,
    // Figma Area / *-Area: each band's own vertical fade, Solid at its top → Subtle at its foot.
    bands: drawn.map((s, si) => ({ id: s.id, index: si, fade: fadeAt(s, si, palette), area: bands[si], line: pathOf(lines[si]), lineStyle: { stroke: colourAt(s, si, palette) } })),
    // The active period: the rule from the top dot down to the baseline, then a dot on each line.
    rule: peak ? { left: `${peak[0]}%`, top: `${peak[1]}%` } : undefined,
    dots: active !== null ? drawn.flatMap((s, si) => (lines[si][active] ? [{ id: s.id, style: { left: `${lines[si][active][0]}%`, top: `${lines[si][active][1]}%`, borderColor: colourAt(s, si, palette) } }] : [])) : [],
    // Figma: the Tooltip stands beside the active dot (before it on the plot's end half, after it on the start half).
    tip: peak && current ? { key: active!, side: peak[0] > 50 ? ("start" as const) : ("end" as const), style: { left: `${peak[0]}%`, "--zen-chart-y": `${peak[1]}%` }, text: stacked ? format(totals[active!]) : valueOf(drawn[0]) } : undefined,
  };
}

/** GroupedBarChart: the scale over every bar, a group per period with a bar per series, the legend, the Tooltip (every
 *  series' value after its dot) and the summary. */
export function groupedBarChartModel({ data, series, format, showLegend, palette }: { data: ChartDatum[]; series: ChartSeries[]; format: Format; showLegend: boolean; palette: ChartPaletteName }, active: number | null, t: ZenLabels) {
  const values = data.map((d) => series.map((s) => Math.max(0, d.values[s.id] ?? 0)));
  const signature = signatureOf([series.map((s) => s.id), values]);
  const { top, ticks } = niceScale(Math.max(0, ...values.flat()));
  const current = active === null ? undefined : data[active];
  const valueOf = (s: ChartSeries) => format(current?.values[s.id] ?? 0);
  return {
    signature, top, ticks,
    labels: data.map((d) => d.label),
    summary: current && series.length ? `${current.label}: ${series.map((s) => `${s.label} ${valueOf(s)}`).join(", ")} (${t.chartPoint(active! + 1, data.length)})` : data.length && series.length ? data.map((d) => `${d.label}: ${series.map((s) => `${s.label} ${format(Math.max(0, d.values[s.id] ?? 0))}`).join(", ")}`).join("; ") : t.noData,
    legend: (showLegend && series.length ? series.map((s, si) => ({ id: s.id, label: s.label, color: colourAt(s, si, palette) })) : undefined) as ChartLegendItem[] | undefined,
    tooltip: (current ? series.map((s, si) => ({ id: s.id, color: colourAt(s, si, palette), value: valueOf(s) })) : null) as ChartTip,
    style: { "--zen-chart-series": series.length },
    groups: data.map((d, i) => ({ key: d.label + i, active: i === active, bars: series.map((s, si) => ({ id: s.id, style: staggerStyleOf(i, { height: `${(values[i][si] / top) * 100}%`, background: colourAt(s, si, palette) }) })) })),
  };
}

/** A round step for the combo's end axis: as many steps as the start axis, reaching `max`. */
function stepFor(max: number, count: number) {
  if (!(max > 0)) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(max / count));
  return [1, 2, 2.5, 5, 10, 20].map((m) => m * magnitude).find((s) => s * count >= max - 1e-9) ?? max / count;
}
const round = (value: number) => Math.round(value * 1e6) / 1e6;

/** ComboChart: the bars on the start axis, the line on an end axis that shares its gridlines (or tops at `lineMax`), each
 *  dot's place, the legend, the Tooltip (both values after their dots) and the summary. The bars and the line take Figma
 *  Color Chart Sector/Primary and Secondary, swapped by `palette`. */
export function comboChartModel({ data, barLabel, lineLabel, format, lineFormat, lineMax, showLegend, palette }: { data: ChartComboDatum[]; barLabel: string; lineLabel: string; format: Format; lineFormat: Format; lineMax?: number; showLegend: boolean; palette: ChartPaletteName }, active: number | null, t: ZenLabels) {
  const BAR = sectorAt(0, palette);
  const LINE = sectorAt(1, palette);
  const bars = data.map((d) => Math.max(0, d.bar));
  const line = data.map((d) => Math.max(0, d.line));
  const signature = signatureOf([bars, line, lineMax ?? null]);
  const { top, ticks } = niceScale(Math.max(0, ...bars));
  // The end axis shares the start axis' gridlines: as many steps, each a round step that reaches the line's top.
  const count = Math.max(1, ticks.length - 1);
  const lineTop = lineMax && lineMax > 0 ? lineMax : stepFor(Math.max(0, ...line), count) * count;
  const lineTicks = ticks.map((_, i) => round((i * lineTop) / count));
  const n = Math.max(1, data.length);
  const pts = line.map((v, i) => [((i + 0.5) / n) * 100, 100 - (Math.min(v, lineTop) / lineTop) * 100] as const);
  const current = active === null ? undefined : data[active];
  return {
    signature, top, ticks,
    labels: data.map((d) => d.label),
    summary: current ? `${current.label}: ${barLabel} ${format(current.bar)}, ${lineLabel} ${lineFormat(current.line)} (${t.chartPoint(active! + 1, data.length)})` : data.length ? data.map((d) => `${d.label}: ${barLabel} ${format(d.bar)}, ${lineLabel} ${lineFormat(d.line)}`).join("; ") : t.noData,
    legend: (showLegend ? [{ id: "bar", label: barLabel, color: BAR }, { id: "line", label: lineLabel, color: LINE }] : undefined) as ChartLegendItem[] | undefined,
    tooltip: (current ? [{ id: "bar", color: BAR, value: format(current.bar) }, { id: "line", color: LINE, value: lineFormat(current.line) }] : null) as ChartTip,
    columns: data.map((d, i) => ({ key: d.label + i, active: i === active, style: staggerStyleOf(i, { height: `${(bars[i] / top) * 100}%` }) })),
    line: pts.map(([x, y], i) => `${i ? "L" : "M"} ${x} ${y}`).join(" "),
    dots: pts.map(([x, y], i) => ({ key: i, active: i === active, style: { left: `${x}%`, top: `${y}%` } })),
    // Figma Y-Axis-End: the line's axis on the same gridlines, Spacing/Padding/XSmall after the plot.
    endTicks: lineTicks.map((tick, i) => ({ key: i, text: lineFormat(tick), style: chartYStyle(i / count) })),
  };
}
