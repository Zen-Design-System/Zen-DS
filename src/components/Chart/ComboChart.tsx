import type { CSSProperties, Ref } from "react";
import { useZenLabels } from "../_shared/zen-context";
import { typographyStyles } from "../../tokens/typography.generated";
import "./chart.css";
import { ChartBlock, ChartLegend, PlotFrame, chartTip, formatOf, useChartSelection, type ChartComboDatum, type ChartFormat, type ChartPaletteName } from "./chartCore";
import { comboChartModel } from "./charts";
import { dataAttributes } from "../_shared/data-attributes";

// One period of a ComboChart (the bar's value on the start axis, the line's on the end axis) is declared in model.ts.
export type { ChartComboDatum } from "./model";

export interface ComboChartProps {
  /** One period per item (`{ label: "Sep", bar: 105700, line: 41 }`). Keep 4–12 periods. */
  data: ChartComboDatum[];
  /** What the bars measure ("Revenue"), named in the legend, the Tooltip order and the summary (harness: chart/combo-needs-labels). */
  barLabel: string;
  /** What the line measures ("Margin"), named in the legend and the summary. */
  lineLabel: string;
  /** How the bars' values and the start axis read (`$105.7K`): a function, or a preset a Zen Studio page can write
   *  as text: `"compact"` 1.2K, `"currency"` $1.2K (in `currency`), `"percent"` 41%. Default: 1.2K. */
  format?: ChartFormat;
  /** The currency of `format="currency"`: an ISO 4217 code ("USD", the default; "EUR", "VND"). Set alone it implies
   *  `format="currency"` for the bars; `lineFormat="currency"` takes it too. */
  currency?: string;
  /** How the line's values and the end axis read (`41%`): a function or a preset, as `format`. Default: 1.2K. */
  lineFormat?: ChartFormat;
  /** The top of the end axis (100 for a share in %). Default: a round top over the line's values, on the same gridlines
   *  as the start axis. */
  lineMax?: number;
  /** Height of the plot in px, lanes included (36px above the grid for the Tooltip, 28px below it for the X labels). */
  height?: number;
  /** What the chart shows and over which range ("Revenue and margin per month, Apr – Sep 2026"). */
  "aria-label": string;
  /** Extra class on the chart frame (both axes and the plot; the legend sits outside it). */
  className?: string;
  /** Forwarded to the root `<div>` (the chart block that holds the plot and its legend). */
  ref?: Ref<HTMLDivElement>;
  /** The period active at first and whenever the pointer leaves. Default: none — the active period and its Tooltip show
   *  only under the pointer or the keyboard (the user, 2026-10-26). */
  initialIndex?: number;
  /** Figma Show Legend: the legend names the bars and the line; keep it (harness: chart/series-need-legend). Default on. */
  showLegend?: boolean;
  /** Legend above or below the plot (default bottom). */
  legendPosition?: "top" | "bottom";
  /** Grow the bars from the baseline and wipe the line in from the left on mount and when the data changes (default
   *  true; reduced motion fades). */
  animate?: boolean;
  /** Figma Color: `primary` (default) draws Color Chart Sector/Primary bars and a Sector/Secondary line; `secondary`
   *  draws Sector/Secondary bars and a Sector/Primary line and dots. */
  palette?: ChartPaletteName;
}

/**
 * Figma Chart/Combo-Chart (15485:2519; Color=Primary · Secondary ↔ `palette`): two measures over the same periods on two axes. Bars (Color Chart Sector/Primary,
 * filling the periods edge to edge Spacing/Gap/XSmall apart; Corner-Radius/XSmall on the top corners over a flat base) read the start axis; a straight 2px Color Chart Sector/Secondary line
 * (round caps) with an 8px dot on every period (Surface/Default, 2px ring) reads the end axis. Both axes take
 * Label/Small/Medium in Content/Neutral/Light, Spacing/Padding/XSmall from the plot (the start one right-aligned, the end
 * one left-aligned) and share the dashed 4 / 4 Border/Neutral/Pale gridlines over a solid Border/Active/Neutral/Subtle
 * baseline. The active period keeps its bar (the others ease to 88%), its dot grows to 12px, and the Tooltip in the top
 * lane reads both values after their dots; X labels under the plot (the active one a pill). The legend (Figma Show
 * Legend) names both measures Spacing/Gap/Medium under the plot, its items Spacing/Gap/Small apart. ←/→ and Home/End
 * move between periods; hover picks one.
 */
export function ComboChart({ data, barLabel, lineLabel, format: formatProp, currency, lineFormat: lineFormatProp, lineMax, height = 280, "aria-label": ariaLabel, className, initialIndex, showLegend = true, legendPosition = "bottom", animate = true, palette = "primary", ref, ...rest }: ComboChartProps) {
  const format = formatOf(formatProp, currency);
  const lineFormat = formatOf(lineFormatProp ?? "compact", currency);
  const t = useZenLabels();
  const { active, setActive, onKeyDown } = useChartSelection(data.length, initialIndex ?? null);
  // The bars and the line: Figma Color Chart Sector/Primary and Secondary, swapped by `palette` (CSS reads chart.css
  // --zen-chart-lead / -second).
  const combo = comboChartModel({ data, barLabel, lineLabel, format, lineFormat, lineMax, showLegend, palette }, active, t);
  const legend = combo.legend ? <ChartLegend gap="small" items={combo.legend} /> : undefined;
  return (
    <ChartBlock {...dataAttributes(rest)} ref={ref} kind="combo" legend={legend} position={legendPosition} palette={palette}>
      <div className={["zen-chart-combo", className].filter(Boolean).join(" ")} style={{ "--zen-chart-height": `calc(${height}px + var(--zen-chart-grow, 0px))` } as CSSProperties}>
        <PlotFrame labels={combo.labels} ticks={combo.ticks} top={combo.top} format={format} active={active} setActive={setActive} onKeyDown={onKeyDown} height={height} ariaLabel={ariaLabel}
          activeLine="neutral" className="zen-chart--combo" kind="bar" animate={animate} hoverOnly summary={combo.summary}
          tooltip={chartTip(combo.tooltip)}>
          <div className="zen-chart__bars" key={`bars${combo.signature}`}>
            {combo.columns.map((column) => (
              <span key={column.key} className="zen-chart__combo-column" data-active={column.active ? "true" : undefined}>
                <span className="zen-chart__combo-bar" style={column.style as CSSProperties} />
              </span>
            ))}
          </div>
          <div className="zen-chart__marks" key={`line${combo.signature}`}>
            <svg className="zen-chart__svg" viewBox="0 0 100 100" preserveAspectRatio="none">
              <path className="zen-chart__combo-line" d={combo.line} vectorEffect="non-scaling-stroke" />
            </svg>
            {combo.dots.map((dot) => <span key={dot.key} className="zen-chart__combo-dot" data-active={dot.active ? "true" : undefined} style={dot.style} />)}
          </div>
        </PlotFrame>
        {/* Figma Y-Axis-End: the line's axis on the same gridlines, Spacing/Padding/XSmall after the plot. */}
        <div className="zen-chart__y zen-chart__y-end" aria-hidden="true">
          {combo.endTicks.map((tick) => <span key={tick.key} className={typographyStyles["Label/Small/Medium"]} style={tick.style}>{tick.text}</span>)}
        </div>
      </div>
    </ChartBlock>
  );
}
