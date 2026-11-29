import { defineComponent, h, type PropType, type VNode } from "vue";
import { barListModel, formatOf, typographyStyles, type ChartFormat, type ChartPoint } from "@zen-ds/core";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { ChartBlock, chartSummary, useChartId, useChartSelection } from "./chartCore";

/**
 * Bar list (React: BarList): a ranking of 3–8 rows, each bar as long as its share of the leader, the name inside the bar
 * and the value at the end; optional column labels above. ↑/↓, Home/End and hover move the active row (the leader at
 * first). `aria-label` names the list; `data-*` reach the root, `class` the chart.
 */
export const BarList = defineComponent({
  name: "BarList",
  inheritAttrs: false,
  props: {
    /** One row per item, already ranked, largest first. */
    data: { type: Array as PropType<ChartPoint[]>, required: true },
    /** Column labels above the rows (`{ label: "Client", value: "Revenue" }`): text or a vnode each. */
    headers: { type: Object as PropType<{ label: string | number | VNode; value: string | number | VNode }> },
    format: { type: [Function, String] as PropType<ChartFormat> },
    currency: { type: String },
    /** The row active at first (default 0: the leader). */
    initialIndex: { type: Number, default: 0 },
    animate: { type: Boolean, default: true },
  },
  setup(props, { attrs }) {
    const labels = useZenLabels();
    const id = useChartId();
    const selection = useChartSelection(() => props.data.length, () => props.initialIndex, () => "vertical");
    return () => {
      const format = formatOf(props.format, props.currency);
      const list = barListModel({ data: props.data, format }, selection.active(), labels.value);
      const body = typographyStyles["Body/Small/Medium"];
      return h(ChartBlock, { ...dataAttrs(attrs), kind: "bar-list" }, () => [
        h("div", { class: ["zen-chart", "zen-chart--list", attrs.class], "data-kind": "bar-list", "data-animate": props.animate ? undefined : "false" }, [
          h("div", { class: "zen-chart__list", style: list.style, role: "group", "aria-roledescription": "chart", "aria-label": attrs["aria-label"], "aria-describedby": `${id}-summary`, tabindex: 0, onKeydown: selection.onKeydown }, [
            props.headers ? h("div", { class: `zen-chart__list-head ${typographyStyles["Caption/Medium"]}`, "aria-hidden": "true" }, [h("span", [props.headers.label]), h("span", [props.headers.value])]) : null,
            h("div", { class: "zen-chart__list-rows", key: list.signature }, list.rows.map((row) =>
              h("div", { key: row.key, class: "zen-chart__list-row", "data-active": row.active ? "true" : undefined, "aria-hidden": "true", onPointerenter: () => selection.setActive(row.index), onClick: () => selection.setActive(row.index) }, [
                h("span", { class: "zen-chart__list-track" }, [
                  h("span", { class: "zen-chart__list-bar", style: row.style }),
                  h("span", { class: `zen-chart__list-name ${body}` }, row.label),
                ]),
                h("span", { class: `zen-chart__list-value ${body}` }, row.value),
              ]))),
            chartSummary(`${id}-summary`, list.summary),
          ]),
        ]),
      ]);
    };
  },
});
