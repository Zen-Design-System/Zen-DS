import { defineComponent, h, isVNode, provide, type PropType, type SlotsType, type VNode, type VNodeChild } from "vue";
import { cardModel, layoutSizing, type CardColor, type CardContent, type CardSpacing, type CardSurface, type CardTheme, type IconName, type LayoutAlignSelf, type LayoutSizing, type LayoutSpan, type Responsive } from "@zen-ds/core";
import "../../_shared/core-icons";
import { restAttrs } from "../../_shared/attrs";
import { cardContentKey } from "../../_shared/card-content";
import { slotContent } from "../../_shared/slots";
import { IconButton } from "../Button/Button";
import { useGridCell } from "../Layout/Layout";

export { cardColors, cardSolidColors, cardSpacings, cardSurfaces, cardThemes, type CardColor, type CardSpacing, type CardSurface, type CardTheme } from "@zen-ds/core";

/** Figma Card Sub-Action from its config: Button/Icon-Flat Small Secondary named `label`. */
export interface CardSubAction {
  label: string;
  /** Icon name (default `icon-dots-vertical-line`, Figma 1460:13) or an icon vnode. */
  icon?: IconName | VNode;
  onClick?: () => void;
}

type Listener = (event: KeyboardEvent) => void;
/** The caller's `@keydown`, one listener or several. */
const callListeners = (listeners: unknown, event: KeyboardEvent) => {
  if (typeof listeners === "function") (listeners as Listener)(event);
  else if (Array.isArray(listeners)) for (const listener of listeners) (listener as Listener)(event);
};

/**
 * The content family a Solid card asks of its parts (React: CardContentContext.Provider around the Content slot), for
 * the Content slot only: the Sub-Action stays outside it.
 */
const CardContentScope = defineComponent({
  name: "CardContentScope",
  props: { content: { type: String as PropType<CardContent | null>, default: null } },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { slots }) {
    provide(cardContentKey, () => props.content);
    return () => slots.default?.();
  },
});

/**
 * Figma Card (6643:51021), React: Card. A Content slot (the default slot) on one of the themes (Pale, Subtle and Solid in
 * a Color), padded Card-padding-medium/small/xsmall. `@click` makes the whole card one action (role=button, Enter/Space);
 * `sub-action` takes the ⋮ config (`{ label, icon, onClick }`), the `subAction` slot any content. A Solid card tells
 * the Metric parts inside it which content family to draw. Every other attribute goes to the root.
 */
export const Card = defineComponent({
  name: "Card",
  inheritAttrs: false,
  props: {
    /** Figma Theme: shadow · default · pale · border · flat-border · on-container · solid · subtle. */
    theme: { type: String as PropType<CardTheme>, default: "shadow" },
    /** Figma Color, for pale, subtle and solid (a colour Figma does not draw there renders as Neutral). */
    color: { type: String as PropType<CardColor>, default: "neutral" },
    /** Figma Spacing: md · sm · xs (or medium · small · xsmall). */
    spacing: { type: String as PropType<CardSpacing>, default: "md" },
    /** Figma Active=Yes: the selected card. */
    selected: { type: Boolean, default: undefined },
    /** Figma Surface, to suit the page's Canvas (Shadow, Default and Border). */
    surface: { type: String as PropType<CardSurface> },
    /** Makes the whole card one action (`@click`): role=button, Enter and Space press it. */
    onClick: { type: Function as PropType<(event: MouseEvent | KeyboardEvent) => void> },
    /** Figma Sub-Action from its config; the `subAction` slot takes any content (a Menu's trigger). */
    subAction: { type: Object as PropType<CardSubAction> },
    as: { type: String as PropType<"div" | "article" | "section" | "li">, default: "div" },
    /** Hug contents (`"hug"`), Fill container (`"fill"`) or a Fixed width in px. */
    width: { type: [String, Number] as PropType<LayoutSizing> },
    minWidth: { type: Number },
    maxWidth: { type: Number },
    /** This card's alignment inside its parent Stack or Grid cell. */
    alignSelf: { type: String as PropType<LayoutAlignSelf> },
    /** Columns this card takes in its parent Grid: a number or `"full"`, per breakpoint too. */
    span: { type: [Number, String, Object] as PropType<Responsive<LayoutSpan>> },
    /** Rows this card takes in its parent Grid, per breakpoint too. */
    rowSpan: { type: [Number, Object] as PropType<Responsive<number>> },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild; subAction?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const cell = useGridCell(props);
    return () => {
      const card = cardModel({ theme: props.theme, color: props.color, spacing: props.spacing, selected: props.selected });
      const sizing = layoutSizing({ width: props.width, minWidth: props.minWidth, maxWidth: props.maxWidth, alignSelf: props.alignSelf });
      const onClick = props.onClick;
      const interactive = Boolean(onClick);
      const config = props.subAction;
      const icon = config?.icon ?? "icon-dots-vertical-line";
      // zen-allow-secondary: Figma Card Sub-Action (6664:21688) = Button/Icon-Flat Small Secondary.
      const sub = slotContent(slots.subAction) ?? (config
        ? h(IconButton, { appearance: "flat", level: "secondary", size: "sm", "aria-label": config.label, onClick: config.onClick, ...(isVNode(icon) ? {} : { icon }) }, isVNode(icon) ? { icon: () => [icon] } : undefined)
        : null);
      const onKeydown = interactive
        ? (event: KeyboardEvent) => {
          callListeners(attrs.onKeydown, event);
          if (event.defaultPrevented) return;
          if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); onClick?.(event); }
        }
        : attrs.onKeydown;
      return h(props.as, {
        ...restAttrs(attrs),
        class: ["zen-card", attrs.class],
        ...sizing.attributes,
        ...cell.value.attributes,
        style: [{ ...sizing.vars, ...cell.value.vars }, attrs.style],
        "data-tone": card.tone,
        "data-color": card.hue,
        "data-spacing": card.spacing,
        "data-surface": props.surface,
        "data-active": card.active ? "true" : undefined,
        "data-interactive": interactive ? "true" : undefined,
        role: interactive ? "button" : attrs.role,
        tabindex: interactive ? 0 : attrs.tabindex,
        "aria-pressed": interactive && card.active ? "true" : attrs["aria-pressed"],
        onClick,
        onKeydown,
      }, [
        h("div", { class: "zen-card__content" }, [h(CardContentScope, { content: card.content }, slots.default ? { default: slots.default } : undefined)]),
        sub ? h("div", { class: "zen-card__sub-action" }, [sub]) : null,
      ]);
    };
  },
});
