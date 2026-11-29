import { computed, h, inject, onMounted, onUnmounted, ref, shallowRef, Teleport, toValue, watch, type ComputedRef, type InjectionKey, type MaybeRefOrGetter, type VNode, type VNodeChild } from "vue";
import { modalFieldSelector, modalIsOpen, openPopupTrigger, overlayHostOf, startModal } from "@zen-ds/core";
import { usePortalContainer, ZenPortal } from "../components/Portal/Portal";

/*
 * The modal machinery of Dialog, ModalForm, a modal SidePanel and BottomSheet (React: Dialog/Dialog.tsx `useModal`,
 * `useOverlayHost`, and _shared/overlay.ts InlineOverlayContext). The behaviour itself is the web core's `startModal`
 * (Dialog/modal.ts), which React runs too, so focus, Tab, Escape, scroll lock and `inert` change the page the same way.
 *
 * How a component uses them (Dialog.ts is the reference):
 *   const presence = usePresence(() => shown, 200);
 *   const host = useOverlayHost(() => presence.value.mounted);           // finds a device frame from an anchor
 *   useModal(() => shown && host.ready.value, panel, () => dismissible, setOpen, () => initialSelector,
 *     () => ({ isolate: true, container: host.container.value }));       // runs while open and placed
 *   render: [host.anchor(), host.ready.value ? host.place(overlay) : null]
 * `panel` is the dialog element (a shallowRef bound with `ref:` on it). Nothing renders on the server: the anchor waits
 * for the client mount, so the server HTML is React's (empty). `modalFieldSelector` (the fields a modal focuses first),
 * `modalIsOpen()` (a modal owns Escape now) and `openPopupTrigger` (an Escape on an open popup's trigger is the popup's)
 * are the core's, re-exported for components that only need those (Menu, Chat, AppShell, SidePanel).
 */
export { modalFieldSelector, modalIsOpen, openPopupTrigger };

/**
 * True where an overlay renders in place instead of through the portal (React: InlineOverlayContext): AppShell's aside,
 * when it opens as the modal SidePanel, sits next to the shell like the navigation drawer. AppShell provides it.
 */
export const inlineOverlayKey: InjectionKey<() => boolean> = Symbol("zen-inline-overlay");

/** Whether the nearest provider renders overlays in place, read at render time; false outside one. */
export const useInlineOverlay = (): (() => boolean) => inject(inlineOverlayKey, () => false);

export interface ModalIsolation {
  /** Portalled modals: make everything outside the panel inert while it is open. Inline ones leave it off. */
  isolate?: boolean;
  /** The element the modal is teleported into (useOverlayHost's `container`), so isolation starts at the right level. */
  container?: Element | null;
}

/**
 * Shared modal behaviour while `open` (true once the panel is placed): focus the first target (`data-autofocus`, else
 * `initialSelector`'s first match, else the panel), trap Tab, Escape calls `onOpenChange(false)` (when `dismissible`),
 * page scroll is locked, the page outside is inert (`isolate`), and on close focus returns to the opener. Only the
 * topmost open modal answers Escape and Tab. It starts after the DOM is patched (a post-flush watcher, React's effect)
 * and restarts when its inputs change, as React's effect does.
 */
export function useModal(
  open: MaybeRefOrGetter<boolean>,
  panel: MaybeRefOrGetter<HTMLElement | null | undefined>,
  dismissible: MaybeRefOrGetter<boolean>,
  onOpenChange: (open: boolean) => void,
  initialSelector: MaybeRefOrGetter<string>,
  isolation: MaybeRefOrGetter<ModalIsolation> = {},
): void {
  // Active once the panel is there too: an inline sheet that mounts open renders its panel a tick after mounting (its
  // first render waits for the client), and the modal must start on that panel, not on nothing.
  const inputs = () => [toValue(open) && Boolean(toValue(panel)), toValue(dismissible), toValue(initialSelector), toValue(isolation).isolate ?? false, toValue(isolation).container ?? null] as const;
  let stop: (() => void) | null = null;
  let started: readonly unknown[] | null = null;
  // Runs on mount and on every change, once per set of inputs (an inline sheet open at mount must not start twice: the
  // second start would take the panel itself for the opener).
  const sync = () => {
    const now = inputs();
    if (started && now.every((value, index) => Object.is(value, started?.[index]))) return;
    stop?.();
    stop = null;
    started = now;
    const [active, dismiss, selector, isolate, container] = now;
    if (active) stop = startModal(toValue(panel) ?? null, { dismissible: dismiss, onOpenChange, initialSelector: selector, isolate, container });
  };
  onMounted(sync);
  watch(inputs, sync, { flush: "post" });
  onUnmounted(() => {
    stop?.();
    stop = null;
  });
}

export interface OverlayHost {
  /** True when the overlay renders in a device frame (`data-contained` on its scrim). */
  contained: ComputedRef<boolean>;
  /** True once the place is known: render the overlay (and start the modal) only then. */
  ready: ComputedRef<boolean>;
  /** Where `place` renders: the device frame, else the ZenPortal container. */
  container: ComputedRef<Element | null>;
  /** The empty <template> to render in place while mounted: the search for a device frame starts from it. */
  anchor: () => VNode | null;
  /** Teleports the overlay into the device frame, else into the Zen portal. */
  place: (overlay: VNodeChild) => VNode;
}

/**
 * Where a Dialog, ModalForm, modal SidePanel or BottomSheet renders (React: useOverlayHost). Inside a device frame
 * (`[data-zen-overlay-root]`: a phone preview) it renders in that frame, so it covers that screen only; elsewhere it goes
 * to the page's ZenPortal. A modal has no trigger to start the search from, so an empty <template> rendered in place
 * while the modal is mounted finds the frame; the modal itself renders once the frame is known (after the patch that drew
 * the anchor) and its focus trap starts only then. Nothing renders before the client mount.
 */
export function useOverlayHost(mounted: MaybeRefOrGetter<boolean>): OverlayHost {
  const client = ref(false);
  onMounted(() => { client.value = true; });
  const live = () => toValue(mounted) && client.value;
  const anchorElement = shallowRef<HTMLTemplateElement | null>(null);
  const host = shallowRef<HTMLElement | null | undefined>(undefined);
  watch(live, (now) => { host.value = now ? overlayHostOf(anchorElement.value) : undefined; }, { flush: "post" });
  const portalContainer = usePortalContainer();
  return {
    contained: computed(() => Boolean(host.value)),
    ready: computed(() => live() && host.value !== undefined),
    container: computed<Element | null>(() => host.value ?? portalContainer.value),
    anchor: () => (live() ? h("template", { ref: anchorElement, "data-zen-overlay-anchor": "" }) : null),
    place: (overlay) => (host.value ? h(Teleport, { to: host.value }, [overlay]) : h(ZenPortal, null, { default: () => [overlay] })),
  };
}
