import { typographyStyles } from "../../tokens/typography.generated";
import type { ZenLabels } from "../_shared/labels";
import { scaleKey } from "../_shared/scale";

/*
 * Rating's framework-free part (the web core, src/core): sizes, themes, the emotions of the opinion scale, and what
 * Rating, RatingDisplay and OpinionScale render for a set of props. React's components and the Vue port both draw from
 * it (tools/code-languages/vue-parity.mjs). Keyboard comes from the native radios both render (arrow keys move, Space
 * sets).
 */

export const ratingSizes = ["xsmall", "small", "medium", "large", "xlarge"] as const;
export const ratingThemes = ["default", "neutral", "accent"] as const;
/** CSS / Figma key (the `data-size` value). */
type RatingSizeKey = (typeof ratingSizes)[number];
/** Short (canonical) or long Figma spelling — both render the same. */
export type RatingSize = "xs" | "sm" | "md" | "lg" | "xl" | "xsmall" | "small" | "medium" | "large" | "xlarge";
export type RatingTheme = (typeof ratingThemes)[number];

/** The `data-size` key of a Rating or RatingDisplay. */
export const ratingSizeKey = (size: RatingSize): RatingSizeKey => scaleKey(size, ratingSizes);

/** The stars 1…max a Rating draws, each with its radio's name ("3 stars") and whether the shown value fills it. */
export function ratingStars(max: number, shown: number, labels: ZenLabels): { star: number; label: string; filled: boolean }[] {
  return Array.from({ length: max }, (_, index) => {
    const star = index + 1;
    return { star, label: labels.stars(star), filled: star <= shown };
  });
}

/**
 * RatingDisplay: the value clamped to 0–max, the width of the filled row, and its accessible name — `label`, or the
 * locale's "4.5 out of 5 stars" with one decimal written the locale's way (en "4.5", vi "4,5").
 */
export function ratingDisplayModel({ value, max, label, labels, locale }: { value: number; max: number; label?: string; labels: ZenLabels; locale: string }): { value: number; fill: string; label: string } {
  const clamped = Math.max(0, Math.min(max, value));
  const fallbackLabel = labels.ratingValue(new Intl.NumberFormat(locale, { useGrouping: false }).format(Number(clamped.toFixed(1))), max);
  return { value: clamped, fill: `${(clamped / max) * 100}%`, label: label ?? fallbackLabel };
}

/** NpsScale's scores 0…scale (its Number-only chips), each with whether it is the chosen one. */
export function npsScaleScores(scale: number, current: number | null | undefined): { score: number; selected: boolean }[] {
  return Array.from({ length: scale + 1 }, (_, score) => ({ score, selected: current === score }));
}

/** The five emotions with their English labels; OpinionScale shows them in the ZenProvider locale (ZenLabels `opinion`). */
export const opinionEmotions = [
  { id: "very-disappointed", emoji: "😡", label: "Very Disappointed" },
  { id: "disappointed", emoji: "🙁", label: "Disappointed" },
  { id: "neutral", emoji: "😐", label: "Neutral" },
  { id: "happy", emoji: "😊", label: "Happy" },
  { id: "very-happy", emoji: "😍", label: "Very Happy" },
] as const;
export type OpinionEmotion = (typeof opinionEmotions)[number]["id"];
/** Emotion id → its ZenLabels `opinion` key. */
const opinionLabelKeys: Record<OpinionEmotion, keyof ZenLabels["opinion"]> = {
  "very-disappointed": "veryDisappointed", disappointed: "disappointed", neutral: "neutral", happy: "happy", "very-happy": "veryHappy",
};
const scaleSets: Record<2 | 3 | 5, OpinionEmotion[]> = {
  2: ["disappointed", "happy"],
  3: ["disappointed", "neutral", "happy"],
  5: ["very-disappointed", "disappointed", "neutral", "happy", "very-happy"],
};

/**
 * The options of an OpinionScale of 2, 3 or 5 faces: the emotion, its emoji, the locale's label (a custom label wins
 * where the caller passes one) and the label's class (Caption/Bold when selected, else Caption/Regular).
 */
export function opinionScaleOptions(scale: 2 | 3 | 5, current: OpinionEmotion | null | undefined, labels: ZenLabels): { id: OpinionEmotion; emoji: string; label: string; selected: boolean; labelClass: string }[] {
  return scaleSets[scale].map((id) => {
    const option = opinionEmotions.find((item) => item.id === id)!;
    const selected = current === id;
    return { id, emoji: option.emoji, label: labels.opinion[opinionLabelKeys[id]], selected, labelClass: `zen-opinion-item__label ${typographyStyles[selected ? "Caption/Bold" : "Caption/Regular"]}` };
  });
}
