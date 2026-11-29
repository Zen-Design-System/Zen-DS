import { typographyStyles } from "../../tokens/typography.generated";
import { scaleKey } from "../_shared/scale";

/*
 * Pagination's framework-free part (the web core, src/core): themes and sizes, the page slots, the page it shows and the
 * range it reports, and the page-size input's parsing. React's Pagination and the Vue port both draw from it
 * (tools/code-languages/vue-parity.mjs).
 */

export const paginationThemes = ["primary", "secondary", "inline", "manually"] as const;
export const paginationItemSizes = ["xsmall", "small"] as const;
export type PaginationTheme = (typeof paginationThemes)[number];
/** CSS / Figma key (the `data-size` value). */
type PaginationItemSizeKey = (typeof paginationItemSizes)[number];
/** Short (canonical) or long Figma spelling — both render the same. */
export type PaginationItemSize = "xs" | "sm" | "xsmall" | "small";
export type PaginationLevel = "primary" | "secondary";

/** The `data-size` key of a size spelling. */
export const paginationItemSizeKey = (size: PaginationItemSize): PaginationItemSizeKey => scaleKey(size, paginationItemSizes);

/** A page item's classes (Body/Small/Medium). */
export const paginationItemClass = (className?: string) => ["zen-pagination__item", typographyStyles["Body/Small/Medium"], className].filter(Boolean).join(" ");

/** 1 … n with at most 7 slots, like Figma's `1 2 3 … 8 9 10`. */
export function paginationRange(page: number, pageCount: number): Array<number | "…"> {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, index) => index + 1);
  if (page <= 3 || page >= pageCount - 2) return [1, 2, 3, "…", pageCount - 2, pageCount - 1, pageCount];
  return [1, "…", page - 1, page, page + 1, "…", pageCount];
}

/**
 * What a Pagination shows: Primary/Secondary number their pages, Inline/Manually derive them from `total` / the page size
 * and report the range. The page is clamped to 1…pages; the arrows follow the items' size.
 */
export function paginationModel({ theme, page, pageCount, perPage, total, size: sizeProp }: { theme: PaginationTheme; page: number; pageCount: number | undefined; perPage: number; total: number; size: PaginationItemSize }) {
  const size = paginationItemSizeKey(sizeProp);
  const compact = theme === "inline" || theme === "manually";
  const pages = Math.max(1, compact ? Math.ceil(total / Math.max(1, perPage)) : pageCount ?? 1);
  const current = Math.min(Math.max(1, page), pages);
  const level: PaginationLevel = theme === "secondary" ? "secondary" : "primary";
  return {
    size, compact, pages, current,
    arrowSize: size === "small" ? "sm" as const : "xs" as const,
    /** Primary/Secondary: each slot of the row, with its level and whether narrow screens may hide it. */
    items: paginationRange(current, pages).map((item, index) => ({
      key: `${item}-${index}`,
      page: item,
      level: item === "…" ? "secondary" as const : level,
      selected: item === current,
      optional: pages > 7 && typeof item === "number" && item !== 1 && item !== pages && item !== current,
    })),
    /** Inline/Manually: the first and last row of the page (0 of nothing). */
    first: total === 0 ? 0 : (current - 1) * perPage + 1,
    last: Math.min(total, current * perPage),
  };
}

/** A move to `next` when it is another page in range (the arrows and the page items). */
export const paginationCanGo = (next: number, current: number, pages: number) => next >= 1 && next <= pages && next !== current;

/** The page that keeps the first row of the current page in view after the page size changes. */
export const paginationResizedPage = (current: number, perPage: number, nextPerPage: number) => Math.floor(((current - 1) * perPage) / nextPerPage) + 1;

/** The page-size input keeps digits only. */
export const paginationPageSizeDraft = (text: string) => text.replace(/[^0-9]/g, "");

/** The page size the typed draft commits (Enter or blur), or null to put the current one back. */
export function paginationPageSizeCommit(draft: string): number | null {
  const value = Math.round(Number(draft));
  return Number.isFinite(value) && value > 0 ? value : null;
}
