import { defineComponent, h, type PropType } from "vue";
import { bulletChartModel, staggerStyleOf, typographyStyles, type ChartBullet, type ChartFormatPreset, type ChartLegendPosition, type ChartPaletteName } from "@zen-ds/core";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { ChartBlock, chartLegend, chartSummary, useChartId, useChartSelection } from "./chartCore";

/**
 * Bullet chart (React: BulletChart): 1–4 goals, each a row with its label and "actual of target" over a track, the actual
 * as a bar and the target as a tick; a legend names both. ↑/↓, Home/End and hover pick a row (the others dim); leaving
 * the chart shows them all again. `aria-label` names the chart; `data-*` reach the root, `class` the chart.
 */
export const BulletChart = defineComponent({
  name: "BulletChart",
  inheritAttrs: false,
  props: {
    /** One row per goal (`{ label, value, target, max }`), each on its own scale. */
    data: { type: Array as PropType<ChartBullet[]>, required: true },
    /** The legend's name for the bar. Default "Actual". */
    actualLabel: { type: String },
    /** The legend's name for the tick. Default "Target". */
    targetLabel: { type: String },
    showLegend: { type: Boolean, default: true },
    legendPosition: { type: String as PropType<Extract<ChartLegendPosition, "top" | "bottom">>, default: "bottom" },
    /** A function of the value and its row, or a preset ("compact", "currency", "percent"). */
    format: { type: [Function, String] as PropType<((value: number, row: ChartBullet) => string) | ChartFormatPreset> },
    currency: { type: String },
    /** A row active at first. Default none. */
    initialIndex: { type: Number },
    animate: { type: Boolean, default: true },
    palette: { type: String as PropType<ChartPaletteName>, default: "primary" },
  },
  setup(props, { attrs }) {
    const labels = useZenLabels();
    const id = useChartId();
    const selection = useChartSelection(() => props.data.length, () => props.initialIndex ?? null, () => "vertical");
    const leave = (event: PointerEvent) => { if (!(event.currentTarget as HTMLElement).contains(document.activeElement)) selection.setActive(null); };
    return () => {
      const bullet = bulletChartModel({ data: props.data, format: props.format, currency: props.currency, actualLabel: props.actualLabel, targetLabel: props.targetLabel, showLegend: props.showLegend, palette: props.palette }, selection.active(), labels.value);
      const legend = bullet.legend ? chartLegend(bullet.legend, { gap: "small", align: "start" }) : undefined;
      return h(ChartBlock, { ...dataAttrs(attrs), kind: "bullet", legend, position: props.legendPosition, palette: props.palette }, () => [
        h("div", { class: ["zen-chart", "zen-chart--bullet", attrs.class], "data-kind": "bullet", "data-animate": props.animate ? undefined : "false" }, [
          h("div", {
            class: "zen-chart__bullets", role: "group", "aria-roledescription": "chart", "aria-label": attrs["aria-label"], "aria-describedby": `${id}-summary`, tabindex: 0,
            onKeydown: selection.onKeydown, onFocusout: () => selection.setActive(null), onPointerleave: leave,
            "data-picked": bullet.picked ? "true" : undefined,
          }, [
            h("div", { class: "zen-chart__bullet-rows", style: bullet.style, key: bullet.signature }, bullet.rows.map((row) =>
              h("div", { key: row.key, class: "zen-chart__bullet", "data-active": row.active ? "true" : undefined, "aria-hidden": "true", onPointerenter: () => selection.setActive(row.index), onClick: () => selection.setActive(row.index) }, [
                h("span", { class: "zen-chart__bullet-head" }, [
                  h("span", { class: `zen-chart__bullet-name ${typographyStyles["Body/Small/Medium"]}` }, row.label),
                  h("span", { class: `zen-chart__bullet-reading ${typographyStyles["Body/Small/Regular"]}` }, row.reading),
                ]),
                h("span", { class: "zen-chart__bullet-track", style: row.trackStyle }, [
                  row.actual ? h("span", { class: "zen-chart__bullet-actual", style: staggerStyleOf(row.index) }) : null,
                  h("span", { class: "zen-chart__bullet-target", style: staggerStyleOf(row.index) }),
                ]),
              ]))),
            chartSummary(`${id}-summary`, bullet.summary),
          ]),
        ]),
      ]);
    };
  },
});
