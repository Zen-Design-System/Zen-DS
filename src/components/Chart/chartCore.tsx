/* The chart family's shared language (docs/research/chart-family-spec-2026-10-12.md §2–4): palette, scale, legend,
   the cartesian plot frame, keyboard selection and the draw-in motion. Every chart in this folder is built from it. The
   framework-free part (types, scales, selection, what each chart draws) is in model.ts, charts.ts and measure.ts, the
   web core the Vue port draws from too. */
import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent, type PointerEvent, type ReactNode, type Ref, type RefObject } from "react";
import { useMergedRefs } from "../_shared/merge-refs";
import { TooltipSurface } from "../Tooltip";
import { VisuallyHidden } from "../VisuallyHidden";
import { typographyStyles } from "../../tokens/typography.generated";
import { dataAttributes } from "../_shared/data-attributes";
import { chartActive, chartBlockBeside, chartBlockData, chartKeyTarget, chartLegendData, fadeStops, staggerVars, type ChartKeys, type ChartLegendPosition, type ChartPaletteName } from "./model";
import { plotFrameModel, type ChartAverage, type ChartTip } from "./charts";
import { placeTip, watchBesideWrapped } from "./measure";

// The framework-free part lives in model.ts (palette, formats, scales, selection), charts.ts and measure.ts, the web core.
export {
  chartFades, chartPalette, chartRingSizes, colourAt, defaultFormat, fadeAt, formatOf, meanOf, niceScale, ringSize, sectorAt, signatureOf,
  type ChartBullet, type ChartComboDatum, type ChartCompare, type ChartDatum, type ChartFill, type ChartFormat, type ChartFormatPreset, type ChartLegendPosition, type ChartPaletteName, type ChartPoint, type ChartRingSize, type ChartSeries, type ChartSlice, type ChartStack,
} from "./model";
export { placeTip } from "./measure";

/** An area's fade as an SVG gradient: top → bottom over the area's own bounds (objectBoundingBox), as Figma's linear
 *  gradient on the area vector. Paint the area with `fill="url(#id)"`. */
export function ChartFade({ id, top, bottom, bottomOpacity }: { id: string; top: string; bottom: string; bottomOpacity?: number }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      {fadeStops({ top, bottom, bottomOpacity }).map((stop) => <stop key={stop.offset} offset={stop.offset} style={stop.style} />)}
    </linearGradient>
  );
}

/**
 * The active item of a one-dimensional chart: ←/→ (↑/↓ for horizontal bars) and Home/End move it, pointer hover sets
 * it. `initial` null starts with no active item (Donut and Radial show their overview until one is picked). Until an
 * item is picked the active one follows `initial`, so data that arrives after mount shows its default item (not "No
 * data"); a pick stays, clamped into the data, and `setActive(undefined)` hands it back to the default.
 */
export function useChartSelection(count: number, initial: number | null, keys: ChartKeys = "horizontal") {
  const [picked, setActive] = useState<number | null | undefined>(undefined);
  const active = chartActive(picked, initial, count);
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const next = chartKeyTarget(event.key, active, count, keys);
    if (next === null) return;
    event.preventDefault();
    setActive(next);
  };
  return { active, setActive, onKeyDown };
}

/** Legend (Figma Legend item 6643:73387, .Chart/Legend-Item 15321:79362): a 12px dot, Spacing/Gap/2XSmall before its
 *  Caption/Regular label. `gap`: `xsmall` (default) keeps items Spacing/Gap/XSmall apart and rows Spacing/Gap/2XSmall, as
 *  the Multi-Line, Donut and Radial legends (15426:2587, 15324:1041, 15325:1076); `small` keeps items Spacing/Gap/Small
 *  apart and rows Spacing/Gap/XSmall, as every phase-2 legend (Area 15484:2653, Grouped-Bar 15485:2511, Combo 15485:2581,
 *  Gauge 15486:2489, Bullet 15487:2554). `align="start"` leads at the start instead of centring (Bullet). */
export function ChartLegend({ items, className, gap = "xsmall", align = "center" }: { items: { id: string; label: ReactNode; color: string }[]; className?: string; gap?: "xsmall" | "small"; align?: "center" | "start" }) {
  return (
    <ul className={["zen-chart__legend", className].filter(Boolean).join(" ")} {...chartLegendData(gap, align)}>
      {items.map((item) => <li key={item.id} className={typographyStyles["Caption/Regular"]}><span className="zen-chart__swatch" style={{ background: item.color }} aria-hidden="true" />{item.label}</li>)}
    </ul>
  );
}

/** A round chart's legend (or total column) beside the ring: true once the flex row has put it under or over the ring
 *  (measure.ts watchBesideWrapped). */
function useBesideWrapped(block: RefObject<HTMLDivElement | null>, on: boolean) {
  const [wrapped, setWrapped] = useState(false);
  useLayoutEffect(() => {
    const node = block.current;
    if (!on || !node) { setWrapped(false); return; }
    return watchBesideWrapped(node, setWrapped);
  }, [block, on]);
  return wrapped;
}

/** A chart with its legend before or after it (top / bottom; start / end beside it for round charts). `palette="secondary"`
 *  swaps the two lead sector colours its CSS marks read (`--zen-chart-lead`, `--zen-chart-second`; chart.css). */
export function ChartBlock({ legend, position = "bottom", kind, children, className, layout, palette, ref, ...rest }: { legend?: ReactNode; position?: ChartLegendPosition; kind: string; children: ReactNode; className?: string; layout?: string; palette?: ChartPaletteName; ref?: Ref<HTMLDivElement> }) {
  const own = useRef<HTMLDivElement>(null);
  const merged = useMergedRefs(own, ref);
  const wrapped = useBesideWrapped(own, chartBlockBeside(Boolean(legend), position, layout));
  return (
    <div {...dataAttributes(rest)} ref={merged} className={["zen-chart-block", className].filter(Boolean).join(" ")} {...chartBlockData({ kind, legend: Boolean(legend), position, layout, wrapped, palette })}>
      {children}
      {legend}
    </div>
  );
}

/** The live summary every chart keeps under its plot: the active item, read politely on each move. */
export function ChartSummary({ id, children }: { id: string; children: ReactNode }) {
  return <VisuallyHidden as="p" id={id} aria-live="polite">{children}</VisuallyHidden>;
}

export const useChartId = () => useId().replace(/:/g, "");

/** `--zen-chart-i`: the stagger index of a mark (its delay is a multiple of a motion token, see chart.css). */
export const staggerStyle = (index: number, extra?: CSSProperties) => ({ ...staggerVars(index), ...extra } as CSSProperties);

/** The active item's Tooltip content: a text, or each series' value after its dot. */
export const chartTip = (tip: ChartTip): ReactNode => (Array.isArray(tip) ? <SeriesValues items={tip} /> : tip);

/**
 * Cartesian frame shared by LineChart, BarChart (vertical) and StackBarChart: Y labels (Label/Small/Medium,
 * Neutral/Light), dashed Border/Neutral/Pale grid (solid baseline), one sector column per X value with its X label (a
 * pill when active) and the active item's Tooltip in the top lane (chart.css: a seventh of the plot for line and stack, as
 * Figma's 14-row Trend grid; 36px / 28px for bars). `hoverOnly` (BarChart, StackBarChart; the user, 2026-10-26): the
 * active item shows only while the mouse is over the plot or the keyboard is in it; leaving hands it back to the default
 * (`setActive(undefined)`). A touch keeps the column it tapped.
 */
export function PlotFrame({ labels, ticks, top, format, active, setActive, onKeyDown, height, ariaLabel, tooltip, activeLine, children, className, summary, kind, animate, average, hoverOnly = false }: {
  labels: string[]; ticks: number[]; top: number; format: (v: number) => string; active: number | null; setActive: (i: number | undefined) => void; onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => void;
  height: number; ariaLabel: string; tooltip: ReactNode; activeLine: "accent" | "neutral"; children: ReactNode; className?: string; summary: ReactNode; kind: "line" | "bar" | "stack"; animate: boolean;
  /** The average line (showAverage): its value and the tag's text. */
  average?: ChartAverage;
  /** Show the active item only under the pointer or the keyboard; leaving the plot hands it back to the default. */
  hoverOnly?: boolean;
}) {
  const id = useChartId();
  const frame = plotFrameModel({ labels, ticks, top, format, height, active, activeLine, average });
  const leave = hoverOnly ? (event: PointerEvent<HTMLDivElement>) => { if (event.pointerType !== "touch" && !event.currentTarget.matches(":focus-visible, :has(:focus-visible)")) setActive(undefined); } : undefined;
  const blur = hoverOnly ? (event: FocusEvent<HTMLDivElement>) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setActive(undefined); } : undefined;
  return (
    <div className={["zen-chart", className].filter(Boolean).join(" ")} data-kind={kind} data-animate={animate ? undefined : "false"} data-dense={frame.dense ? "true" : undefined} style={frame.style as CSSProperties}>
      <div className="zen-chart__y" aria-hidden="true">
        {frame.yTicks.map((tick) => <span key={tick.tick} className={typographyStyles["Label/Small/Medium"]} style={tick.style}>{tick.text}</span>)}
      </div>
      <div
        className="zen-chart__plot"
        role="group"
        aria-roledescription="chart"
        aria-label={ariaLabel}
        aria-describedby={`${id}-summary`}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerLeave={leave}
        onBlur={blur}
      >
        <div className="zen-chart__grid" aria-hidden="true">{frame.grid.map((tick) => <span key={tick.tick} data-base={tick.base ? "true" : undefined} style={tick.style} />)}</div>
        <div className="zen-chart__visual" aria-hidden="true">
          {children}
          {frame.average ? <AverageLine label={frame.average.label} style={frame.average.style} /> : null}
        </div>
        <div className="zen-chart__sectors">
          {frame.sectors.map((sector) => (
            <button key={sector.key} type="button" tabIndex={-1} className="zen-chart__sector" data-active={sector.active} onPointerEnter={() => setActive(sector.index)} onFocus={() => setActive(sector.index)} onClick={() => setActive(sector.index)} aria-hidden="true">
              <span className={`zen-chart__x ${typographyStyles["Label/Small/Medium"]}`}>{sector.label}</span>
              {sector.index === active && tooltip ? <span className="zen-chart__tooltip" ref={placeTip}><TooltipSurface color="default" size="medium">{tooltip}</TooltipSurface></span> : null}
            </button>
          ))}
        </div>
        <ChartSummary id={`${id}-summary`}>{summary}</ChartSummary>
      </div>
    </div>
  );
}

/**
 * Average line (`showAverage`): a dotted Border/Neutral/Solid rule at the mean, with an "Avg" tag in the Tooltip's
 * colours (Background/Neutral/Solid, Content/Inverse/Strongest, Label/Small/Medium) whose tip points along the rule. Across
 * the plot on vertical charts (the tag at its start), down the plot on horizontal bars (the tag on top).
 */
export function AverageLine({ label, style, direction = "across" }: { label: string; style: CSSProperties; direction?: "across" | "down" }) {
  return (
    <span className="zen-chart__average" data-direction={direction} style={style}>
      <span className={`zen-chart__average-tag ${typographyStyles["Label/Small/Medium"]}`}>{label}</span>
    </span>
  );
}

/** A Tooltip line for several series: "● $320  ● $210", each value after its series dot. */
export function SeriesValues({ items }: { items: { id: string; color: string; value: string }[] }) {
  return (
    <span className="zen-chart__tip-values">
      {items.map((item) => <span key={item.id} className="zen-chart__tip-value"><span className="zen-chart__tip-dot" style={{ background: item.color }} aria-hidden="true" />{item.value}</span>)}
    </span>
  );
}
