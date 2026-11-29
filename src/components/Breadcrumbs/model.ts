import { typographyStyles } from "../../tokens/typography.generated";
// The icons it names draw at once: the core set registers them (npm run icons:check).
import "../Icon/core";

/*
 * Breadcrumbs' framework-free part (the web core, src/core): a crumb's level, emphasis and state, which crumbs show when
 * the trail collapses, and where the chevrons go. React's Breadcrumbs and the Vue port both draw from it
 * (tools/code-languages/vue-parity.mjs).
 */

export type BreadcrumbEmphasis = "default" | "medium";
export type BreadcrumbLevel = "master" | "sub";
type CrumbFields = { id: string; level?: BreadcrumbLevel; emphasis?: BreadcrumbEmphasis; state?: "default" | "hover"; dash?: boolean };

/** The Master level's icon when the crumb names none. */
export const breadcrumbMasterIcon = "icon-home-03-line";
/** The chevron between crumbs (Neutral/Light). */
export const breadcrumbSeparatorIcon = "icon-chevron-right-line-small";

/** A crumb's Figma Level, Emphasis and State: the prop, else the item's own, else Sub · Default · Default. */
export function breadcrumbItemModel(item: CrumbFields, { level, emphasis, state }: { level?: BreadcrumbLevel; emphasis?: BreadcrumbEmphasis; state?: "default" | "hover" }) {
  const resolvedEmphasis = emphasis ?? item.emphasis ?? "default";
  return {
    level: level ?? item.level ?? "sub",
    emphasis: resolvedEmphasis,
    state: state ?? item.state ?? "default",
    labelClass: `zen-breadcrumb__label ${typographyStyles[resolvedEmphasis === "medium" ? "Body/Base/Medium" : "Body/Base/Regular"]}`,
  };
}

/** The "…" crumb's label style. */
export const breadcrumbEllipsisLabelClass = `zen-breadcrumb__label ${typographyStyles["Body/Base/Regular"]}`;

/**
 * The crumbs shown: all of them, or, collapsed (more than `maxItems`, at least 2, not expanded), the first, an ellipsis
 * and the last `maxItems - 1`.
 */
export function breadcrumbsVisible<T>(items: readonly T[], maxItems: number | undefined, expanded: boolean): Array<T | "ellipsis"> {
  const collapse = !expanded && maxItems !== undefined && maxItems >= 2 && items.length > maxItems;
  return collapse ? [items[0], "ellipsis", ...items.slice(items.length - (maxItems - 1))] : [...items];
}

/** A shown crumb's level: its own, else Master for the first while Breadcrumbs' `master` is on, Sub otherwise. */
export const breadcrumbLevel = (entry: CrumbFields, master: boolean, index: number): BreadcrumbLevel => entry.level ?? (master && index === 0 ? "master" : "sub");

/** Figma Item/Slot › Dash: the crumb's own, else after every crumb but the last (the ellipsis: unless it is last). */
export const breadcrumbDash = (entry: CrumbFields | "ellipsis", last: boolean) => (entry === "ellipsis" ? !last : entry.dash ?? !last);
