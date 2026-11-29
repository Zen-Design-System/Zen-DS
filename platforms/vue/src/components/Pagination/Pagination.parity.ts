import type { ParitySpec } from "../../../parity";

const noop = () => {};

export default {
  // The playground (PlatformExamples): page 1 of 10; Inline and Manually show 480 results 50 to a page.
  Pagination: {
    base: { pageCount: 10, total: 480 },
    cases: [
      { page: 2, onPageChange: noop, $label: "controlled" },
      { page: 5, onValueChange: noop, $label: "a middle page: two ellipses" },
      { page: 9, $label: "near the end" },
      { defaultPage: 4, $label: "uncontrolled from defaultPage" },
      { page: 40, $label: "past the last page: clamped" },
      { page: 0, $label: "before the first page: clamped" },
      { pageCount: 7, page: 7, $label: "seven pages: no ellipsis" },
      { pageCount: 2, page: 1, $label: "two pages" },
      { pageCount: undefined, $label: "no page count: one page" },
      { theme: "secondary", page: 3, size: "small", $label: "secondary, small" },
      { theme: "inline", page: 2, $label: "inline: the page-size chip and the range" },
      { theme: "inline", pageSize: 25, pageSizeOptions: [25, 50], onPageSizeChange: noop, page: 3, $label: "inline, controlled page size" },
      { theme: "inline", defaultPageSize: 100, size: "sm", $label: "inline, uncontrolled page size" },
      { theme: "inline", total: 0, $label: "inline with nothing" },
      { theme: "manually", page: 2, $label: "manually: the page-size input" },
      { theme: "manually", pageSize: 20, total: 45, page: 3, $label: "manually, a short last page" },
      { "aria-label": "Invoice pages", $label: "own name" },
      { class: "pages", "data-testid": "pages", id: "dropped", $label: "only class and data-* reach the nav" },
    ],
  },
  PaginationItem: {
    base: { page: 3 },
    cases: [
      { selected: true, $label: "selected: the current page" },
      { page: "…", $label: "the ellipsis" },
      { page: "…", size: "small", level: "secondary", class: "gap", $label: "the ellipsis, small" },
      { optional: true, level: "secondary" },
      { "aria-label": "Third page", $label: "own name" },
      { disabled: true, class: "page", "data-testid": "page", id: "page-3", $label: "attributes go to the button" },
    ],
  },
} satisfies ParitySpec;
