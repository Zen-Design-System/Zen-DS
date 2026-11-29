import { defineComponent, h, type PropType } from "vue";
import { barChartModel, barChartSelection, formatOf, staggerStyleOf, typographyStyles, type ChartFormat, type ChartPaletteName, type ChartPoint } from "@zen-ds/core";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { ChartBlock, PlotFrame, averageLine, chartSummary, chartTip, useChartId, useChartSelection } from "./chartCore";

/**
 * Bar chart (React: BarChart): Chart/Sector/Primary bars, the active one Chart/Sector/Secondary; projected bars and
 * target tracks hatched. Vertical: the line chart's frame and Tooltip (←/→). Horizontal: a label column, the bars and a
 * value column, with a value axis below (↑/↓; the last bar that isn't projected is active at first). `aria-label` names
 * the chart; `data-*` reach the root, `class` the chart.
 */
export const BarChart = defineComponent({
  name: "BarChart",
  inheritAttrs: false,
  props: {
    /** One bar per category or period; `projected` hatches one, `target` draws its goal behind it. */
    data: { type: Array as PropType<ChartPoint[]>, required: true },
    orientation: { type: String as PropType<"vertical" | "horizontal">, default: "vertical" },
    format: { type: [Function, String] as PropType<ChartFormat> },
    currency: { type: String },
    height: { type: Number, default: 280 },
    initialIndex: { type: Number },
    /** Colour of the bars, any CSS colour. */
    color: { type: String },
    /** Colour of the active bar, any CSS colour. */
    activeColor: { type: String },
    palette: { type: String as PropType<ChartPaletteName>, default: "primary" },
    animate: { type: Boolean, default: true },
    showAverage: { type: Boolean, default: false },
  },
  setup(props, { attrs }) {
    const labels = useZenLabels();
    const id = useChartId();
    const selection = useChartSelection(
      () => props.data.length,
      () => barChartSelection(props.data, props.orientation, props.initialIndex).initial,
      () => barChartSelection(props.data, props.orientation, props.initialIndex).keys,
    );
    return () => {
      const format = formatOf(props.format, props.currency);
      const active = selection.active();
      const ariaLabel = attrs["aria-label"] as string;
      const bar = barChartModel({ data: props.data, format, color: props.color, activeColor: props.activeColor, showAverage: props.showAverage }, active, labels.value);
      const root = { ...dataAttrs(attrs), kind: "bar", palette: props.palette };
      if (props.orientation !== "horizontal") {
        return h(ChartBlock, root, () => [
          h(PlotFrame, {
            labels: bar.labels, ticks: bar.ticks, top: bar.top, format, active, setActive: selection.setActive, onKeydown: selection.onKeydown, height: props.height, ariaLabel,
            activeLine: "neutral", className: attrs.class, kind: "bar", animate: props.animate, hoverOnly: true, tooltip: chartTip(bar.tooltip), summary: bar.summary, average: bar.average,
          }, () => [
            h("div", { class: "zen-chart__bars", key: bar.signature, style: bar.colours }, bar.bars.map((b) => h("span", { key: b.key, class: "zen-chart__column", "data-active": b.active ? "true" : undefined }, [
              b.target !== undefined ? h("span", { class: "zen-chart__target", style: { height: b.target } }) : null,
              h("span", { class: "zen-chart__bar", "data-projected": b.projected ? "true" : undefined, style: staggerStyleOf(b.index, { height: b.length }) }),
            ]))),
          ]),
        ]);
      }
      const label = typographyStyles["Label/Small/Medium"];
      return h(ChartBlock, root, () => [
        h("div", { class: ["zen-chart", "zen-chart--horizontal", attrs.class], "data-kind": "bar", "data-orientation": "horizontal", "data-animate": props.animate ? undefined : "false", style: bar.colours }, [
          h("div", {
            class: "zen-chart__hplot", role: "group", "aria-roledescription": "chart", "aria-label": ariaLabel, "aria-describedby": `${id}-summary`, tabindex: 0, onKeydown: selection.onKeydown,
            "data-average": bar.average ? "true" : undefined, style: { "--zen-chart-count": props.data.length },
          }, [
            h("div", { class: "zen-chart__hgrid", "aria-hidden": "true" }, [
              ...bar.axis.map((tick) => h("span", { key: tick.tick, "data-base": tick.base ? "true" : undefined, style: { left: tick.at } })),
              bar.average && bar.averageDown ? averageLine(bar.average.label, bar.averageDown, "down") : null,
            ]),
            h("div", { class: "zen-chart__hrows", key: bar.signature }, bar.bars.flatMap((b) => [
              h("span", { key: `${b.key}-label`, class: `zen-chart__hlabel ${label}`, "data-active": b.active ? "true" : undefined, "aria-hidden": "true", style: { gridRow: b.index + 1 }, onPointerenter: () => selection.setActive(b.index) }, b.label),
              h("span", { key: `${b.key}-track`, class: "zen-chart__htrack", "data-active": b.active ? "true" : undefined, "aria-hidden": "true", style: { gridRow: b.index + 1 }, onPointerenter: () => selection.setActive(b.index), onClick: () => selection.setActive(b.index) }, [
                b.target !== undefined ? h("span", { class: "zen-chart__target", style: { width: b.target } }) : null,
                h("span", { class: "zen-chart__bar", "data-projected": b.projected ? "true" : undefined, style: staggerStyleOf(b.index, { width: b.length }) }),
              ]),
              // The value column: every row's value at its end, the active one in Strongest — nothing floats over the bars.
              h("span", { key: `${b.key}-value`, class: `zen-chart__hvalue ${label}`, "data-active": b.active ? "true" : undefined, "aria-hidden": "true", style: { gridRow: b.index + 1 }, onPointerenter: () => selection.setActive(b.index) }, b.value),
            ])),
            h("div", { class: "zen-chart__haxis", "aria-hidden": "true" }, bar.axis.map((tick) => h("span", { key: tick.tick, class: label, style: { left: tick.at } }, tick.text))),
            chartSummary(`${id}-summary`, bar.summary),
          ]),
        ]),
      ]);
    };
  },
});
