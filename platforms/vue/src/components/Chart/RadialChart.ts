import { defineComponent, h, type PropType, type SlotsType, type VNodeChild } from "vue";
import { radialChartModel, typographyStyles, type ChartFormat, type ChartLegendPosition, type ChartPaletteName, type ChartRingSize, type ChartSlice } from "@zen-ds/core";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { slotContent } from "../../_shared/slots";
import { ChartBlock, chartLegend, chartSummary, useChartId, useChartSelection } from "./chartCore";

/**
 * Radial chart (React: RadialChart): concentric rings in palette order, outer first, each against `max` over a dotted
 * track, and a centre figure. Hover or ←/→, Home/End pick a ring: the centre shows it and the others dim. `value` and
 * `label` take text or a slot of the same name. `aria-label` names the chart; `data-*` reach the root, `class` the rings.
 */
export const RadialChart = defineComponent({
  name: "RadialChart",
  inheritAttrs: false,
  props: {
    /** One ring per measure, outermost first (`{ id, label, value }`). Keep 1–4 rings. */
    data: { type: Array as PropType<ChartSlice[]>, required: true },
    /** The value a full ring stands for (default 100). */
    max: { type: Number, default: 100 },
    /** Default: the share of `max` in whole percent. */
    format: { type: [Function, String] as PropType<ChartFormat> },
    currency: { type: String },
    /** Diameter: small · medium (default) · large · xlarge (or sm … xl), or px. */
    size: { type: [String, Number] as PropType<ChartRingSize | number>, default: "medium" },
    /** The centre figure. Default: the outer ring's value; the `value` slot takes any content. */
    value: { type: [String, Number] },
    /** The caption under it. Default: the outer ring's label; the `label` slot takes any content. */
    label: { type: [String, Number] },
    showLegend: { type: Boolean, default: true },
    legendPosition: { type: String as PropType<ChartLegendPosition>, default: "bottom" },
    animate: { type: Boolean, default: true },
    palette: { type: String as PropType<ChartPaletteName>, default: "primary" },
  },
  slots: Object as SlotsType<{ value?: () => VNodeChild; label?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const labels = useZenLabels();
    const id = useChartId();
    const selection = useChartSelection(() => props.data.length, () => null);
    const leave = (event: PointerEvent) => { if (!(event.currentTarget as HTMLElement).contains(document.activeElement)) selection.setActive(null); };
    return () => {
      const radial = radialChartModel<VNodeChild>({
        data: props.data, max: props.max, format: props.format, currency: props.currency, size: props.size,
        value: slotContent(slots.value) ?? props.value, label: slotContent(slots.label) ?? props.label, showLegend: props.showLegend, palette: props.palette,
      }, selection.active(), labels.value);
      const legend = radial.legend ? chartLegend(radial.legend) : undefined;
      return h(ChartBlock, { ...dataAttrs(attrs), kind: "radial", legend, position: props.legendPosition, class: "zen-chart-round", palette: props.palette }, () => [
        h("div", { class: ["zen-chart", "zen-chart--round", attrs.class], "data-kind": "radial", "data-size": radial.step, "data-animate": props.animate ? undefined : "false", style: radial.style }, [
          h("div", {
            class: "zen-chart__round", role: "group", "aria-roledescription": "chart", "aria-label": attrs["aria-label"], "aria-describedby": `${id}-summary`, tabindex: 0,
            onKeydown: selection.onKeydown, onFocusout: () => selection.setActive(null), onPointerleave: leave,
            "data-picked": radial.picked ? "true" : undefined,
          }, [
            h("svg", { class: "zen-chart__ring-svg", viewBox: "0 0 100 100", "aria-hidden": "true", key: radial.signature }, [
              h("g", { transform: "rotate(-90 50 50)" }, [
                ...radial.tracks.map((track) => h("circle", { key: `t-${track.id}`, class: "zen-chart__track", cx: "50", cy: "50", r: track.r, "stroke-width": track.strokeWidth, style: track.style })),
                ...radial.arcs.map((arc) => h("circle", {
                  key: arc.id, class: "zen-chart__arc", cx: "50", cy: "50", r: arc.r, "stroke-width": arc.strokeWidth, pathLength: 100,
                  "data-active": arc.active ? "true" : undefined, style: arc.style, onPointerenter: () => selection.setActive(arc.index),
                })),
              ]),
            ]),
            h("span", { class: "zen-chart__centre", "aria-hidden": "true" }, [
              h("span", { class: `zen-chart__centre-value ${radial.figureClass}` }, [radial.figure]),
              radial.step !== "small" ? h("span", { class: `zen-chart__centre-label ${typographyStyles["Caption/Regular"]}` }, [radial.caption]) : null,
            ]),
            chartSummary(`${id}-summary`, radial.summary),
          ]),
        ]),
      ]);
    };
  },
});
