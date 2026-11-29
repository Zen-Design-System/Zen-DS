import { Fragment, useState, type CSSProperties, type KeyboardEvent, type Ref } from "react";
import { TooltipSurface } from "../Tooltip";
import { useZenLabels } from "../_shared/zen-context";
import { typographyStyles } from "../../tokens/typography.generated";
import "./chart.css";
import { ChartBlock, ChartSummary, formatOf, placeTip, useChartId, type ChartFormat } from "./chartCore";
import { heatmapChartModel, heatmapKeyTarget, heatmapLevels } from "./charts";
import { dataAttributes } from "../_shared/data-attributes";

export interface HeatmapChartProps {
  /** Row labels, top to bottom ("1 pm", "2 pm"…). */
  rows: string[];
  /** Column labels, left to right ("Mon", "Tue"…). */
  columns: string[];
  /** One value per row per column: `values[row][column]`. */
  values: number[][];
  /** How the Tooltip and the summary read ("14 sessions"): a function, or a preset a Zen Studio page can write as
   *  text: `"compact"` 1.2K, `"currency"` $1.2K (in `currency`), `"percent"` 41%. Default: 1.2K. */
  format?: ChartFormat;
  /** The currency of `format="currency"`: an ISO 4217 code ("USD", the default; "EUR", "VND"). Set alone it implies
   *  `format="currency"`. */
  currency?: string;
  /** The value of the deepest step. Default: the largest value. */
  max?: number;
  /** What the chart shows ("Studio sessions by weekday and hour, September 2026"). */
  "aria-label": string;
  /** The Less → More scale under the grid (default true). */
  showLegend?: boolean;
  className?: string;
  /** Forwarded to the root `<div>` (the chart block that holds the plot and its legend). */
  ref?: Ref<HTMLDivElement>;
  /** Fade the cells in, row by row, on mount and when the values change (default true; reduced motion only fades). */
  animate?: boolean;
}

/**
 * Heatmap in the shared chart language (docs/research/chart-family-spec-2026-10-12.md): a 24px-tall cell per row ×
 * column (Corner-Radius/Small, Spacing/Gap/2XSmall apart) on 5 Support/Brand steps, column labels on top and row labels
 * in a 40px start column (Label/Small/Medium, Neutral/Light; a longer label widens it), a Less → More scale (Caption/Regular). Hover or the arrow keys pick a
 * cell (its row and column labels light up and its Tooltip reads "Tue 1 pm · 55 h"); Home/End jump to the row's first and
 * last cell. Figma Chart/Heatmap-Chart 15326:1043.
 */
export function HeatmapChart({ rows, columns, values, format: formatProp, currency, max: maxProp, "aria-label": ariaLabel, showLegend = true, className, animate = true, ref, ...rest }: HeatmapChartProps) {
  const format = formatOf(formatProp, currency);
  const t = useZenLabels();
  const id = useChartId();
  const [active, setActive] = useState<[number, number] | null>(null);
  const heat = heatmapChartModel({ rows, columns, values, format, max: maxProp }, active, t);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = heatmapKeyTarget(event.key, active, rows.length, columns.length);
    if (!next) return;
    event.preventDefault();
    setActive(next);
  };
  const legend = showLegend ? (
    <div className={`zen-chart__scale ${typographyStyles["Caption/Regular"]}`} aria-hidden="true">
      <span>{t.chartLess}</span>
      {heatmapLevels.map((level) => <span key={level} className="zen-chart__scale-step" data-level={level} />)}
      <span>{t.chartMore}</span>
    </div>
  ) : undefined;
  return (
    <ChartBlock {...dataAttributes(rest)} ref={ref} kind="heatmap" legend={legend} position="bottom">
      <div className={["zen-chart", "zen-chart--heatmap", className].filter(Boolean).join(" ")} data-kind="heatmap" data-animate={animate ? undefined : "false"} style={heat.style as CSSProperties}>
        <div className="zen-chart__heat" role="group" aria-roledescription="chart" aria-label={ariaLabel} aria-describedby={`${id}-summary`} tabIndex={0}
          onKeyDown={onKeyDown} onBlur={() => setActive(null)} onPointerLeave={(event) => { if (!event.currentTarget.contains(document.activeElement)) setActive(null); }}>
          <span aria-hidden="true" />
          {heat.columns.map((column) => <span key={column.key} className={`zen-chart__heat-label ${typographyStyles["Label/Small/Medium"]}`} data-axis="column" data-active={column.active ? "true" : undefined} aria-hidden="true">{column.label}</span>)}
          <div className="zen-chart__cells" key={heat.signature}>
            {heat.rows.map((row) => (
              <Fragment key={row.key}>
                <span className={`zen-chart__heat-label ${typographyStyles["Label/Small/Medium"]}`} data-axis="row" data-active={row.active ? "true" : undefined} aria-hidden="true">{row.label}</span>
                {row.cells.map((cell) => (
                  <span key={cell.key} className="zen-chart__cell" data-level={cell.level} data-active={cell.active ? "true" : undefined} aria-hidden="true"
                    style={cell.style as CSSProperties} onPointerEnter={() => setActive([cell.row, cell.column])}>
                    {cell.tip !== undefined ? <span className="zen-chart__cell-tip" ref={placeTip}><TooltipSurface color="default" size="medium">{cell.tip}</TooltipSurface></span> : null}
                  </span>
                ))}
              </Fragment>
            ))}
          </div>
          <ChartSummary id={`${id}-summary`}>{heat.summary}</ChartSummary>
        </div>
      </div>
    </ChartBlock>
  );
}
