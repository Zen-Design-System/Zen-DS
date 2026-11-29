import { useLayoutEffect, useRef, type CSSProperties, type ReactNode, type Ref, type RefObject } from "react";
import { Card, type CardColor, type CardSpacing, type CardSurface, type CardTheme } from "../Card";
import type { LayoutCellProps } from "../Layout/cell";
import { EmptyStateCardContext } from "../EmptyState/EmptyState";
import { IconButton } from "../Button";
import { Icon } from "../Icon";
import { Segmented, type SegmentedOption } from "../Segmented";
import { Tooltip } from "../Tooltip";
import { useZenLabels } from "../_shared/zen-context";
import { renderIcon } from "../_shared/icon";
import type { IconName } from "../../icons/generated/names";
import { typographyStyles } from "../../tokens/typography.generated";
import "./chart.css";
import "../Icon/core";
import { useNested, type NestedOverrides } from "../_shared/nested";
import {
  ChartBlock, ChartFade, ChartLegend, PlotFrame, chartTip, formatOf, useChartId, useChartSelection,
  type ChartCompare, type ChartDatum, type ChartFill, type ChartFormat, type ChartPaletteName, type ChartPoint, type ChartSeries,
} from "./chartCore";
import { lineChartModel, stackBarChartModel } from "./charts";
import { growCards } from "./measure";
import { dataAttributes } from "../_shared/data-attributes";

export { chartPalette, type ChartCompare, type ChartDatum, type ChartFill, type ChartFormat, type ChartFormatPreset, type ChartLegendPosition, type ChartPaletteName, type ChartPoint, type ChartSeries, type ChartSlice, type ChartStack } from "./chartCore";

export interface LineChartProps {
  /** One point per period (`{ label, value }`). Keep 4–12 periods. */
  data: ChartPoint[];
  /** What the line measures ("Invoiced"), named in the legend and the summary once there is a `compare`. Default: the
   *  aria-label. */
  label?: string;
  /** A comparison over the same periods — last year, the plan, what was collected — drawn as a 2px Border/Neutral/Solid
   *  line at 40%, dashed 4 / 5, with a legend (Figma Chart/Multi-Line-Chart): one value per point of `data`, in order. */
  compare?: ChartCompare;
  /** How axis labels, the Tooltip and the summary read: a function (`(v) => v + " GB"`), or a preset a Zen Studio page
   *  can write as text — `"compact"` 1.2K (the default), `"currency"` $1.2K (in `currency`), `"percent"` 41%. */
  format?: ChartFormat;
  /** The currency of `format="currency"`: an ISO 4217 code ("USD", the default; "EUR", "VND"). Set alone it implies
   *  `format="currency"`. */
  currency?: string;
  /** Height of the plot in px, lanes included (a seventh of it for the Tooltip lane on top and one for the X labels below,
   *  as Figma's 14-row Trend grid). */
  height?: number;
  /** What the chart shows and over which range ("Revenue invoiced per month, Apr – Sep 2026"). */
  "aria-label": string;
  className?: string;
  /** Forwarded to the root `<div>` (the chart block that holds the plot and its legend). */
  ref?: Ref<HTMLDivElement>;
  /** The point active at first and whenever the pointer leaves. Default: none — the active point and its Tooltip show
   *  only under the pointer or the keyboard (the user, 2026-10-26). */
  initialIndex?: number;
  /** `smooth` (default, Figma's curve) or `linear` segments. */
  curve?: "smooth" | "linear";
  /** The area under the line: `area` (default: Figma's fade, Accent/Solid at the top to Accent/Subtle at the baseline, at
   *  30%) or `none`; `gradient` is deprecated and draws the same area. */
  fill?: ChartFill;
  /** The legend of the line and its comparison (default on with `compare`; colour is never the only key). */
  showLegend?: boolean;
  /** Legend above or below the plot (default bottom). */
  legendPosition?: "top" | "bottom";
  /** Draw the line in from the left on mount and when the data changes (default true; reduced motion fades). */
  animate?: boolean;
  /** A dotted line at the mean of the line (not the comparison), tagged "Avg $95.4K" (Figma Show Average). */
  showAverage?: boolean;
}

/**
 * Figma Chart/Line-Chart (6643:63324): an Accent/Solid 2px line over an area fading Accent/Solid → Accent/Subtle, on a
 * dashed Border/Neutral/Pale grid with 6 Y labels; each X value is a sector, the active one marked by an Active/Accent/Solid
 * rule (idle sectors draw none, as Figma's Sector Default) and a Tooltip with its value. Like Figma's Chart-Visual it starts at the plot's left edge (level
 * with the first value) and ends on the last sector's centre. With `compare` it is Figma Chart/Multi-Line-Chart (set
 * 15501:3054, Sector 4 · 6 · 7 · 12): the same chart plus one dashed Border/Neutral/Solid line at 40%, both values in the
 * Tooltip and a legend. ←/→, Home/End move between points.
 */
export function LineChart({ data, label, compare, format: formatProp, currency, height = 280, "aria-label": ariaLabel, className, initialIndex, curve = "smooth", fill = "area", showLegend = true, legendPosition = "bottom", animate = true, showAverage = false, ref, ...rest }: LineChartProps) {
  const format = formatOf(formatProp, currency);
  const t = useZenLabels();
  const { active, setActive, onKeyDown } = useChartSelection(data.length, initialIndex ?? null);
  const fadeId = `zen-chart-fade-${useChartId()}`;
  const line = lineChartModel({ data, label, compare, format, ariaLabel, curve, showLegend, showAverage }, active, t);
  // Start-aligned, as Figma Chart/Multi-Line-Chart's Legend (15426:2587 and the other Sector variants: MIN).
  const legend = line.legend ? <ChartLegend align="start" items={line.legend} /> : undefined;
  return (
    <ChartBlock {...dataAttributes(rest)} ref={ref} kind="line" legend={legend} position={legendPosition}>
      <PlotFrame labels={line.labels} ticks={line.ticks} top={line.top} format={format} active={active} setActive={setActive} onKeyDown={onKeyDown} height={height} ariaLabel={ariaLabel} activeLine="accent" className={className} kind="line" animate={animate} hoverOnly
        tooltip={chartTip(line.tooltip)} summary={line.summary} average={line.average}>
        <div className="zen-chart__marks" key={line.signature}>
          <svg className="zen-chart__svg" viewBox="0 0 100 100" preserveAspectRatio="none">
            {/* Figma Trend › Chart-Visual › Base: a vertical fade over the area's bounds, Accent/Solid → Accent/Subtle. */}
            {fill === "none" ? null : (
              <>
                <defs><ChartFade id={fadeId} top={line.fade.top} bottom={line.fade.bottom} /></defs>
                <path className="zen-chart__area" d={line.area} fill={`url(#${fadeId})`} />
              </>
            )}
            {line.comparePath !== undefined ? <path d={line.comparePath} className="zen-chart__line" data-compare="true" vectorEffect="non-scaling-stroke" /> : null}
            <path d={line.path} className="zen-chart__line" vectorEffect="non-scaling-stroke" />
          </svg>
          {/* The active dots sit in the wiped layer, so each appears as the line reaches it. */}
          {line.compareDot ? <span className="zen-chart__dot" data-compare="true" style={line.compareDot} /> : null}
          {line.dot ? <span className="zen-chart__dot" style={line.dot} /> : null}
        </div>
      </PlotFrame>
    </ChartBlock>
  );
}

export interface StackBarChartProps {
  /** One column per period, a value per series id (`{ label: "Sep", values: { design: 2650, … } }`). */
  data: ChartDatum[];
  /** The stacked series, bottom first, in palette order unless a series sets `color`. */
  series: ChartSeries[];
  /** How axis labels, the Tooltip total and the summary read: a function, or a preset a Zen Studio page can write
   *  as text: `"compact"` 1.2K, `"currency"` $1.2K (in `currency`), `"percent"` 41%. Default: 1.2K. */
  format?: ChartFormat;
  /** The currency of `format="currency"`: an ISO 4217 code ("USD", the default; "EUR", "VND"). Set alone it implies
   *  `format="currency"`. */
  currency?: string;
  /** Height of the plot in px, lanes included. */
  height?: number;
  /** What the chart shows and over which range. */
  "aria-label": string;
  className?: string;
  /** Forwarded to the root `<div>` (the chart block that holds the plot and its legend). */
  ref?: Ref<HTMLDivElement>;
  /** The column active at first and whenever the pointer leaves. Default: none — the active column and its Tooltip show
   *  only under the pointer or the keyboard. */
  initialIndex?: number;
  /** The legend names every colour; keep it (harness: chart/stack-needs-legend). */
  showLegend?: boolean;
  /** Legend above or below the plot (default bottom). */
  legendPosition?: "top" | "bottom";
  /** Grow the columns from the baseline on mount and when the data changes (default true; reduced motion fades). */
  animate?: boolean;
  /** A dotted line at the mean of the column totals, tagged "Avg 5.9K h" (Figma Show Average). */
  showAverage?: boolean;
  /** Figma Color: `primary` (default) stacks the series in palette order; `secondary` swaps the first two (the bottom
   *  segment Color Chart Sector/Secondary, the next Sector/Primary). A series' own `color` still wins. */
  palette?: ChartPaletteName;
}

/**
 * Figma Chart/Stack-Bar-Chart (6643:73471; Color=Primary · Secondary ↔ `palette`): one column per sector, edge to edge Spacing/Gap/XSmall apart (Corner-Radius/Small on the top corners, a flat base),
 * segments in series order from the bottom, a 12px-dot legend (Caption/Regular), and a Tooltip with the active total.
 */
export function StackBarChart({ data, series, format: formatProp, currency, height = 236, "aria-label": ariaLabel, className, initialIndex, showLegend = true, legendPosition = "bottom", animate = true, showAverage = false, palette = "primary", ref, ...rest }: StackBarChartProps) {
  const format = formatOf(formatProp, currency);
  const t = useZenLabels();
  const { active, setActive, onKeyDown } = useChartSelection(data.length, initialIndex ?? null);
  const stack = stackBarChartModel({ data, series, format, showLegend, showAverage, palette }, active, t);
  const legend = stack.legend ? <ChartLegend items={stack.legend} /> : undefined;
  return (
    <ChartBlock {...dataAttributes(rest)} ref={ref} kind="stack" legend={legend} position={legendPosition} className="zen-chart-stack" palette={palette}>
      <PlotFrame labels={stack.labels} ticks={stack.ticks} top={stack.top} format={format} active={active} setActive={setActive} onKeyDown={onKeyDown} height={height} ariaLabel={ariaLabel} activeLine="neutral" className={className} kind="stack" animate={animate} hoverOnly
        tooltip={chartTip(stack.tooltip)} summary={stack.summary} average={stack.average}>
        <div className="zen-chart__bars" key={stack.signature}>
          {stack.columns.map((column) => (
            <span key={column.key} className="zen-chart__column" data-active={column.active ? "true" : undefined}>
              <span className="zen-chart__stack" style={column.style as CSSProperties}>
                {column.segments.map((segment) => <span key={segment.id} className="zen-chart__segment" style={segment.style} />)}
              </span>
            </span>
          ))}
        </div>
      </PlotFrame>
    </ChartBlock>
  );
}

/** `span` / `rowSpan`: the card's columns and rows in its Grid (a hero chart over 8 of 12 columns). */
export interface ChartCardProps extends LayoutCellProps {
  /** Figma Header Label (Body/Extra/Medium, 2026-10-21). */
  title: ReactNode;
  /** Heading level of the title: one level below the nearest heading above (default 3: a card inside an h2 section; 2
   *  when the card sits directly under the page h1). The look stays Body/Extra/Medium — the level follows the outline,
   *  not the size. An EmptyState in `children` takes the next level in Body/Extra/Bold, below the card title. */
  headingLevel?: 2 | 3 | 4;
  /** Icon before the title (20px, Content/Neutral/Strongest): an icon name or a node. Decorative; the title names the card.
   *  Figma Show Icon is off by default: chart headers carry no icon (the user, 2026-10-26), so leave it out. */
  icon?: IconName | ReactNode;
  /** Figma Hint (Show Hint): an info icon (20px, Content/Neutral/Light) at the end of the header that shows this text in a
   *  Tooltip on hover and keyboard focus. Put the chart's description here (what it counts, its source, how the figure is
   *  worked out) so the card itself stays the title, the metric and the chart; leave it out when the title says enough. */
  hint?: ReactNode;
  /** Figma Metric Label: what the headline figure is ("Invoiced so far in 2026"), Body/Small/Regular in Content/Neutral/Light over the value, under
   *  the Segmented (Chart/Line-Chart: Padding/Small above, Gap/3XSmall to the value). */
  metricLabel?: ReactNode;
  /** @deprecated Renamed `metricLabel` (Figma Metric Label, 2026-10-26). A description of the chart goes in `hint`. */
  description?: ReactNode;
  /** The headline figure the chart explains ("$4,346.00"), Display/4 (Figma Chart-Card Metric > Value), under the
   *  metric label and the Segmented. */
  value?: ReactNode;
  /** Figma Header trailing Button/Icon-Main XSmall Tertiary (chevron): opens the full report. */
  onOpen?: () => void;
  /** Accessible name of the open button. Default: the locale's “Open report”. */
  openLabel?: string;
  /** Figma Segmented (Secondary) range switch. */
  ranges?: SegmentedOption[];
  range?: string;
  onRangeChange?: (id: string) => void;
  /** The range switch fills the card and splits it into equal items (Figma Segmented FILL, default); `false` hugs its
   *  items, as on a wide card where a full-width switch would stretch far past its labels (Figma HUG). */
  rangesFullWidth?: boolean;
  /** Figma nested Card Theme: Default (default, the Surface alone) inside a panel or section; Shadow when the chart card
   *  sits on the canvas next to other Shadow cards (metric cards on a dashboard); the other themes follow the Card rules
   *  for the page's Canvas (harness theme/box-on-canvas). */
  theme?: CardTheme;
  /** Figma nested Card Color, for theme="pale", "subtle" or "solid": the Card's hue (Solid Neutral is the dark widget; see Card). */
  color?: CardColor;
  /** Figma nested Card Surface: default · alt (Default, Border); see Card. A chart on a Canvas/Flat page takes theme="flat-border". */
  surface?: CardSurface;
  /** Figma nested Card Spacing: Medium (default; Card-padding-medium, Corner-Radius/2XLarge) · Small (Card-padding-small,
   *  Corner-Radius/Large) · XSmall (Card-padding-xsmall, Corner-Radius/Base), for a chart in a narrow tile or a row of
   *  several on a phone. Short (md, sm, xs) or Figma (medium, small, xsmall) spelling. */
  spacing?: CardSpacing;
  /** The chart, or an EmptyState before there is data (keep the card title; the Empty State is set one level below it). */
  children: ReactNode;
  className?: string;
  /** Forwarded to the Card's root `<div>`. */
  ref?: Ref<HTMLDivElement>;
  /** Figma instance overrides: props of the open button and range control it draws, by layer (`{ Open: { level: "secondary" }, "Ranges/Item[week]": { level: "primary" } }`). Written by Zen Studio;
   *  app code sets onOpen / ranges. */
  overrides?: NestedOverrides;
}

/**
 * A Chart Card stretched by its grid row (Figma's cards hug, so this is code's call; the user 2026-10-16: "scale the
 * chart"): the free height under the content goes to the chart as `--zen-chart-grow`. Plots add it to their height, rings
 * to their size, row charts spread their rows (chart.css); what cannot grow sits in the middle of what is left.
 *
 * Every card on the page is measured together, with every grow off (measure.ts growCards, which the Vue port shares).
 */
function useChartGrow(body: RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const node = body.current;
    if (!node || typeof ResizeObserver === "undefined") return undefined;
    growCards.add(node);
    return () => growCards.remove(node);
  }, [body]);
  // Every render: watch the children there are now (a range switch, a metric or an EmptyState may come and go).
  useLayoutEffect(() => {
    if (body.current) growCards.sync(body.current);
  });
}

/**
 * Figma Chart/Chart-Card (6643:63528): Card Flat Medium (padding 24, radius 24) → header · Segmented · chart, gap 16.
 * The header row holds the title, the Hint (an info icon whose Tooltip carries the chart's description) and the open
 * chevron; the metric label and the headline value follow it (every Figma chart card's Title · Show Hint · Show Open ·
 * Show Metric Label · Metric Label · Show Value · Value · Show Ranges properties; Show Icon · Icon stay, off by default).
 */
export function ChartCard({ title, headingLevel = 3, icon, hint, metricLabel: metricLabelProp, description, value, onOpen, openLabel: openLabelProp, ranges, range, onRangeChange, rangesFullWidth = true, theme = "default", color, surface, spacing = "medium", children, className, overrides, ref, ...rest }: ChartCardProps) {
  const nest = useNested(overrides);
  const t = useZenLabels();
  const openLabel = openLabelProp ?? t.openReport;
  const Title = `h${headingLevel}` as const;
  const body = useRef<HTMLDivElement>(null);
  useChartGrow(body);
  const hasValue = value !== undefined && value !== null && value !== false;
  const metricLabel = metricLabelProp ?? description;
  return (
    <Card {...dataAttributes(rest)} span={rest.span} rowSpan={rest.rowSpan} ref={ref} theme={theme} color={color} spacing={spacing} surface={surface} className={["zen-chart-card", className].filter(Boolean).join(" ")}>
      <div ref={body} className="zen-chart-card__body">
        <div className="zen-chart-card__header">
          <div className="zen-chart-card__titlebar">
            {icon ? <span className="zen-chart-card__icon" aria-hidden="true">{renderIcon(icon, { size: 20 })}</span> : null}
            <Title className={`zen-chart-card__title ${typographyStyles["Body/Extra/Medium"]}`}>{nest.slot(title)}</Title>
            {hint ? (
              <Tooltip content={hint} size="small">
                {/* zen-allow-raw-icon-button: Figma Hint is a bare info glyph (no button container), as MetricWidget's Hint; the Tooltip explains it. */}
                <button type="button" className="zen-chart-card__hint" aria-label={t.moreInformation}><Icon name="icon-info-circle-line" size="base" decorative /></button>
              </Tooltip>
            ) : null}
            {onOpen ? nest("Open", <IconButton appearance="main" level="tertiary" size="2xs" aria-label={openLabel} onClick={onOpen} icon={<Icon name="icon-chevron-right-line-small" />} />) : null}
          </div>
        </div>
        {ranges?.length ? nest("Ranges", <Segmented options={ranges} value={range} onValueChange={onRangeChange} fullWidth={rangesFullWidth} aria-label={t.range} />) : null}
        {/* Figma Metric (Chart/Line-Chart, 2026-10-21): the Metric Label over the value, always under the Segmented. */}
        {metricLabel || hasValue ? (
          <div className="zen-chart-card__metric">
            {metricLabel ? <p className={`zen-chart-card__metric-label ${typographyStyles["Body/Small/Regular"]}`}>{metricLabel}</p> : null}
            {hasValue ? <p className={`zen-chart-card__value ${typographyStyles["Display/4"]}`}>{value}</p> : null}
          </div>
        ) : null}
        <EmptyStateCardContext.Provider value={headingLevel}>{nest.slot(children)}</EmptyStateCardContext.Provider>
      </div>
    </Card>
  );
}
