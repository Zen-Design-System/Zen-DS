// Figma's GLASS effect on a Vue element (React: components/_shared/liquid-glass.ts). The core's attachGlass draws it.
import { onBeforeUnmount, watch, type ComponentPublicInstance } from "vue";
import { attachGlass, canRefract, glassStyles, type GlassStyleName } from "@zen-ds/core";
import { useZen } from "./context";

/**
 * A function ref that gives its elements Figma's GLASS effect `style` while `enabled()` holds; one ref can go on several
 * elements (each gets its own filter). Without Chromium it does nothing and the element keeps its CSS frost. A theme
 * switch re-attaches the glass, so its light is read again under the new mode, as React's does. Keep the ref on its
 * element and let `enabled` turn the glass off: Vue's null call does not say which element lost the ref, so the glass
 * leaves an element only when it leaves the document.
 */
export function useLiquidGlass(style: GlassStyleName, enabled: () => boolean) {
  const zen = useZen();
  const elements = new Set<HTMLElement>();
  const cleanups = new Map<HTMLElement, () => void>();
  const detach = (element: HTMLElement) => {
    cleanups.get(element)?.();
    cleanups.delete(element);
  };
  const attach = (element: HTMLElement) => {
    detach(element);
    if (enabled() && canRefract()) cleanups.set(element, attachGlass(element, glassStyles[style]));
  };
  // Elements that left the document (Vue calls a function ref with null as one goes, before it is removed).
  const prune = () => {
    for (const element of [...elements]) if (!element.isConnected) { detach(element); elements.delete(element); }
  };
  // After the patch: the glass reads the element's new data-* look (its light strength) from the computed style.
  watch(() => [enabled(), zen?.theme], () => { for (const element of elements) attach(element); }, { flush: "post" });
  onBeforeUnmount(() => {
    for (const element of elements) detach(element);
    elements.clear();
  });
  return (target: Element | ComponentPublicInstance | null) => {
    if (!target) { void Promise.resolve().then(prune); return; }
    const element = "$el" in target ? (target.$el as Element | null) : target;
    if (!(element instanceof HTMLElement) || elements.has(element)) return;
    elements.add(element);
    attach(element);
  };
}
