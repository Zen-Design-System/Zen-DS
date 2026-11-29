/* The marks a typed MetricCard draws under its number (Figma Metric-Card 6643:64008, the Type axis; docs/research/
   widget-patterns-spec-2026-10-14.md "As built (metric-types)"): the sparkline, the spark bars and the category bar.
   Internal parts: MetricCard `type` is the public API. Palette, draw-in and reduced motion follow the chart family
   (chartCore, docs/research/chart-family-spec-2026-10-12.md §2–§3). Their geometry and shares are model.ts (the web
   core), which the Vue port draws from too. */
import type { CSSProperties } from "react";
import { defaultFormat, useChartId } from "../Chart/chartCore";
import { useZenLabels } from "../_shared/zen-context";
import { categoryBarModel, metricCategoryAmountClass, metricCategoryNameClass, metricCategoryShareClass, metricSeriesName, sparkBarsModel, sparklineModel, type MetricCategory } from "./model";

export { sharesOf, type MetricCategory } from "./model";

/** The accessible name of a series: `label`, else "Trend over 12 periods: from 61 to 106, low 61, high 106". */
export function useSeriesName(values: readonly number[], format: (value: number) => string = defaultFormat, label?: string) {
  const t = useZenLabels();
  return metricSeriesName(t, values, format, label);
}

/**
 * Figma Metric-Card Sparkline: a 2px line (round caps and joins) over an area whose top edge is the line and which runs
 * to the frame's bottom, fading from the Solid token down to the Subtle one, the whole area at 16%. `tone="accent"`
 * (Type=Sparkline): Border/Accent/Solid, the area Accent/Solid → Accent/Subtle. `tone="neutral"` (Type=Hero):
 * Border/Neutral/Solid, the area Neutral/Solid → Neutral/Subtle. Draws in left → right; reduced motion fades.
 */
export function Sparkline({ values: raw, tone, name, animate }: { values: readonly number[] | undefined; tone: "accent" | "neutral"; name: string; animate: boolean }) {
  const fadeId = `zen-metric-fade-${useChartId()}`;
  const spark = sparklineModel(raw);
  return (
    <div className="zen-metric-spark" data-tone={tone} data-animate={animate ? undefined : "false"} role="img" aria-label={name}>
      {spark.points ? (
        <div className="zen-metric-spark__marks" key={spark.key}>
          <svg className="zen-metric-spark__svg" viewBox={spark.viewBox} preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id={fadeId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" className="zen-metric-spark__fade-top" />
                <stop offset="1" className="zen-metric-spark__fade-bottom" />
              </linearGradient>
            </defs>
            <path className="zen-metric-spark__area" d={spark.area} fill={`url(#${fadeId})`} />
            <path className="zen-metric-spark__line" d={spark.line} vectorEffect="non-scaling-stroke" />
          </svg>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Figma Metric-Card Spark-Bars (15480:89594): a 48px row of bars, Spacing/Gap/2XSmall apart, bottom-aligned, each as wide
 * as the row allows, Corner-Radius/XSmall; Chart Sector/Primary, the last (current) bar Chart Sector/Secondary. Heights
 * are shares of the largest value. Each bar rises from the baseline (Slow, Emphasized, staggered); reduced motion fades.
 */
export function SparkBars({ values: raw, name, animate }: { values: readonly number[] | undefined; name: string; animate: boolean }) {
  const { key, bars } = sparkBarsModel(raw);
  return (
    <div className="zen-metric-bars" data-animate={animate ? undefined : "false"} role="img" aria-label={name}>
      <div className="zen-metric-bars__marks" key={key} aria-hidden="true">
        {bars.map((bar, index) => (
          <span key={index} className="zen-metric-bars__bar" data-current={bar.current ? "true" : undefined} style={bar.style as CSSProperties} />
        ))}
      </div>
    </div>
  );
}

/**
 * Figma Metric-Card Category-Bar (15481:1957): a 12px bar of segments, Spacing/Gap/2XSmall apart, Corner-Radius/XSmall,
 * each as long as its share of the total, in the chart palette; under it (Spacing/Gap/Medium) one row per category,
 * Spacing/Gap/XSmall apart: the legend item (12px dot, Spacing/Gap/2XSmall, Caption/Regular · Neutral/Light), the
 * amount (Body/Small/Medium · Neutral/Strongest) and the share (Body/Small/Regular · Neutral/Light, end-aligned). The bar
 * is decorative; the rows say every number. Segments grow from the start (Slow, Emphasized, staggered); reduced motion
 * fades.
 */
export function CategoryBar({ categories, format = defaultFormat, animate }: { categories: readonly MetricCategory[] | undefined; format?: (value: number) => string; animate: boolean }) {
  const bar = categoryBarModel(categories, format);
  return (
    <div className="zen-metric-categories" data-animate={animate ? undefined : "false"}>
      <div className="zen-metric-categories__bar" key={bar.key} aria-hidden="true">
        {bar.segments.map((segment) => <span key={segment.id} className="zen-metric-categories__segment" style={segment.style as CSSProperties} />)}
      </div>
      <ul className="zen-metric-categories__rows">
        {bar.rows.map((row) => (
          <li key={row.id} className="zen-metric-categories__row">
            <span className={metricCategoryNameClass}><span className="zen-metric-categories__dot" style={{ background: row.color }} aria-hidden="true" />{row.label}</span>
            <span className={metricCategoryAmountClass}>{row.amount}</span>
            <span className={metricCategoryShareClass}>{row.share}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
