import { Fragment, type CSSProperties, type Ref } from "react";
import { useZenLabels } from "../_shared/zen-context";
import { typographyStyles } from "../../tokens/typography.generated";
import "./chart.css";
import { AverageLine, ChartBlock, ChartSummary, PlotFrame, chartTip, formatOf, staggerStyle, useChartId, useChartSelection, type ChartFormat, type ChartPaletteName, type ChartPoint } from "./chartCore";
import { barChartModel, barChartSelection } from "./charts";
import { dataAttributes } from "../_shared/data-attributes";

export interface BarChartProps {
  /** One bar per category or period (`{ label, value }`); mark a forecast `projected` (hatched) and give a bar a `target`
   *  to draw its goal as a hatched track behind it. Keep 3–12 bars. */
  data: ChartPoint[];
  /** `vertical` columns over periods (default) or `horizontal` bars for categories with longer names (Q1–Q4, teams). */
  orientation?: "vertical" | "horizontal";
  /** How axis labels, the Tooltip and the summary read: a function, or a preset a Zen Studio page can write as
   *  text: `"compact"` 1.2K, `"currency"` $1.2K (in `currency`), `"percent"` 41%. Default: 1.2K. */
  format?: ChartFormat;
  /** The currency of `format="currency"`: an ISO 4217 code ("USD", the default; "EUR", "VND"). Set alone it implies
   *  `format="currency"`. */
  currency?: string;
  /** Height of a vertical plot in px, lanes included. Horizontal charts take the height of their rows. */
  height?: number;
  /** What the chart shows and over which range ("Revenue per month, Jan – Dec 2026"). */
  "aria-label": string;
  className?: string;
  /** Forwarded to the root `<div>` (the chart block that holds the plot and its legend). */
  ref?: Ref<HTMLDivElement>;
  /** The bar active at first and whenever the pointer leaves (painted Chart/Sector/Secondary, its Tooltip shown). Default:
   *  none on vertical bars, which show the active bar and its Tooltip only under the pointer or the keyboard; the last bar
   *  that isn't projected on horizontal bars. */
  initialIndex?: number;
  /** Colour of the bars, any CSS colour. Default Chart/Sector/Primary (Chart/Sector/Secondary with `palette="secondary"`). */
  color?: string;
  /** Colour of the active bar, any CSS colour. Default Chart/Sector/Secondary (Chart/Sector/Primary with `palette="secondary"`). */
  activeColor?: string;
  /** Figma Color: `primary` (default) draws Color Chart Sector/Primary bars with the active one in Sector/Secondary;
   *  `secondary` draws Sector/Secondary bars with the active one in Sector/Primary. `color` / `activeColor` still win. */
  palette?: ChartPaletteName;
  /** Grow the bars from the baseline on mount and when the data changes (default true; reduced motion fades). */
  animate?: boolean;
  /** A dotted line at the mean of the bars that aren't projected, tagged "Avg $87.8K" (Figma Show Average). */
  showAverage?: boolean;
}

/**
 * Bar chart in the shared chart language (docs/research/chart-family-spec-2026-10-12.md): Chart/Sector/Primary bars with
 * Corner-Radius/Small, the active one Chart/Sector/Secondary with its Tooltip; projected bars and target tracks hatched
 * in Border/Neutral/Subtle. Vertical: the Line chart's frame (dashed grid, 6 Y labels, X pills, ←/→); the bars run edge
 * to edge Spacing/Gap/XSmall apart, as wide as the count allows, rounded on the top corners over a flat base. Horizontal: a
 * category column, 24px bars Spacing/Gap/XSmall apart (flat at the axis, thicker in a taller card), a value column at the end of the rows (the active one in Strongest; no Tooltip floats over
 * the bars, the user 2026-10-13) and a value axis below (↑/↓). Home/End jump to the first and last bar. Figma Chart/Bar-Chart
 * 15321:84071 (Orientation=Vertical 15321:80574 · Horizontal 15321:82941; Color=Primary · Secondary ↔ `palette`); the hatch is
 * .Chart/Hatch 15321:475.
 */
export function BarChart({ data, orientation = "vertical", format: formatProp, currency, height = 280, "aria-label": ariaLabel, className, initialIndex, color, activeColor, palette = "primary", animate = true, showAverage = false, ref, ...rest }: BarChartProps) {
  const format = formatOf(formatProp, currency);
  const t = useZenLabels();
  const id = useChartId();
  const horizontal = orientation === "horizontal";
  const selection = barChartSelection(data, orientation, initialIndex);
  const { active, setActive, onKeyDown } = useChartSelection(data.length, selection.initial, selection.keys);
  const bar = barChartModel({ data, format, color, activeColor, showAverage }, active, t);
  const colours = bar.colours as CSSProperties;

  if (!horizontal) {
    return (
      <ChartBlock {...dataAttributes(rest)} ref={ref} kind="bar" palette={palette}>
        <PlotFrame labels={bar.labels} ticks={bar.ticks} top={bar.top} format={format} active={active} setActive={setActive} onKeyDown={onKeyDown} height={height} ariaLabel={ariaLabel} activeLine="neutral" className={className} kind="bar" animate={animate} hoverOnly
          tooltip={chartTip(bar.tooltip)} summary={bar.summary} average={bar.average}>
          <div className="zen-chart__bars" key={bar.signature} style={colours}>
            {bar.bars.map((b) => (
              <span key={b.key} className="zen-chart__column" data-active={b.active ? "true" : undefined}>
                {b.target !== undefined ? <span className="zen-chart__target" style={{ height: b.target }} /> : null}
                <span className="zen-chart__bar" data-projected={b.projected ? "true" : undefined} style={staggerStyle(b.index, { height: b.length })} />
              </span>
            ))}
          </div>
        </PlotFrame>
      </ChartBlock>
    );
  }

  return (
    <ChartBlock {...dataAttributes(rest)} ref={ref} kind="bar" palette={palette}>
      <div className={["zen-chart", "zen-chart--horizontal", className].filter(Boolean).join(" ")} data-kind="bar" data-orientation="horizontal" data-animate={animate ? undefined : "false"} style={colours}>
        <div className="zen-chart__hplot" role="group" aria-roledescription="chart" aria-label={ariaLabel} aria-describedby={`${id}-summary`} tabIndex={0} onKeyDown={onKeyDown} data-average={bar.average ? "true" : undefined}
          style={{ "--zen-chart-count": data.length } as CSSProperties}>
          <div className="zen-chart__hgrid" aria-hidden="true">
            {bar.axis.map((tick) => <span key={tick.tick} data-base={tick.base ? "true" : undefined} style={{ left: tick.at }} />)}
            {bar.average && bar.averageDown ? <AverageLine direction="down" label={bar.average.label} style={bar.averageDown as CSSProperties} /> : null}
          </div>
          <div className="zen-chart__hrows" key={bar.signature}>
            {bar.bars.map((b) => (
              <Fragment key={b.key}>
                <span className={`zen-chart__hlabel ${typographyStyles["Label/Small/Medium"]}`} data-active={b.active ? "true" : undefined} aria-hidden="true" style={{ gridRow: b.index + 1 }} onPointerEnter={() => setActive(b.index)}>{b.label}</span>
                <span className="zen-chart__htrack" data-active={b.active ? "true" : undefined} aria-hidden="true" style={{ gridRow: b.index + 1 }} onPointerEnter={() => setActive(b.index)} onClick={() => setActive(b.index)}>
                  {b.target !== undefined ? <span className="zen-chart__target" style={{ width: b.target }} /> : null}
                  <span className="zen-chart__bar" data-projected={b.projected ? "true" : undefined} style={staggerStyle(b.index, { width: b.length })} />
                </span>
                {/* The value column: every row's value at its end, the active one in Strongest — nothing floats over the bars. */}
                <span className={`zen-chart__hvalue ${typographyStyles["Label/Small/Medium"]}`} data-active={b.active ? "true" : undefined} aria-hidden="true" style={{ gridRow: b.index + 1 }} onPointerEnter={() => setActive(b.index)}>{b.value}</span>
              </Fragment>
            ))}
          </div>
          <div className="zen-chart__haxis" aria-hidden="true">{bar.axis.map((tick) => <span key={tick.tick} className={typographyStyles["Label/Small/Medium"]} style={{ left: tick.at }}>{tick.text}</span>)}</div>
          <ChartSummary id={`${id}-summary`}>{bar.summary}</ChartSummary>
        </div>
      </div>
    </ChartBlock>
  );
}
