import { defineComponent, h, type PropType, type SlotsType, type VNodeChild } from "vue";
import { tableTrendLook, typographyStyles, type TableTrendDirection } from "@zen-ds/core";
import { dataAttrs } from "../../_shared/attrs";
import { slotContent } from "../../_shared/slots";
import { Badge } from "../Badge/Badge";
import { Icon } from "../Icon/Icon";

/*
 * The Table's cell primitives (React: TableText, TableMedia, TableTrend, TableBadges, TableTags, TableActions in
 * Table.tsx). Each takes only `data-*` attributes on its root, as React's do.
 */

/** A caption given as text or as the `caption` slot; React draws it when it is truthy. */
const captionOf = (slot: (() => VNodeChild) | undefined, prop: string | number | undefined) => slotContent(slot) ?? (prop || undefined);

/** Figma Primitives/Table/Cell/Text-Cell (1603:3247): Label (Body/Base Regular or Bold, Strongest) + optional Subtext
 * (Caption/Regular 11/16, Light), gap 3XSmall — the same Subtext every Avatar/Photo/Icon/Dock cell renders. The default
 * slot is the label; `caption` takes text or a slot. */
export const TableText = defineComponent({
  name: "TableText",
  inheritAttrs: false,
  props: {
    /** Optional Subtext under the label (text, or the `caption` slot). */
    caption: { type: [String, Number] },
    /** Render the label in Body/Base/Bold. */
    bold: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild; caption?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    return () => {
      const caption = captionOf(slots.caption, props.caption);
      return h("span", { ...dataAttrs(attrs), class: "zen-table-text" }, [
        h("span", { class: `zen-table-text__label ${typographyStyles[props.bold ? "Body/Base/Bold" : "Body/Base/Regular"]}` }, [slots.default?.()]),
        caption ? h("span", { class: `zen-table-text__caption ${typographyStyles["Caption/Regular"]}` }, [caption]) : null,
      ]);
    };
  },
});

/** Figma Avatar-Cell / Photo-Cell / Basic-Icon-Cell / Dock-Icon-Cell: the `media` slot (Avatar, photo, Icon or DockIcon) +
 * Text-Cell (gap Small). The visual follows the Subtext: XSmall 24px (Icon base 20px) without a caption, Small 32px
 * (Icon lg 28px) with one. `bold` (Figma Bold, default No): the label in Body/Base/Bold. */
export const TableMedia = defineComponent({
  name: "TableMedia",
  inheritAttrs: false,
  props: {
    /** Optional Subtext under the label (text, or the `caption` slot). */
    caption: { type: [String, Number] },
    /** Render the label in Body/Base/Bold. */
    bold: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild; media?: () => VNodeChild; caption?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    return () => {
      const caption = captionOf(slots.caption, props.caption);
      return h("span", { ...dataAttrs(attrs), class: "zen-table-media" }, [
        h("span", { class: "zen-table-media__visual" }, [slots.media?.()]),
        h(TableText, { bold: props.bold }, { default: () => slots.default?.(), ...(caption ? { caption: () => caption } : {}) }),
      ]);
    };
  },
});

/** The Badge of a Trend-Cell (TableTrend, and a column's `content: "trend"`, where it is the cell's own layer). */
export function trendBadge(trend: TableTrendDirection, children: () => VNodeChild, data: Record<string, unknown> = {}) {
  const { theme, icon } = tableTrendLook(trend);
  return h(Badge, { ...data, size: "medium", theme, background: "subtle" }, { leading: () => h(Icon, { name: icon, decorative: true }), default: children });
}

/** Figma Trend-Cell (1603:14279): a Medium Subtle Badge — Up green with icon-trend-up-01-line, Down red with
 * icon-trend-down-01-line, Neutral grey with icon-minus-line. The default slot is the Badge text. */
export const TableTrend = defineComponent({
  name: "TableTrend",
  inheritAttrs: false,
  props: {
    /** Direction: up (green), down (red) or neutral (grey). */
    trend: { type: String as PropType<TableTrendDirection>, required: true },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    return () => trendBadge(props.trend, () => slots.default?.(), dataAttrs(attrs));
  },
});

/** An Items slot (Badge-Cell, Tag-Cell) or the Actions-Cell's row of icon buttons. */
const itemsCell = (name: string, className: string) => defineComponent({
  name,
  inheritAttrs: false,
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(_props, { attrs, slots }) {
    return () => h("span", { ...dataAttrs(attrs), class: className }, [slots.default?.()]);
  },
});

/** Figma Badge-Cell (1603:6158): an Items slot of Badge/Size=Medium, gap 2XSmall. The default slot holds the Badges. */
export const TableBadges = itemsCell("TableBadges", "zen-table-items");
/** Figma Tag-Cell (1603:23304): an Items slot of Tag (Medium), gap 2XSmall. The default slot holds the Tags. */
export const TableTags = itemsCell("TableTags", "zen-table-items");
/** Figma Actions-Cell: icon buttons (Button/Icon-Flat Medium), gap XSmall, aligned to the cell's end. */
export const TableActions = itemsCell("TableActions", "zen-table-actions");
