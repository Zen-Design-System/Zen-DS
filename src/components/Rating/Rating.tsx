import { useId, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import { useControllableState } from "../_shared/use-controllable-state";
import { Chip } from "../Chip";
import { Icon } from "../Icon";
import { useZenLabels, useZenLocale } from "../_shared/zen-context";
import { typographyStyles } from "../../tokens/typography.generated";
import "./rating.css";
import "../Icon/core";
import { useNested, type NestedOverrides } from "../_shared/nested";
import { dataAttributes } from "../_shared/data-attributes";
import { npsScaleScores, opinionScaleOptions, ratingDisplayModel, ratingSizeKey, ratingStars, type OpinionEmotion, type RatingSize, type RatingTheme } from "./model";

export { opinionEmotions, ratingSizes, ratingThemes, type OpinionEmotion, type RatingSize, type RatingTheme } from "./model";

export interface RatingProps {
  value?: number;
  defaultValue?: number;
  /** Called with the chosen number of stars. */
  onValueChange?: (value: number) => void;
  /** @deprecated Use onValueChange (same arguments). */
  onChange?: (value: number) => void;
  /** Number of stars (Figma: 5). */
  max?: number;
  /** Figma Size: XSmall 12 · Small 16 · Medium 20 · Large 28 · XLarge 44 (Element-Size/Popular). Short (sm, md…) or Figma (small, medium…) spelling. */
  size?: RatingSize;
  /** Figma Theme: Default (Support/Yellow/Light) · Neutral (Neutral/Strongest) · Accent (Accent/Light); empty stars Content/Placeholder. */
  theme?: RatingTheme;
  /** Name of the rated thing, e.g. "Rate this template" (default "Rating", from the locale's labels). */
  "aria-label"?: string;
  name?: string;
  disabled?: boolean;
  className?: string;
  /** The root element (role="radiogroup"). */
  ref?: Ref<HTMLDivElement>;
}

/**
 * Figma Rating/Star (1536:26008): a star input — one radio per star (arrow keys move, Space/click sets), hover previews
 * the value. Stars are icon-star-01-solid with gap 3XSmall.
 */
export function Rating({ value, defaultValue = 0, onValueChange, onChange, max = 5, size: sizeProp = "md", theme = "default", "aria-label": ariaLabelProp, name, disabled = false, className, ref, ...rest }: RatingProps) {
  const t = useZenLabels();
  const ariaLabel = ariaLabelProp ?? t.rating;
  const size = ratingSizeKey(sizeProp);
  const [current, set] = useControllableState({ value, defaultValue, onChange: (next: number) => { onValueChange?.(next); onChange?.(next); }, name: "Rating value" });
  const [hover, setHover] = useState<number | null>(null);
  const autoName = useId();
  const shown = hover ?? current;
  // Micro-interaction (batch D): once the value has changed, the star just picked pops (rating.css); the first value does not.
  const picked = useRef({ value: current, changed: false });
  if (picked.current.value !== current) picked.current = { value: current, changed: true };
  return (
    <div {...dataAttributes(rest)} ref={ref} className={["zen-rating", className].filter(Boolean).join(" ")} data-size={size} data-tone={theme} role="radiogroup" aria-label={ariaLabel} aria-disabled={disabled || undefined} onPointerLeave={() => setHover(null)}>
      {ratingStars(max, shown, t).map(({ star, label, filled }) => (
        <label key={star} className="zen-rating__star" data-filled={filled ? "true" : undefined} data-picked={picked.current.changed && current === star ? "true" : undefined} onPointerEnter={() => !disabled && setHover(star)}>
          <input type="radio" name={name ?? autoName} value={star} checked={current === star} disabled={disabled} aria-label={label} onChange={() => set(star)} />
          <Icon name="icon-star-01-solid" decorative />
        </label>
      ))}
    </div>
  );
}

export interface RatingDisplayProps {
  /** 0 – max, decimals allowed (4.5 fills half of the fifth star). */
  value: number;
  max?: number;
  /** Short (sm, md…) or Figma (small, medium…) spelling. */
  size?: RatingSize;
  theme?: RatingTheme;
  /** Accessible text; defaults to the locale's "4.5 out of 5 stars". */
  label?: string;
  className?: string;
  /** The root `<span>` element (role="img"). */
  ref?: Ref<HTMLSpanElement>;
}

/** Figma Rating-Display (9818:5582): a Rating=None base row with the filled row clipped to the value on top. */
export function RatingDisplay({ value, max = 5, size: sizeProp = "md", theme = "default", label, className, ref, ...rest }: RatingDisplayProps) {
  const t = useZenLabels();
  const locale = useZenLocale();
  const size = ratingSizeKey(sizeProp);
  const display = ratingDisplayModel({ value, max, label, labels: t, locale });
  const stars = Array.from({ length: max }, (_, index) => <Icon key={index} name="icon-star-01-solid" decorative />);
  return (
    <span {...dataAttributes(rest)} ref={ref} className={["zen-rating-display", className].filter(Boolean).join(" ")} data-size={size} data-tone={theme} role="img" aria-label={display.label} style={{ "--zen-rating-fill": display.fill } as CSSProperties}>
      <span className="zen-rating-display__base" aria-hidden="true">{stars}</span>
      <span className="zen-rating-display__fill" aria-hidden="true">{stars}</span>
    </span>
  );
}

export interface OpinionScaleProps {
  /** Figma Scale: 2 · 3 · 5 emoji options. */
  scale?: 2 | 3 | 5;
  value?: OpinionEmotion | null;
  /** Called with the chosen emotion. */
  onValueChange?: (value: OpinionEmotion) => void;
  /** @deprecated Use onValueChange (same arguments). */
  onChange?: (value: OpinionEmotion) => void;
  /**
   * Override option labels. Keep them to one or two short words: a longer label is clamped to two lines (ellipsis), and
   * its full text still names the radio.
   */
  labels?: Partial<Record<OpinionEmotion, ReactNode>>;
  "aria-label"?: string;
  className?: string;
  /** The root element (role="radiogroup"). */
  ref?: Ref<HTMLDivElement>;
}

/**
 * Figma Rating/Opinion-Scale (1536:25762) of .Primitives/Rating/Opinion item: emoji (32) + Caption/Regular label,
 * padding XSmall, gap 2XSmall, Corner-Radius/Base; Hover Neutral/Flat/Hover, Selected Active/Neutral/Subtle + Caption/Bold.
 * Always one row (Figma: no wrap, items Fill): the scale fills its container and the faces share it equally. When an item
 * gets narrower than its label needs (under 96px per face: 2 faces < 200px, 3 < 304px, 5 < 512px of scale width), the
 * labels are visually hidden (they still name each radio) and the faces shrink, down to about 43px each for five faces
 * in 246px, which keeps every target well above 24×24 (WCAG 2.5.8). A visible label never runs past two lines: longer
 * custom `labels` are clamped with an ellipsis (Figma's item is 68px tall for one Caption line; two lines is the code
 * limit), so the faces keep one height. Figma has no narrow or long-label variant; both are code-only.
 */
export function OpinionScale({ scale = 5, value, onValueChange, onChange, labels, "aria-label": ariaLabelProp, className, ref, ...rest }: OpinionScaleProps) {
  const t = useZenLabels();
  const ariaLabel = ariaLabelProp ?? t.howDoYouFeel;
  // `null` is a controlled "nothing chosen"; there is no defaultValue, so uncontrolled starts empty.
  const [current, setCurrent] = useControllableState<OpinionEmotion | null>({ value, defaultValue: null, onChange: (next) => { if (next !== null) { onValueChange?.(next); onChange?.(next); } }, name: "OpinionScale value" });
  const name = useId();
  return (
    <div {...dataAttributes(rest)} ref={ref} className={["zen-opinion-scale", className].filter(Boolean).join(" ")} data-scale={scale} role="radiogroup" aria-label={ariaLabel}>
      {opinionScaleOptions(scale, current, t).map((option) => (
        <label key={option.id} className="zen-opinion-item" data-selected={option.selected ? "true" : undefined}>
          <input type="radio" name={name} value={option.id} checked={option.selected} onChange={() => setCurrent(option.id)} />
          <span className="zen-opinion-item__emoji" aria-hidden="true">{option.emoji}</span>
          <span className={option.labelClass}>{labels?.[option.id] ?? option.label}</span>
        </label>
      ))}
    </div>
  );
}

export interface NpsScaleProps {
  /** Figma Scale: 0–5 or 0–10. */
  scale?: 5 | 10;
  value?: number | null;
  /** Called with the chosen score. */
  onValueChange?: (value: number) => void;
  /** @deprecated Use onValueChange (same arguments). */
  onChange?: (value: number) => void;
  /** Figma Top / Bottom criteria: the labels under the two ends (the locale's "Very disappointed" / "Very happy" by default). */
  lowLabel?: ReactNode;
  highLabel?: ReactNode;
  "aria-label"?: string;
  className?: string;
  /** Figma instance overrides: props of the score chips it draws, by layer (`{ "Chip[10]": { level: "primary" } }`). Written by Zen Studio;
   *  app code keeps the defaults. */
  overrides?: NestedOverrides;
  /** The root element (the chips and the end labels). */
  ref?: Ref<HTMLDivElement>;
}

/**
 * Figma Rating/NPS-Scale (1536:26034): Chip/Number-Only Small Secondary buttons (gap 2XSmall) over two Caption/Regular end
 * labels. One row (Figma: no wrap): the scale is as wide as Figma's (0–10: 11 × Chip/Size/Small + 10 × Gap/2XSmall,
 * 392px) or its container, whichever is narrower. In a narrower container the chips shrink as equal circles; the gap
 * closes only once a chip would drop under the 24×24 minimum target (WCAG 2.5.8), so 0–10 keeps 24px targets in one row
 * down to 264px of width (318px: 25px chips with the 4px gap). The end labels sit under the first and the last chip,
 * the high one aligned to the end.
 * Below 264px, 11 chips cannot keep 24px targets in one row, so 0–10 falls back to two balanced rows, 0–5 over 6–10
 * (Gap/2XSmall both ways), at full Chip/Size/Small (6 × 32 + 5 × 4 = 212px; still ≥ 24px down to 164px). The low label
 * moves above 0 and the high label stays under 10, so each end label sits next to its value. Code-only (Figma has no
 * narrow variant). Two rows rather than swapping to `scale={5}`: NPS is defined on 0–10 (detractors 0–6, passives
 * 7–8, promoters 9–10), so the component must not change the scale the app collects. 0–5 keeps 24px targets in one row
 * down to 144px.
 */
export function NpsScale({ scale = 10, value, onValueChange, onChange, lowLabel: lowLabelProp, highLabel: highLabelProp, "aria-label": ariaLabelProp, className, overrides, ref, ...rest }: NpsScaleProps) {
  const t = useZenLabels();
  const nest = useNested(overrides);
  const lowLabel = lowLabelProp === undefined ? t.npsLow : lowLabelProp;
  const highLabel = highLabelProp === undefined ? t.npsHigh : highLabelProp;
  const ariaLabel = ariaLabelProp ?? t.npsQuestion;
  // State only: a click on the chosen chip fires onValueChange again (as before), so the callbacks are called directly.
  const [current, setCurrent] = useControllableState<number | null>({ value, defaultValue: null, name: "NpsScale value" });
  return (
    <div {...dataAttributes(rest)} ref={ref} className={["zen-nps-scale", className].filter(Boolean).join(" ")} data-scale={scale} style={{ "--zen-nps-count": scale + 1 } as CSSProperties}>
      <div className="zen-nps-scale__numbers" role="group" aria-label={ariaLabel}>
        {npsScaleScores(scale, current).map(({ score: n, selected }) => (
          nest("Chip", <Chip key={n} variant="number-only" size="small" level="secondary" selected={selected} aria-pressed={selected} onClick={() => { setCurrent(n); onValueChange?.(n); onChange?.(n); }}>{n}</Chip>, n)
        ))}
      </div>
      <div className={`zen-nps-scale__labels ${typographyStyles["Caption/Regular"]}`} aria-hidden="true"><span className="zen-nps-scale__label" data-end="low" aria-hidden="true">{lowLabel}</span><span className="zen-nps-scale__label" data-end="high" aria-hidden="true">{highLabel}</span></div>
    </div>
  );
}
