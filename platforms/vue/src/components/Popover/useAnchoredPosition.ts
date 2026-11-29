import { onBeforeUnmount, onMounted, shallowRef, toValue, watch, type MaybeRefOrGetter, type ShallowRef } from "vue";
import { sameAnchoredPlacement, watchAnchoredPlacement, type AnchoredPlacement, type AnchoredPositionOptions } from "@zen-ds/core";
import { resolveElement, type ElementSource } from "../../_shared/element-ref";

export { clampAnchoredLeft, resolveAnchoredAlign, resolveAnchoredSide, type AnchoredAlign, type AnchoredPlacement, type AnchoredPositionOptions, type AnchoredSide, type AnchoredStyle } from "@zen-ds/core";

/**
 * Places an absolutely positioned surface (Popover, Date Picker) against its anchor box (React: useAnchoredPosition, with
 * the same arguments): below it, `gap` px away, or above it when there is not enough room below and more room above;
 * aligned to the anchor's start edge, or its end edge when only that fits on opening, shifted into view when its edge does
 * not fit. While `active` it re-measures on scroll, resize and when the surface changes size, and keeps the side it opened
 * on until that side would cut it off. The measuring is the core's watchAnchoredPlacement, as React's.
 *
 * `surfaceRef` is a template ref (or a getter); `active` and `options` may be refs or getters. Returns the placement as a
 * shallow ref: `side`, `align` and `style` (offsets in px numbers or "auto", plus `--zen-anchor-width`).
 */
export function useAnchoredPosition(surfaceRef: ElementSource, active: MaybeRefOrGetter<boolean>, options: MaybeRefOrGetter<AnchoredPositionOptions> = {}): ShallowRef<AnchoredPlacement> {
  const placement = shallowRef<AnchoredPlacement>({ side: "bottom", align: toValue(options).align ?? "start" });
  let stop: (() => void) | undefined;
  const halt = () => { stop?.(); stop = undefined; };
  onMounted(() => {
    watch(
      [() => toValue(active), () => resolveElement(surfaceRef), () => toValue(options).gap ?? 4, () => toValue(options).align ?? "start", () => toValue(options).trackAnchorWidth ?? false, () => toValue(options).cover ?? false],
      ([isActive, surface, gap, align, trackAnchorWidth, cover]) => {
        halt();
        if (!isActive || !surface) return;
        // The latest `anchor` on every measure, as React's stable callback.
        stop = watchAnchoredPlacement(surface, { anchor: () => toValue(options).anchor?.(), gap, align, trackAnchorWidth, cover }, (next) => {
          if (!sameAnchoredPlacement(placement.value, next)) placement.value = next;
        });
      },
      { immediate: true, flush: "post" },
    );
  });
  onBeforeUnmount(halt);
  return placement;
}
