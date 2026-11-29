import { defineComponent, h, onBeforeUnmount, onMounted, onUpdated, ref, useId, watch, type ClassValue, type PropType, type Ref, type SlotsType, type StyleValue, type VNodeChild } from "vue";
import {
  chartActive, chartBlockBeside, chartBlockData, chartKeyTarget, chartLegendData, fadeStops, placeTip, plotFrameModel, typographyStyles, watchBesideWrapped,
  type ChartAverage, type ChartKeys, type ChartLegendPosition, type ChartPaletteName, type ChartSeriesValue, type ChartTip,
} from "@zen-ds/core";
import { TooltipSurface } from "../Tooltip/TooltipSurface";
import { VisuallyHidden } from "../VisuallyHidden/VisuallyHidden";

/*
 * The chart family's shared parts (React: chartCore.tsx): the chart block with its legend, the legend, the live
 * summary, the cartesian plot frame, the average line, the several-series Tooltip line, the area fade, and the keyboard
 * selection. Every number they draw comes from the web core (Chart/model.ts, charts.ts, measure.ts).
 */

/** A chart's own id (React: useChartId): one per chart, for its summary and its gradients. */
export const useChartId = () => useId().replace(/:/g, "");

/**
 * The active item of a one-dimensional chart (React: useChartSelection): ←/→ (↑/↓ for rows) and Home/End move it,
 * pointer hover sets it. Until an item is picked it follows `initial`; `setActive(undefined)` hands it back to it.
 */
export function useChartSelection(count: () => number, initial: () => number | null, keys: () => ChartKeys = () => "horizontal") {
  const picked = ref<number | null | undefined>(undefined);
  const active = () => chartActive(picked.value, initial(), count());
  const setActive = (index: number | null | undefined) => { picked.value = index; };
  const onKeydown = (event: KeyboardEvent) => {
    const next = chartKeyTarget(event.key, active(), count(), keys());
    if (next === null) return;
    event.preventDefault();
    picked.value = next;
  };
  return { active, setActive, onKeydown };
}

/**
 * A floating Tooltip placed inside its chart (measure.ts placeTip): after each render the one `selector` matches under
 * `root` is handed to placeTip, and let go of when it leaves (React passes placeTip as the Tooltip's ref).
 */
export function useFloatingTip(root: Ref<HTMLElement | null>, selector: string) {
  let tip: HTMLElement | null = null;
  let release: (() => void) | undefined;
  const sync = () => {
    const now = root.value?.querySelector<HTMLElement>(selector) ?? null;
    if (now === tip) return;
    release?.();
    tip = now;
    release = now ? placeTip(now) ?? undefined : undefined;
  };
  onMounted(sync);
  onUpdated(sync);
  onBeforeUnmount(() => { release?.(); release = undefined; tip = null; });
}

/** The active item's Tooltip content: a text, or each series' value after its dot. */
export const chartTip = (tip: ChartTip): VNodeChild => (Array.isArray(tip) ? seriesValues(tip) : tip);

/** A Tooltip line for several series: "● $320  ● $210", each value after its series dot (React: SeriesValues). */
export const seriesValues = (items: ChartSeriesValue[]) => h("span", { class: "zen-chart__tip-values" }, items.map((item) =>
  h("span", { key: item.id, class: "zen-chart__tip-value" }, [h("span", { class: "zen-chart__tip-dot", style: { background: item.color }, "aria-hidden": "true" }), item.value])));

/** An area's fade as an SVG gradient (React: ChartFade): top → bottom over the area's own bounds. */
export const chartFade = (id: string, fade: { top: string; bottom: string; bottomOpacity?: number }) =>
  h("linearGradient", { id, x1: "0", y1: "0", x2: "0", y2: "1" }, fadeStops(fade).map((stop) => h("stop", { key: stop.offset, offset: stop.offset, style: stop.style })));

/** One item of a legend: its id, its label (text or nodes) and its dot's colour. */
export interface ChartLegendEntry { id: string; label: VNodeChild; color: string }

/** Legend (React: ChartLegend): a 12px dot before each Caption/Regular label; `gap` small for the phase-2 legends,
 *  `align` start for Bullet and Multi-Line. */
export const chartLegend = (items: ChartLegendEntry[], options: { gap?: "xsmall" | "small"; align?: "center" | "start" } = {}) =>
  h("ul", { class: "zen-chart__legend", ...chartLegendData(options.gap, options.align) }, items.map((item) =>
    h("li", { key: item.id, class: typographyStyles["Caption/Regular"] }, [h("span", { class: "zen-chart__swatch", style: { background: item.color }, "aria-hidden": "true" }), item.label])));

/** The live summary every chart keeps under its plot (React: ChartSummary): the active item, read politely on each move. */
export const chartSummary = (id: string, summary: string) => h(VisuallyHidden, { as: "p", id, "aria-live": "polite" }, () => summary);

/**
 * A chart with its legend before or after it (React: ChartBlock): top / bottom, or start / end beside a round chart,
 * where the legend column turns into a wrapping row once the box puts it under the ring (`data-wrapped`, measured after
 * mount as in React). `palette="secondary"` swaps the lead sector colours its CSS marks read.
 */
export const ChartBlock = defineComponent({
  name: "ChartBlock",
  inheritAttrs: false,
  props: {
    kind: { type: String, required: true },
    legend: { type: Object as PropType<VNodeChild>, default: undefined },
    position: { type: String as PropType<ChartLegendPosition>, default: "bottom" },
    layout: { type: String },
    palette: { type: String as PropType<ChartPaletteName> },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const own = ref<HTMLElement | null>(null);
    const wrapped = ref(false);
    const beside = () => chartBlockBeside(Boolean(props.legend), props.position, props.layout);
    let stop: (() => void) | undefined;
    const watchWrap = (on: boolean) => {
      stop?.();
      stop = undefined;
      if (!on || !own.value) { wrapped.value = false; return; }
      stop = watchBesideWrapped(own.value, (next) => { wrapped.value = next; });
    };
    onMounted(() => watchWrap(beside()));
    watch(beside, watchWrap, { flush: "post" });
    onBeforeUnmount(() => stop?.());
    return () => h("div", {
      ...attrs,
      ref: own,
      class: ["zen-chart-block", attrs.class],
      ...chartBlockData({ kind: props.kind, legend: Boolean(props.legend), position: props.position, layout: props.layout, wrapped: wrapped.value, palette: props.palette }),
    }, [slots.default?.(), props.legend]);
  },
});

/** Average line (React: AverageLine): a dotted rule at the mean with an "Avg" tag; across the plot, or down it on
 *  horizontal bars. */
export const averageLine = (label: string, style: StyleValue, direction: "across" | "down" = "across") =>
  h("span", { class: "zen-chart__average", "data-direction": direction, style }, [h("span", { class: `zen-chart__average-tag ${typographyStyles["Label/Small/Medium"]}` }, label)]);

/**
 * The cartesian frame of the line, bar, stack, area, grouped and combo charts (React: PlotFrame): Y labels, the dashed
 * grid, the marks (the default slot), the average line, a sector per X value with its label and the active item's
 * Tooltip, and the summary. `hoverOnly`: leaving the plot (not by touch, and not while the keyboard is in it) or moving
 * focus out of it hands the active item back to the default.
 */
export const PlotFrame = defineComponent({
  name: "PlotFrame",
  props: {
    labels: { type: Array as PropType<string[]>, required: true },
    ticks: { type: Array as PropType<number[]>, required: true },
    top: { type: Number, required: true },
    format: { type: Function as PropType<(value: number) => string>, required: true },
    active: { type: Number as PropType<number | null>, default: null },
    setActive: { type: Function as PropType<(index: number | undefined) => void>, required: true },
    onKeydown: { type: Function as PropType<(event: KeyboardEvent) => void>, required: true },
    height: { type: Number, required: true },
    ariaLabel: { type: String, required: true },
    tooltip: { type: [String, Object, Array] as PropType<VNodeChild>, default: null },
    activeLine: { type: String as PropType<"accent" | "neutral">, required: true },
    className: { type: [String, Array, Object] as PropType<ClassValue> },
    summary: { type: String, required: true },
    kind: { type: String as PropType<"line" | "bar" | "stack">, required: true },
    animate: { type: Boolean, required: true },
    average: { type: Object as PropType<ChartAverage | undefined> },
    hoverOnly: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { slots }) {
    const id = useChartId();
    const sectors = ref<HTMLElement | null>(null);
    useFloatingTip(sectors, ".zen-chart__tooltip");
    const leave = (event: PointerEvent) => {
      if (event.pointerType !== "touch" && !(event.currentTarget as HTMLElement).matches(":focus-visible, :has(:focus-visible)")) props.setActive(undefined);
    };
    const blur = (event: FocusEvent) => {
      if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) props.setActive(undefined);
    };
    return () => {
      const frame = plotFrameModel({ labels: props.labels, ticks: props.ticks, top: props.top, format: props.format, height: props.height, active: props.active, activeLine: props.activeLine, average: props.average });
      const tooltip = props.tooltip;
      return h("div", { class: ["zen-chart", props.className], "data-kind": props.kind, "data-animate": props.animate ? undefined : "false", "data-dense": frame.dense ? "true" : undefined, style: frame.style }, [
        h("div", { class: "zen-chart__y", "aria-hidden": "true" }, frame.yTicks.map((tick) => h("span", { key: tick.tick, class: typographyStyles["Label/Small/Medium"], style: tick.style }, tick.text))),
        h("div", {
          class: "zen-chart__plot",
          role: "group",
          "aria-roledescription": "chart",
          "aria-label": props.ariaLabel,
          "aria-describedby": `${id}-summary`,
          tabindex: 0,
          onKeydown: props.onKeydown,
          onPointerleave: props.hoverOnly ? leave : undefined,
          onFocusout: props.hoverOnly ? blur : undefined,
        }, [
          h("div", { class: "zen-chart__grid", "aria-hidden": "true" }, frame.grid.map((tick) => h("span", { key: tick.tick, "data-base": tick.base ? "true" : undefined, style: tick.style }))),
          h("div", { class: "zen-chart__visual", "aria-hidden": "true" }, [slots.default?.(), frame.average ? averageLine(frame.average.label, frame.average.style) : null]),
          h("div", { class: "zen-chart__sectors", ref: sectors }, frame.sectors.map((sector) => h("button", {
            key: sector.key,
            type: "button",
            tabindex: -1,
            class: "zen-chart__sector",
            "data-active": sector.active,
            onPointerenter: () => props.setActive(sector.index),
            onFocus: () => props.setActive(sector.index),
            onClick: () => props.setActive(sector.index),
            "aria-hidden": "true",
          }, [
            h("span", { class: `zen-chart__x ${typographyStyles["Label/Small/Medium"]}` }, sector.label),
            sector.index === props.active && tooltip ? h("span", { class: "zen-chart__tooltip" }, [h(TooltipSurface, { color: "default", size: "medium" }, () => [tooltip])]) : null,
          ]))),
          chartSummary(`${id}-summary`, props.summary),
        ]),
      ]);
    };
  },
});
