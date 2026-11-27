import { defineComponent, h, onMounted, ref, shallowRef, watch, type PropType, type SlotsType, type VNode, type VNodeChild } from "vue";
import { actionBarButtonSize, actionBarDefaultLevels, actionBarNarrow, actionBarRole, type ActionBarDirection, type ActionBarPosition, type ActionBarSurface, type ButtonLevel, type IconName } from "@zen-ds/core";
import { restAttrs } from "../../_shared/attrs";
import { progressiveBlur } from "../../_shared/progressive-blur";
import { slotContent } from "../../_shared/slots";
import { Button } from "../Button/Button";

export { actionBarDirections, actionBarPositions, actionBarSurfaces, type ActionBarDirection, type ActionBarPosition, type ActionBarSurface } from "@zen-ds/core";

/** A button the ActionBar renders itself (Large when vertical or on a phone-width horizontal bar, Medium on a wider
 *  horizontal bar), in the right order. */
export interface ActionBarAction {
  /** Button label: a verb that names the outcome ("Add to cart", "Save changes"), never "OK" or "Submit". */
  label: string | number | VNode;
  onClick?: () => void;
  /** Defaults: primaryAction → primary, secondaryAction → tertiary. Use danger for an irreversible primary. */
  level?: ButtonLevel;
  /** Only while a precondition is unmet; say why nearby (the summary is a good place). */
  disabled?: boolean;
  /** A leading icon: an icon name, or a vnode. */
  startIcon?: IconName | VNode;
  /** "submit" submits the form the bar sits in (or the form named by `form`). Default "button". */
  type?: "button" | "submit";
  /** The id of the form to submit when the bar sits outside it. */
  form?: string;
}

function actionButton(action: ActionBarAction, fallbackLevel: ButtonLevel, size: "md" | "lg") {
  const icon = action.startIcon;
  const slots: Record<string, () => VNodeChild> = { default: () => action.label };
  if (icon && typeof icon !== "string") slots.startIcon = () => icon;
  return h(Button, {
    key: fallbackLevel,
    appearance: "main",
    level: action.level ?? fallbackLevel,
    size,
    disabled: action.disabled,
    startIcon: typeof icon === "string" ? icon : undefined,
    type: action.type ?? "button",
    form: action.form,
    onClick: action.onClick,
  }, slots);
}

/**
 * The footer bar that holds a screen's main actions (React: components/ActionBar): the mobile footer CTA (Large, full
 * width, Primary on top), the phone dual footer (Large Tertiary · Primary side by side) and the sticky action row of
 * desktop detail and edit pages (Tertiary · Primary at the end). `primary-action` / `secondary-action` take the actions
 * as data; the default slot takes custom Buttons; `summary` takes text or a slot of the same name.
 */
export const ActionBar = defineComponent({
  name: "ActionBar",
  inheritAttrs: false,
  props: {
    /** sticky (default): stays at the bottom of the scrolling area. fixed: pinned to the viewport, with an in-flow spacer.
     *  static: in the flow, e.g. the last row of a card. */
    position: { type: String as PropType<ActionBarPosition>, default: "sticky" },
    /** vertical (default): stacked Large buttons, Primary on top. horizontal: Tertiary then Primary side by side. */
    direction: { type: String as PropType<ActionBarDirection>, default: "vertical" },
    /** default · alt (with a Pale top rule) · glass (a fade over a progressive blur) · none. */
    surface: { type: String as PropType<ActionBarSurface>, default: "default" },
    /** The one main action (level primary). */
    primaryAction: { type: Object as PropType<ActionBarAction> },
    /** One alternative (level tertiary), next to the primary. */
    secondaryAction: { type: Object as PropType<ActionBarAction> },
    /** Context for the actions: a total, a selection count or a status line. The `summary` slot takes any content. */
    summary: { type: [String, Number] },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild; summary?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const bar = shallowRef<HTMLElement | null>(null);
    const spacer = ref(0);
    const narrow = ref(false);
    onMounted(() => {
      // Both watchers follow the bar element too: switching to or from position="fixed" draws a new one (the root
      // becomes the spacer and the bar), and an observer on the old one would read a width of 0 for good.
      // A fixed bar leaves the flow: an in-flow spacer of its height keeps the last content from hiding underneath it.
      watch(() => [props.position, bar.value] as const, ([position, element], _was, onCleanup) => {
        if (position !== "fixed" || !element) { spacer.value = 0; return; }
        const update = () => { spacer.value = element.offsetHeight; };
        update();
        if (typeof ResizeObserver === "undefined") return;
        const observer = new ResizeObserver(update);
        observer.observe(element);
        onCleanup(() => observer.disconnect());
      }, { immediate: true, flush: "post" });
      // A horizontal bar in a narrow window or panel splits its buttons over the width instead of wrapping them one by one.
      watch(() => [props.direction, bar.value] as const, ([direction, element], _was, onCleanup) => {
        if (direction !== "horizontal" || !element || typeof ResizeObserver === "undefined") { narrow.value = false; return; }
        const update = () => { narrow.value = actionBarNarrow(element.clientWidth); };
        update();
        const observer = new ResizeObserver(update);
        observer.observe(element);
        onCleanup(() => observer.disconnect());
      }, { immediate: true, flush: "post" });
    });
    return () => {
      const size = actionBarButtonSize(props.direction, narrow.value);
      const primary = props.primaryAction ? actionButton(props.primaryAction, actionBarDefaultLevels.primary, size) : null;
      const secondary = props.secondaryAction ? actionButton(props.secondaryAction, actionBarDefaultLevels.secondary, size) : null;
      const custom = slots.default?.();
      const summary = slotContent(slots.summary) ?? props.summary;
      const root = h("div", {
        role: actionBarRole(attrs["aria-label"], attrs["aria-labelledby"]),
        ...restAttrs(attrs),
        ref: bar,
        class: ["zen-action-bar", attrs.class],
        style: attrs.style,
        "data-position": props.position,
        "data-direction": props.direction,
        "data-narrow": props.direction === "horizontal" && narrow.value ? "true" : undefined,
        "data-surface": props.surface,
      }, [
        // Glass: Figma PROGRESSIVE background blur (radius 24, strongest at the bottom edge), under the fade.
        props.surface === "glass" ? progressiveBlur("zen-action-bar__progressive", "bottom") : null,
        summary ? h("div", { class: "zen-action-bar__summary" }, [summary]) : null,
        h("div", { class: "zen-action-bar__actions" }, props.direction === "vertical" ? [primary, secondary, custom] : [custom, secondary, primary]),
      ]);
      // The root stays the bar (a template ref's $el) unless the fixed bar needs its spacer before it.
      // React writes a 0 height without its unit.
      return props.position === "fixed" ? [h("div", { class: "zen-action-bar-spacer", style: { height: spacer.value ? `${spacer.value}px` : "0" }, "aria-hidden": "true" }), root] : root;
    };
  },
});
