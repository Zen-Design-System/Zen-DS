import { onBeforeUnmount, onMounted, toValue, unref, watch, type MaybeRef, type MaybeRefOrGetter } from "vue";
import { claimExclusivePopover } from "@zen-ds/core";
import { resolveElement, type ElementSource } from "../../_shared/element-ref";

/**
 * One popover at a time (React: useExclusivePopover, with the same arguments): opening a popover for one object closes
 * any popover that is open for another object (Popover, Menu, DatePicker and any custom popup that calls this). A popover
 * opened from inside another one — its trigger or its own surface sits within the open popover — is nested, so the parent
 * stays open. Only closable popovers take part: pass the close callback (or a ref holding it); always-open previews
 * (none) are ignored. `open` may be a ref or a getter; `rootRef` and `anchorRef` template refs or getters.
 */
export function useExclusivePopover(open: MaybeRefOrGetter<boolean>, close: MaybeRef<(() => void) | undefined>, rootRef: ElementSource, anchorRef?: ElementSource) {
  let release: (() => void) | undefined;
  const leave = () => { release?.(); release = undefined; };
  onMounted(() => {
    watch([() => toValue(open), () => Boolean(unref(close))], ([isOpen, closable]) => {
      leave();
      if (!isOpen || !closable) return;
      const mine = [resolveElement(anchorRef), resolveElement(rootRef)].filter((node): node is HTMLElement => Boolean(node));
      release = claimExclusivePopover({ close: () => { unref(close)?.(); }, root: () => resolveElement(rootRef) }, mine);
    }, { immediate: true, flush: "post" });
  });
  onBeforeUnmount(leave);
}
