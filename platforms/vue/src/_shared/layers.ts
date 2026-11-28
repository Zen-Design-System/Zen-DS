import { onBeforeUnmount, onMounted, watch } from "vue";
import { addLayer, isOutsideLayer, openLayerEntry, type LayerEntry } from "@zen-ds/core";

/**
 * Registers a dismissable layer while `open` (React: components/_shared/layers.ts useDismissableLayer; the registry and the
 * nesting rule are the core's layer-stack) and returns `isOutside(target)`: true when the target is neither in this
 * layer's own nodes (its surface and trigger) nor in a layer opened after it. Use it in the light-dismiss pointer handler.
 * The order is taken when the layer opens (a parent's watcher runs before its child's, as React's render order); the
 * entry joins the registry only in the browser.
 */
export function useDismissableLayer(open: () => boolean, nodes: () => Array<Element | null | undefined>): (target: Node | null) => boolean {
  let entry: LayerEntry | null = null;
  let remove: (() => void) | undefined;
  let mounted = false;
  const join = () => { if (mounted && entry && !remove) remove = addLayer(entry); };
  const leave = () => { remove?.(); remove = undefined; entry = null; };
  watch(open, (isOpen) => {
    if (!isOpen) { leave(); return; }
    entry ??= openLayerEntry(nodes);
    join();
  }, { immediate: true });
  onMounted(() => { mounted = true; join(); });
  onBeforeUnmount(leave);
  return (target) => isOutsideLayer(entry, target);
}
