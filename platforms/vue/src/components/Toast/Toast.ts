import { defineComponent, h, inject, isVNode, onMounted, provide, ref, shallowRef, Teleport, watch, type PropType, type SlotsType, type VNode, type VNodeChild } from "vue";
import {
  acquireToastLayer,
  liveToastRows,
  nextToastRows,
  overflowToasts,
  runToastAction,
  runToastClocks,
  toastCaptionClass,
  toastClocks,
  toastExitEnded,
  toastIdOf,
  toastModel,
  toastRowsOf,
  toastStackAttributes,
  toastTitleClass,
  withoutExitedRow,
  withoutToast,
  withToast,
  TOAST_EXIT_FALLBACK_MS,
  type IconName,
  type ToastClock,
  type ToastId,
  type ToastPlacement,
  type ToastRow,
  type ToastType,
} from "@zen-ds/core";
import "../../_shared/core-icons";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { iconPart } from "../../_shared/icon";
import { slotContent } from "../../_shared/slots";
import { toastKey } from "../../_shared/toast";
import { useIconTooltip } from "../../_shared/tooltip";
import { Button } from "../Button/Button";
import { Icon } from "../Icon/Icon";
import { usePortalContainer } from "../Portal/Portal";

export { toastTypes, type ToastPlacement, type ToastType } from "@zen-ds/core";

/** Text or a vnode: what a toast's title, caption and action label hold in data an app keeps in a ref. */
type ToastText = string | number | VNode;

/**
 * Figma Actions: one Small button. Pressing it runs `onClick`, then dismisses the toast through its close handler, so Undo
 * or View never leaves a stale toast. `keepOpen: true` leaves it open (the action updates this toast in place).
 */
interface ToastAction {
  label: ToastText;
  onClick?: () => void;
  keepOpen?: boolean;
}

/** A toast in a ToastStack (React: ToastItem): a Toast's props as data, its `id` and how long it stays. */
export interface ToastItem {
  id: ToastId;
  /** Auto-dismiss after this many ms; `null` keeps it until closed. Defaults to the stack's duration (longer with an action). */
  duration?: number | null;
  type?: ToastType;
  /** Figma Title (Body/Base/Bold). */
  title?: ToastText;
  /** Figma Caption (Body/Small/Regular). */
  children?: ToastText;
  /** `true` (default) shows the type's icon, `false` hides it; an icon name or a vnode replaces it. */
  icon?: boolean | IconName | VNode;
  action?: ToastAction;
  /** Accessible name of the close control. Default: the stack's `closeLabel`, else the locale's "Dismiss". */
  closeLabel?: string;
}

/** Everything a Toast takes (type, title, children, action, duration…); `id` is optional (reuse one to replace a toast). */
export type ToastOptions = Omit<ToastItem, "id"> & { id?: ToastId };

export interface ToastApi {
  /** Shows a toast and returns its id. */
  toast: (options: ToastOptions) => ToastId;
  dismiss: (id: ToastId) => void;
  dismissAll: () => void;
}

/**
 * Figma Toast-Message (1579:13276), React: Toast. The Popover surface with the type's icon, the Title over the Caption
 * (the default slot), one Small action and the close control. `title` takes text or a slot of the same name; `icon` true
 * (the type's), false, an icon name or the `icon` slot; the close control shows with `@close`. Only `data-*` attributes
 * reach the root, as in React.
 *
 *   <Toast type="positive" title="Project published" :action="{ label: 'View', onClick: open }" @close="hide" />
 */
export const Toast = defineComponent({
  name: "Toast",
  inheritAttrs: false,
  props: {
    type: { type: String as PropType<ToastType> },
    /** Figma Title (Body/Base/Bold); the `title` slot takes any content. */
    title: { type: [String, Number] },
    /** `true` (default) shows the type's icon, `false` hides it; an icon name replaces it, as does the `icon` slot. */
    icon: { type: [Boolean, String] as PropType<boolean | IconName>, default: true },
    /** Figma Actions: one Small button; it runs `onClick`, then closes the toast (unless `keepOpen`). */
    action: { type: Object as PropType<ToastAction> },
    /**
     * Shows the close control (icon-x-small-line); `@close` sets it. A prop rather than an emit so the control appears and
     * goes with the listener, as in React.
     */
    onClose: { type: Function as PropType<() => void> },
    /** Accessible name of the close control. Default: the locale's "Dismiss". */
    closeLabel: { type: String },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild; title?: () => VNodeChild; icon?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const labels = useZenLabels();
    let closeName = "";
    const closeTip = useIconTooltip(() => (props.onClose ? closeName : false));
    return () => {
      const toast = toastModel({ type: props.type, closeLabel: props.closeLabel, labels: labels.value });
      closeName = toast.closeLabel;
      const iconSlot = slotContent(slots.icon);
      const leading = iconSlot ?? (props.icon === true ? h(Icon, { name: toast.icon, decorative: true }) : props.icon ? iconPart(undefined, props.icon) : null);
      const title = slotContent(slots.title) ?? props.title;
      const caption = slotContent(slots.default);
      const action = props.action;
      return h("div", { ...dataAttrs(attrs), class: ["zen-toast", attrs.class], "data-type": toast.type, role: toast.role }, [
        leading ? h("span", { class: "zen-toast__icon", "aria-hidden": "true" }, [leading]) : null,
        h("div", { class: "zen-toast__body" }, [
          h("div", { class: "zen-toast__content" }, [
            title ? h("span", { class: toastTitleClass }, [title]) : null,
            caption ? h("span", { class: toastCaptionClass }, [caption]) : null,
          ]),
          action
            ? h(Button, { class: "zen-toast__action", appearance: toast.button.appearance, level: toast.button.level, size: "sm", onClick: () => runToastAction(action, props.onClose) }, () => [action.label])
            : null,
        ]),
        props.onClose
          ? h("button", closeTip.bind({ type: "button", class: "zen-toast__close", "aria-label": toast.closeLabel, onClick: () => props.onClose?.() }), [h(Icon, { name: "icon-x-small-line", decorative: true }), closeTip.tooltip()])
          : null,
      ]);
    };
  },
});

/** A toast item as the Toast it draws: text as props, vnodes as the slots of the same name. */
function toastOf(item: ToastItem, closeLabel: string | undefined, onClose: () => void) {
  const { id: _id, duration: _duration, title, children, icon, ...rest } = item;
  return h(Toast, {
    ...rest,
    title: isVNode(title) ? undefined : title,
    icon: isVNode(icon) ? undefined : icon,
    closeLabel: rest.closeLabel ?? closeLabel,
    onClose,
  }, {
    ...(children !== undefined && children !== null ? { default: () => [children] } : {}),
    ...(isVNode(title) ? { title: () => [title] } : {}),
    ...(isVNode(icon) ? { icon: () => [icon] } : {}),
  });
}

/**
 * Toast queue with motion (React: ToastStack): a new toast rises in from the screen edge while its row opens; a leaving
 * toast fades and shrinks in place, then its row closes so the others slide over. Each toast counts down from when it
 * appears (longer with an action); hovering or focusing the stack pauses them. A fixed stack is teleported, after mount,
 * into a layer shared by every stack in the Zen portal container; `inline` renders it in place. `@dismiss` (with the id)
 * asks the owner to remove a toast that timed out, was closed or ran its action; it may come again for an id already
 * removed. Only `data-*` attributes reach the stack's root, as in React.
 */
export const ToastStack = defineComponent({
  name: "ToastStack",
  inheritAttrs: false,
  props: {
    toasts: { type: Array as PropType<readonly ToastItem[]>, required: true },
    placement: { type: String as PropType<ToastPlacement>, default: "bottom-center" },
    /** Default auto-dismiss (ms). Toasts with an action get +3s; timers pause while the stack is hovered or focused. */
    duration: { type: Number, default: 5000 },
    /** Most toasts shown at once; older ones are dismissed. */
    max: { type: Number, default: 3 },
    /** Render in place (e.g. inside a demo card) instead of the fixed viewport layer. */
    inline: { type: Boolean, default: false },
    /** Accessible name of every toast's close button (a toast's own `closeLabel` wins). Default: the locale's "Dismiss". */
    closeLabel: { type: String },
  },
  emits: {
    /** A toast timed out, its close button was pressed or its action ran (unless `action.keepOpen`): remove it. */
    dismiss: (_id: ToastId) => true,
  },
  setup(props, { attrs, emit }) {
    // Rendered rows keep their position; a toast removed from `toasts` stays as "closing" until its exit animation ends.
    const rows = shallowRef<ToastRow<ToastItem>[]>(toastRowsOf(props.toasts));
    const paused = ref(false);
    const dismiss = (id: ToastId) => emit("dismiss", id);
    const removeRow = (id: ToastId) => { rows.value = withoutExitedRow(rows.value, id); };
    // The list as the effects below read it: a new array, or the same one changed in place, is a change.
    const list = () => [...props.toasts];
    let clocks = new Map<ToastId, ToastClock<ToastItem>>();
    const container = usePortalContainer();
    const layer = shallowRef<HTMLElement | null>(null);
    onMounted(() => {
      watch(list, (toasts, _was, onCleanup) => {
        rows.value = nextToastRows(rows.value, toasts);
        const timer = setTimeout(() => { rows.value = liveToastRows(rows.value, toasts); }, TOAST_EXIT_FALLBACK_MS);
        onCleanup(() => clearTimeout(timer));
      }, { immediate: true });
      // Enforce max: the oldest overflow toasts are dismissed.
      watch([list, () => props.max] as const, ([toasts, max]) => { overflowToasts(toasts, max).forEach((toast) => dismiss(toast.id)); }, { immediate: true });
      // Auto-dismiss: a new or closed toast never restarts the others; a pause keeps the time each one had left.
      watch([list, paused, () => props.duration] as const, ([toasts, isPaused, duration], _was, onCleanup) => {
        clocks = toastClocks(clocks, toasts, duration);
        if (!isPaused) onCleanup(runToastClocks(clocks, dismiss));
      }, { immediate: true });
      // The fixed layer for this placement in the portal container, shared with the other stacks there.
      watch([() => (props.inline ? null : container.value), () => props.placement] as const, ([target, placement], _was, onCleanup) => {
        if (!target) return;
        const acquired = acquireToastLayer(target, placement);
        layer.value = acquired.layer;
        onCleanup(acquired.release);
      }, { immediate: true });
    });
    return () => {
      const stack = h("div", {
        ...dataAttrs(attrs),
        class: ["zen-toast-stack", attrs.class],
        ...toastStackAttributes({ placement: props.placement, inline: props.inline, empty: !rows.value.length }),
        onPointerenter: () => { paused.value = true; },
        onPointerleave: () => { paused.value = false; },
        onFocusin: () => { paused.value = true; },
        onFocusout: (event: FocusEvent) => { if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) paused.value = false; },
      }, rows.value.map(({ item, exiting }) => h("div", {
        key: item.id,
        class: "zen-toast-stack__item",
        "data-state": exiting ? "closing" : "open",
        inert: exiting,
        "aria-hidden": exiting || undefined,
        onAnimationend: (event: AnimationEvent) => {
          // The row's collapse ends the exit; with reduced motion the row does not animate, so the toast's fade does.
          if (exiting && toastExitEnded(event.currentTarget as HTMLElement, event.target, event.animationName)) removeRow(item.id);
        },
      }, [h("div", { class: "zen-toast-stack__clip" }, [toastOf(item, props.closeLabel, () => dismiss(item.id))])])));
      if (props.inline) return stack;
      return layer.value ? h(Teleport, { to: layer.value }, [stack]) : null;
    };
  },
});

/**
 * Owns the toast queue and renders one ToastStack (React: ToastProvider). ZenProvider already includes it (the outermost
 * provider), so apps only call useToast(); render ToastProvider yourself only outside a ZenProvider. The stack mounts with
 * the first toast, so an idle provider adds nothing to the DOM.
 */
export const ToastProvider = defineComponent({
  name: "ToastProvider",
  inheritAttrs: false,
  props: {
    placement: { type: String as PropType<ToastPlacement> },
    /** Default auto-dismiss in ms (toasts with an action get +3s). */
    duration: { type: Number },
    /** Most toasts on screen at once. */
    max: { type: Number },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { slots }) {
    const toasts = shallowRef<ToastItem[]>([]);
    const used = ref(false);
    let counter = 0;
    const dismiss = (id: ToastId) => { toasts.value = withoutToast(toasts.value, id); };
    const dismissAll = () => { toasts.value = []; };
    const toast = (options: ToastOptions) => {
      counter += 1;
      const id = toastIdOf(options.id, counter);
      used.value = true;
      toasts.value = withToast(toasts.value, { ...options, id });
      return id;
    };
    provide(toastKey, { toast, dismiss, dismissAll });
    return () => [
      slots.default?.(),
      used.value ? h(ToastStack, { toasts: toasts.value, placement: props.placement, duration: props.duration, max: props.max, onDismiss: dismiss }) : null,
    ];
  },
});

/**
 * Show feedback after an action (React: useToast). Call it in `setup()`; it needs a ZenProvider (or ToastProvider) above.
 *
 *   const { toast } = useToast();
 *   toast({ type: "positive", title: "Invite sent" });
 */
export function useToast(): ToastApi {
  const api = inject(toastKey, null);
  if (!api) throw new Error("useToast() needs a <ZenProvider> (or <ToastProvider>) above this component.");
  return api;
}
