import { cloneVNode, computed, defineComponent, h, isVNode, onBeforeUnmount, onMounted, onUpdated, ref, shallowRef, useId, watch, Comment, type PropType, type SlotsType, type VNode, type VNodeChild } from "vue";
import {
  describeFocusedTrigger,
  hoverWait,
  markTooltipClosed,
  tooltipDescribedBy,
  tooltipFloatingAttributes,
  tooltipShift,
  tooltipSizeKey,
  tooltipTrigger,
  TOOLTIP_EXIT_MS,
  TOOLTIP_HOVER_DELAY,
  type TooltipColor,
  type TooltipPlacement,
  type TooltipSize,
} from "@zen-ds/core";
import { dataAttrs } from "../../_shared/attrs";
import { useControllableState } from "../../_shared/controllable";
import { slotContent } from "../../_shared/slots";
import { InsideTooltip } from "../../_shared/tooltip";
import { usePresence } from "../Motion/usePresence";
import { TooltipSurface } from "./TooltipSurface";

export { TOOLTIP_HOVER_DELAY, tooltipColors, tooltipPlacements, tooltipSizes, type TooltipColor, type TooltipPlacement, type TooltipSize } from "@zen-ds/core";
export { useIconTooltip } from "../../_shared/tooltip";
export { TooltipSurface } from "./TooltipSurface";

/** The one element the default slot holds (React's single `children` element), else null. */
function singleElement(nodes: VNodeChild[] | undefined): VNode | null {
  const shown = (nodes ?? []).filter((node) => !(isVNode(node) && node.type === Comment));
  return shown.length === 1 && isVNode(shown[0]) && typeof shown[0].type !== "symbol" ? shown[0] : null;
}

/**
 * Figma Tooltip (1595:2220), React: Tooltip. Shows a TooltipSurface next to its trigger (the default slot: one focusable
 * element, or a wrapper around one) on hover after `delay` and at once on keyboard focus; Escape dismisses. The focused
 * control is described by the tooltip while it is open. `content` takes text or a slot of the same name; `open` is
 * controlled (`v-model:open`), `default-open` shows it from the start; `closable` adds the close X and keeps it until it is
 * closed. Only `data-*` attributes and `class` reach the anchor, as in React.
 *
 *   <Tooltip content="Duplicate layer"><IconButton aria-label="Duplicate" icon="icon-copy-line" /></Tooltip>
 */
export const Tooltip = defineComponent({
  name: "Tooltip",
  inheritAttrs: false,
  props: {
    /** Tooltip text; the `content` slot takes any content. Keep it short and non-interactive; use Popover for rich content. */
    content: { type: [String, Number] },
    color: { type: String as PropType<TooltipColor>, default: "default" },
    /** Short (sm, md…) or Figma (small, medium…) spelling. */
    size: { type: String as PropType<TooltipSize>, default: "md" },
    placement: { type: String as PropType<TooltipPlacement>, default: "top" },
    /** Hover delay in ms before showing (focus shows immediately). Zen rule: 1s (`TOOLTIP_HOVER_DELAY`). */
    delay: { type: Number, default: TOOLTIP_HOVER_DELAY },
    /** Controlled visibility (`v-model:open`); unset for hover and focus behaviour. */
    open: { type: Boolean, default: undefined },
    /** Shown from the start (uncontrolled): an onboarding hint, or a phone, where a tooltip never opens on touch. */
    defaultOpen: { type: Boolean, default: false },
    /** Figma Close=Yes: a dismiss X after the label. The tooltip then stays until it is closed and is a `note`. */
    closable: { type: Boolean, default: false },
    disabled: { type: Boolean, default: false },
  },
  emits: {
    /** The tooltip opens or closes (the close X, Escape, hover and focus). */
    openChange: (_open: boolean) => true,
    "update:open": (_open: boolean) => true,
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild[]; content?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const id = `zen-tooltip-${useId().replace(/:/g, "")}`;
    // openChange is emitted below rather than through the state: against the open state as rendered (disabled included),
    // and once per change even when a controlled parent has not re-rendered yet.
    const state = useControllableState(() => props.open, props.defaultOpen);
    const open = computed(() => !props.disabled && state.current.value);
    // The open state as rendered, read by timers and handlers; synced at each render and moved ahead by setOpen so two
    // calls in one event see each other.
    let openNow = open.value;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const clear = () => { if (timer !== undefined) clearTimeout(timer); timer = undefined; };
    const setOpen = (next: boolean) => {
      if (next === openNow) return;
      openNow = next;
      if (!next) markTooltipClosed();
      state.set(next);
      emit("update:open", next);
      emit("openChange", next);
    };
    const show = (wait: number) => { clear(); if (wait <= 0) setOpen(true); else timer = setTimeout(() => setOpen(true), wait); };
    const hide = () => { clear(); setOpen(false); };
    // Closing from inside the tooltip (its X, or Escape while the X has focus) would drop focus on <body> as the X goes:
    // focus goes back to the trigger instead, without the keyboard focus opening the tooltip again.
    const anchorRef = shallowRef<HTMLElement | null>(null);
    let returningFocus = false;
    const hideToTrigger = () => {
      hide();
      const trigger = tooltipTrigger(anchorRef.value);
      if (!trigger) return;
      returningFocus = true;
      trigger.focus({ preventScroll: true });
      returningFocus = false;
    };
    // Hiding fades out at XFast (tooltip.css); Escape dismisses at once.
    const presence = usePresence(() => open.value, TOOLTIP_EXIT_MS);
    const escaped = ref(false);
    watch(open, (isOpen) => { if (isOpen) escaped.value = false; }, { flush: "sync" });
    // Above or below its trigger the tooltip is centred on it, and moves along near the edge of what shows it (core).
    const shift = ref(0);
    const measure = () => {
      const next = tooltipShift(presence.value.mounted ? document.getElementById(id) : null, props.placement, shift.value);
      if (next !== shift.value) shift.value = next;
    };
    onMounted(measure);
    onUpdated(measure);
    onBeforeUnmount(clear);
    // Focus on a control nested in the trigger (a Button inside a Box) opens the tooltip too: that control is described
    // by it while it is open, as the wrapper it sits in has no role to carry it.
    const focused = shallowRef<HTMLElement | null>(null);
    onMounted(() => {
      watch(open, (isOpen, _was, onCleanup) => {
        if (!isOpen) return;
        const onKey = (event: KeyboardEvent) => {
          if (event.key !== "Escape") return;
          escaped.value = true;
          if (document.activeElement?.closest(".zen-tooltip--floating") && anchorRef.value?.contains(document.activeElement)) hideToTrigger();
          else hide();
        };
        document.addEventListener("keydown", onKey);
        onCleanup(() => document.removeEventListener("keydown", onKey));
      }, { immediate: true });
      watch([open, focused] as const, ([isOpen, target], _was, onCleanup) => {
        const undo = isOpen ? describeFocusedTrigger(target, id) : undefined;
        if (undo) onCleanup(undo);
      }, { immediate: true, flush: "post" });
    });

    const onPointerenter = (event: PointerEvent) => { if (event.pointerType !== "touch") show(hoverWait(props.delay)); };
    const onFocusin = (event: FocusEvent) => {
      const target = event.target as HTMLElement;
      focused.value = target;
      if (!returningFocus && target.matches(":focus-visible")) show(0);
    };
    return () => {
      const isOpen = open.value;
      openNow = isOpen;
      // A closable tooltip stays until its X (or Escape) closes it.
      const hideOnLeave = props.closable ? undefined : hide;
      const nodes = slots.default?.();
      const element = singleElement(nodes);
      const own = element?.props?.["aria-describedby"] as string | undefined;
      const trigger = element ? cloneVNode(element, { "aria-describedby": tooltipDescribedBy(own, isOpen ? id : undefined) }) : nodes;
      const floating = tooltipFloatingAttributes({ open: isOpen, closable: props.closable, placement: props.placement, shift: shift.value });
      const content = slotContent(slots.content) ?? props.content;
      return h("span", {
        ...dataAttrs(attrs),
        ref: (el: unknown) => { anchorRef.value = el as HTMLElement | null; },
        class: ["zen-tooltip-anchor", attrs.class],
        onPointerenter,
        onPointerleave: hideOnLeave,
        onFocusin,
        onFocusout: () => { focused.value = null; hideOnLeave?.(); },
        onPointerdown: props.closable ? undefined : hide,
      }, [
        h(InsideTooltip, null, { default: () => [trigger] }),
        presence.value.mounted && !(escaped.value && !isOpen)
          ? h(TooltipSurface, {
            id,
            role: floating.role,
            color: props.color,
            size: tooltipSizeKey(props.size),
            class: "zen-tooltip--floating",
            "data-placement": floating["data-placement"],
            "data-state": floating["data-state"],
            style: floating.style,
            onClose: props.closable ? hideToTrigger : undefined,
          }, { default: () => [content] })
          : null,
      ]);
    };
  },
});
