import type { CSSProperties, Ref } from "react";
import { useZenLabels } from "../_shared/zen-context";
import { typographyStyles } from "../../tokens/typography.generated";
import "./chart.css";
import { ChartBlock, ChartSummary, formatOf, useChartId, useChartSelection, type ChartFormat, type ChartPaletteName, type ChartPoint } from "./chartCore";
import { funnelChartModel } from "./charts";
import { dataAttributes } from "../_shared/data-attributes";

export interface FunnelChartProps {
  /** One stage per step, first contact first (`{ label, value }`): each bar is as wide as its share of the first stage.
   *  Keep 3–6 stages. */
  data: ChartPoint[];
  /** How the counts under the stage names and in the summary read (the shares are whole percent of the first
   *  stage): a function, or a preset a Zen Studio page can write as text: `"compact"` 1.2K, `"currency"` $1.2K (in
   *  `currency`), `"percent"` 41%. Default: 1.2K. */
  format?: ChartFormat;
  /** The currency of `format="currency"`: an ISO 4217 code ("USD", the default; "EUR", "VND"). Set alone it implies
   *  `format="currency"`. */
  currency?: string;
  /** What the funnel shows and over which range ("Leads to signed projects, Q3 2026"). */
  "aria-label": string;
  /** Extra class on the chart (not the legend). */
  className?: string;
  /** Forwarded to the root `<div>` (the chart block that holds the plot and its legend). */
  ref?: Ref<HTMLDivElement>;
  /** The stage picked at first (the others dim). Default none: every stage at full strength until one is hovered or reached
   *  with ↑/↓. */
  initialIndex?: number;
  /** Open every bar from its centre on mount and when the data changes (default true; reduced motion fades). */
  animate?: boolean;
  /** Figma Color: `primary` (default) draws the stages in Color Chart Sector/Primary and the last in Sector/Secondary;
   *  `secondary` the stages in Sector/Secondary and the last in Sector/Primary. */
  palette?: ChartPaletteName;
}

/**
 * Funnel in the shared chart language (docs/research/chart-family-spec-2026-10-12.md): one row per stage — the name
 * (Body/Small/Medium · Content/Neutral/Strongest) over its count (Caption/Regular · Content/Neutral/Light) in an 84px start
 * column, a 32px bar centred in its track as wide as its share of the first stage (Chart/Sector/Primary, the last stage
 * Chart/Sector/Secondary, Corner-Radius/Small), and the share at the end (Body/Small/Medium, right-aligned). Rows
 * Spacing/Gap/XSmall apart, columns Spacing/Gap/Small. Stages are pickable like horizontal bars: hover or ↑/↓ and
 * Home/End pick one (the others dim) and the summary reads its name, count and share. Figma Chart/Funnel-Chart 15968:130460
 * (Color=Primary 15486:2497 · Secondary ↔ `palette`).
 */
export function FunnelChart({ data, format: formatProp, currency, "aria-label": ariaLabel, className, initialIndex, animate = true, palette = "primary", ref, ...rest }: FunnelChartProps) {
  const format = formatOf(formatProp, currency);
  const t = useZenLabels();
  const id = useChartId();
  const initial = initialIndex ?? null;
  const { active, setActive, onKeyDown } = useChartSelection(data.length, initial, "vertical");
  const funnel = funnelChartModel({ data, format }, active, t);
  return (
    <ChartBlock {...dataAttributes(rest)} ref={ref} kind="funnel" palette={palette}>
      <div className={["zen-chart", "zen-chart--funnel", className].filter(Boolean).join(" ")} data-kind="funnel" data-animate={animate ? undefined : "false"}>
        <div className="zen-chart__funnel" role="group" aria-roledescription="chart" aria-label={ariaLabel} aria-describedby={`${id}-summary`} tabIndex={0}
          onKeyDown={onKeyDown} onBlur={() => setActive(initial)} onPointerLeave={(event) => { if (!event.currentTarget.contains(document.activeElement)) setActive(initial); }}
          data-picked={funnel.picked ? "true" : undefined} style={funnel.style as CSSProperties}>
          <div className="zen-chart__stages" key={funnel.signature}>
            {funnel.stages.map((stage) => (
              <div key={stage.key} className="zen-chart__stage" data-active={stage.active ? "true" : undefined} data-last={stage.last ? "true" : undefined} aria-hidden="true"
                onPointerEnter={() => setActive(stage.index)} onClick={() => setActive(stage.index)}>
                <span className="zen-chart__stage-label">
                  <span className={`zen-chart__stage-name ${typographyStyles["Body/Small/Medium"]}`}>{stage.label}</span>
                  <span className={`zen-chart__stage-count ${typographyStyles["Caption/Regular"]}`}>{stage.count}</span>
                </span>
                <span className="zen-chart__stage-track">
                  {stage.bar ? <span className="zen-chart__stage-bar" style={stage.bar as CSSProperties} /> : null}
                </span>
                <span className={`zen-chart__stage-share ${typographyStyles["Body/Small/Medium"]}`}>{stage.share}</span>
              </div>
            ))}
          </div>
          <ChartSummary id={`${id}-summary`}>{funnel.summary}</ChartSummary>
        </div>
      </div>
    </ChartBlock>
  );
}
