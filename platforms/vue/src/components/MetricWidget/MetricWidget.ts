import { defineComponent, h, inject, provide, useId, type InjectionKey, type PropType, type SlotsType, type VNode, type VNodeArrayChildren, type VNodeChild } from "vue";
import {
  categoryBarModel,
  finiteValues,
  formatOf,
  metricCaptionLabelClass,
  metricCardColumnValueClass,
  metricCardHeroValueClass,
  metricCardModel,
  metricCardTitleClass,
  metricCategoryAmountClass,
  metricCategoryNameClass,
  metricCategoryShareClass,
  metricDockSize,
  metricGoalModel,
  metricModel,
  metricSeriesName,
  metricTileModel,
  metricTitleClass,
  metricTrendModel,
  metricTrendSubLabelClass,
  metricTrendText,
  sparkBarsModel,
  sparklineModel,
  type CardColor,
  type CardSpacing,
  type CardSurface,
  type CardTheme,
  type ChartFormat,
  type DockIconBackground,
  type DockIconTheme,
  type IconName,
  type LayoutSpan,
  type MetricCardType,
  type MetricCategory,
  type MetricSize,
  type MetricTrendContent,
  type MetricTrendDirection,
  type Responsive,
} from "@zen-ds/core";
import "../../_shared/core-icons";
import { dataAttrs } from "../../_shared/attrs";
import { useCardContent } from "../../_shared/card-content";
import { useZenLabels } from "../../_shared/context";
import { iconPart } from "../../_shared/icon";
import { hasContent, slotContent, slotText } from "../../_shared/slots";
import { Badge } from "../Badge/Badge";
import { Card, type CardSubAction } from "../Card/Card";
import { DockIcon } from "../DockIcon/DockIcon";
import { Icon } from "../Icon/Icon";
import { ProgressBar } from "../Progress/Progress";
import { Tooltip } from "../Tooltip/Tooltip";

export { metricCardTypes, metricSizes, type MetricCardType, type MetricCategory, type MetricSize, type MetricTrendContent, type MetricTrendDirection } from "@zen-ds/core";

/** Text or a vnode: what a trend's label and Sub-Label hold. */
type MetricText = string | number | VNode;

/** A Metric's trend: the change in the badge ("9%") and what it is measured against beside it ("vs. August"). */
export interface MetricTrendValue {
  direction: MetricTrendDirection;
  label: MetricText;
  subLabel?: MetricText;
}

/** A slot's content, else the prop's value: React's `ReactNode` props are both in Vue. */
const contentOf = (slot: (() => VNodeChild) | undefined, value: VNodeChild): VNodeChild => slotContent(slot) ?? value;
const shown = (value: VNodeChild) => value !== undefined && value !== null && value !== false && hasContent(value);

/*
 * A MetricCard Type=Hero overrides its Metric's trend Badge to On-Color Solid (React: the `Metric/Trend/Badge` layer of
 * its nested overrides). The look reaches that one Badge only: the card provides it around its Metric, the Metric hands
 * it to its own trend and hides it from its slots, and the trend hides it from its own.
 */
type TrendBadgeLook = { theme: "on-color"; background: "solid" };
const trendBadgeKey: InjectionKey<() => TrendBadgeLook | null> = Symbol("zen-metric-trend-badge");
const TrendBadgeScope = defineComponent({
  name: "MetricTrendBadgeScope",
  props: { look: { type: Object as PropType<TrendBadgeLook | null>, default: null } },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { slots }) {
    provide(trendBadgeKey, () => props.look);
    return () => slots.default?.();
  },
});
/** The look handed down to this part, read at render time; its own descendants see none. */
function useTrendBadgeLook() {
  const look = inject(trendBadgeKey, () => null);
  provide(trendBadgeKey, () => null);
  return look;
}

/**
 * Figma .Primitives/Metrics/Metric-Trend (595:55134), React: MetricTrend. A Small Badge holding the change, then the
 * Sub-Label; inside a Solid card it follows the card unless `content` is set. Without a `sub-label`, a text label that
 * starts with a figure is split ("+9% vs. August" → 9% · vs. August).
 */
export const MetricTrend = defineComponent({
  name: "MetricTrend",
  inheritAttrs: false,
  props: {
    trend: { type: String as PropType<MetricTrendDirection>, default: "normal" },
    /** Figma Content (Default · Inverse · On-Color). Default: the enclosing Solid card's family, else Default. */
    content: { type: String as PropType<MetricTrendContent> },
    /** What the change is measured against ("vs. last year"); the `subLabel` slot takes any content. */
    subLabel: { type: [String, Number] },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild; subLabel?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const labels = useZenLabels();
    const card = useCardContent();
    const badgeLook = useTrendBadgeLook();
    return () => {
      const look = metricTrendModel(props.trend, props.content, card());
      const badgeOverride = badgeLook();
      const children = slots.default?.();
      const text = slotText(children);
      const sub = contentOf(slots.subLabel, props.subLabel);
      const { figure, words, signed } = metricTrendText<VNodeChild>(props.trend, text ?? children, shown(sub) ? sub : undefined, text);
      // The arrow carries the sign the badge leaves out, so it is named then; a signed figure says it in its text.
      const arrow = look.icon ? h(Icon, signed ? { name: look.icon, decorative: true } : { name: look.icon, decorative: false, "aria-label": props.trend === "positive" ? labels.value.increase : labels.value.decrease }) : undefined;
      const data = dataAttrs(attrs);
      const badge = h(Badge, { ...(words ? {} : data), size: "small", theme: look.theme, background: look.background, leadingIcon: Boolean(look.icon), ...badgeOverride }, { default: () => [figure], ...(arrow ? { leading: () => arrow } : {}) });
      if (!words) return badge;
      return h("span", { ...data, class: "zen-metric-trend", "data-content": look.dataContent }, [badge, h("span", { class: metricTrendSubLabelClass }, [words])]);
    };
  },
});

/** A trend as MetricTrend draws it. */
const trendOf = (trend: MetricTrendValue) => h(MetricTrend, { trend: trend.direction, ...(typeof trend.subLabel === "object" ? {} : { subLabel: trend.subLabel }) }, {
  default: () => [trend.label],
  ...(typeof trend.subLabel === "object" ? { subLabel: () => [trend.subLabel as VNode] } : {}),
});

/**
 * Figma Primitives/Metric/Metric-Inline (React: Metric): Icon-Highlight (Dock-Icon + label over number, then the trend)
 * or Title-Highlight (title row, number and trend, Dock-Icon in the corner). `label`, `value`, `counter`, `icon-emoji` and
 * `hint` (Title-Highlight's info icon, its text in a Tooltip) take text or a slot of the same name; `action` and `custom`
 * are slots.
 */
export const Metric = defineComponent({
  name: "Metric",
  inheritAttrs: false,
  props: {
    /** Figma Metric-Title. */
    label: { type: [String, Number] },
    /** Figma Metric-Number, already formatted ("$1,680.68"). */
    value: { type: [String, Number] },
    /** Figma Trend → Metric-Trend: `{ direction, label, subLabel }`. */
    trend: { type: Object as PropType<MetricTrendValue> },
    /** Figma Dock-Icon; false hides it. */
    icon: { type: [String, Boolean] as PropType<IconName | false>, default: "icon-home-02-solid" },
    iconTheme: { type: String as PropType<DockIconTheme>, default: "neutral" },
    iconBackground: { type: String as PropType<DockIconBackground>, default: "subtle" },
    /** Dock-Icon Theme=Emoji: an emoji instead of an icon. */
    iconEmoji: { type: String },
    size: { type: String as PropType<MetricSize>, default: "xl" },
    variant: { type: String as PropType<"icon-highlight" | "title-highlight">, default: "icon-highlight" },
    /** Dock-Icon size: Medium 40 or Large 48 (Title-Highlight). */
    iconSize: { type: String as PropType<"md" | "lg" | "medium" | "large"> },
    /** Figma Metric-Color: a dot before the label; a string is the series colour. */
    metricColor: { type: [Boolean, String], default: false },
    /** Icon-Highlight: Figma Counter, a Small Neutral Subtle Badge after the label. */
    counter: { type: [String, Number] },
    /** Title-Highlight: an icon before the title (by name; the `labelIcon` slot takes any content). */
    labelIcon: { type: String as PropType<IconName> },
    /**
     * Title-Highlight: Figma Hint — an info icon after the title (20px at XLarge–Medium, 12px after the Caption label at
     * Small/XSmall) that shows this text in a Tooltip on hover and focus; the `hint` slot takes any content.
     */
    hint: { type: [String, Number] },
  },
  slots: Object as SlotsType<{ label?: () => VNodeChild; value?: () => VNodeChild; iconEmoji?: () => VNodeChild; counter?: () => VNodeChild; labelIcon?: () => VNodeChild; action?: () => VNodeChild; custom?: () => VNodeChild; hint?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const badgeLook = useTrendBadgeLook();
    const labels = useZenLabels();
    return () => {
      const { size, stacked, titled, labelClass, valueClass } = metricModel(props.size);
      const label = contentOf(slots.label, props.label);
      const value = contentOf(slots.value, props.value);
      const emoji = contentOf(slots.iconEmoji, props.iconEmoji);
      const color = props.metricColor;
      const dot = color ? h("span", { class: "zen-metric__color", "aria-hidden": "true", style: typeof color === "string" ? { background: color } : undefined }) : null;
      const look = badgeLook();
      const trend = props.trend ? (look ? h(TrendBadgeScope, { look }, () => [trendOf(props.trend!)]) : trendOf(props.trend)) : null;
      const dock = (extra: Record<string, unknown>, dockSize: "large" | "medium") => (shown(emoji)
        ? h(DockIcon, { ...extra, theme: "emoji", background: props.iconBackground, size: dockSize }, { emoji: () => [emoji] })
        : props.icon ? h(DockIcon, { ...extra, icon: props.icon, theme: props.iconTheme, background: props.iconBackground, size: dockSize }) : null);
      const root = { ...dataAttrs(attrs), class: ["zen-metric", attrs.class], "data-size": size };
      if (props.variant === "title-highlight") {
        const dockSize = metricDockSize(props.iconSize, stacked);
        const mark = dock({ class: "zen-metric__icon" }, dockSize);
        const labelIcon = iconPart(slots.labelIcon, props.labelIcon, { size: "md" });
        const action = slotContent(slots.action);
        const custom = slotContent(slots.custom);
        // Figma Hint: 20px (Element-Size/Popular/Base) after the title at XLarge–Medium, 12px (…/XSmall) after the Caption
        // label below. A bare info glyph (no button container), as InputLabel's tooltip icon; the Tooltip names and explains it.
        const hintSlot = slotContent(slots.hint);
        const hint = hintSlot ?? props.hint;
        const hintName = hintSlot === undefined ? (typeof hint === "string" ? hint : undefined) : slotText(hintSlot);
        const hintMark = hint ? h(Tooltip, { size: "small" }, {
          content: () => [hint],
          default: () => [h("button", { type: "button", class: "zen-metric__hint", "aria-label": hintName ?? labels.value.moreInformation }, [h(Icon, { name: "icon-info-circle-line", size: titled ? "base" : "xs", decorative: true })])],
        }) : null;
        const body: VNodeArrayChildren = [
          h("div", { class: "zen-metric__contents" }, [
            titled ? h("div", { class: "zen-metric__header" }, [
              h("span", { class: "zen-metric__title-row" }, [
                h("span", { class: "zen-metric__title-label" }, [
                  labelIcon ? h("span", { class: "zen-metric__label-icon" }, [labelIcon]) : null,
                  h("span", { class: metricTitleClass }, [label]),
                ]),
                hintMark,
              ]),
              action,
            ]) : null,
            h("div", { class: "zen-metric__content" }, [
              titled ? null : h("span", { class: "zen-metric__label-row" }, [dot, h("span", { class: metricCaptionLabelClass }, [label]), hintMark]),
              h("span", { class: valueClass }, [value]),
              trend,
            ]),
          ]),
          mark,
        ];
        return h("div", { ...root, "data-variant": "title-highlight", "data-icon": mark ? dockSize : undefined, "data-custom": custom ? "true" : undefined },
          custom ? [h("div", { class: "zen-metric__body" }, body), h("div", { class: "zen-metric__custom" }, [custom])] : body);
      }
      const counter = contentOf(slots.counter, props.counter);
      return h("div", { ...root, "data-layout": stacked ? "stacked" : "inline" }, [
        dock({}, stacked ? "large" : "medium"),
        h("div", { class: "zen-metric__contents" }, [
          h("div", { class: "zen-metric__content" }, [
            h("span", { class: "zen-metric__label-row" }, [
              dot,
              h("span", { class: labelClass }, [label]),
              shown(counter) ? h(Badge, { class: "zen-metric__counter", size: "small", theme: "neutral", background: "subtle" }, () => [counter]) : null,
            ]),
            h("span", { class: valueClass }, [value]),
          ]),
          trend,
        ]),
      ]);
    };
  },
});

/* ───────────── MetricCard ───────────── */

/** Goal-Progress: how far the metric has come toward its goal (Figma Progress-Bar Theme=Accent, Layout=Stacked). */
export interface MetricGoal {
  /** The amount reached so far, in the goal's unit. The bar fills value / target. */
  value: number;
  /** The goal in the same unit. */
  target: number;
  /** The bar's label. Default "of {format(target)} goal". */
  label?: MetricText;
  /** The text at the end of the row. Default: the rounded share, past 100% too ("112%"). */
  valueLabel?: MetricText;
}

/** Comparison: one column (Figma Metric-Inline/Title-Highlight Size=Small, no Dock-Icon). */
export interface MetricComparisonItem {
  /** Stable key. */
  id: string;
  label: MetricText;
  /** Pre-formatted: "$105,700". */
  value: MetricText;
  trend?: MetricTrendValue;
}

const markProps = {
  values: { type: Array as PropType<readonly number[]>, default: () => [] },
  name: { type: String, default: "" },
  animate: { type: Boolean, default: true },
};

/**
 * Figma Metric-Card Sparkline (React: MetricMarks Sparkline): a 2px line over an area fading from the Solid token to the
 * Subtle one; `tone` accent (Type=Sparkline) or neutral (Type=Hero). Draws in left → right; reduced motion fades.
 */
const Sparkline = defineComponent({
  name: "MetricSparkline",
  props: { ...markProps, tone: { type: String as PropType<"accent" | "neutral">, default: "accent" } },
  setup(props) {
    const fadeId = `zen-metric-fade-${useId()}`;
    return () => {
      const spark = sparklineModel(props.values);
      return h("div", { class: "zen-metric-spark", "data-tone": props.tone, "data-animate": props.animate ? undefined : "false", role: "img", "aria-label": props.name }, spark.points ? [
        h("div", { class: "zen-metric-spark__marks", key: spark.key }, [
          h("svg", { class: "zen-metric-spark__svg", viewBox: spark.viewBox, preserveAspectRatio: "none", "aria-hidden": "true" }, [
            h("defs", [
              h("linearGradient", { id: fadeId, x1: "0", y1: "0", x2: "0", y2: "1" }, [
                h("stop", { offset: "0", class: "zen-metric-spark__fade-top" }),
                h("stop", { offset: "1", class: "zen-metric-spark__fade-bottom" }),
              ]),
            ]),
            h("path", { class: "zen-metric-spark__area", d: spark.area, fill: `url(#${fadeId})` }),
            h("path", { class: "zen-metric-spark__line", d: spark.line, "vector-effect": "non-scaling-stroke" }),
          ]),
        ]),
      ] : []);
    };
  },
});

/** Figma Metric-Card Spark-Bars (React: MetricMarks SparkBars): bars as shares of the largest value, the last current. */
const SparkBars = defineComponent({
  name: "MetricSparkBars",
  props: markProps,
  setup(props) {
    return () => {
      const { key, bars } = sparkBarsModel(props.values);
      return h("div", { class: "zen-metric-bars", "data-animate": props.animate ? undefined : "false", role: "img", "aria-label": props.name }, [
        h("div", { class: "zen-metric-bars__marks", key, "aria-hidden": "true" }, bars.map((bar, index) => h("span", { key: index, class: "zen-metric-bars__bar", "data-current": bar.current ? "true" : undefined, style: bar.style }))),
      ]);
    };
  },
});

/** Figma Metric-Card Category-Bar (React: MetricMarks CategoryBar): a bar of shares, then a row per category. */
const CategoryBar = defineComponent({
  name: "MetricCategoryBar",
  props: {
    categories: { type: Array as PropType<readonly MetricCategory[]> },
    format: { type: Function as PropType<(value: number) => string> },
    animate: { type: Boolean, default: true },
  },
  setup(props) {
    return () => {
      const bar = categoryBarModel(props.categories, props.format);
      return h("div", { class: "zen-metric-categories", "data-animate": props.animate ? undefined : "false" }, [
        h("div", { class: "zen-metric-categories__bar", key: bar.key, "aria-hidden": "true" }, bar.segments.map((segment) => h("span", { key: segment.id, class: "zen-metric-categories__segment", style: segment.style }))),
        h("ul", { class: "zen-metric-categories__rows" }, bar.rows.map((row) => h("li", { key: row.id, class: "zen-metric-categories__row" }, [
          h("span", { class: metricCategoryNameClass }, [h("span", { class: "zen-metric-categories__dot", style: { background: row.color }, "aria-hidden": "true" }), row.label]),
          h("span", { class: metricCategoryAmountClass }, [row.amount]),
          h("span", { class: metricCategoryShareClass }, [row.share]),
        ]))),
      ]);
    };
  },
});

/**
 * Figma Primitives/Metric/Metric-Tile (16104:4826), React: MetricWidget MetricTile. The title, number and trend over the
 * Dock-Icon; its content follows the card's fill (the Dock-Icon Inverse on Solid Neutral, On-Color on Accent and the hues).
 */
const MetricTile = defineComponent({
  name: "MetricTile",
  props: {
    label: { type: [String, Number] },
    value: { type: [String, Number] },
    trend: { type: Object as PropType<MetricTrendValue> },
    icon: { type: [String, Boolean] as PropType<IconName | false>, default: "icon-activity-line" },
    iconTheme: { type: String as PropType<DockIconTheme> },
    iconBackground: { type: String as PropType<DockIconBackground>, default: "solid" },
    iconEmoji: { type: String },
    size: { type: String as PropType<MetricSize> },
  },
  slots: Object as SlotsType<{ label?: () => VNodeChild; value?: () => VNodeChild; iconEmoji?: () => VNodeChild }>,
  setup(props, { slots }) {
    const card = useCardContent();
    return () => {
      const tile = metricTileModel(props.size, props.iconTheme, card());
      const emoji = contentOf(slots.iconEmoji, props.iconEmoji);
      const mark = shown(emoji)
        ? h(DockIcon, { theme: "emoji", background: props.iconBackground, size: tile.size }, { emoji: () => [emoji] })
        : props.icon ? h(DockIcon, { icon: props.icon, theme: tile.iconTheme, background: props.iconBackground, size: tile.size }) : null;
      return h("div", { class: "zen-metric-tile", "data-size": tile.size }, [
        h("div", { class: "zen-metric-tile__value" }, [
          h("span", { class: tile.labelClass }, [contentOf(slots.label, props.label)]),
          h("span", { class: tile.numberClass }, [contentOf(slots.value, props.value)]),
          // Figma Metric-Tile Size=Small hides the Sub-Label: the pill alone in sight (metric-widget.css).
          props.trend ? trendOf(props.trend) : null,
        ]),
        mark,
      ]);
    };
  },
});

type Slot = () => VNodeChild;
/** The named slots that are set, to pass on to a part. */
const passSlots = (slots: Record<string, Slot | undefined>, names: readonly string[]): Record<string, Slot> =>
  Object.fromEntries(names.flatMap((name) => (slots[name] ? [[name, slots[name]]] : [])));
const metricSlotNames = ["label", "value", "iconEmoji", "counter", "labelIcon", "action", "custom", "hint"] as const;
/** A label or value: text as the prop, a vnode as the slot of the same name. */
const textPart = (name: string, value: MetricText | undefined) => (typeof value === "object" ? { slots: { [name]: () => [value] } } : { props: { [name]: value } });

/**
 * Figma Metric-Card (6643:64008), React: MetricCard. A Card (Shadow, Spacing Medium) around a Metric, with a ⋮ Sub-Action.
 * `type` picks what it draws: `kpi` (default) a Title-Highlight Metric, Large (`variant` picks Icon-Highlight); `sparkline`,
 * `spark-bars` and `hero` marks from `series`; `goal-progress` a stacked ProgressBar from `goal`; `comparison` the label
 * as a heading over the `comparison` columns; `category-bar` a bar of shares from `categories`; `tile` a phone stat tile.
 * The Metric's props and slots pass on (`label`, `value`, `counter`, `icon-emoji`, `hint` take text or a slot; `labelIcon` a name
 * or a slot; `action`, `custom` and `footer` are slots); `class` goes to the card, `data-*` to the Metric.
 */
export const MetricCard = defineComponent({
  name: "MetricCard",
  inheritAttrs: false,
  props: {
    /** Figma Metric-Card Type. */
    type: { type: String as PropType<MetricCardType>, default: "kpi" },
    /** A KPI card's Metric-Inline type; the typed cards are always Title-Highlight. */
    variant: { type: String as PropType<"icon-highlight" | "title-highlight">, default: "title-highlight" },
    /** Figma Metric-Title (the comparison's heading). */
    label: { type: [String, Number] },
    /** Figma Metric-Number, already formatted ("$1,680.68"). */
    value: { type: [String, Number] },
    /** Figma Trend → Metric-Trend: `{ direction, label, subLabel }`. */
    trend: { type: Object as PropType<MetricTrendValue> },
    /** Figma Dock-Icon; false hides it. A typed card draws none unless it is set. */
    icon: { type: [String, Boolean] as PropType<IconName | false>, default: undefined },
    iconTheme: { type: String as PropType<DockIconTheme> },
    iconBackground: { type: String as PropType<DockIconBackground> },
    /** Dock-Icon Theme=Emoji: an emoji instead of an icon. */
    iconEmoji: { type: String },
    /** The Metric's size (a KPI Large in Title-Highlight, XLarge in Icon-Highlight; a tile Medium or Small). */
    size: { type: String as PropType<MetricSize> },
    iconSize: { type: String as PropType<"md" | "lg" | "medium" | "large"> },
    /** Figma Metric-Color: a dot before the label; a string is the series colour. */
    metricColor: { type: [Boolean, String], default: undefined },
    /** Icon-Highlight: Figma Counter, a Small Neutral Subtle Badge after the label. */
    counter: { type: [String, Number] },
    /** Title-Highlight: an icon before the title (by name; the `labelIcon` slot takes any content). */
    labelIcon: { type: String as PropType<IconName> },
    /** Card theme (Type=Hero: pale, color brand by default). */
    theme: { type: String as PropType<CardTheme> },
    /** Card Color, for theme pale, subtle or solid. */
    color: { type: String as PropType<CardColor> },
    /** Card Surface, to suit the page's Canvas. */
    surface: { type: String as PropType<CardSurface> },
    /** Card Sub-Action from its config; the `subAction` slot takes any content. */
    subAction: { type: Object as PropType<CardSubAction> },
    /** Card Spacing (`type="tile"` defaults to Small). */
    spacing: { type: String as PropType<CardSpacing> },
    /** sparkline · spark-bars · hero: the values in order, oldest first. */
    series: { type: Array as PropType<readonly number[]> },
    /** sparkline · spark-bars · hero: the marks' accessible name. */
    seriesLabel: { type: String },
    /** goal-progress: the amount reached and the goal. */
    goal: { type: Object as PropType<MetricGoal> },
    /** comparison: two to four columns side by side. */
    comparison: { type: Array as PropType<readonly MetricComparisonItem[]> },
    /** category-bar: the parts of the card's `value`, largest first. */
    categories: { type: Array as PropType<readonly MetricCategory[]> },
    /** How a number of `series`, `goal` and `categories` reads: a function, or `compact` · `currency` · `percent`. */
    format: { type: [Function, String] as PropType<ChartFormat> },
    /** The currency of `format="currency"` (ISO 4217); set alone it implies it. */
    currency: { type: String },
    /** comparison: heading level of the title (default 3). */
    headingLevel: { type: Number as PropType<2 | 3 | 4>, default: 3 },
    /** Draw the marks in on mount and when their data changes. */
    animate: { type: Boolean, default: true },
    /** Columns this card takes in its parent Grid, per breakpoint too. */
    span: { type: [Number, String, Object] as PropType<Responsive<LayoutSpan>> },
    /** Rows this card takes in its parent Grid, per breakpoint too. */
    rowSpan: { type: [Number, Object] as PropType<Responsive<number>> },
    /** Title-Highlight: Figma Hint, an info icon after the title that shows this text in a Tooltip; the `hint` slot takes any content. */
    hint: { type: [String, Number] },
  },
  slots: Object as SlotsType<{ label?: Slot; value?: Slot; iconEmoji?: Slot; counter?: Slot; labelIcon?: Slot; action?: Slot; custom?: Slot; footer?: Slot; subAction?: Slot; hint?: Slot }>,
  setup(props, { attrs, slots }) {
    const labels = useZenLabels();
    return () => {
      const type = props.type;
      const model = metricCardModel({ type, theme: props.theme, color: props.color, spacing: props.spacing, variant: props.variant, size: props.size });
      const format = formatOf(props.format, props.currency);
      const named = slots as Record<string, Slot | undefined>;
      const footer = slotContent(slots.footer);
      const foot = footer ? h("div", { class: "zen-metric-card__footer" }, [footer]) : null;
      const card = (content: VNodeChild) => h(Card, {
        span: props.span, rowSpan: props.rowSpan, theme: model.theme, color: model.color, surface: props.surface, subAction: props.subAction, spacing: model.spacing,
        class: ["zen-metric-card", attrs.class], "data-type": model.dataType,
      }, { default: () => [content], ...passSlots(named, ["subAction"]) });
      // The Metric's props as MetricCard passes them on (React: `...metric`): its data-* go to the Metric.
      const metric = { ...dataAttrs(attrs), label: props.label, value: props.value, trend: props.trend, icon: props.icon, iconTheme: props.iconTheme, iconBackground: props.iconBackground, iconEmoji: props.iconEmoji, iconSize: props.iconSize, metricColor: props.metricColor, counter: props.counter, labelIcon: props.labelIcon, hint: props.hint };
      const metricSlots = passSlots(named, metricSlotNames);
      if (type === "kpi") {
        const kpi = h(Metric, { ...metric, variant: props.variant, size: model.kpiSize }, metricSlots);
        return card(foot ? h("div", { class: "zen-metric-card__body" }, [kpi, foot]) : kpi);
      }
      if (type === "tile") {
        return card(h(MetricTile, { label: props.label, value: props.value, trend: props.trend, icon: props.icon, iconTheme: props.iconTheme, iconBackground: props.iconBackground, iconEmoji: props.iconEmoji, size: props.size }, passSlots(named, ["label", "value", "iconEmoji"])));
      }
      if (type === "comparison") {
        // The title heads the columns under it: a heading (the outline), Body/Extra/Medium (the look).
        return card(h("div", { class: "zen-metric-card__body" }, [
          h(`h${props.headingLevel}`, { class: metricCardTitleClass }, [contentOf(slots.label, props.label)]),
          h("div", { class: "zen-metric-card__columns" }, (props.comparison ?? []).map((item) => h("div", { key: item.id, class: "zen-metric-card__column" }, [
            h(Metric, { variant: "title-highlight", size: "sm", icon: false, trend: item.trend }, { label: () => [item.label], value: () => [h("span", { class: metricCardColumnValueClass }, [item.value])] }),
          ]))),
          foot,
        ]));
      }
      const values = finiteValues(props.series);
      const name = metricSeriesName(labels.value, values, format, props.seriesLabel);
      const goal = props.goal;
      let body: VNodeChild = null;
      if (type === "sparkline" || model.hero) body = h(Sparkline, { values, tone: model.hero ? "neutral" : "accent", name, animate: props.animate });
      else if (type === "spark-bars") body = h(SparkBars, { values, name, animate: props.animate });
      else if (type === "category-bar") body = h(CategoryBar, { categories: props.categories, format, animate: props.animate });
      else if (goal) {
        const target = metricGoalModel(goal, format, labels.value);
        const label = textPart("label", target.label);
        const valueLabel = textPart("valueLabel", target.valueLabel);
        body = h(ProgressBar, { layout: "stacked", theme: "accent", value: target.percent, ...label.props, ...valueLabel.props }, { ...label.slots, ...valueLabel.slots });
      }
      // Figma Metric-Card Type=Hero draws its number in Display/1; a size set on the card keeps its own step.
      const value = contentOf(slots.value, props.value);
      const typed = h(Metric, { ...metric, icon: props.icon === undefined ? false : props.icon, size: props.size ?? model.typedSize, variant: "title-highlight" }, {
        ...metricSlots,
        ...(model.hero && props.size === undefined ? { value: () => [h("span", { class: metricCardHeroValueClass }, [value])] } : {}),
      });
      return card(h("div", { class: "zen-metric-card__body" }, [model.heroBadge ? h(TrendBadgeScope, { look: model.heroBadge }, () => [typed]) : typed, body, foot]));
    };
  },
});
