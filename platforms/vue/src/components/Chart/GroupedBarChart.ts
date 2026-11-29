import { defineComponent, h, type PropType } from "vue";
import { formatOf, groupedBarChartModel, type ChartDatum, type ChartFormat, type ChartPaletteName, type ChartSeries } from "@zen-ds/core";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { ChartBlock, PlotFrame, chartLegend, chartTip, useChartSelection } from "./chartCore";

/**
 * Figma Chart/Grouped-Bar-Chart (15485:2457), React: GroupedBarChart. Per period a group of bars, one per series, on the
 * bar charts' frame; the active group (hover or ←/→, Home/End) keeps its colours and its Tooltip reads every series'
 * value after its dot. `aria-label` names the chart; `data-*` reach the root, `class` the chart.
 */
export const GroupedBarChart = defineComponent({
  name: "GroupedBarChart",
  inheritAttrs: false,
  props: {
    /** One group per period or category, a value per series id. */
    data: { type: Array as PropType<ChartDatum[]>, required: true },
    /** The compared series, 2–3, side by side in each group. */
    series: { type: Array as PropType<ChartSeries[]>, required: true },
    format: { type: [Function, String] as PropType<ChartFormat> },
    currency: { type: String },
    height: { type: Number, default: 280 },
    initialIndex: { type: Number },
    showLegend: { type: Boolean, default: true },
    legendPosition: { type: String as PropType<"top" | "bottom">, default: "bottom" },
    animate: { type: Boolean, default: true },
    palette: { type: String as PropType<ChartPaletteName>, default: "primary" },
  },
  setup(props, { attrs }) {
    const labels = useZenLabels();
    const selection = useChartSelection(() => props.data.length, () => props.initialIndex ?? null);
    return () => {
      const format = formatOf(props.format, props.currency);
      const active = selection.active();
      const grouped = groupedBarChartModel({ data: props.data, series: props.series, format, showLegend: props.showLegend, palette: props.palette }, active, labels.value);
      const legend = grouped.legend ? chartLegend(grouped.legend, { gap: "small" }) : undefined;
      return h(ChartBlock, { ...dataAttrs(attrs), kind: "grouped-bar", legend, position: props.legendPosition, palette: props.palette }, () => [
        h(PlotFrame, {
          labels: grouped.labels, ticks: grouped.ticks, top: grouped.top, format, active, setActive: selection.setActive, onKeydown: selection.onKeydown, height: props.height, ariaLabel: attrs["aria-label"] as string,
          activeLine: "neutral", className: ["zen-chart--grouped", attrs.class], kind: "bar", animate: props.animate, hoverOnly: true, summary: grouped.summary, tooltip: chartTip(grouped.tooltip),
        }, () => [
          h("div", { class: "zen-chart__bars", key: grouped.signature, style: grouped.style }, grouped.groups.map((group) =>
            h("span", { key: group.key, class: "zen-chart__group", "data-active": group.active ? "true" : undefined }, group.bars.map((bar) => h("span", { key: bar.id, class: "zen-chart__group-bar", style: bar.style }))))),
        ]),
      ]);
    };
  },
});
