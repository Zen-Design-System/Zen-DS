import { useId, type CSSProperties, type ReactNode, type Ref } from "react";
import { useZenLabels } from "../_shared/zen-context";
import { typographyStyles } from "../../tokens/typography.generated";
import "./chart.css";
import { ChartBlock, ChartLegend, ChartSummary, formatOf, useChartId, useChartSelection, type ChartFormat, type ChartLegendPosition, type ChartPaletteName, type ChartRingSize, type ChartSlice } from "./chartCore";
import { donutChartModel } from "./charts";
import { dataAttributes } from "../_shared/data-attributes";

export interface DonutChartProps {
  /** The shares of one total (`{ id, label, value }`), drawn clockwise from 12 o'clock in palette order. Keep 2–7 slices. */
  data: ChartSlice[];
  /** How the centre figure and the summary read: a function, or a preset a Zen Studio page can write as text:
   *  `"compact"` 1.2K, `"currency"` $1.2K (in `currency`), `"percent"` 41%. Default: 1.2K. */
  format?: ChartFormat;
  /** The currency of `format="currency"`: an ISO 4217 code ("USD", the default; "EUR", "VND"). Set alone it implies
   *  `format="currency"`. */
  currency?: string;
  /** Diameter (Figma Size): `small` 120 · `medium` 168 (default) · `large` 240 · `xlarge` 320 px, in either spelling
   *  (`sm` … `xl`); a number still sets px. The ring is 22% of it; it never grows past its box, and a stretched Chart Card
   *  grows it. Small shows the centre figure alone (Body/Base/Bold), XLarge in Display/4. */
  size?: ChartRingSize | number;
  /** What the chart shows ("Spending by category, September 2026"). */
  "aria-label": string;
  /** The total figure. Default: the total, formatted. The active slice's value replaces it while one is picked. */
  value?: ReactNode;
  /** The caption of the total ("Invoiced in Q3"). Default: the locale's “Total”. */
  label?: ReactNode;
  /** Where the total sits: in the hole (`centre`, default), or above the legend in a start column beside the ring
   *  (`start`: the hole stays empty, the legend lists down that column; Figma Total=Start). */
  totalPosition?: "centre" | "start";
  /** A % pill on every slice of 6% or more (default true). */
  showPercent?: boolean;
  /** The legend names every slice (default true; colour is never the only key). */
  showLegend?: boolean;
  /** Legend below (default), above, or beside the ring (start / end). With `totalPosition="start"` it is always in the
   *  start column, under the total. */
  legendPosition?: ChartLegendPosition;
  className?: string;
  /** Forwarded to the root `<div>` (the chart block that holds the plot and its legend). */
  ref?: Ref<HTMLDivElement>;
  /** Grow every slice from its start angle on mount and when the data changes (default true; reduced motion fades). */
  animate?: boolean;
  /** Figma Color: `primary` (default) colours the slices in palette order; `secondary` swaps the first two (the first
   *  slice Color Chart Sector/Secondary, the second Sector/Primary). A slice's own `color` still wins. */
  palette?: ChartPaletteName;
}

/**
 * Donut chart in the shared chart language (docs/research/chart-family-spec-2026-10-12.md): slices in palette order,
 * parted by 2px gaps (Spacing/Gap/3XSmall) of the same width from the hole to the rim, each slice's corners rounded 4px, a Surface/Default %
 * pill (Label/Small/Medium) on each slice of 6% or more, and the total in the centre (Heading/4, Caption/Regular caption)
 * — or, with `totalPosition="start"`, beside the ring above the legend (Body/Small/Regular caption, Display/4 figure, as
 * the Chart Card's description and value). Hover or ←/→ pick a slice: the centre shows it and the others dim; Home/End jump
 * to the first and last slice, and leaving the chart shows the total again. Figma Chart/Donut-Chart 15324:80365
 * (Legend=Bottom · Start; Size=Small 120 · Medium 168 · Large 240 · XLarge 320; Color=Primary · Secondary ↔ `palette`).
 */
export function DonutChart({ data, format: formatProp, currency, size = "medium", "aria-label": ariaLabel, value, label, totalPosition = "centre", showPercent = true, showLegend = true, legendPosition = "bottom", className, animate = true, palette = "primary", ref, ...rest }: DonutChartProps) {
  const format = formatOf(formatProp, currency);
  const t = useZenLabels();
  const id = useChartId();
  const sweepId = `${useId().replace(/:/g, "")}-sweep`;
  const { active, setActive, onKeyDown } = useChartSelection(data.length, null);
  const donut = donutChartModel<ReactNode>({ data, format, size, value, label, showPercent, showLegend, palette }, active, t);
  const legend = donut.legend ? <ChartLegend items={donut.legend} /> : undefined;
  const ring = (
    <div className={["zen-chart", "zen-chart--round", className].filter(Boolean).join(" ")} data-kind="donut" data-size={donut.step} data-animate={animate ? undefined : "false"} style={donut.style as CSSProperties}>
      <div className="zen-chart__round" role="group" aria-roledescription="chart" aria-label={ariaLabel} aria-describedby={`${id}-summary`} tabIndex={0}
        onKeyDown={onKeyDown} onBlur={() => setActive(null)} onPointerLeave={(event) => { if (!event.currentTarget.contains(document.activeElement)) setActive(null); }}
        data-picked={donut.picked ? "true" : undefined}>
        <svg className="zen-chart__ring-svg" viewBox="0 0 100 100" aria-hidden="true" key={donut.signature}>
          <defs>
            {/* The draw-in: a ring that sweeps clockwise from 12 o'clock uncovers the slices (reduced motion: it fades). */}
            <mask id={sweepId} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
              <circle className="zen-chart__sweep" cx="50" cy="50" r={donut.sweep.r} fill="none" stroke="white" strokeWidth={donut.sweep.strokeWidth} pathLength={100} transform="rotate(-90 50 50)" />
            </mask>
          </defs>
          <g mask={`url(#${sweepId})`}>
            {donut.ring ? (
              <circle className="zen-chart__slice" cx="50" cy="50" r={donut.ring.r} fill="none" strokeWidth={donut.ring.strokeWidth} style={donut.ring.style}
                data-active={donut.ring.active ? "true" : undefined} onPointerEnter={() => setActive(donut.ring!.index)} />
            ) : donut.paths.map((slice) => (
              // Straight 2px gaps and 4px round corners: the path is inset by the corner and stroked back out with round joins.
              <path key={slice.id} className="zen-chart__slice" strokeWidth={slice.strokeWidth} strokeLinejoin="round"
                d={slice.d}
                data-active={slice.active ? "true" : undefined}
                style={slice.style}
                onPointerEnter={() => setActive(slice.index)} />
            ))}
          </g>
        </svg>
        {donut.pills.map((pill) => (
          <span key={pill.id} className={`zen-chart__pill ${typographyStyles["Label/Small/Medium"]}`} aria-hidden="true" data-dim={pill.dim ? "true" : undefined} style={pill.style}>{pill.text}</span>
        ))}
        {totalPosition === "centre" ? (
          <span className="zen-chart__centre" aria-hidden="true">
            <span className={`zen-chart__centre-value ${donut.figureClass}`}>{donut.figure}</span>
            {donut.step !== "small" ? <span className={`zen-chart__centre-label ${typographyStyles["Caption/Regular"]}`}>{donut.caption}</span> : null}
          </span>
        ) : null}
        <ChartSummary id={`${id}-summary`}>{donut.summary}</ChartSummary>
      </div>
    </div>
  );
  if (totalPosition === "start") {
    return (
      <ChartBlock {...dataAttributes(rest)} ref={ref} kind="donut" className="zen-chart-round" layout="total-start" palette={palette}>
        <div className="zen-chart__side">
          <div className="zen-chart__total" aria-hidden="true">
            <span className={`zen-chart__total-label ${typographyStyles["Body/Small/Regular"]}`}>{donut.caption}</span>
            <span className={`zen-chart__total-value ${typographyStyles["Display/4"]}`}>{donut.figure}</span>
          </div>
          {legend}
        </div>
        {ring}
      </ChartBlock>
    );
  }
  return (
    <ChartBlock {...dataAttributes(rest)} ref={ref} kind="donut" legend={legend} position={legendPosition} className="zen-chart-round" palette={palette}>
      {ring}
    </ChartBlock>
  );
}
