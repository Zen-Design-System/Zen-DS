import type { CSSProperties, ReactNode, Ref } from "react";
import { useZenLabels } from "../_shared/zen-context";
import { typographyStyles } from "../../tokens/typography.generated";
import "./chart.css";
import { ChartBlock, ChartLegend, ChartSummary, useChartId, useChartSelection, type ChartFormat, type ChartLegendPosition, type ChartPaletteName, type ChartRingSize, type ChartSlice } from "./chartCore";
import { radialChartModel } from "./charts";
import { dataAttributes } from "../_shared/data-attributes";

export interface RadialChartProps {
  /** One ring per measure, outermost first (`{ id, label, value }`), each measured against `max`. Keep 1–4 rings. */
  data: ChartSlice[];
  /** The value a full ring stands for (default 100: the values are percentages). */
  max?: number;
  /** How the centre figure and the summary read: a function, or a preset a Zen Studio page can write as text:
   *  `"compact"` 1.2K, `"currency"` $1.2K (in `currency`), `"percent"` 41% (the value as it is). Default: the share
   *  of `max` in whole percent ("43%"). */
  format?: ChartFormat;
  /** The currency of `format="currency"`: an ISO 4217 code ("USD", the default; "EUR", "VND"). Set alone it implies
   *  `format="currency"`. */
  currency?: string;
  /** Diameter (Figma Size): `small` 120 · `medium` 168 (default) · `large` 240 · `xlarge` 320 px, in either spelling
   *  (`sm` … `xl`); a number still sets px. Rings are 10px with 8px between them (6px and 4px at Small, so four still fit);
   *  the chart never grows past its box, and a stretched Chart Card grows it. Small shows the centre figure alone
   *  (Body/Base/Bold), XLarge in Display/4. */
  size?: ChartRingSize | number;
  /** What the chart shows ("Budget used by area, September 2026"). */
  "aria-label": string;
  /** The centre figure. Default: the outer ring's value, formatted. The active ring's value replaces it while one is picked. */
  value?: ReactNode;
  /** The caption under the centre figure. Default: the outer ring's label. */
  label?: ReactNode;
  /** The legend names every ring (default true; colour is never the only key). */
  showLegend?: boolean;
  /** Legend below (default), above, or beside the rings (start / end). */
  legendPosition?: ChartLegendPosition;
  className?: string;
  /** Forwarded to the root `<div>` (the chart block that holds the plot and its legend). */
  ref?: Ref<HTMLDivElement>;
  /** Sweep every ring from 12 o'clock to its value on mount and when the data changes (default true; reduced motion fades). */
  animate?: boolean;
  /** Figma Color: `primary` (default) colours the rings in palette order; `secondary` swaps the first two (the outer ring
   *  Color Chart Sector/Secondary, the next Sector/Primary). A ring's own `color` still wins. */
  palette?: ChartPaletteName;
}

/**
 * Radial chart (ring gauges) in the shared chart language (docs/research/chart-family-spec-2026-10-12.md): concentric
 * 10px rings in palette order with round ends, each over a dotted Border/Neutral/Subtle track, and a centre figure
 * (Heading/4, Caption/Regular caption). Hover or ←/→ pick a ring: the centre shows it and the others dim; Home/End jump
 * to the outer and inner ring. Figma Chart/Radial-Chart 15325:1135 (Legend=Bottom · End; Size=Small 120 · Medium 168 ·
 * Large 240 · XLarge 320; Color=Primary · Secondary ↔ `palette`).
 */
export function RadialChart({ data, max = 100, format, size = "medium", "aria-label": ariaLabel, value, label, currency, showLegend = true, legendPosition = "bottom", className, animate = true, palette = "primary", ref, ...rest }: RadialChartProps) {
  const t = useZenLabels();
  const id = useChartId();
  const { active, setActive, onKeyDown } = useChartSelection(data.length, null);
  const radial = radialChartModel<ReactNode>({ data, max, format, currency, size, value, label, showLegend, palette }, active, t);
  const legend = radial.legend ? <ChartLegend items={radial.legend} /> : undefined;
  return (
    <ChartBlock {...dataAttributes(rest)} ref={ref} kind="radial" legend={legend} position={legendPosition} className="zen-chart-round" palette={palette}>
      <div className={["zen-chart", "zen-chart--round", className].filter(Boolean).join(" ")} data-kind="radial" data-size={radial.step} data-animate={animate ? undefined : "false"} style={radial.style as CSSProperties}>
        <div className="zen-chart__round" role="group" aria-roledescription="chart" aria-label={ariaLabel} aria-describedby={`${id}-summary`} tabIndex={0}
          onKeyDown={onKeyDown} onBlur={() => setActive(null)} onPointerLeave={(event) => { if (!event.currentTarget.contains(document.activeElement)) setActive(null); }}
          data-picked={radial.picked ? "true" : undefined}>
          <svg className="zen-chart__ring-svg" viewBox="0 0 100 100" aria-hidden="true" key={radial.signature}>
            <g transform="rotate(-90 50 50)">
              {radial.tracks.map((track) => <circle key={`t-${track.id}`} className="zen-chart__track" cx="50" cy="50" r={track.r} strokeWidth={track.strokeWidth} style={track.style} />)}
              {radial.arcs.map((arc) => (
                <circle key={arc.id} className="zen-chart__arc" cx="50" cy="50" r={arc.r} strokeWidth={arc.strokeWidth} pathLength={100}
                  data-active={arc.active ? "true" : undefined}
                  style={arc.style as CSSProperties}
                  onPointerEnter={() => setActive(arc.index)} />
              ))}
            </g>
          </svg>
          <span className="zen-chart__centre" aria-hidden="true">
            <span className={`zen-chart__centre-value ${radial.figureClass}`}>{radial.figure}</span>
            {radial.step !== "small" ? <span className={`zen-chart__centre-label ${typographyStyles["Caption/Regular"]}`}>{radial.caption}</span> : null}
          </span>
          <ChartSummary id={`${id}-summary`}>{radial.summary}</ChartSummary>
        </div>
      </div>
    </ChartBlock>
  );
}
