import { defineComponent, h, ref, watch, type PropType } from "vue";
import {
  paginationCanGo, paginationItemClass, paginationItemSizeKey, paginationModel, paginationPageSizeCommit, paginationPageSizeDraft, paginationResizedPage,
  typographyStyles, type PaginationItemSize, type PaginationLevel, type PaginationTheme,
} from "@zen-ds/core";
import "../../_shared/core-icons";
import { dataAttrs, restAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { useControllableState } from "../../_shared/controllable";
import { IconButton } from "../Button/Button";
import { Chip } from "../Chip/Chip";
import { Icon } from "../Icon/Icon";
import { InputField } from "../Input/Input";

export { paginationItemSizes, paginationRange, paginationThemes, type PaginationItemSize, type PaginationLevel, type PaginationTheme } from "@zen-ds/core";

/**
 * Figma .Primitives/Pagination/Item (774:15999), React: PaginationItem. A page `<button>` named "Page 3" (the locale's;
 * `aria-label` wins), `aria-current="page"` when selected; the ellipsis (`page="…"`) is a non-interactive item.
 * Attributes and listeners go to the button.
 */
export const PaginationItem = defineComponent({
  name: "PaginationItem",
  inheritAttrs: false,
  props: {
    page: { type: [Number, String] as PropType<number | "…">, required: true },
    /** Figma Size: XSmall 24 · Small 32. Short (xs, sm) or Figma (xsmall, small) spelling. */
    size: { type: String as PropType<PaginationItemSize>, default: "xs" },
    /** Selected fill: Primary Active/Neutral/Solid (Inverse label) · Secondary Active/Neutral/Subtle. */
    level: { type: String as PropType<PaginationLevel>, default: "primary" },
    selected: { type: Boolean, default: false },
    /** Narrow screens hide optional pages (everything but first, last and current), keeping `1 … 5 … 12`. */
    optional: { type: Boolean, default: false },
  },
  setup(props, { attrs }) {
    const labels = useZenLabels();
    return () => {
      const size = paginationItemSizeKey(props.size);
      const classes = [paginationItemClass(), attrs.class];
      if (props.page === "…") return h("span", { class: classes, "data-size": size, "data-level": props.level, "aria-hidden": "true" }, "…");
      return h("button", {
        ...restAttrs(attrs),
        style: attrs.style,
        type: "button",
        class: classes,
        "data-size": size,
        "data-level": props.level,
        "data-selected": props.selected ? "true" : "false",
        "data-optional": props.optional ? "true" : undefined,
        "aria-current": props.selected ? "page" : undefined,
        "aria-label": (attrs["aria-label"] as string | undefined) ?? labels.value.page(props.page),
      }, String(props.page));
    };
  },
});

/** Manually: Input/Text-Field Small (133px) holding the page size; committed on Enter or blur (React: PageSizeInput). */
const PageSizeInput = defineComponent({
  name: "PaginationPageSizeInput",
  props: {
    pageSize: { type: Number, required: true },
    onChange: { type: Function as PropType<(value: number) => void>, required: true },
  },
  setup(props) {
    const labels = useZenLabels();
    const draft = ref(String(props.pageSize));
    watch(() => props.pageSize, (size) => { draft.value = String(size); });
    const commit = () => {
      const value = paginationPageSizeCommit(draft.value);
      if (value !== null) props.onChange(value);
      else draft.value = String(props.pageSize);
    };
    return () => h(InputField, {
      class: "zen-pagination__page-size",
      size: "small",
      inputmode: "numeric",
      "aria-label": labels.value.resultsPerPage,
      value: draft.value,
      onInput: (event: Event) => { draft.value = paginationPageSizeDraft((event.target as HTMLInputElement).value); },
      onBlur: commit,
      onKeydown: (event: KeyboardEvent) => { if (event.key === "Enter") commit(); },
    }, { trailing: () => h("span", { class: `zen-pagination__page-size-unit ${typographyStyles["Body/Base/Medium"]}` }, labels.value.resultsUnit) });
  },
});

/**
 * Figma Pagination (774:29083), React: Pagination. Button/Icon-Main XSmall Tertiary ‹ › around the content.
 * Primary/Secondary: numbered page items (at most 7 slots: `1 2 3 … 8 9 10`). Inline: the page-size Chip and the range
 * ("1–50 of 480 results"). Manually: a page-size Input and the range. `v-model:page` (or `:page` + `@value-change` /
 * `@page-change`); leave `page` out and it keeps its own, from `default-page`. `v-model:page-size` likewise
 * (`@page-size-change`), from `default-page-size`, keeping the first row of the page in view. `aria-label` names the
 * landmark (the locale's "Pagination"); only `class` and `data-*` reach the `<nav>`.
 */
export const Pagination = defineComponent({
  name: "Pagination",
  inheritAttrs: false,
  props: {
    /** 1-based current page (controlled). */
    page: { type: Number, default: undefined },
    /** Uncontrolled start for `page`. */
    defaultPage: { type: Number, default: 1 },
    /** Primary/Secondary: numbered items. Inline: page-size Chip + range label. Manually: page-size Input + range label. */
    theme: { type: String as PropType<PaginationTheme>, default: "primary" },
    /** Number of pages (Primary/Secondary). For Inline/Manually it is derived from `total` / `pageSize`. */
    pageCount: { type: Number },
    /** Items per page (Inline/Manually, controlled); leave it out and the Chip or Input changes it itself. */
    pageSize: { type: Number, default: undefined },
    defaultPageSize: { type: Number, default: 50 },
    /** Total items (Inline/Manually). */
    total: { type: Number, default: 0 },
    pageSizeOptions: { type: Array as PropType<number[]>, default: () => [10, 25, 50, 100] },
    /** Page items and the ‹ › arrows: xs = 24px (Figma) · sm = 32px. Short (xs, sm) or Figma (xsmall, small) spelling. */
    size: { type: String as PropType<PaginationItemSize>, default: "xs" },
  },
  emits: {
    /** The new 1-based page, when ‹ › or a page item is pressed. */
    valueChange: (page: number) => typeof page === "number",
    /** The same, under the page's own name. */
    pageChange: (page: number) => typeof page === "number",
    "update:page": (page: number) => typeof page === "number",
    /** The new page size (the Inline Chip or the Manually Input). */
    pageSizeChange: (pageSize: number) => typeof pageSize === "number",
    "update:pageSize": (pageSize: number) => typeof pageSize === "number",
  },
  setup(props, { attrs, emit }) {
    const labels = useZenLabels();
    const page = useControllableState(() => props.page, props.defaultPage);
    const ownPageSize = ref(props.defaultPageSize);
    return () => {
      const t = labels.value;
      const perPage = props.pageSize ?? ownPageSize.value;
      const model = paginationModel({ theme: props.theme, page: page.current.value, pageCount: props.pageCount, perPage, total: props.total, size: props.size });
      const { current, pages } = model;
      const go = (next: number) => {
        if (!paginationCanGo(next, current, pages)) return;
        page.set(next);
        emit("update:page", next);
        emit("valueChange", next);
        emit("pageChange", next);
      };
      // A new page size keeps the first row of the page in view (the page Pagination keeps itself; a controlled one is yours).
      const resize = (next: number) => {
        page.set(paginationResizedPage(current, perPage, next));
        ownPageSize.value = next;
        emit("update:pageSize", next);
        emit("pageSizeChange", next);
      };
      const arrow = (side: "previous" | "next") => h(IconButton, {
        appearance: "main",
        level: "tertiary",
        size: model.arrowSize,
        "data-arrow": side,
        "aria-label": side === "previous" ? t.previousPage : t.nextPage,
        disabled: side === "previous" ? current <= 1 : current >= pages,
        onClick: () => go(side === "previous" ? current - 1 : current + 1),
      }, { icon: () => h(Icon, { name: side === "previous" ? "icon-chevron-left-line-small" : "icon-chevron-right-line-small" }) });
      const root = { ...dataAttrs(attrs), class: ["zen-pagination", attrs.class], "data-tone": props.theme, "aria-label": (attrs["aria-label"] as string | undefined) ?? t.pagination };
      if (!model.compact) {
        return h("nav", root, [
          arrow("previous"),
          h("div", { class: "zen-pagination__pages" }, model.items.map((item) => h(PaginationItem, {
            key: item.key, page: item.page, size: model.size, level: item.level, selected: item.selected, optional: item.optional,
            onClick: () => { if (typeof item.page === "number") go(item.page); },
          }))),
          arrow("next"),
        ]);
      }
      // Inline: Chip/Advanced Small Secondary Text-Only ("50 results") opening the shared Popover.
      const pageSizeControl = props.theme === "inline"
        ? h(Chip, {
          variant: "advanced",
          size: "small",
          dropdown: true,
          popoverLabel: t.resultsPerPage,
          popoverItems: props.pageSizeOptions.map((option) => ({ id: String(option), label: t.results(option), selected: option === perPage })),
          onPopoverSelect: (item: { id: string }) => resize(Number(item.id)),
        }, () => t.results(perPage))
        : h(PageSizeInput, { pageSize: perPage, onChange: resize });
      return h("nav", root, [
        pageSizeControl,
        h("span", { class: `zen-pagination__range ${typographyStyles["Body/Small/Regular"]}`, "aria-live": "polite" }, t.resultsRange(model.first, model.last, props.total)),
        h("div", { class: "zen-pagination__navigator" }, [arrow("previous"), arrow("next")]),
      ]);
    };
  },
});
