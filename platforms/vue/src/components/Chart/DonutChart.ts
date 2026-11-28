import { defineComponent, h, useId, type PropType, type SlotsType, type VNodeChild } from "vue";
import { donutChartModel, formatOf, typographyStyles, type ChartFormat, type ChartLegendPosition, type ChartPaletteName, type ChartRingSize, type ChartSlice } from "@zen-ds/core";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { slotContent } from "../../_shared/slots";
import { ChartBlock, chartLegend, chartSummary, useChartId, useChartSelection } from "./chartCore";

/**
 * Donut chart (React: DonutChart): slices in palette order parted by 2px gaps with rounded corners, a % pill on each
 * slice of 6% or more, and the total in the hole (or, with `total-position="start"`, beside the ring above the legend).
 * Hover or ←/→, Home/End pick a slice: the centre shows it and the others dim. `value` and `label` take text or a slot of
 * the same name. `aria-label` names the chart; `data-*` reach the root, `class` the ring.
 */
export const DonutChart = defineComponent({
  name: "DonutChart",
  inheritAttrs: false,
  props: {
    /** The shares of one total (`{ id, label, value }`), clockwise from 12 o'clock. Keep 2–7 slices. */
    data: { type: Array as PropType<ChartSlice[]>, required: true },
    format: { type: [Function, String] as PropType<ChartFormat> },
    currency: { type: String },
    /** Diameter: small · medium (default) · large · xlarge (or sm … xl), or px. */
    size: { type: [String, Number] as PropType<ChartRingSize | number>, default: "medium" },
    /** The total figure. Default: the total, formatted; the `value` slot takes any content. */
    value: { type: [String, Number] },
    /** The caption of the total. Default: the locale's "Total"; the `label` slot takes any content. */
    label: { type: [String, Number] },
    totalPosition: { type: String as PropType<"centre" | "start">, default: "centre" },
    showPercent: { type: Boolean, default: true },
    showLegend: { type: Boolean, default: true },
    legendPosition: { type: String as PropType<ChartLegendPosition>, default: "bottom" },
    animate: { type: Boolean, default: true },
    palette: { type: String as PropType<ChartPaletteName>, default: "primary" },
  },
  slots: Object as SlotsType<{ value?: () => VNodeChild; label?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const labels = useZenLabels();
    const id = useChartId();
    const sweepId = `${useId().replace(/:/g, "")}-sweep`;
    const selection = useChartSelection(() => props.data.length, () => null);
    const leave = (event: PointerEvent) => { if (!(event.currentTarget as HTMLElement).contains(document.activeElement)) selection.setActive(null); };
    return () => {
      const format = formatOf(props.format, props.currency);
      const donut = donutChartModel<VNodeChild>({
        data: props.data, format, size: props.size, value: slotContent(slots.value) ?? props.value, label: slotContent(slots.label) ?? props.label,
        showPercent: props.showPercent, showLegend: props.showLegend, palette: props.palette,
      }, selection.active(), labels.value);
      const legend = donut.legend ? chartLegend(donut.legend) : undefined;
      const ring = h("div", { class: ["zen-chart", "zen-chart--round", attrs.class], "data-kind": "donut", "data-size": donut.step, "data-animate": props.animate ? undefined : "false", style: donut.style }, [
        h("div", {
          class: "zen-chart__round", role: "group", "aria-roledescription": "chart", "aria-label": attrs["aria-label"], "aria-describedby": `${id}-summary`, tabindex: 0,
          onKeydown: selection.onKeydown, onFocusout: () => selection.setActive(null), onPointerleave: leave,
          "data-picked": donut.picked ? "true" : undefined,
        }, [
          h("svg", { class: "zen-chart__ring-svg", viewBox: "0 0 100 100", "aria-hidden": "true", key: donut.signature }, [
            h("defs", [
              // The draw-in: a ring that sweeps clockwise from 12 o'clock uncovers the slices (reduced motion: it fades).
              h("mask", { id: sweepId, maskUnits: "userSpaceOnUse", x: "0", y: "0", width: "100", height: "100" }, [
                h("circle", { class: "zen-chart__sweep", cx: "50", cy: "50", r: donut.sweep.r, fill: "none", stroke: "white", "stroke-width": donut.sweep.strokeWidth, pathLength: 100, transform: "rotate(-90 50 50)" }),
              ]),
            ]),
            h("g", { mask: `url(#${sweepId})` }, donut.ring
              ? [h("circle", {
                class: "zen-chart__slice", cx: "50", cy: "50", r: donut.ring.r, fill: "none", "stroke-width": donut.ring.strokeWidth, style: donut.ring.style,
                "data-active": donut.ring.active ? "true" : undefined, onPointerenter: () => selection.setActive(donut.ring!.index),
              })]
              // Straight 2px gaps and 4px round corners: the path is inset by the corner and stroked back out with round joins.
              : donut.paths.map((slice) => h("path", {
                key: slice.id, class: "zen-chart__slice", "stroke-width": slice.strokeWidth, "stroke-linejoin": "round", d: slice.d,
                "data-active": slice.active ? "true" : undefined, style: slice.style, onPointerenter: () => selection.setActive(slice.index),
              }))),
          ]),
          ...donut.pills.map((pill) => h("span", { key: pill.id, class: `zen-chart__pill ${typographyStyles["Label/Small/Medium"]}`, "aria-hidden": "true", "data-dim": pill.dim ? "true" : undefined, style: pill.style }, pill.text)),
          props.totalPosition === "centre" ? h("span", { class: "zen-chart__centre", "aria-hidden": "true" }, [
            h("span", { class: `zen-chart__centre-value ${donut.figureClass}` }, [donut.figure]),
            donut.step !== "small" ? h("span", { class: `zen-chart__centre-label ${typographyStyles["Caption/Regular"]}` }, [donut.caption]) : null,
          ]) : null,
          chartSummary(`${id}-summary`, donut.summary),
        ]),
      ]);
      if (props.totalPosition === "start") {
        return h(ChartBlock, { ...dataAttrs(attrs), kind: "donut", class: "zen-chart-round", layout: "total-start", palette: props.palette }, () => [
          h("div", { class: "zen-chart__side" }, [
            h("div", { class: "zen-chart__total", "aria-hidden": "true" }, [
              h("span", { class: `zen-chart__total-label ${typographyStyles["Body/Small/Regular"]}` }, [donut.caption]),
              h("span", { class: `zen-chart__total-value ${typographyStyles["Display/4"]}` }, [donut.figure]),
            ]),
            legend,
          ]),
          ring,
        ]);
      }
      return h(ChartBlock, { ...dataAttrs(attrs), kind: "donut", legend, position: props.legendPosition, class: "zen-chart-round", palette: props.palette }, () => [ring]);
    };
  },
});
