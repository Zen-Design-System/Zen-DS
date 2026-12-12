import { typographyStyles } from "../../tokens/typography.generated";
import { scaleKey } from "../_shared/scale";
import { canSlide, slideOffset, slideTiming } from "../_shared/slide";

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
 * On a phone a Segmented whose segments do not fit shows as a row of chips (ChipGroup): only options that all have a
 * text label and no counter switch (not segments drawn as children, icon-only segments or segments with a counter).
 */
export const segmentedChipable = (options: { label?: unknown; badge?: unknown }[] | undefined) =>
  Boolean(options?.length) && options!.every((option) => option.badge === undefined && option.label !== null && option.label !== undefined && option.label !== false && option.label !== "");

/** The chip row's options: the same ids, labels, icons and disabled ones. */
export const segmentedChipOptions = <Option extends { id: string; label: unknown; leading?: unknown; disabled?: boolean; state?: SegmentedState }>(options: Option[], disabled: boolean) =>
  options.map((option) => ({ value: option.id, label: option.label as Option["label"], leading: option.leading as Option["leading"], disabled: disabled || segmentedOptionDisabled(option) }));

/**
 * What a Segmented keeps between measures on a phone: `needed`, the width the segments take side by side (read while they
 * show, so the chips know when there is room for them again); `returnedAt`, the chips' width at which the segments came
 * back; `blockedAt`, a width at which they came back and were cut at once (they try again only with more room than that).
 */
export type SegmentedFit = { needed: number; returnedAt: number; blockedAt: number };

/**
 * Measures the group `el` (the segments, or the chip row that replaced them): true when the segments are cut or would
 * slide sideways (show chips), false when the chips have room for the segments again, undefined for no change. Updates
 * `fit`. A box that hugs its content (a floating layer, a toolbar in a column that does not stretch) is as wide as what it
 * shows, so the chip row can reach `needed` while the segments, back in the same box, are cut again: the chips' width at
 * which that happened blocks the next return until they have more room (Maximum update depth, DND-03, 2026-10-26).
 */
export function measureSegmentedFit(el: HTMLElement, fit: SegmentedFit, fullWidth: boolean): boolean | undefined {
  if (el.classList.contains("zen-chip-group")) {
    if (fit.needed && el.clientWidth >= fit.needed && el.clientWidth > fit.blockedAt) {
      fit.returnedAt = el.clientWidth;
      return false;
    }
    return undefined;
  }
  const items = [...el.children].filter((child): child is HTMLElement => child instanceof HTMLElement && child.classList.contains("zen-segmented__item"));
  const labelOf = (item: HTMLElement) => item.querySelector<HTMLElement>(".zen-segmented__label");
  const cut = items.some((item) => { const label = labelOf(item); return Boolean(label) && label!.scrollWidth > label!.clientWidth + 1; });
  if (!cut && el.scrollWidth <= el.clientWidth + 1) { fit.returnedAt = 0; fit.blockedAt = 0; return undefined; }
  if (fit.returnedAt) fit.blockedAt = fit.returnedAt;
  fit.returnedAt = 0;
  const style = getComputedStyle(el);
  // Each segment's own width, its label uncut. Full width shares the row equally, so every segment needs the widest one's.
  const widths = items.map((item) => { const label = labelOf(item); return item.offsetWidth + (label ? Math.max(0, label.scrollWidth - label.clientWidth) : 0); });
  fit.needed = (fullWidth ? Math.max(0, ...widths) * widths.length : widths.reduce((sum, width) => sum + width, 0))
    + (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
  return true;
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

/** The slide each group runs now, so a quick second pick cancels the first without the first cleaning up after it. */
const sliding = new WeakMap<HTMLElement, Animation>();

/**
 * Micro-interaction (batch B): when the selected segment changes, its thumb slides and resizes from the segment it left
 * (Motion/Duration/Base, Ease/Standard; FLIP in `_shared/slide.ts`), and the new label takes its colour as the thumb
 * lands. Call before revealSelectedSegment with the segment it returned last time. Every level's thumb works the same
 * way: `data-sliding="measure"` holds the background still while the segment's own fill, shadow and ring are read; under
 * `data-sliding="run"` they travel on its `::before` (segmented.css). Under reduced motion the thumb jumps.
 */
export function slideSegmentedThumb(group: HTMLElement | null, previous: Element | null): void {
  const item = group?.querySelector<HTMLElement>('.zen-segmented__item[data-selected="true"]') ?? null;
  if (!group || !canSlide(previous, item)) return;
  const { duration, easing, movement } = slideTiming(item);
  if (!(movement > 0)) return;
  group.setAttribute("data-sliding", "measure");
  const offset = slideOffset(previous as Element, item);
  const style = getComputedStyle(item);
  if (!offset || style.position === "static") { if (!sliding.has(group)) group.removeAttribute("data-sliding"); return; }
  item.style.setProperty("--zen-segmented-thumb-fill", style.backgroundColor);
  item.style.setProperty("--zen-segmented-thumb-shadow", style.boxShadow);
  group.setAttribute("data-sliding", "run");
  const width = (from: number) => `${offset.toWidth + (from - offset.toWidth) * movement}px`;
  const animation = item.animate([
    { transform: `translateX(${offset.dx * movement}px)`, width: width(offset.fromWidth) },
    { transform: "none", width: width(offset.toWidth) },
  ], { duration, easing, pseudoElement: "::before" });
  const prior = sliding.get(group);
  sliding.set(group, animation);
  prior?.cancel();
  const done = () => {
    if (sliding.get(group) === animation) {
      sliding.delete(group);
      // Back to the segment's own fill with transitions still held, then release them, so nothing fades in again.
      group.setAttribute("data-sliding", "measure");
      void getComputedStyle(item).backgroundColor;
      group.removeAttribute("data-sliding");
    }
    item.style.removeProperty("--zen-segmented-thumb-fill");
    item.style.removeProperty("--zen-segmented-thumb-shadow");
  };
  animation.finished.then(done, done);
}

