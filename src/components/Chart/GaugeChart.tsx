import type { CSSProperties, ReactNode, Ref } from "react";
import { useZenLabels } from "../_shared/zen-context";
import { typographyStyles } from "../../tokens/typography.generated";
import "./chart.css";
import { ChartBlock, ChartLegend, type ChartFormat, type ChartLegendPosition, type ChartPaletteName } from "./chartCore";
import { gaugeChartModel } from "./charts";
import { dataAttributes } from "../_shared/data-attributes";

export interface GaugeChartProps {
  /** The reading, measured from 0 to `max` ("1,052 h", "82"). A value past `max` fills the ring and still reads as it is. */
  value: number;
  /** The value a full half ring stands for (default 100: the value is a percentage). */
  max?: number;
  /** A goal on the same scale, drawn as a Chart/Sector/Secondary tick across the ring and read under the figure. */
  target?: number;
  /** The legend's name for the value ("Billable"), as BulletChart's `actualLabel`. Default "Actual". */
  actualLabel?: string;
  /** The legend's name for the target and the start of the default caption. Default "Target". */
  targetLabel?: string;
  /** The line under the figure. Default: the target ("Target 85%"), or `actualLabel` when there is no target. */
  caption?: ReactNode;
  /** Width of the half ring in px (default 240, as Figma); the ring is a tenth of it thick. The gauge never grows past its box. */
  size?: number;
  /** How the figure, the target and the end labels read: a function, or a preset a Zen Studio page can write as
   *  text: `"compact"` 1.2K, `"currency"` $1.2K (in `currency`), `"percent"` 41% (the value as it is). Default: the
   *  share of `max` in whole percent ("82%", "0%", "100%"). */
  format?: ChartFormat;
  /** The currency of `format="currency"`: an ISO 4217 code ("USD", the default; "EUR", "VND"). Set alone it implies
   *  `format="currency"`. */
  currency?: string;
  /** The legend names the value and the target (Figma Show Legend). Default: on when there is a target. */
  showLegend?: boolean;
  /** Legend below (default), above, or beside the gauge (start / end). */
  legendPosition?: ChartLegendPosition;
  /** What the gauge measures, and when ("Billable share of logged hours, September 2026"). */
  "aria-label": string;
  /** Extra class on the chart (not the legend). */
  className?: string;
  /** Forwarded to the root `<div>` (the chart block that holds the plot and its legend). */
  ref?: Ref<HTMLDivElement>;
  /** Sweep the value from 0 on mount and when it changes; the target tick fades in after (default true; reduced motion fades). */
  animate?: boolean;
  /** Figma Color: `primary` (default) draws the value in Color Chart Sector/Primary and the target tick in Sector/Secondary;
   *  `secondary` the value in Sector/Secondary and the tick in Sector/Primary. */
  palette?: ChartPaletteName;
}

/**
 * Gauge in the shared chart language (docs/research/chart-family-spec-2026-10-12.md): one measure against a maximum as a
 * half ring a tenth of its width thick (Figma innerRadius 0.8) — the track Background/Neutral/Subtle, the value
 * Chart/Sector/Primary (Color Chart Sector/Primary) with flat ends, the target a 3px round-capped Chart/Sector/Secondary
 * tick 4px past both edges. The reading sits in the hole: the figure Heading/2 · Content/Neutral/Strongest over a
 * Body/Small/Regular · Content/Neutral/Light caption (a meta line); the scale's ends (Label/Small/Medium · Content/Neutral/Light) sit
 * centred under the ring's two ends. The legend (Figma Show Legend) names the value and the target, Spacing/Gap/Small
 * apart. It is a `meter` (aria-valuenow, min 0, max `max`, value text "Billable 82%, Target 85%"): nothing in it can be
 * picked, so it takes no tab stop. Figma Chart/Gauge-Chart 15968:130382 (Color=Primary 15486:2467 · Secondary ↔ `palette`).
 */
export function GaugeChart({ value: valueProp, max = 100, target: targetProp, actualLabel, targetLabel, caption, size = 240, format, currency, showLegend, legendPosition = "bottom", "aria-label": ariaLabel, className, animate = true, palette = "primary", ref, ...rest }: GaugeChartProps) {
  const t = useZenLabels();
  const gauge = gaugeChartModel<ReactNode>({ value: valueProp, max, target: targetProp, actualLabel, targetLabel, caption, size, format, currency, showLegend, palette }, t);
  const legend = gauge.legend ? <ChartLegend gap="small" items={gauge.legend} /> : undefined;
  return (
    <ChartBlock {...dataAttributes(rest)} ref={ref} kind="gauge" legend={legend} position={legendPosition} className="zen-chart-round" palette={palette}>
      <div className={["zen-chart", "zen-chart--round", "zen-chart--gauge", className].filter(Boolean).join(" ")} data-kind="gauge" data-animate={animate ? undefined : "false"} style={gauge.style as CSSProperties}>
        <div className="zen-chart__gauge" role="meter" aria-label={ariaLabel} aria-valuemin={0} aria-valuemax={max} aria-valuenow={gauge.valueNow} aria-valuetext={gauge.valueText}>
          <div className="zen-chart__gauge-dial" aria-hidden="true">
            <svg className="zen-chart__gauge-svg" viewBox="0 0 100 50" key={gauge.signature}>
              <path className="zen-chart__gauge-track" d="M 0 50 A 50 50 0 0 1 100 50 L 90 50 A 40 40 0 0 0 10 50 Z" />
              {gauge.arc ? <path className="zen-chart__gauge-value" d="M 5 50 A 45 45 0 0 1 95 50" strokeWidth={10} pathLength={100} style={gauge.arc.style} /> : null}
              {gauge.tick ? <line className="zen-chart__gauge-target" x1={gauge.tick.from.x} y1={gauge.tick.from.y} x2={gauge.tick.to.x} y2={gauge.tick.to.y} strokeWidth={gauge.tick.strokeWidth} /> : null}
            </svg>
            <span className="zen-chart__gauge-readout">
              <span className={`zen-chart__gauge-figure ${typographyStyles["Heading/2"]}`}>{gauge.figure}</span>
              {gauge.caption ? <span className={`zen-chart__gauge-caption ${typographyStyles["Body/Small/Regular"]}`}>{gauge.caption}</span> : null}
            </span>
          </div>
          <div className="zen-chart__gauge-ends" aria-hidden="true">
            <span className={typographyStyles["Label/Small/Medium"]}>{gauge.ends[0]}</span>
            <span className={typographyStyles["Label/Small/Medium"]}>{gauge.ends[1]}</span>
          </div>
        </div>
      </div>
    </ChartBlock>
  );
}
