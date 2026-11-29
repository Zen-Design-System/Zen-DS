import type { CSSProperties, Ref } from "react";
import { TooltipSurface } from "../Tooltip";
import { useZenLabels } from "../_shared/zen-context";
import "./chart.css";
import { ChartBlock, ChartFade, ChartLegend, PlotFrame, formatOf, useChartId, useChartSelection, type ChartDatum, type ChartFormat, type ChartPaletteName, type ChartSeries } from "./chartCore";
import { areaChartModel } from "./charts";
import { dataAttributes } from "../_shared/data-attributes";

export interface AreaChartProps {
  /** One period per item, a value per series id (`{ label: "Sep", values: { design: 750, … } }`). Keep 4–12 periods. */
  data: ChartDatum[];
  /** The measured series, bottom first: one for `type="area"` (only the first is drawn), 2–4 for `"stacked"`
   *  (harness: chart/area-series-count). Lines walk the Figma styles Color Chart Sector/Primary …, areas fade from the
   *  slot's Solid to its Subtle (Accent, Neutral, Support Cyan …; `chartFades`), unless a series sets `color`. */
  series: ChartSeries[];
  /** Figma Type: `area` (default) — one measure as a line over its fading area; `stacked` — 2–4 series as fading bands
   *  stacked bottom-up with a line on top of each band, so the top line reads the period's total. */
  type?: "area" | "stacked";
  /** How axis labels, the Tooltip and the summary read (`2,210 h`, `$23.4K`): a function, or a preset a Zen Studio
   *  page can write as text: `"compact"` 1.2K, `"currency"` $1.2K (in `currency`), `"percent"` 41%. Default: 1.2K. */
  format?: ChartFormat;
  /** The currency of `format="currency"`: an ISO 4217 code ("USD", the default; "EUR", "VND"). Set alone it implies
   *  `format="currency"`. */
  currency?: string;
  /** Height of the plot in px, lanes included (6px above the grid for the top Y label, 28px below it for the X labels). */
  height?: number;
  /** What the chart shows and over which range ("Billable hours per month, Apr – Sep 2026"). */
  "aria-label": string;
  /** Extra class on the chart frame (the axes and the plot; the legend sits outside it). */
  className?: string;
  /** Forwarded to the root `<div>` (the chart block that holds the plot and its legend). */
  ref?: Ref<HTMLDivElement>;
  /** The period active at first and whenever the pointer leaves. Default: none — the active period and its Tooltip show
   *  only under the pointer or the keyboard (the user, 2026-10-26). */
  initialIndex?: number;
  /** Figma Show Legend: the legend names every series. Default: on for `stacked`, off for a single `area` (the card title
   *  names its one measure). Keep it on a stacked chart (harness: chart/series-need-legend). */
  showLegend?: boolean;
  /** Legend above or below the plot (default bottom). */
  legendPosition?: "top" | "bottom";
  /** Wipe the areas in from the left on mount and when the data changes (default true; reduced motion fades). */
  animate?: boolean;
  /** Figma Color: `primary` (default) walks the palette in order; `secondary` swaps the first two series' lines and fades —
   *  a single area draws a Color Chart Sector/Secondary line over the Neutral fade, a stacked chart's bottom band takes the
   *  Neutral pair and the next the Accent pair. A series' own `color` still wins. */
  palette?: ChartPaletteName;
}

/**
 * Figma Chart/Area-Chart (set 15484:2663; Type=Area 15484:2552 · Type=Stacked 15484:2605; Color=Primary · Secondary ↔ `palette`): straight 2px lines (round caps)
 * in the Color Chart Sector styles (`chartPalette`) from the first period's centre to the last, each over an area that
 * fades top → bottom from Solid to Subtle at 30% (Figma 2026-10-14: Background/Accent, then Neutral, then Support/Cyan,
 * as the line chart's area; `chartFades`) — one area, or stacked bands — on the bar charts' frame: Y labels (Label/Small/Medium,
 * Content/Neutral/Light) right-aligned in a column Spacing/Padding/XSmall before the plot, dashed 4 / 4
 * Border/Neutral/Pale gridlines, a solid Border/Active/Neutral/Subtle baseline, X labels under it (the active one a pill).
 * The active period shows a 12px dot on each line (Surface/Default, 2px ring in the series colour), a 1px
 * Border/Active/Neutral/Subtle rule from the top dot to the baseline and the Tooltip beside the dot, a dot's width away:
 * the value, or the stack's total. The legend (Figma Show Legend) sits Spacing/Gap/Medium under the plot, its items
 * Spacing/Gap/Small apart. ←/→ and Home/End move between periods; hover picks one.
 */
export function AreaChart({ data, series, type = "area", format: formatProp, currency, height = 280, "aria-label": ariaLabel, className, initialIndex, showLegend, legendPosition = "bottom", animate = true, palette = "primary", ref, ...rest }: AreaChartProps) {
  const format = formatOf(formatProp, currency);
  const t = useZenLabels();
  const { active, setActive, onKeyDown } = useChartSelection(data.length, initialIndex ?? null);
  const fadeId = `zen-chart-fade-${useChartId()}`;
  const area = areaChartModel({ data, series, type, format, showLegend, palette }, active, t);
  const legend = area.legend ? <ChartLegend gap="small" items={area.legend} /> : undefined;
  return (
    <ChartBlock {...dataAttributes(rest)} ref={ref} kind="area" legend={legend} position={legendPosition} palette={palette}>
      <PlotFrame labels={area.labels} ticks={area.ticks} top={area.top} format={format} active={active} setActive={setActive} onKeyDown={onKeyDown} height={height} ariaLabel={ariaLabel}
        activeLine="neutral" className={["zen-chart--area", className].filter(Boolean).join(" ")} kind="bar" animate={animate} hoverOnly tooltip={null} summary={area.summary}>
        <div className="zen-chart__marks" key={area.signature} data-type={type}>
          <svg className="zen-chart__svg" viewBox="0 0 100 100" preserveAspectRatio="none">
            {/* Figma Area / *-Area: each band's own vertical fade, Solid at its top → Subtle at its foot. */}
            <defs>{area.bands.map((band) => <ChartFade key={band.id} id={`${fadeId}-${band.index}`} {...band.fade} />)}</defs>
            {area.bands.map((band) => (
              <g key={band.id}>
                <path className="zen-chart__area-band" d={band.area} fill={`url(#${fadeId}-${band.index})`} />
                <path className="zen-chart__area-line" d={band.line} style={band.lineStyle} vectorEffect="non-scaling-stroke" />
              </g>
            ))}
          </svg>
          {/* The active period: the rule from the top dot down to the baseline, then a dot on each line; they sit in the
              wiped layer, so they appear as the lines reach them. */}
          {area.rule ? <span className="zen-chart__area-rule" style={area.rule} /> : null}
          {area.dots.map((dot) => <span key={dot.id} className="zen-chart__area-dot" style={dot.style} />)}
        </div>
        {/* Figma: the Tooltip stands beside the active dot (before it on the plot's end half, after it on the start half). */}
        {area.tip ? (
          <span className="zen-chart__point-tip" key={area.tip.key} data-side={area.tip.side} style={area.tip.style as CSSProperties}>
            <TooltipSurface color="default" size="medium">{area.tip.text}</TooltipSurface>
          </span>
        ) : null}
      </PlotFrame>
    </ChartBlock>
  );
}
