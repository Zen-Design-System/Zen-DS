import { defineComponent, h, ref, type PropType } from "vue";
import { formatOf, heatmapChartModel, heatmapKeyTarget, heatmapLevels, typographyStyles, type ChartFormat } from "@zen-ds/core";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { TooltipSurface } from "../Tooltip/TooltipSurface";
import { ChartBlock, chartSummary, useChartId, useFloatingTip } from "./chartCore";

/**
 * Heatmap (React: HeatmapChart): a cell per row × column on 5 Support/Brand steps, column labels on top and row labels at
 * the start, a Less → More scale under it. Hover or the arrow keys pick a cell (its labels light up, its Tooltip reads
 * "Tue 1 pm · 55 h"); Home/End jump to the row's first and last cell. `aria-label` names the chart; `data-*` reach the
 * root, `class` the grid.
 */
export const HeatmapChart = defineComponent({
  name: "HeatmapChart",
  inheritAttrs: false,
  props: {
    /** Row labels, top to bottom. */
    rows: { type: Array as PropType<string[]>, required: true },
    /** Column labels, left to right. */
    columns: { type: Array as PropType<string[]>, required: true },
    /** One value per row per column: `values[row][column]`. */
    values: { type: Array as PropType<number[][]>, required: true },
    format: { type: [Function, String] as PropType<ChartFormat> },
    currency: { type: String },
    /** The value of the deepest step. Default: the largest value. */
    max: { type: Number },
    /** The Less → More scale under the grid (default true). */
    showLegend: { type: Boolean, default: true },
    animate: { type: Boolean, default: true },
  },
  setup(props, { attrs }) {
    const labels = useZenLabels();
    const id = useChartId();
    const active = ref<[number, number] | null>(null);
    const grid = ref<HTMLElement | null>(null);
    useFloatingTip(grid, ".zen-chart__cell-tip");
    const onKeydown = (event: KeyboardEvent) => {
      const next = heatmapKeyTarget(event.key, active.value, props.rows.length, props.columns.length);
      if (!next) return;
      event.preventDefault();
      active.value = next;
    };
    const leave = (event: PointerEvent) => { if (!(event.currentTarget as HTMLElement).contains(document.activeElement)) active.value = null; };
    return () => {
      const t = labels.value;
      const format = formatOf(props.format, props.currency);
      const heat = heatmapChartModel({ rows: props.rows, columns: props.columns, values: props.values, format, max: props.max }, active.value, t);
      const label = typographyStyles["Label/Small/Medium"];
      const legend = props.showLegend ? h("div", { class: `zen-chart__scale ${typographyStyles["Caption/Regular"]}`, "aria-hidden": "true" }, [
        h("span", t.chartLess),
        ...heatmapLevels.map((level) => h("span", { key: level, class: "zen-chart__scale-step", "data-level": level })),
        h("span", t.chartMore),
      ]) : undefined;
      return h(ChartBlock, { ...dataAttrs(attrs), kind: "heatmap", legend, position: "bottom" }, () => [
        h("div", { class: ["zen-chart", "zen-chart--heatmap", attrs.class], "data-kind": "heatmap", "data-animate": props.animate ? undefined : "false", style: heat.style }, [
          h("div", {
            ref: grid, class: "zen-chart__heat", role: "group", "aria-roledescription": "chart", "aria-label": attrs["aria-label"], "aria-describedby": `${id}-summary`, tabindex: 0,
            onKeydown, onFocusout: () => { active.value = null; }, onPointerleave: leave,
          }, [
            h("span", { "aria-hidden": "true" }),
            ...heat.columns.map((column) => h("span", { key: column.key, class: `zen-chart__heat-label ${label}`, "data-axis": "column", "data-active": column.active ? "true" : undefined, "aria-hidden": "true" }, column.label)),
            h("div", { class: "zen-chart__cells", key: heat.signature }, heat.rows.flatMap((row) => [
              h("span", { key: `${row.key}-label`, class: `zen-chart__heat-label ${label}`, "data-axis": "row", "data-active": row.active ? "true" : undefined, "aria-hidden": "true" }, row.label),
              ...row.cells.map((cell) => h("span", {
                key: `${row.key}-${cell.key}`, class: "zen-chart__cell", "data-level": cell.level, "data-active": cell.active ? "true" : undefined, "aria-hidden": "true",
                style: cell.style, onPointerenter: () => { active.value = [cell.row, cell.column]; },
              }, cell.tip !== undefined ? [h("span", { class: "zen-chart__cell-tip" }, [h(TooltipSurface, { color: "default", size: "medium" }, () => [cell.tip])])] : undefined)),
            ])),
            chartSummary(`${id}-summary`, heat.summary),
          ]),
        ]),
      ]);
    };
  },
});
