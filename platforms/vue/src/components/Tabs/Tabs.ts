import { defineComponent, h, onMounted, onUpdated, ref, useId, type PropType, type SlotsType, type VNode, type VNodeChild } from "vue";
import { scaleKey, slideTabIndicator, tabAriaLabel, tabId, tabItemModel, tabPanelId, tabsDefaultValue, tabsKeyTarget, tabSizes, type IconName, type TabSize, type TabState, type TabVariant } from "@zen-ds/core";
import { boolAttr, dataAttrs, restAttrs } from "../../_shared/attrs";
import { iconPart } from "../../_shared/icon";
import { slotItems } from "../../_shared/slot-items";
import { slotContent } from "../../_shared/slots";
import { BadgeCounter } from "../Badge/Badge";

export { tabSizes, tabStates, tabVariants, type TabSize, type TabState, type TabVariant } from "@zen-ds/core";

/** One tab as data (`items`). `label` and `icon` take text / an icon name, or a vnode. */
export type TabOption = {
  id: string;
  label?: string | number | VNode;
  /** Leading icon: an icon name (`"icon-home-03-line"`) or a vnode. */
  icon?: IconName | VNode;
  badge?: number | string;
  disabled?: boolean;
  "aria-label"?: string;
};

/**
 * Figma Primitives/Tab-Item (1576:2090), React: TabItem. Size × Style × State × Select × Label × Icon (+ Badge).
 * `label` takes text or the `label` slot; `icon` an icon name or the `icon` slot. `disabled`, `aria-*`, `id` and
 * listeners go to the `<button>`. As a child of Tabs it declares a tab (`<TabItem value="general" label="General" />`).
 */
export const TabItem = defineComponent({
  name: "TabItem",
  inheritAttrs: false,
  props: {
    /** As a child of Tabs: the tab's id, what `value` and `valueChange` use. Default: its key, then its position. */
    value: { type: String },
    /** The tab's text; the `label` slot takes any content. */
    label: { type: [String, Number] },
    /** Leading icon by name (Element-Size/Popular/Base 20); the `icon` slot takes any content. */
    icon: { type: String as PropType<IconName> },
    /** Figma Badge=Yes: Badge-Counter XSmall · Neutral · Subtle after the label. */
    badge: { type: [Number, String] },
    selected: { type: Boolean, default: false },
    /** Short (sm, md, lg) or Figma (small, medium, large) spelling. `lg` is the desktop top-navigation tab (64px). */
    size: { type: String as PropType<TabSize>, default: "md" },
    /** Figma Style: Indicator (underline) or Subtle (filled). */
    variant: { type: String as PropType<TabVariant>, default: "indicator" },
    /** Deterministic Figma State for matrices; real hover/disabled apply natively. */
    state: { type: String as PropType<TabState>, default: "default" },
    type: { type: String as PropType<"button" | "submit" | "reset">, default: "button" },
  },
  slots: Object as SlotsType<{ label?: () => VNodeChild; icon?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    return () => {
      const slotLabel = slotContent(slots.label);
      const label: VNodeChild = slotLabel ?? (props.label || undefined);
      // A text label keeps a bold copy that reserves the selected width (tabs.css); a node does not.
      const text = slotLabel === undefined && typeof props.label === "string" ? props.label : undefined;
      const icon = iconPart(slots.icon, props.icon);
      const tab = tabItemModel({ size: props.size, state: props.state, disabled: boolAttr(attrs.disabled), selected: props.selected, hasLabel: Boolean(label), hasIcon: Boolean(icon) });
      const badge = props.badge;
      return h("button", {
        ...restAttrs(attrs),
        style: attrs.style,
        type: props.type,
        role: "tab",
        "aria-selected": props.selected ? "true" : "false",
        disabled: tab.disabled,
        class: ["zen-tab", attrs.class],
        "data-size": tab.size,
        "data-variant": props.variant,
        "data-selected": props.selected ? "true" : "false",
        "data-state": tab.state,
        "data-icon-only": tab.iconOnly ? "true" : undefined,
      }, [
        h("span", { class: "zen-tab__container" }, [
          icon ? h("span", { class: "zen-tab__icon", "aria-hidden": "true" }, [icon]) : null,
          label ? h("span", { class: tab.labelClass, "data-text": text }, [label, text !== undefined ? h("span", { class: "zen-tab__label-reserve", "aria-hidden": "true" }, text) : null]) : null,
          badge !== undefined && badge !== null && badge !== "" ? h(BadgeCounter, { size: "xsmall", theme: "neutral", background: "subtle", value: badge }) : null,
        ]),
      ]);
    };
  },
});

/** A TabItem child's props as slotItems reads them (camelCase; a bare attribute is `true`). */
type TabItemDeclaration = { value?: string | true; label?: string | number | true; icon?: IconName; badge?: number | string | true; disabled?: boolean; ariaLabel?: string | true };
const text = <T>(value: T | true | undefined) => (value === true ? "" : value);

/** The tabs declared as TabItem children. */
function tabsOf(nodes: VNodeChild): TabOption[] {
  return slotItems<TabItemDeclaration>(nodes, TabItem).map((tab, index) => ({
    id: text(tab.value) ?? tab.slotKey ?? String(index),
    label: text(tab.label),
    icon: tab.icon,
    badge: text(tab.badge),
    disabled: tab.disabled,
    "aria-label": text(tab.ariaLabel),
  }));
}

/**
 * Figma Tab-Bar (1577:5477), React: Tabs. Tabs as data (`items`) or TabItem children. Roving tabindex (APG Tabs): ←/→
 * move and select, Home/End jump, disabled tabs are skipped. `v-model:value` (or `value` + `@value-change`) controls the
 * selection; leave `value` out and Tabs keeps it, from `default-value` or the first enabled tab. Give `id-prefix` to pair
 * the tabs with TabPanels. Takes `aria-label`, `class` and `data-*`.
 */
export const Tabs = defineComponent({
  name: "Tabs",
  inheritAttrs: false,
  props: {
    /** The tabs as data; or TabItem children. */
    items: { type: Array as PropType<TabOption[]> },
    /** The selected tab's id (controlled). */
    value: { type: String, default: undefined },
    /** Uncontrolled start; default: the first enabled tab. */
    defaultValue: { type: String },
    /** Short (sm, md, lg) or Figma (small, medium, large) spelling. `lg` is the desktop top-navigation size (64px). */
    size: { type: String as PropType<TabSize>, default: "md" },
    variant: { type: String as PropType<TabVariant>, default: "indicator" },
    /** Stretch the bar to its container (Indicator style keeps its bottom border full width). */
    fullWidth: { type: Boolean, default: false },
    /**
     * Prefix for tab/panel ids so TabPanels can pair with the tabs (`${idPrefix}-panel-${id}`, `${idPrefix}-tab-${id}`).
     * Only then do the tabs carry `aria-controls`.
     */
    idPrefix: { type: String },
  },
  emits: {
    /** The selected tab's id. */
    valueChange: (id: string) => typeof id === "string",
    "update:value": (id: string) => typeof id === "string",
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const generated = useId().replace(/:/g, "");
    const list = ref<HTMLElement | null>(null);
    // The Indicator bar slides from the tab it left (core slideTabIndicator); it keeps the tab selected last time.
    let shown: Element | null = null;
    const slide = () => { shown = slideTabIndicator(list.value, shown); };
    onMounted(slide);
    onUpdated(slide);
    // Uncontrolled: the tab picked since mount; before that, the default read at the first render (the tabs may be
    // children, known only then).
    const picked = ref<string | undefined>();
    let initial: string | undefined;
    let seeded = false;
    let drawn: TabOption[] = [];
    let prefix = "";
    const current = () => (props.value !== undefined ? props.value : picked.value ?? initial);
    const select = (id: string) => {
      if (id === current()) return;
      if (props.value === undefined) picked.value = id;
      emit("valueChange", id);
      emit("update:value", id);
    };
    const onKeydown = (event: KeyboardEvent) => {
      const next = tabsKeyTarget(drawn, current(), event.key);
      if (!next) return;
      event.preventDefault();
      select(next.id);
      // By id, within this tablist (two copies of the same tabs may share an idPrefix).
      list.value?.querySelector<HTMLElement>(`[id="${CSS.escape(tabId(prefix, next.id))}"]`)?.focus();
    };
    return () => {
      const items = props.items ?? tabsOf(slots.default?.());
      if (!seeded) { seeded = true; initial = props.defaultValue ?? tabsDefaultValue(items); }
      drawn = items;
      prefix = props.idPrefix ?? `zen-tabs-${generated}`;
      const selected = current();
      const size = scaleKey(props.size, tabSizes);
      return h("div", {
        ...dataAttrs(attrs),
        ref: list,
        role: "tablist",
        "aria-label": attrs["aria-label"],
        "aria-orientation": "horizontal",
        class: ["zen-tabs", attrs.class],
        "data-variant": props.variant,
        "data-size": size,
        "data-full-width": props.fullWidth ? "true" : undefined,
        onKeydown,
      }, items.map((item) => {
        const slots: { label?: () => VNodeChild; icon?: () => VNodeChild } = {};
        if (typeof item.label === "object") slots.label = () => item.label as VNode;
        if (typeof item.icon === "object") slots.icon = () => item.icon as VNode;
        return h(TabItem, {
          key: item.id,
          id: tabId(prefix, item.id),
          "aria-controls": props.idPrefix ? tabPanelId(prefix, item.id) : undefined,
          "aria-label": tabAriaLabel(item),
          tabindex: item.id === selected ? 0 : -1,
          label: typeof item.label === "object" ? undefined : item.label,
          icon: typeof item.icon === "object" ? undefined : item.icon,
          badge: item.badge,
          disabled: item.disabled,
          selected: item.id === selected,
          size,
          variant: props.variant,
          onClick: () => select(item.id),
        }, slots);
      }));
    };
  },
});

/** Panel paired with a tab (React: TabPanel): `<TabPanel id-prefix="settings" id="general" :hidden="tab !== 'general'">`. */
export const TabPanel = defineComponent({
  name: "TabPanel",
  inheritAttrs: false,
  props: {
    idPrefix: { type: String, required: true },
    id: { type: String, required: true },
    hidden: { type: Boolean, default: undefined },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    return () => h("div", {
      ...dataAttrs(attrs),
      role: "tabpanel",
      id: tabPanelId(props.idPrefix, props.id),
      "aria-labelledby": tabId(props.idPrefix, props.id),
      hidden: props.hidden,
      tabindex: 0,
      class: ["zen-tab-panel", attrs.class],
    }, [slots.default?.()]);
  },
});
