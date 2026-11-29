import { defineComponent, h, ref, watch, type PropType, type SlotsType, type VNode, type VNodeChild } from "vue";
import { breadcrumbDash, breadcrumbEllipsisLabelClass, breadcrumbItemModel, breadcrumbLevel, breadcrumbMasterIcon, breadcrumbSeparatorIcon, breadcrumbsVisible, type BreadcrumbEmphasis, type BreadcrumbLevel, type IconName } from "@zen-ds/core";
import "../../_shared/core-icons";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { iconPart } from "../../_shared/icon";
import { slotItems } from "../../_shared/slot-items";
import { Icon } from "../Icon/Icon";

export type { BreadcrumbEmphasis, BreadcrumbLevel } from "@zen-ds/core";

/**
 * One crumb. Its look follows Figma's instance in the Item-List slot, each crumb on its own: Primitives/Breadcrumbs/Item/Slot
 * (4031:20158) › Dash, and the .Primitives/Breadcrumbs/Item (292:43787) inside it › Level, State, Emphasis. A field left
 * out takes Breadcrumbs' own value (`master`, `emphasis`) or its place in the trail.
 */
export type BreadcrumbItemData = {
  id: string;
  /** Text or a vnode. */
  label: string | number | VNode;
  href?: string;
  /** Leading icon — an icon name (`"icon-home-03-line"`, the default) or a vnode; Figma shows it on the Master level. */
  icon?: IconName | VNode;
  /** Figma Item › Level: Master draws the leading icon. Unset: the first crumb is Master while Breadcrumbs' `master` is
   *  on, the others Sub. */
  level?: BreadcrumbLevel;
  /** Figma Item › Emphasis: Medium sets the label in Body/Base/Medium. Unset: Breadcrumbs' `emphasis`. */
  emphasis?: BreadcrumbEmphasis;
  /** Figma Item › State, for a static mockup or matrix (Hover shows Neutral/Flat/Hover); real hover applies anyway. */
  state?: "default" | "hover";
  /** Figma Item/Slot › Dash: the chevron after this crumb. Unset: after every crumb but the last. */
  dash?: boolean;
};

const navigate = (_item: BreadcrumbItemData, _event: MouseEvent) => true;

/**
 * Figma .Primitives/Breadcrumbs/Item (292:43787), React: BreadcrumbItem. Level × State × Emphasis. The current page is a
 * `<span aria-current="page">`, a crumb with `href` a link, any other a button; pressing one emits `navigate` with the
 * item and the event (`event.preventDefault()` for client-side routing). Takes `data-*`.
 */
export const BreadcrumbItem = defineComponent({
  name: "BreadcrumbItem",
  inheritAttrs: false,
  props: {
    item: { type: Object as PropType<BreadcrumbItemData>, required: true },
    /** Figma Level. Unset: the item's own `level`, else Sub. */
    level: { type: String as PropType<BreadcrumbLevel> },
    /** Figma Emphasis. Unset: the item's own `emphasis`, else Default. */
    emphasis: { type: String as PropType<BreadcrumbEmphasis> },
    current: { type: Boolean, default: false },
    /** Deterministic Figma State for matrices; real hover applies natively. Unset: the item's own `state`. */
    state: { type: String as PropType<"default" | "hover"> },
  },
  emits: { navigate },
  setup(props, { attrs, emit }) {
    return () => {
      const item = props.item;
      const crumb = breadcrumbItemModel(item, { level: props.level, emphasis: props.emphasis, state: props.state });
      const icon = typeof item.icon === "object" ? item.icon : iconPart(undefined, item.icon ?? breadcrumbMasterIcon);
      const content = [
        crumb.level === "master" ? h("span", { class: "zen-breadcrumb__icon", "aria-hidden": "true" }, [icon]) : null,
        h("span", { class: crumb.labelClass }, [item.label]),
      ];
      const common = { ...dataAttrs(attrs), class: "zen-breadcrumb", "data-level": crumb.level, "data-state": crumb.state, "data-current": props.current ? "true" : undefined };
      if (props.current) return h("span", { ...common, "aria-current": "page" }, content);
      const onClick = (event: MouseEvent) => emit("navigate", item, event);
      if (item.href) return h("a", { ...common, href: item.href, onClick }, content);
      return h("button", { ...common, type: "button", onClick }, content);
    };
  },
});

/** A BreadcrumbItem child's own level / emphasis / state count as its item's (the Item instance's properties in Figma). */
function crumbsOf(nodes: VNodeChild): BreadcrumbItemData[] {
  return slotItems<{ item: BreadcrumbItemData; level?: BreadcrumbLevel; emphasis?: BreadcrumbEmphasis; state?: "default" | "hover" }>(nodes, BreadcrumbItem).map((crumb) => ({
    ...crumb.item,
    level: crumb.level ?? crumb.item.level,
    emphasis: crumb.emphasis ?? crumb.item.emphasis,
    state: crumb.state ?? crumb.item.state,
  }));
}

/**
 * Figma Breadcrumbs (4031:20161), React: Breadcrumbs. Item-List with chevron separators (icon-chevron-right-line-small,
 * Neutral/Light): the trail as data (`items`, Master first and the current page last) or BreadcrumbItem children.
 * `max-items` collapses the middle behind an ellipsis button; activating it shows them all and moves focus to the first
 * crumb it revealed. Every non-current crumb emits `navigate`. Takes `aria-label` (default "Breadcrumb", from the
 * locale's labels), `class` and `data-*`.
 */
export const Breadcrumbs = defineComponent({
  name: "Breadcrumbs",
  inheritAttrs: false,
  props: {
    /** The trail as data; or BreadcrumbItem children. */
    items: { type: Array as PropType<BreadcrumbItemData[]> },
    /** Every crumb's Figma Emphasis, unless the crumb sets its own. */
    emphasis: { type: String as PropType<BreadcrumbEmphasis>, default: "default" },
    /** Show the first item as the Master level (with icon), unless a crumb sets its own `level`. */
    master: { type: Boolean, default: true },
    /** Collapse middle items behind an ellipsis button when there are more than this many. */
    maxItems: { type: Number },
  },
  emits: { navigate },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const labels = useZenLabels();
    const expanded = ref(false);
    const list = ref<HTMLOListElement | null>(null);
    // Activating "…" removes it, so focus would drop to <body>: move it to the first crumb it revealed (items[1]), which is
    // a link or a button (the current page is always the last crumb, never a revealed one).
    let focusRevealed = false;
    watch(expanded, (now) => {
      if (!now || !focusRevealed) return;
      focusRevealed = false;
      list.value?.children[1]?.querySelector<HTMLElement>(".zen-breadcrumb")?.focus();
    }, { flush: "post" });
    const onNavigate = (item: BreadcrumbItemData, event: MouseEvent) => emit("navigate", item, event);
    return () => {
      const t = labels.value;
      const items = props.items ?? crumbsOf(slots.default?.());
      const visible = breadcrumbsVisible(items, props.maxItems, expanded.value);
      return h("nav", { ...dataAttrs(attrs), "aria-label": (attrs["aria-label"] as string | undefined) ?? t.breadcrumb, class: ["zen-breadcrumbs", attrs.class] }, [
        h("ol", { ref: list, class: "zen-breadcrumbs__list" }, visible.map((entry, index) => {
          const last = index === visible.length - 1;
          return h("li", { key: entry === "ellipsis" ? "ellipsis" : entry.id, class: "zen-breadcrumbs__item" }, [
            entry === "ellipsis"
              ? h("button", { type: "button", class: "zen-breadcrumb", "data-level": "sub", "aria-label": t.showMore(items.length - (props.maxItems as number)), onClick: () => { focusRevealed = true; expanded.value = true; } }, [h("span", { class: breadcrumbEllipsisLabelClass }, "…")])
              : h(BreadcrumbItem, { item: entry, level: breadcrumbLevel(entry, props.master, index), emphasis: entry.emphasis ?? props.emphasis, current: last, onNavigate }),
            breadcrumbDash(entry, last) ? h("span", { class: "zen-breadcrumbs__separator", "aria-hidden": "true" }, [h(Icon, { name: breadcrumbSeparatorIcon })]) : null,
          ]);
        })),
      ]);
    };
  },
});
