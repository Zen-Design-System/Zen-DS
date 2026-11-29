import { defineComponent, h, type PropType } from "vue";
import { comboChartModel, formatOf, typographyStyles, type ChartComboDatum, type ChartFormat, type ChartPaletteName } from "@zen-ds/core";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { ChartBlock, PlotFrame, chartLegend, chartTip, useChartSelection } from "./chartCore";

/**
 * Figma Chart/Combo-Chart (15485:2519), React: ComboChart. Two measures over the same periods on two axes: bars on the
 * start axis, a line with a dot on every period on the end axis (sharing the gridlines, or topping at `line-max`). The
 * active period (hover or ←/→, Home/End) reads both values in its Tooltip. `aria-label` names the chart; `data-*` reach
 * the root, `class` the plot's wrapper.
 */
export const ComboChart = defineComponent({
  name: "ComboChart",
  inheritAttrs: false,
  props: {
    /** One period per item: `{ label, bar, line }`. */
    data: { type: Array as PropType<ChartComboDatum[]>, required: true },
    /** What the bars measure (legend, summary). */
    barLabel: { type: String, required: true },
    /** What the line measures (legend, summary). */
    lineLabel: { type: String, required: true },
    format: { type: [Function, String] as PropType<ChartFormat> },
    currency: { type: String },
    /** How the line's values and the end axis read (default compact). */
    lineFormat: { type: [Function, String] as PropType<ChartFormat> },
    /** The top of the end axis (100 for a share in %). */
    lineMax: { type: Number },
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
      const lineFormat = formatOf(props.lineFormat ?? "compact", props.currency);
      const active = selection.active();
      const combo = comboChartModel({ data: props.data, barLabel: props.barLabel, lineLabel: props.lineLabel, format, lineFormat, lineMax: props.lineMax, showLegend: props.showLegend, palette: props.palette }, active, labels.value);
      const legend = combo.legend ? chartLegend(combo.legend, { gap: "small" }) : undefined;
      return h(ChartBlock, { ...dataAttrs(attrs), kind: "combo", legend, position: props.legendPosition, palette: props.palette }, () => [
        h("div", { class: ["zen-chart-combo", attrs.class], style: { "--zen-chart-height": `calc(${props.height}px + var(--zen-chart-grow, 0px))` } }, [
          h(PlotFrame, {
            labels: combo.labels, ticks: combo.ticks, top: combo.top, format, active, setActive: selection.setActive, onKeydown: selection.onKeydown, height: props.height, ariaLabel: attrs["aria-label"] as string,
            activeLine: "neutral", className: "zen-chart--combo", kind: "bar", animate: props.animate, hoverOnly: true, summary: combo.summary, tooltip: chartTip(combo.tooltip),
          }, () => [
            h("div", { class: "zen-chart__bars", key: `bars${combo.signature}` }, combo.columns.map((column) =>
              h("span", { key: column.key, class: "zen-chart__combo-column", "data-active": column.active ? "true" : undefined }, [h("span", { class: "zen-chart__combo-bar", style: column.style })]))),
            h("div", { class: "zen-chart__marks", key: `line${combo.signature}` }, [
              h("svg", { class: "zen-chart__svg", viewBox: "0 0 100 100", preserveAspectRatio: "none" }, [h("path", { class: "zen-chart__combo-line", d: combo.line, "vector-effect": "non-scaling-stroke" })]),
              ...combo.dots.map((dot) => h("span", { key: dot.key, class: "zen-chart__combo-dot", "data-active": dot.active ? "true" : undefined, style: dot.style })),
            ]),
          ]),
          // Figma Y-Axis-End: the line's axis on the same gridlines, Spacing/Padding/XSmall after the plot.
          h("div", { class: "zen-chart__y zen-chart__y-end", "aria-hidden": "true" }, combo.endTicks.map((tick) => h("span", { key: tick.key, class: typographyStyles["Label/Small/Medium"], style: tick.style }, tick.text))),
        ]),
      ]);
    };
  },
});
