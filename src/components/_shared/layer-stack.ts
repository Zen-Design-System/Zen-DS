/**
 * Open dismissable layers (Popover, Menu, Select list, DatePicker, Chip and Chat popups, the Sidebar flyout), framework-
 * free (the web core; React's useDismissableLayer in layers.ts and the Vue port's draw from it). A layer that opens while
 * another is open is nested in it (Radix DismissableLayer, Base UI FloatingTree): its surface is usually portalled, so it
 * is not inside the parent's DOM, but a press inside it is not "outside" the parent. Unrelated popovers do not stay open
 * together (claimExclusivePopover), so every later layer is a descendant.
 */
export type LayerEntry = { order: number; nodes: () => Array<Element | null | undefined> };
const layers = new Set<LayerEntry>();
let opened = 0;

/** A new layer entry, ordered after every layer opened before it (take it when the layer opens: a parent before its child). */
export function openLayerEntry(nodes: () => Array<Element | null | undefined> | null | undefined): LayerEntry {
  return { order: ++opened, nodes: () => nodes() ?? [] };
}

/** Registers the entry while its layer is open; returns the removal. */
export function addLayer(entry: LayerEntry): () => void {
  layers.add(entry);
  return () => { layers.delete(entry); };
}

/** True when `target` is neither in this layer's own nodes (its surface and trigger) nor in a layer opened after it. */
export function isOutsideLayer(self: LayerEntry | null, target: Node | null): boolean {
  if (!target || !self) return false;
  for (const layer of [self, ...layers]) {
    if (layer.order >= self.order && layer.nodes().some((node) => node?.contains(target))) return false;
  }
  return true;
}
