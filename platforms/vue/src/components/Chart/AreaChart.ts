import { defineComponent, h, type PropType } from "vue";
import { areaChartModel, formatOf, type ChartDatum, type ChartFormat, type ChartPaletteName, type ChartSeries } from "@zen-ds/core";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { TooltipSurface } from "../Tooltip/TooltipSurface";
import { ChartBlock, PlotFrame, chartFade, chartLegend, useChartId, useChartSelection } from "./chartCore";

/**
 * Figma Chart/Area-Chart (set 15484:2663), React: AreaChart. Straight lines over fading areas on the bar charts' frame:
 * one measure (`type="area"`) or 2–4 stacked bands (`"stacked"`). The active period (hover or ←/→, Home/End) shows a dot
 * on each line, a rule to the baseline and a Tooltip beside the top dot. `aria-label` names the chart; `data-*` reach the
 * root, `class` the chart.
 */
export const AreaChart = defineComponent({
  name: "AreaChart",
  inheritAttrs: false,
  props: {
    /** One period per item, a value per series id. */
    data: { type: Array as PropType<ChartDatum[]>, required: true },
    /** The measured series, bottom first: one for `area`, 2–4 for `stacked`. */
    series: { type: Array as PropType<ChartSeries[]>, required: true },
    type: { type: String as PropType<"area" | "stacked">, default: "area" },
    format: { type: [Function, String] as PropType<ChartFormat> },
    currency: { type: String },
    height: { type: Number, default: 280 },
    initialIndex: { type: Number },
    /** The legend. Default: on for `stacked`, off for a single area. */
    showLegend: { type: Boolean, default: undefined },
    legendPosition: { type: String as PropType<"top" | "bottom">, default: "bottom" },
    animate: { type: Boolean, default: true },
    palette: { type: String as PropType<ChartPaletteName>, default: "primary" },
  },
  setup(props, { attrs }) {
    const labels = useZenLabels();
    const selection = useChartSelection(() => props.data.length, () => props.initialIndex ?? null);
    const fadeId = `zen-chart-fade-${useChartId()}`;
    return () => {
      const format = formatOf(props.format, props.currency);
      const active = selection.active();
      const area = areaChartModel({ data: props.data, series: props.series, type: props.type, format, showLegend: props.showLegend, palette: props.palette }, active, labels.value);
      const legend = area.legend ? chartLegend(area.legend, { gap: "small" }) : undefined;
      return h(ChartBlock, { ...dataAttrs(attrs), kind: "area", legend, position: props.legendPosition, palette: props.palette }, () => [
        h(PlotFrame, {
          labels: area.labels, ticks: area.ticks, top: area.top, format, active, setActive: selection.setActive, onKeydown: selection.onKeydown, height: props.height, ariaLabel: attrs["aria-label"] as string,
          activeLine: "neutral", className: ["zen-chart--area", attrs.class], kind: "bar", animate: props.animate, hoverOnly: true, tooltip: null, summary: area.summary,
        }, () => [
          h("div", { class: "zen-chart__marks", key: area.signature, "data-type": props.type }, [
            h("svg", { class: "zen-chart__svg", viewBox: "0 0 100 100", preserveAspectRatio: "none" }, [
              // Figma Area / *-Area: each band's own vertical fade, Solid at its top → Subtle at its foot.
              h("defs", area.bands.map((band) => chartFade(`${fadeId}-${band.index}`, band.fade))),
              ...area.bands.map((band) => h("g", { key: band.id }, [
                h("path", { class: "zen-chart__area-band", d: band.area, fill: `url(#${fadeId}-${band.index})` }),
                h("path", { class: "zen-chart__area-line", d: band.line, style: band.lineStyle, "vector-effect": "non-scaling-stroke" }),
              ])),
            ]),
            // The active period: the rule from the top dot down to the baseline, then a dot on each line.
            area.rule ? h("span", { class: "zen-chart__area-rule", style: area.rule }) : null,
            ...area.dots.map((dot) => h("span", { key: dot.id, class: "zen-chart__area-dot", style: dot.style })),
          ]),
          // Figma: the Tooltip stands beside the active dot (before it on the plot's end half, after it on the start half).
          area.tip ? h("span", { class: "zen-chart__point-tip", key: area.tip.key, "data-side": area.tip.side, style: area.tip.style }, [
            h(TooltipSurface, { color: "default", size: "medium" }, () => [area.tip!.text]),
          ]) : null,
        ]),
      ]);
    };
  },
});
