import { typographyStyles } from "../../tokens/typography.generated";
import { scaleKey } from "../_shared/scale";

/*
 * Segmented's framework-free part (the web core, src/core): levels and their alias, sizes, what a segment draws for its
 * props (state, label style, counter colour) and how the group keeps the selected segment in view. React's Segmented
 * and the Vue port both draw from it (tools/code-languages/vue-parity.mjs).
 */

// Black-Overlay and White-Overlay: the control on a colour band or photo, in static tokens (as Button's overlay levels).
export const segmentedLevels = ["primary", "secondary", "black-overlay", "white-overlay"] as const;
// The Figma component set only contains Small and Medium.  Keep the public
// axis in lockstep with that set so consumers cannot render a non-design
// variant (the old XSmall branch was a platform-only invention).
export const segmentedSizes = ["small", "medium"] as const;
export const segmentedStates = ["default", "hover", "focused", "disabled"] as const;
/** A Figma level, or `"overlay"`: the default overlay, Black-Overlay. */
export type SegmentedLevel = (typeof segmentedLevels)[number] | "overlay";
/** Short (canonical) or long Figma spelling — both render the same. */
export type SegmentedSize = "sm" | "md" | "small" | "medium";
export type SegmentedState = (typeof segmentedStates)[number];

/** `"overlay"` is the default overlay level, Black-Overlay. */
export const resolveSegmentedLevel = (level: SegmentedLevel) => (level === "overlay" ? "black-overlay" : level);

/** The `data-size` key of a size spelling. */
export const segmentedSize = (size: SegmentedSize) => scaleKey(size, segmentedSizes);

/** An option's segment is disabled by its own `disabled` or its State=Disabled; callers or in the whole control's
 *  `disabled` (`disabled || segmentedOptionDisabled(option)`, the form Studio's part props read as passed through). */
export const segmentedOptionDisabled = (option: { disabled?: boolean; state?: SegmentedState }) =>
  option.disabled || option.state === "disabled";

/**
 * One segment's look. Counter colours follow Figma: unselected → Neutral/Subtle; selected Primary → Inverse/Solid;
 * selected Secondary → Neutral/Solid. Overlays: unselected → On-Color (White/Solid); selected → Neutral/Solid, pinned to
 * Black/Solid in segmented.css for dark mode.
 */
export function segmentedItemModel({ level: levelProp, size: sizeProp, state, disabled, selected }: { level: SegmentedLevel; size: SegmentedSize; state: SegmentedState; disabled?: boolean; selected: boolean }) {
  const size = segmentedSize(sizeProp);
  const level = resolveSegmentedLevel(levelProp);
  return {
    size,
    state: (disabled || state === "disabled" ? "disabled" : state) as SegmentedState,
    labelClass: `zen-segmented__label ${typographyStyles[size === "small" ? "Body/Small/Bold" : "Body/Base/Bold"]}`,
    counterTheme: (level.endsWith("overlay") && !selected ? "on-color" : selected && level === "primary" ? "inverse" : "neutral") as "on-color" | "inverse" | "neutral",
    counterBackground: (selected ? "solid" : "subtle") as "solid" | "subtle",
  };
}

/**
 * A Segmented wider than its container scrolls sideways (segmented.css). When the selection changes (or on mount), bring
 * the selected segment into view inside the group only; scrollIntoView would scroll the page as well. `shown` is the
 * segment brought into view last time (nothing to do while it is still the selected one); returns the new one.
 */
export function revealSelectedSegment(group: HTMLElement | null, shown: Element | null): Element | null {
  const item = group?.querySelector('.zen-segmented__item[data-selected="true"]');
  if (!group || !item || item === shown) return shown;
  if (group.scrollWidth <= group.clientWidth) return item;
  const box = group.getBoundingClientRect();
  const rect = item.getBoundingClientRect();
  // Rects are in screen pixels; scrollLeft and the padding are in the group's own CSS pixels. They differ under a scaled
  // ancestor (a device preview's transform), where the segment would stop short of the edge, so convert.
  const scale = box.width / group.offsetWidth || 1;
  const inset = (parseFloat(getComputedStyle(group).paddingInlineStart) || 0) * scale;
  if (rect.left < box.left + inset) group.scrollLeft -= (box.left + inset - rect.left) / scale;
  else if (rect.right > box.right - inset) group.scrollLeft += (rect.right - (box.right - inset)) / scale;
  return item;
}
