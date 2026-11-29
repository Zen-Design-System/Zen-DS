import type { IconName } from "../../icons/generated/names";
import { typographyStyles } from "../../tokens/typography.generated";
// The icons it names draw at once: the core set registers them (npm run icons:check).
import "../Icon/core";
import type { ZenLabels } from "../_shared/labels";
import { scaleKey } from "../_shared/scale";

/*
 * BadgeStatus's framework-free part (the web core, src/core): the steps, sizes and rings, what the root, the leading
 * ring or icon and the label render for a set of props, and the ring's pie. React's BadgeStatus and the Vue port both
 * draw from it (tools/code-languages/vue-parity.mjs).
 */

/** The workflow steps of Figma Badge-Status, in order. */
export const badgeStatuses = ["to-do", "in-progress", "in-review", "done", "blocked", "cancelled"] as const;
export type BadgeStatusValue = (typeof badgeStatuses)[number];
export const badgeStatusSizes = ["small", "medium"] as const;
/** Short (canonical) or long Figma spelling — both render the same. */
export type BadgeStatusSize = "sm" | "md" | "small" | "medium";

/** How full each step's ring is in Figma (the Progress arc); Blocked and Cancelled show a library icon instead. */
export const badgeStatusProgress: Record<BadgeStatusValue, number | null> = { "to-do": 0, "in-progress": 25, "in-review": 50, done: 100, blocked: null, cancelled: null };

const labelKey = {
  "to-do": "statusToDo", "in-progress": "statusInProgress", "in-review": "statusInReview", done: "statusDone", blocked: "statusBlocked", cancelled: "statusCancelled",
} as const satisfies Record<BadgeStatusValue, keyof ZenLabels>;

/** The step's name from the locale's labels (en "In Progress", vi "Đang làm"): the default label. */
export const badgeStatusLabel = (labels: ZenLabels, status: BadgeStatusValue): string => labels[labelKey[status]];

/** What is read after the label when the ring shows an exact value (", 60% complete"). */
export const badgeStatusPercentText = (labels: ZenLabels, exact: number) => `, ${labels.statusPercent(exact)}`;

/**
 * The `data-size` key, the label's class (Body/Small/Medium at Small, else Body/Base/Medium), the exact value an app set
 * (rounded to 0–100; null for the step's own value, and for Blocked and Cancelled, which have no ring), and the leading
 * part: the ring's value, or the library icon of Blocked (icon-slash-circle-01-line) and Cancelled (icon-x-circle-line).
 */
export function badgeStatusModel({ status, size, progress }: { status: BadgeStatusValue; size: BadgeStatusSize; progress?: number }): {
  size: (typeof badgeStatusSizes)[number];
  textClass: string;
  exact: number | null;
  ring: number | null;
  icon: IconName | null;
} {
  const key = scaleKey(size, badgeStatusSizes);
  const step = badgeStatusProgress[status];
  const textStyle = key === "small" ? typographyStyles["Body/Small/Medium"] : typographyStyles["Body/Base/Medium"];
  const exact = step !== null && typeof progress === "number" ? Math.round(Math.min(100, Math.max(0, progress))) : null;
  return {
    size: key,
    textClass: `zen-badge__text ${textStyle}`,
    exact,
    ring: step === null ? null : exact ?? step,
    icon: step === null ? (status === "blocked" ? "icon-slash-circle-01-line" : "icon-x-circle-line") : null,
  };
}

/**
 * The progress ring's pie, drawn on Figma's 24 grid inside the 2px ring (a circle of radius 10): nothing at 0, a circle of
 * radius 7 at 100, else a sector of radius 7 that fills clockwise from the top.
 */
export function badgeStatusPie(value: number): { type: "circle" } | { type: "path"; d: string } | null {
  const v = Math.min(100, Math.max(0, value));
  if (v >= 100) return { type: "circle" };
  if (!(v > 0)) return null;
  const angle = (v / 100) * 2 * Math.PI;
  const x = (12 + 7 * Math.sin(angle)).toFixed(3);
  const y = (12 - 7 * Math.cos(angle)).toFixed(3);
  return { type: "path", d: `M12 12 L12 5 A7 7 0 ${v > 50 ? 1 : 0} 1 ${x} ${y} Z` };
}
