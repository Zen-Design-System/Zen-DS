import { useLayoutEffect, useState, type CSSProperties, type RefObject } from "react";
import { flushSync } from "react-dom";
import { visibleBounds } from "../_shared/layer-space";
import { useStableCallback } from "../_shared/use-stable-callback";
import { sameAnchoredPlacement, watchAnchoredPlacement, type AnchoredAlign, type AnchoredPlacement, type AnchoredPositionOptions, type AnchoredSide } from "./model";

// The placement maths lives in model.ts (the web core, shared with the Vue port); re-exported for old imports.
export { clampAnchoredLeft, resolveAnchoredAlign, resolveAnchoredSide, type AnchoredAlign, type AnchoredPositionOptions, type AnchoredSide } from "./model";

// visibleBounds lives in _shared/layer-space.ts (framework-free, so the web ports share it); re-exported for old imports.
export { visibleBounds };

/**
 * Places an absolutely positioned surface (Popover, Date Picker) against its anchor box: below it,
 * `gap` px away, or above it when there is not enough room below and more room above. Horizontally
 * it aligns to the anchor's start edge, or its end edge when only that fits on opening, and is shifted into view when its
 * edge does not fit (clampAnchoredLeft; resolveAnchoredAlign keeps the edge while open).
 * It re-measures while open on scroll, resize and when the surface changes size, in the same frame (no lag behind an
 * anchor in a scrolling panel), and keeps the side it opened on until that side would cut it off
 * (resolveAnchoredSide). Surfaces that are not `position: absolute` (inline pickers, Bunk-Action bars) are left alone.
 * The measuring is the core's watchAnchoredPlacement (model.ts).
 */
export function useAnchoredPosition(surfaceRef: RefObject<HTMLElement | null>, active: boolean, { anchor, gap = 4, align = "start", trackAnchorWidth = false, cover = false }: AnchoredPositionOptions = {}) {
  const [placement, setPlacement] = useState<{ side: AnchoredSide; align: AnchoredAlign; style?: CSSProperties }>({ side: "bottom", align });
  // Stable identity, always the latest `anchor` (updated in an insertion effect, so before this layout effect runs): an
  // inline anchor function on every render neither re-runs the measuring effect nor is read stale.
  const getAnchor = useStableCallback(anchor);

  useLayoutEffect(() => {
    if (!active) return undefined;
    const surface = surfaceRef.current;
    if (!surface) return undefined;
    // Scroll, resize and observer updates arrive outside React: flushSync lands the new placement before the frame paints.
    return watchAnchoredPlacement(
      surface,
      { anchor: getAnchor, gap, align, trackAnchorWidth, cover },
      (next) => setPlacement((current) => (sameAnchoredPlacement(current as AnchoredPlacement, next) ? current : next as { side: AnchoredSide; align: AnchoredAlign; style?: CSSProperties })),
      (run) => flushSync(run),
    );
  }, [active, surfaceRef, gap, align, getAnchor, trackAnchorWidth, cover]);

  return placement;
}
