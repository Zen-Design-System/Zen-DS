import { defineComponent, h, type PropType, type SlotsType, type VNodeChild } from "vue";
import { gaugeChartModel, typographyStyles, type ChartFormat, type ChartLegendPosition, type ChartPaletteName } from "@zen-ds/core";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { slotContent } from "../../_shared/slots";
import { ChartBlock, chartLegend } from "./chartCore";

/**
 * Gauge (React: GaugeChart): one measure against a maximum as a half ring, a target tick across it, the reading and its
 * caption in the hole and the scale's ends under it; a legend names the value and the target. It is a `meter` with no
 * tab stop. `caption` takes text or a slot of the same name. `aria-label` names it; `data-*` reach the root, `class` the
 * gauge.
 */
export const GaugeChart = defineComponent({
  name: "GaugeChart",
  inheritAttrs: false,
  props: {
    /** The reading, from 0 to `max`. */
    value: { type: Number, required: true },
    /** The value a full half ring stands for (default 100). */
    max: { type: Number, default: 100 },
    /** A goal on the same scale: a tick across the ring. */
    target: { type: Number },
    /** The legend's name for the value. Default "Actual". */
    actualLabel: { type: String },
    /** The legend's name for the target. Default "Target". */
    targetLabel: { type: String },
    /** The line under the figure; the `caption` slot takes any content. Default: the target, or `actual-label`. */
    caption: { type: [String, Number] },
    /** Width of the half ring in px (default 240). */
    size: { type: Number, default: 240 },
    format: { type: [Function, String] as PropType<ChartFormat> },
    currency: { type: String },
    /** The legend (default: on when there is a target). */
    showLegend: { type: Boolean, default: undefined },
    legendPosition: { type: String as PropType<ChartLegendPosition>, default: "bottom" },
    animate: { type: Boolean, default: true },
    palette: { type: String as PropType<ChartPaletteName>, default: "primary" },
  },
  slots: Object as SlotsType<{ caption?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const labels = useZenLabels();
    return () => {
      const caption = slotContent(slots.caption) ?? props.caption;
      const gauge = gaugeChartModel<VNodeChild>({
        value: props.value, max: props.max, target: props.target, actualLabel: props.actualLabel, targetLabel: props.targetLabel, caption, size: props.size,
        format: props.format, currency: props.currency, showLegend: props.showLegend, palette: props.palette,
      }, labels.value);
      const legend = gauge.legend ? chartLegend(gauge.legend, { gap: "small" }) : undefined;
      const end = typographyStyles["Label/Small/Medium"];
      return h(ChartBlock, { ...dataAttrs(attrs), kind: "gauge", legend, position: props.legendPosition, class: "zen-chart-round", palette: props.palette }, () => [
        h("div", { class: ["zen-chart", "zen-chart--round", "zen-chart--gauge", attrs.class], "data-kind": "gauge", "data-animate": props.animate ? undefined : "false", style: gauge.style }, [
          h("div", { class: "zen-chart__gauge", role: "meter", "aria-label": attrs["aria-label"], "aria-valuemin": 0, "aria-valuemax": props.max, "aria-valuenow": gauge.valueNow, "aria-valuetext": gauge.valueText }, [
            h("div", { class: "zen-chart__gauge-dial", "aria-hidden": "true" }, [
              h("svg", { class: "zen-chart__gauge-svg", viewBox: "0 0 100 50", key: gauge.signature }, [
                h("path", { class: "zen-chart__gauge-track", d: "M 0 50 A 50 50 0 0 1 100 50 L 90 50 A 40 40 0 0 0 10 50 Z" }),
                gauge.arc ? h("path", { class: "zen-chart__gauge-value", d: "M 5 50 A 45 45 0 0 1 95 50", "stroke-width": 10, pathLength: 100, style: gauge.arc.style }) : null,
                gauge.tick ? h("line", { class: "zen-chart__gauge-target", x1: gauge.tick.from.x, y1: gauge.tick.from.y, x2: gauge.tick.to.x, y2: gauge.tick.to.y, "stroke-width": gauge.tick.strokeWidth }) : null,
              ]),
              h("span", { class: "zen-chart__gauge-readout" }, [
                h("span", { class: `zen-chart__gauge-figure ${typographyStyles["Heading/2"]}` }, gauge.figure),
                gauge.caption ? h("span", { class: `zen-chart__gauge-caption ${typographyStyles["Body/Small/Regular"]}` }, [gauge.caption]) : null,
              ]),
            ]),
            h("div", { class: "zen-chart__gauge-ends", "aria-hidden": "true" }, [h("span", { class: end }, gauge.ends[0]), h("span", { class: end }, gauge.ends[1])]),
          ]),
        ]),
      ]);
    };
  },
});
