import { defineComponent, h, type PropType } from "vue";
import { formatOf, funnelChartModel, typographyStyles, type ChartFormat, type ChartPaletteName, type ChartPoint } from "@zen-ds/core";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { ChartBlock, chartSummary, useChartId, useChartSelection } from "./chartCore";

/**
 * Funnel (React: FunnelChart): one row per stage, its name over its count, a bar centred in its track as wide as its
 * share of the first stage, and the share at the end. Hover or ↑/↓, Home/End pick a stage (the others dim); leaving shows
 * every stage again. `aria-label` names the funnel; `data-*` reach the root, `class` the chart.
 */
export const FunnelChart = defineComponent({
  name: "FunnelChart",
  inheritAttrs: false,
  props: {
    /** One stage per step, first contact first (`{ label, value }`). Keep 3–6 stages. */
    data: { type: Array as PropType<ChartPoint[]>, required: true },
    format: { type: [Function, String] as PropType<ChartFormat> },
    currency: { type: String },
    /** The stage picked at first. Default none. */
    initialIndex: { type: Number },
    animate: { type: Boolean, default: true },
    palette: { type: String as PropType<ChartPaletteName>, default: "primary" },
  },
  setup(props, { attrs }) {
    const labels = useZenLabels();
    const id = useChartId();
    const initial = () => props.initialIndex ?? null;
    const selection = useChartSelection(() => props.data.length, initial, () => "vertical");
    const leave = (event: PointerEvent) => { if (!(event.currentTarget as HTMLElement).contains(document.activeElement)) selection.setActive(initial()); };
    return () => {
      const format = formatOf(props.format, props.currency);
      const funnel = funnelChartModel({ data: props.data, format }, selection.active(), labels.value);
      return h(ChartBlock, { ...dataAttrs(attrs), kind: "funnel", palette: props.palette }, () => [
        h("div", { class: ["zen-chart", "zen-chart--funnel", attrs.class], "data-kind": "funnel", "data-animate": props.animate ? undefined : "false" }, [
          h("div", {
            class: "zen-chart__funnel", role: "group", "aria-roledescription": "chart", "aria-label": attrs["aria-label"], "aria-describedby": `${id}-summary`, tabindex: 0,
            onKeydown: selection.onKeydown, onFocusout: () => selection.setActive(initial()), onPointerleave: leave,
            "data-picked": funnel.picked ? "true" : undefined, style: funnel.style,
          }, [
            h("div", { class: "zen-chart__stages", key: funnel.signature }, funnel.stages.map((stage) =>
              h("div", {
                key: stage.key, class: "zen-chart__stage", "data-active": stage.active ? "true" : undefined, "data-last": stage.last ? "true" : undefined, "aria-hidden": "true",
                onPointerenter: () => selection.setActive(stage.index), onClick: () => selection.setActive(stage.index),
              }, [
                h("span", { class: "zen-chart__stage-label" }, [
                  h("span", { class: `zen-chart__stage-name ${typographyStyles["Body/Small/Medium"]}` }, stage.label),
                  h("span", { class: `zen-chart__stage-count ${typographyStyles["Caption/Regular"]}` }, stage.count),
                ]),
                h("span", { class: "zen-chart__stage-track" }, [stage.bar ? h("span", { class: "zen-chart__stage-bar", style: stage.bar }) : null]),
                h("span", { class: `zen-chart__stage-share ${typographyStyles["Body/Small/Medium"]}` }, stage.share),
              ]))),
            chartSummary(`${id}-summary`, funnel.summary),
          ]),
        ]),
      ]);
    };
  },
});
