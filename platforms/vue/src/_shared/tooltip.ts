import { defineComponent, h, inject, mergeProps, onBeforeUnmount, onMounted, provide, ref, shallowRef, watch, type InjectionKey, type PropType, type SlotsType, type VNodeChild } from "vue";
import { hoverWait, iconTooltipEnabled, iconTooltipLayerAttributes, iconTooltipPosition, markTooltipClosed, trackIconTooltip, TOOLTIP_EXIT_MS, TOOLTIP_HOVER_DELAY, type IconTooltipPosition } from "@zen-ds/core";
import { usePresence } from "../components/Motion/usePresence";
import { ZenPortal } from "../components/Portal/Portal";
// The bubble without its close X: an icon tooltip has none, and the X's icon and label would load with every icon button.
import { tooltipBubble } from "../components/Tooltip/bubble";

type Listener = (event: Event) => void;

/**
 * True inside the trigger of an explicit <Tooltip>, so a built-in icon tooltip never doubles up with it (React: Tooltip's
 * InsideTooltipContext). Tooltip provides it around its trigger only, not around its own surface.
 */
export const insideTooltipKey: InjectionKey<boolean> = Symbol("zen-inside-tooltip");

/** Its content is a Tooltip's trigger: the icon tooltips inside stay off (React: `<InsideTooltipContext.Provider value>`). */
export const InsideTooltip = defineComponent({
  name: "InsideTooltip",
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(_props, { slots }) {
    provide(insideTooltipKey, true);
    return () => slots.default?.();
  },
});

/** A px length for a style, from the core's numbers (React adds the unit itself). */
const px = (value: number) => `${value}px`;

/**
 * The icon tooltip's fixed layer (React: Tooltip's IconTooltipLayer): teleported into the Zen portal, hidden at the page's
 * corner until it is measured after mount, then placed beside its anchor on the side it fits (the core's
 * iconTooltipPosition), then followed every frame while open (trackIconTooltip).
 */
const IconTooltipLayer = defineComponent({
  name: "IconTooltipLayer",
  props: {
    anchor: { type: Object as PropType<HTMLElement>, required: true },
    placement: { type: String as PropType<"top" | "bottom">, required: true },
    closing: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { slots }) {
    const layer = shallowRef<HTMLElement | null>(null);
    const position = shallowRef<IconTooltipPosition | null>(null);
    onMounted(() => {
      watch(() => [props.anchor, props.placement] as const, ([anchor, placement], _previous, onCleanup) => {
        if (!layer.value) return;
        const first = iconTooltipPosition(anchor, layer.value, placement);
        position.value = first;
        // Follows the anchor while open (it can move, the label can change: trackIconTooltip); stops with the watcher.
        onCleanup(trackIconTooltip(anchor, layer.value, placement, first, (next) => { position.value = next; }));
      }, { immediate: true, flush: "post" });
    });
    return () => {
      const { style, ...attributes } = iconTooltipLayerAttributes(position.value, props.closing);
      return h(ZenPortal, null, {
        default: () => [h("span", {
          ref: (element: unknown) => { layer.value = element as HTMLElement | null; },
          class: "zen-tooltip-layer",
          ...attributes,
          style: { ...style, top: px(style.top), left: px(style.left) },
        }, [tooltipBubble({ role: "tooltip" }, { color: "default", size: "md" }, slots.default?.())])],
      });
    };
  },
});

/**
 * Built-in tooltip for icon-only controls (React: Tooltip's useIconTooltip). Zen rule: every icon-only action shows its
 * name on hover after 1s, and at once on keyboard focus; touch never opens it. `bind(props)` merges the pointer and focus
 * listeners into the trigger's own props (the trigger's run first); `tooltip()` teleports a fixed TooltipSurface beside
 * it. Off when the label is empty or false, or inside an explicit Tooltip. The label repeats the accessible name, so it
 * is not aria-describedby. Call it in `setup()`.
 */
export function useIconTooltip(label: () => VNodeChild | false | undefined, { placement = "top", delay = TOOLTIP_HOVER_DELAY }: { placement?: "top" | "bottom"; delay?: number } = {}) {
  const inside = inject(insideTooltipKey, false);
  const enabled = () => iconTooltipEnabled(label(), inside);
  const anchor = shallowRef<HTMLElement | null>(null);
  // The last anchor shown, kept while the tooltip fades out.
  const lastAnchor = shallowRef<HTMLElement | null>(null);
  const escaped = ref(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const clear = () => { if (timer !== undefined) clearTimeout(timer); timer = undefined; };
  const show = (element: HTMLElement) => { anchor.value = element; lastAnchor.value = element; escaped.value = false; };
  const open = (element: HTMLElement, wait: number) => { clear(); if (wait <= 0) show(element); else timer = setTimeout(() => show(element), wait); };
  const close = () => { clear(); if (anchor.value) markTooltipClosed(); anchor.value = null; };
  // Hiding fades out at XFast from the last anchor (tooltip.css); Escape dismisses at once.
  const presence = usePresence(() => Boolean(anchor.value), TOOLTIP_EXIT_MS);
  const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { escaped.value = true; close(); } };
  watch(anchor, (now, _was, onCleanup) => {
    if (!now) return;
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, true);
    onCleanup(() => { document.removeEventListener("keydown", onKey); window.removeEventListener("scroll", close, true); });
  });
  onBeforeUnmount(clear);

  const listeners: Record<string, Listener> = {
    onPointerenter: (event) => { if ((event as PointerEvent).pointerType !== "touch") open(event.currentTarget as HTMLElement, hoverWait(delay)); },
    onPointerleave: close,
    onPointerdown: close,
    onFocus: (event) => { const target = event.currentTarget as HTMLElement; if (target.matches(":focus-visible")) open(target, 0); },
    onBlur: close,
  };
  /** The trigger's props with the tooltip's listeners merged in (theirs first). */
  const bind = <P extends Record<string, unknown>>(props: P): P => (enabled() ? (mergeProps(props, listeners) as P) : props);

  const tooltip = (): VNodeChild => {
    const shown = anchor.value ?? lastAnchor.value;
    if (!enabled() || !presence.value.mounted || !shown || (escaped.value && !anchor.value)) return null;
    return h(IconTooltipLayer, { anchor: shown, placement, closing: !anchor.value }, { default: () => [label() as VNodeChild] });
  };
  return { bind, tooltip };
}
