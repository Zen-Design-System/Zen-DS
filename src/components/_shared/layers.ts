import { useCallback, useEffect, useRef } from "react";
import { useStableCallback } from "./use-stable-callback";
import { addLayer, isOutsideLayer, openLayerEntry, type LayerEntry } from "./layer-stack";

/*
 * Open dismissable layers (Popover, Menu, Select list, DatePicker, Chip and Chat popups, the Sidebar flyout): the registry
 * and the nesting rule are framework-free in layer-stack.ts (the web core, shared with the Vue port).
 */

/**
 * Registers a layer while `open` and returns `isOutside(target)`: true when the target is neither in this layer's own
 * nodes (its surface and trigger) nor in a layer opened after it. Use it in the light-dismiss pointer handler.
 */
export function useDismissableLayer(open: boolean, nodes: () => Array<Element | null | undefined>): (target: Node | null) => boolean {
  const getNodes = useStableCallback(nodes);
  const entry = useRef<LayerEntry | null>(null);
  // The order is taken while rendering, where a parent renders before its children even when both open in one commit
  // (effects run the other way round). Set once per opening: the lazy-initialisation form React allows for refs.
  if (open && entry.current === null) entry.current = openLayerEntry(getNodes);
  useEffect(() => {
    // Closed: the next opening takes a new order.
    if (!open) { entry.current = null; return undefined; }
    // The entry made while rendering keeps its order through StrictMode's cleanup-and-replay, so a parent stays below
    // the child that opened with it.
    const current = entry.current ?? (entry.current = openLayerEntry(getNodes));
    return addLayer(current);
  }, [open, getNodes]);
  return useCallback((target: Node | null) => isOutsideLayer(entry.current, target), []);
}
