import { defineComponent, h, onBeforeUnmount, onMounted, onUpdated, provide, ref, type PropType, type SlotsType, type VNodeChild } from "vue";
import {
  formatOf, growCards, lineChartModel, stackBarChartModel, typographyStyles,
  type CardColor, type CardSpacing, type CardSurface, type CardTheme, type ChartCompare, type ChartDatum, type ChartFill, type ChartFormat, type ChartPaletteName, type ChartPoint, type ChartSeries,
  type EmptyStateHeadingLevel, type IconName, type LayoutSpan, type Responsive,
} from "@zen-ds/core";
import "../../_shared/core-icons";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { iconPart } from "../../_shared/icon";
import { slotContent } from "../../_shared/slots";
import { IconButton } from "../Button/Button";
import { Card } from "../Card/Card";
import { emptyStateCardKey } from "../EmptyState/context";
import { Icon } from "../Icon/Icon";
import { Segmented, type SegmentedOption } from "../Segmented/Segmented";
import { Tooltip } from "../Tooltip/Tooltip";
import { ChartBlock, PlotFrame, chartFade, chartLegend, chartTip, useChartId, useChartSelection } from "./chartCore";

export {
  chartPalette, chartRingSizes,
  type ChartBullet, type ChartComboDatum, type ChartCompare, type ChartDatum, type ChartFill, type ChartFormat, type ChartFormatPreset, type ChartLegendPosition, type ChartPaletteName, type ChartPoint, type ChartRingSize, type ChartSeries, type ChartSlice, type ChartStack,
} from "@zen-ds/core";
export { BarChart } from "./BarChart";
export { BarList } from "./BarList";
export { BulletChart } from "./BulletChart";
export { DonutChart } from "./DonutChart";
export { RadialChart } from "./RadialChart";
export { HeatmapChart } from "./HeatmapChart";
export { GaugeChart } from "./GaugeChart";
export { FunnelChart } from "./FunnelChart";
export { AreaChart } from "./AreaChart";
export { GroupedBarChart } from "./GroupedBarChart";
export { ComboChart } from "./ComboChart";

/** A chart's `format`: a function, or a preset ("compact", "currency", "percent"). */
const formatProp = { type: [Function, String] as PropType<ChartFormat> };

/**
 * Figma Chart/Line-Chart (6643:63324), React: LineChart. An Accent/Solid line over its fading area on the dashed grid; each
 * X value is a sector (hover or ←/→, Home/End pick one: its rule, dot and Tooltip). `compare` adds a dashed comparison
 * line and a legend (Figma Chart/Multi-Line-Chart). `aria-label` names the chart; `data-*` reach the root, `class` the
 * chart.
 */
export const LineChart = defineComponent({
  name: "LineChart",
  inheritAttrs: false,
  props: {
    /** One point per period (`{ label, value }`). Keep 4–12 periods. */
    data: { type: Array as PropType<ChartPoint[]>, required: true },
    /** What the line measures, in the legend and the summary once there is a `compare`. Default: the aria-label. */
    label: { type: String },
    /** A comparison over the same periods, drawn dashed, with a legend. */
    compare: { type: Object as PropType<ChartCompare> },
    format: formatProp,
    /** The currency of `format="currency"` (ISO 4217; set alone it implies the preset). */
    currency: { type: String },
    /** Height of the plot in px, lanes included. */
    height: { type: Number, default: 280 },
    /** The point active at first and whenever the pointer leaves. Default: none. */
    initialIndex: { type: Number },
    curve: { type: String as PropType<"smooth" | "linear">, default: "smooth" },
    fill: { type: String as PropType<ChartFill>, default: "area" },
    showLegend: { type: Boolean, default: true },
    legendPosition: { type: String as PropType<"top" | "bottom">, default: "bottom" },
    animate: { type: Boolean, default: true },
    showAverage: { type: Boolean, default: false },
  },
  setup(props, { attrs }) {
    const labels = useZenLabels();
    const selection = useChartSelection(() => props.data.length, () => props.initialIndex ?? null);
    const fadeId = `zen-chart-fade-${useChartId()}`;
    return () => {
      const format = formatOf(props.format, props.currency);
      const active = selection.active();
      const ariaLabel = attrs["aria-label"] as string;
      const line = lineChartModel({ data: props.data, label: props.label, compare: props.compare, format, ariaLabel, curve: props.curve, showLegend: props.showLegend, showAverage: props.showAverage }, active, labels.value);
      // Start-aligned, as Figma Chart/Multi-Line-Chart's Legend.
      const legend = line.legend ? chartLegend(line.legend, { align: "start" }) : undefined;
      return h(ChartBlock, { ...dataAttrs(attrs), kind: "line", legend, position: props.legendPosition }, () => [
        h(PlotFrame, {
          labels: line.labels, ticks: line.ticks, top: line.top, format, active, setActive: selection.setActive, onKeydown: selection.onKeydown, height: props.height, ariaLabel,
          activeLine: "accent", className: attrs.class, kind: "line", animate: props.animate, hoverOnly: true, tooltip: chartTip(line.tooltip), summary: line.summary, average: line.average,
        }, () => [
          h("div", { class: "zen-chart__marks", key: line.signature }, [
            h("svg", { class: "zen-chart__svg", viewBox: "0 0 100 100", preserveAspectRatio: "none" }, [
              // Figma Trend › Chart-Visual › Base: a vertical fade over the area's bounds, Accent/Solid → Accent/Subtle.
              props.fill === "none" ? null : [h("defs", [chartFade(fadeId, line.fade)]), h("path", { class: "zen-chart__area", d: line.area, fill: `url(#${fadeId})` })],
              line.comparePath !== undefined ? h("path", { d: line.comparePath, class: "zen-chart__line", "data-compare": "true", "vector-effect": "non-scaling-stroke" }) : null,
              h("path", { d: line.path, class: "zen-chart__line", "vector-effect": "non-scaling-stroke" }),
            ]),
            // The active dots sit in the wiped layer, so each appears as the line reaches it.
            line.compareDot ? h("span", { class: "zen-chart__dot", "data-compare": "true", style: line.compareDot }) : null,
            line.dot ? h("span", { class: "zen-chart__dot", style: line.dot }) : null,
          ]),
        ]),
      ]);
    };
  },
});

/**
 * Figma Chart/Stack-Bar-Chart (6643:73471), React: StackBarChart. A column per period, its segments in series order from
 * the bottom, a legend, and the active column's total in a Tooltip (hover or ←/→).
 */
export const StackBarChart = defineComponent({
  name: "StackBarChart",
  inheritAttrs: false,
  props: {
    /** One column per period, a value per series id. */
    data: { type: Array as PropType<ChartDatum[]>, required: true },
    /** The stacked series, bottom first. */
    series: { type: Array as PropType<ChartSeries[]>, required: true },
    format: formatProp,
    currency: { type: String },
    height: { type: Number, default: 236 },
    initialIndex: { type: Number },
    showLegend: { type: Boolean, default: true },
    legendPosition: { type: String as PropType<"top" | "bottom">, default: "bottom" },
    animate: { type: Boolean, default: true },
    showAverage: { type: Boolean, default: false },
    palette: { type: String as PropType<ChartPaletteName>, default: "primary" },
  },
  setup(props, { attrs }) {
    const labels = useZenLabels();
    const selection = useChartSelection(() => props.data.length, () => props.initialIndex ?? null);
    return () => {
      const format = formatOf(props.format, props.currency);
      const active = selection.active();
      const stack = stackBarChartModel({ data: props.data, series: props.series, format, showLegend: props.showLegend, showAverage: props.showAverage, palette: props.palette }, active, labels.value);
      const legend = stack.legend ? chartLegend(stack.legend) : undefined;
      return h(ChartBlock, { ...dataAttrs(attrs), kind: "stack", legend, position: props.legendPosition, class: "zen-chart-stack", palette: props.palette }, () => [
        h(PlotFrame, {
          labels: stack.labels, ticks: stack.ticks, top: stack.top, format, active, setActive: selection.setActive, onKeydown: selection.onKeydown, height: props.height, ariaLabel: attrs["aria-label"] as string,
          activeLine: "neutral", className: attrs.class, kind: "stack", animate: props.animate, hoverOnly: true, tooltip: chartTip(stack.tooltip), summary: stack.summary, average: stack.average,
        }, () => [
          h("div", { class: "zen-chart__bars", key: stack.signature }, stack.columns.map((column) =>
            h("span", { key: column.key, class: "zen-chart__column", "data-active": column.active ? "true" : undefined }, [
              h("span", { class: "zen-chart__stack", style: column.style }, column.segments.map((segment) => h("span", { key: segment.id, class: "zen-chart__segment", style: segment.style }))),
            ]))),
        ]),
      ]);
    };
  },
});

/** The level of the card title, for an Empty State among the card's content only (React: EmptyStateCardContext). */
const EmptyStateCardScope = defineComponent({
  name: "EmptyStateCardScope",
  props: { level: { type: Number as PropType<EmptyStateHeadingLevel>, required: true } },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { slots }) {
    provide(emptyStateCardKey, () => props.level);
    return () => slots.default?.();
  },
});

/** Text or a slot's content: what a ReactNode prop is in Vue. */
const textOrSlot = (slot: (() => VNodeChild) | undefined, value: string | number | undefined): VNodeChild => slotContent(slot) ?? value;

/**
 * Figma Chart/Chart-Card (6643:63528), React: ChartCard. A Card (Default theme, Medium spacing) holding the header (title,
 * Hint, open chevron), the Segmented range switch, the metric label over the headline value, and the chart (the default
 * slot). `title`, `icon`, `hint`, `metric-label` and `value` take text (an icon name) or a slot of the same name;
 * `@open` (a listener prop) shows the chevron; `@range-change` / `v-model:range` follow the switch. A card stretched by
 * its grid row hands the free height to its chart (`--zen-chart-grow`, measured as React does). Only `data-*` reach the
 * Card; `class` joins its own.
 */
export const ChartCard = defineComponent({
  name: "ChartCard",
  inheritAttrs: false,
  props: {
    /** The card's columns in its Grid (a hero chart over 8 of 12). */
    span: { type: [Number, String, Object] as PropType<Responsive<LayoutSpan>> },
    /** The card's rows in its Grid. */
    rowSpan: { type: [Number, Object] as PropType<Responsive<number>> },
    /** Figma Header Label (Body/Extra/Medium); the `title` slot takes any content. */
    title: { type: [String, Number] },
    /** Heading level of the title (default 3); an Empty State in the content takes the next one. */
    headingLevel: { type: Number as PropType<2 | 3 | 4>, default: 3 },
    /** Icon before the title, by name; the `icon` slot takes any content. Off by default in Figma. */
    icon: { type: String as PropType<IconName> },
    /** Figma Hint: an info icon whose Tooltip shows this text; the `hint` slot takes any content. */
    hint: { type: [String, Number] },
    /** Figma Metric Label, over the value; the `metricLabel` slot takes any content. */
    metricLabel: { type: [String, Number] },
    /** The headline figure (Display/4); the `value` slot takes any content. */
    value: { type: [String, Number] },
    /** Figma Header trailing chevron: shown when set (`@open`). */
    onOpen: { type: Function as PropType<() => void> },
    /** Accessible name of the open button. Default: the locale's "Open report". */
    openLabel: { type: String },
    /** Figma Segmented (Secondary) range switch. */
    ranges: { type: Array as PropType<SegmentedOption[]> },
    /** The selected range (controlled, `v-model:range`); unset, the switch keeps its own. */
    range: { type: String, default: undefined },
    /** The switch fills the card (default) or hugs its items (`false`). */
    rangesFullWidth: { type: Boolean, default: true },
    theme: { type: String as PropType<CardTheme>, default: "default" },
    color: { type: String as PropType<CardColor> },
    surface: { type: String as PropType<CardSurface> },
    spacing: { type: String as PropType<CardSpacing>, default: "medium" },
  },
  emits: {
    /** The range picked in the switch. */
    rangeChange: (id: string) => typeof id === "string",
    "update:range": (id: string) => typeof id === "string",
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild; title?: () => VNodeChild; icon?: () => VNodeChild; hint?: () => VNodeChild; metricLabel?: () => VNodeChild; value?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const labels = useZenLabels();
    const body = ref<HTMLElement | null>(null);
    // A Chart Card stretched by its grid row: the free height under the content goes to the chart (measure.ts growCards).
    let watched: HTMLElement | null = null;
    onMounted(() => {
      if (!body.value || typeof ResizeObserver === "undefined") return;
      watched = body.value;
      growCards.add(watched);
    });
    // Every render: watch the children there are now (a range switch, a metric or an EmptyState may come and go).
    onUpdated(() => { if (body.value) growCards.sync(body.value); });
    onBeforeUnmount(() => { if (watched) growCards.remove(watched); watched = null; });
    const pickRange = (id: string) => {
      emit("rangeChange", id);
      emit("update:range", id);
    };
    return () => {
      const t = labels.value;
      const icon = slots.icon ? slotContent(slots.icon) : props.icon;
      const hint = textOrSlot(slots.hint, props.hint);
      const metricLabel = textOrSlot(slots.metricLabel, props.metricLabel);
      const value = textOrSlot(slots.value, props.value);
      const hasValue = value !== undefined && value !== null && (value as unknown) !== false;
      return h(Card, {
        ...dataAttrs(attrs),
        span: props.span,
        rowSpan: props.rowSpan,
        theme: props.theme,
        color: props.color,
        spacing: props.spacing,
        surface: props.surface,
        class: ["zen-chart-card", attrs.class],
      }, () => [
        h("div", { ref: body, class: "zen-chart-card__body" }, [
          h("div", { class: "zen-chart-card__header" }, [
            h("div", { class: "zen-chart-card__titlebar" }, [
              icon ? h("span", { class: "zen-chart-card__icon", "aria-hidden": "true" }, [iconPart(slots.icon, props.icon, { size: 20 })]) : null,
              h(`h${props.headingLevel}`, { class: `zen-chart-card__title ${typographyStyles["Body/Extra/Medium"]}` }, [textOrSlot(slots.title, props.title)]),
              // zen-allow-raw-icon-button: Figma Hint is a bare info glyph (no button container), as MetricWidget's Hint; the Tooltip explains it.
              hint ? h(Tooltip, { size: "small", ...(slots.hint ? {} : { content: props.hint }) }, {
                default: () => [h("button", { type: "button", class: "zen-chart-card__hint", "aria-label": t.moreInformation }, [h(Icon, { name: "icon-info-circle-line", size: "base", decorative: true })])],
                ...(slots.hint ? { content: () => [hint] } : {}),
              }) : null,
              props.onOpen ? h(IconButton, { appearance: "main", level: "tertiary", size: "2xs", "aria-label": props.openLabel ?? t.openReport, onClick: props.onOpen }, { icon: () => [h(Icon, { name: "icon-chevron-right-line-small" })] }) : null,
            ]),
          ]),
          props.ranges?.length ? h(Segmented, { options: props.ranges, value: props.range, fullWidth: props.rangesFullWidth, "aria-label": t.range, onValueChange: pickRange }) : null,
          // Figma Metric (Chart/Line-Chart, 2026-10-21): the Metric Label over the value, always under the Segmented.
          metricLabel || hasValue ? h("div", { class: "zen-chart-card__metric" }, [
            metricLabel ? h("p", { class: `zen-chart-card__metric-label ${typographyStyles["Body/Small/Regular"]}` }, [metricLabel]) : null,
            hasValue ? h("p", { class: `zen-chart-card__value ${typographyStyles["Display/4"]}` }, [value]) : null,
          ]) : null,
          h(EmptyStateCardScope, { level: props.headingLevel }, slots.default ? { default: slots.default } : undefined),
        ]),
      ]);
    };
  },
});
