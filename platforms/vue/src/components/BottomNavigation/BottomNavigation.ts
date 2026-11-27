import { defineComponent, h, type PropType, type SlotsType, type VNode, type VNodeChild } from "vue";
import {
  bottomNavigationActionTheme,
  bottomNavigationLabelClass,
  bottomNavigationSelection,
  type BottomNavigationActionTheme,
  type BottomNavigationSelection,
  type BottomNavigationTheme,
  type BottomNavigationType,
  type IconName,
} from "@zen-ds/core";
import "../../_shared/core-icons";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { iconPart } from "../../_shared/icon";
import { useLiquidGlass } from "../../_shared/liquid-glass";
import { notificationDot } from "../../_shared/notification-dot";
import { progressiveBlur } from "../../_shared/progressive-blur";
import { slotItems } from "../../_shared/slot-items";
import { useIconTooltip } from "../../_shared/tooltip";

export type { BottomNavigationActionTheme, BottomNavigationSelection, BottomNavigationTheme, BottomNavigationType } from "@zen-ds/core";

/** One destination of a BottomNavigation, as data (`items`) or as a BottomNavigationItem child. */
export interface BottomNavigationItem {
  id: string;
  label: string;
  /** The destination's icon: an icon name (drawn at 24px) or a vnode. */
  icon: IconName | VNode;
  /** Icon for the selected state (e.g. the solid glyph). Defaults to `icon`. */
  selectedIcon?: IconName | VNode;
  /** Figma Noti: 8px Negative dot with a 2px Border/Inverse ring. */
  dot?: boolean;
}

export interface BottomNavigationAction {
  /** An icon name (drawn at 24px) or a vnode. */
  icon: IconName | VNode;
  label: string;
  onClick?: () => void;
  theme?: BottomNavigationActionTheme;
}

/**
 * One destination as a child of BottomNavigation (Figma Nav-Items slot): `<BottomNavigationItem id="home" label="Home"
 * icon="icon-home-03-line" />`. It declares the destination and renders nothing on its own; the bar reads its
 * attributes and draws it.
 */
export const BottomNavigationItem = defineComponent((_item: BottomNavigationItem) => () => null, { name: "BottomNavigationItem", inheritAttrs: false });

/** An icon name or a vnode (React: renderIcon). */
const iconOf = (icon: IconName | VNode) => (typeof icon === "string" ? iconPart(undefined, icon) : icon);

/** The destinations declared as BottomNavigationItem children. */
function itemsOf(nodes: VNodeChild): BottomNavigationItem[] {
  return slotItems<BottomNavigationItem>(nodes, BottomNavigationItem).map(({ slotKey, ...item }, index) => ({ ...item, id: item.id ?? slotKey ?? String(index) }));
}

/** An icon-only nav button that shows its name as a tooltip after 1s hover (Zen rule); `tip` false when a label is visible. */
const TipButton = defineComponent({
  name: "BottomNavigationButton",
  inheritAttrs: false,
  props: {
    tip: { type: [String, Boolean] as PropType<string | false>, required: true },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const tooltip = useIconTooltip(() => props.tip);
    return () => h("button", tooltip.bind({ type: "button", ...attrs }), [slots.default?.(), tooltip.tooltip()]);
  },
});

/**
 * Figma Bottom-Navigation (page ❖ Bottom-Navigations, 7042:38507), React: BottomNavigation. 3–5 root destinations as
 * data (`items`) or BottomNavigationItem children. `value` is the selected destination's id; `v-model:value` (or
 * `@value-change`) takes the press. Default: a Surface/Default bar; Floating · Floating-Glass: a pill with an optional
 * floating action beside it.
 */
export const BottomNavigation = defineComponent({
  name: "BottomNavigation",
  inheritAttrs: false,
  props: {
    /** The 3–5 destinations as data. Or give BottomNavigationItem children (Figma Nav-Items). */
    items: { type: Array as PropType<BottomNavigationItem[]> },
    /** The selected destination's id. */
    value: { type: String, required: true },
    type: { type: String as PropType<BottomNavigationType>, default: "default" },
    theme: { type: String as PropType<BottomNavigationTheme>, default: "neutral" },
    /** Floating selection style. Default: surface (Floating), subtle (Floating-Glass). */
    selection: { type: String as PropType<BottomNavigationSelection> },
    /** Figma Label under each icon. Off by default; the label is still the accessible name. */
    showLabels: { type: Boolean, default: false },
    /** Default: a 48px Primary/Accent action item in the bar. Floating: a separate 64px floating button. */
    action: { type: Object as PropType<BottomNavigationAction> },
    /** Pin to the bottom of the viewport / scroll container. */
    fixed: { type: Boolean, default: false },
    /** Floating types: what sits behind the pill (`surface` fade, or `none` over photos and video). */
    backdrop: { type: String as PropType<"surface" | "none">, default: "surface" },
  },
  emits: {
    /** A destination was pressed (also when it is the current one: scroll its screen back to the top). */
    valueChange: (_id: string) => true,
    "update:value": (_id: string) => true,
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const labels = useZenLabels();
    const press = (id: string) => { emit("valueChange", id); emit("update:value", id); };
    // Floating-Glass: the pill, and a Default-tone action beside it, are Liquid-Glass/Normal (the core's attachGlass).
    const floatingGlass = useLiquidGlass("liquid-glass-normal", () => props.type === "floating-glass");
    // The action's own ref, always on it: a theme other than Default turns its glass off (a removed ref would leave it on).
    const actionGlass = useLiquidGlass("liquid-glass-normal", () => props.type === "floating-glass" && bottomNavigationActionTheme(props.type, props.action?.theme) === "default");
    return () => {
      const t = labels.value;
      const items = props.items ?? itemsOf(slots.default?.());
      const selection = bottomNavigationSelection(props.type, props.selection);
      const floating = props.type !== "default";
      const action = props.action;
      const actionTheme = bottomNavigationActionTheme(props.type, action?.theme);
      const actionButton = action
        ? h(TipButton, {
          ref: actionGlass,
          tip: action.label, class: floating ? "zen-bottom-nav__fab" : "zen-bottom-nav__action", "data-tone": actionTheme, "aria-label": action.label, onClick: action.onClick,
        }, () => [iconOf(action.icon)])
        : null;
      const list = h("ul", { class: "zen-bottom-nav__items" }, [
        ...items.map((item) => {
          const selected = item.id === props.value;
          return h("li", { key: item.id, class: "zen-bottom-nav__cell" }, [
            h(TipButton, {
              tip: props.showLabels ? false : item.label,
              class: "zen-bottom-nav__item",
              "aria-current": selected ? "page" : undefined,
              "aria-label": props.showLabels ? undefined : item.label,
              "data-selected": selected ? "true" : "false",
              onClick: () => press(item.id),
            }, () => [
              h("span", { class: "zen-bottom-nav__icon" }, [
                iconOf(selected && item.selectedIcon ? item.selectedIcon : item.icon),
                item.dot ? notificationDot({ class: "zen-bottom-nav__dot" }) : null,
              ]),
              props.showLabels ? h("span", { class: bottomNavigationLabelClass(floating, selected) }, [item.label]) : null,
            ]),
          ]);
        }),
        !floating && actionButton ? h("li", { key: "$action", class: "zen-bottom-nav__cell" }, [actionButton]) : null,
      ]);
      return h("nav", {
        ...dataAttrs(attrs),
        class: ["zen-bottom-nav", attrs.class],
        "aria-label": (attrs["aria-label"] as string | undefined) ?? t.mainTabs,
        "data-type": props.type,
        "data-tone": props.theme,
        "data-selection": selection,
        "data-labels": props.showLabels ? "true" : undefined,
        "data-fixed": props.fixed ? "true" : undefined,
        "data-backdrop": floating && props.backdrop === "none" ? "none" : undefined,
      }, [
        // Floating types: Figma progressive background blur, strongest at the bottom edge (see bottom-navigation.css).
        floating ? progressiveBlur("zen-bottom-nav__progressive", "bottom") : null,
        floating ? h("div", { class: "zen-bottom-nav__row" }, [h("div", { ref: floatingGlass, class: "zen-bottom-nav__pill" }, [list]), actionButton]) : list,
      ]);
    };
  },
});
