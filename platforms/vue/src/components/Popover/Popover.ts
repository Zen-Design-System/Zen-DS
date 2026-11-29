import { computed, defineComponent, getCurrentInstance, h, inject, onBeforeUnmount, onMounted, ref, shallowRef, useId, watch, type PropType, type SlotsType, type VNode, type VNodeChild } from "vue";
import {
  filterPopoverItems, isPopoverOptionKey, manualAddNewModel, movePopoverFocus, popoverAutoFocusTarget, popoverItemAttributes, popoverItemModel, popoverItemShowsCheck,
  popoverLabelId, popoverSearchInput, popoverTriggerFocusTarget, popoverWidthMode, popoverWidthStyle, typographyStyles, POPOVER_OPTION,
  type AnchoredAlign, type AnchoredStyle, type BadgeTheme, type IconName, type PopoverItemControl, type PopoverItemFunction, type PopoverItemRole, type PopoverItemTheme,
} from "@zen-ds/core";
import { restAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { useControllableState } from "../../_shared/controllable";
import { resolveElement, type ElementSource } from "../../_shared/element-ref";
import { iconPart } from "../../_shared/icon";
import { useDismissableLayer } from "../../_shared/layers";
import { popoverItemBadgeKey } from "../../_shared/popover-badge";
import { slotContent } from "../../_shared/slots";
import { Avatar } from "../Avatar/Avatar";
import { Badge } from "../Badge/Badge";
import { CheckboxMarkIndicator } from "../Checkbox/Checkbox";
import { Icon } from "../Icon/Icon";
import { usePresence } from "../Motion/usePresence";
import { Search } from "../Search/Search";
import { useAnchoredPosition } from "./useAnchoredPosition";
import { useExclusivePopover } from "./useExclusivePopover";

export { useAnchoredPosition, clampAnchoredLeft, resolveAnchoredAlign, resolveAnchoredSide, type AnchoredAlign, type AnchoredPlacement, type AnchoredPositionOptions, type AnchoredSide, type AnchoredStyle } from "./useAnchoredPosition";
export { useExclusivePopover } from "./useExclusivePopover";
export type { ElementSource } from "../../_shared/element-ref";
export type { PopoverItemControl, PopoverItemFunction, PopoverItemRole, PopoverItemTheme } from "@zen-ds/core";

/**
 * Data shape exported by the Popover/Default and Popover/Item component sets (React: PopoverItemData). Text or a vnode
 * where React takes a node: an app keeps these in a ref, and `VNodeChild` would make `ref()` unwrap without end.
 */
export type PopoverItemData = {
  id: string;
  label: string | number | VNode;
  value?: string;
  caption?: string | number | VNode;
  /** Before the label: an icon name (`"icon-folder-line"`, drawn at 20px) or a vnode. */
  leading?: IconName | VNode;
  /** After the label: an icon name (drawn at 16px) or a vnode (a Badge, a shortcut). */
  trailing?: IconName | VNode;
  disabled?: boolean;
  selected?: boolean;
  /** Image for the Avatar/Photo themes. The item renders the Figma-sized primitive itself
   * (Avatar Small 32 · Avatar Big 40 · Photo Small 20 · Photo Big 32), so callers don't size it. */
  photoSrc?: string;
  photoAlt?: string;
  /** Theme=Badge: colour of the Medium Solid Badge that carries the label. */
  badgeTheme?: BadgeTheme;
  /** Figma Content variant. */
  theme?: PopoverItemTheme;
  /** Figma Function variant used by the Manual-Add-New composition. */
  function?: PopoverItemFunction;
};

/** Popover horizontal resizing: `"fill"` (the anchor's width), `"hug"` (the longest row) or a Fixed width in px. */
export type PopoverWidth = "fill" | "hug" | number;

type Listener = ((...args: never[]) => unknown) | Array<(...args: never[]) => unknown> | undefined;
/** Calls a listener Vue keeps in `attrs` (one function, or several merged into an array). */
function callListener(listener: unknown, ...args: unknown[]) {
  for (const fn of ([] as unknown[]).concat(listener as Listener ?? [])) if (typeof fn === "function") (fn as (...a: unknown[]) => unknown)(...args);
}

/** An icon prop's value: an icon name draws the Icon at the slot's size; a vnode is drawn as given. */
const iconValue = (value: IconName | string | VNode | undefined, size: "sm" | "base"): VNodeChild => (typeof value === "string" ? iconPart(undefined, value, { size }) : value);

/** A style object as React writes it: number offsets in px. */
const px = (value: number | "auto") => (typeof value === "number" ? `${value}px` : value);
const placementStyle = (style: AnchoredStyle | undefined) => (style
  ? { top: px(style.top), bottom: px(style.bottom), left: px(style.left), right: px(style.right), ...(style["--zen-anchor-width"] ? { "--zen-anchor-width": style["--zen-anchor-width"] } : null) }
  : undefined);

/**
 * The 240px Popover/Item primitive (React: PopoverItem): a `<button>` row. `item` (data) wins over the props; `label`,
 * `caption`, `leading` and `trailing` take text (an icon name for the icon slots) or slots of the same name. `control`
 * `checkbox` draws a trailing Checkbox/Mark instead of the Single-Selected fill and check. Emits `select` on a click that
 * a `@click` listener did not prevent. Attributes and listeners go to the `<button>`.
 */
export const PopoverItem = defineComponent({
  name: "PopoverItem",
  inheritAttrs: false,
  props: {
    item: { type: Object as PropType<PopoverItemData> },
    label: { type: [String, Number] },
    caption: { type: [String, Number] },
    /** Before the label: an icon name (drawn at 20px); the `leading` slot takes any content. */
    leading: { type: String as PropType<IconName> },
    /** After the label: an icon name (drawn at 16px); the `trailing` slot takes any content (a Badge, a shortcut). */
    trailing: { type: String as PropType<IconName> },
    selected: { type: Boolean, default: undefined },
    disabled: { type: Boolean, default: undefined },
    theme: { type: String as PropType<PopoverItemTheme> },
    function: { type: String as PropType<PopoverItemFunction> },
    /** Static preview of Figma's Hover state (real hover/focus work without it). */
    state: { type: String as PropType<"default" | "hover"> },
    /** `checkbox`: multi-select row — a trailing Checkbox/Mark shows the selection. */
    control: { type: String as PropType<PopoverItemControl>, default: "check" },
    /** ARIA role of the row: `option` (aria-selected) in a listbox, `menuitem` in a Menu, `menuitemcheckbox` / `menuitemradio` (aria-checked). */
    itemRole: { type: String as PropType<PopoverItemRole>, default: "option" },
  },
  emits: { select: () => true },
  slots: Object as SlotsType<{ label?: () => VNodeChild; caption?: () => VNodeChild; leading?: () => VNodeChild; trailing?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const badgeLook = inject(popoverItemBadgeKey, undefined);
    return () => {
      const item = props.item;
      const label = item?.label ?? slotContent(slots.label) ?? props.label;
      const caption = item?.caption ?? slotContent(slots.caption) ?? props.caption;
      const photoSrc = item?.photoSrc;
      // Icon names draw at the slot size (Leading Element-Size/Popular/Base 20, Trailing Small 16).
      const trailing = item?.trailing !== undefined && item.trailing !== null ? iconValue(item.trailing, "sm") : slotContent(slots.trailing) ?? iconValue(props.trailing, "sm");
      const customLeading = item?.leading !== undefined && item.leading !== null ? iconValue(item.leading, "base") : slotContent(slots.leading) ?? iconValue(props.leading, "base");
      const selected = item?.selected ?? props.selected;
      const disabled = item?.disabled ?? props.disabled;
      const model = popoverItemModel({ theme: item?.theme ?? props.theme, fn: item?.function ?? props.function, photoSrc, hasCustomLeading: Boolean(customLeading) });
      const leading = model.leading === "none" ? null
        : model.leading === "avatar" ? h(Avatar, { size: model.avatarSize, theme: "photo", background: "subtle", src: photoSrc, alt: item?.photoAlt ?? "" })
          : model.leading === "photo" ? h("img", { src: photoSrc, alt: item?.photoAlt ?? "" })
            : customLeading;
      const showCheck = popoverItemShowsCheck(selected, props.control);
      return h("button", {
        ...restAttrs(attrs),
        ...popoverItemAttributes({ itemRole: props.itemRole, selected, disabled, control: props.control, theme: model.theme, fn: model.fn, state: props.state, hasLeading: Boolean(leading), hasTrailing: Boolean(trailing), hasCaption: Boolean(caption) }),
        class: ["zen-popover__item", showCheck ? "is-selected" : "", attrs.class],
        style: attrs.style,
        onClick: (event: MouseEvent) => {
          callListener(attrs.onClick, event);
          if (!event.defaultPrevented) emit("select");
        },
      }, [
        leading ? h("span", { class: "zen-popover__item-leading" }, [leading]) : null,
        model.badgeContent
          ? h("span", { class: "zen-popover__item-content zen-popover__item-content--badge" }, [h(Badge, { size: "medium", theme: item?.badgeTheme ?? "neutral", background: "solid", leadingIcon: false, ...(item ? badgeLook?.(item.id) : undefined) }, () => label)])
          : null,
        !model.badgeContent && (label || caption)
          ? h("span", { class: "zen-popover__item-content" }, [
            h("span", { class: `zen-popover__item-label ${typographyStyles["Body/Base/Medium"]}` }, [label]),
            caption ? h("span", { class: `zen-popover__item-caption ${typographyStyles["Caption/Regular"]}` }, [caption]) : null,
          ])
          : null,
        showCheck ? h("span", { class: "zen-popover__item-check", "aria-hidden": "true" }, [h(Icon, { name: "icon-check-line", size: "xs" })]) : null,
        trailing ? h("span", { class: "zen-popover__item-trailing" }, [trailing]) : null,
        props.control === "checkbox" ? h(CheckboxMarkIndicator, { checked: Boolean(selected), disabled: Boolean(disabled) }) : null,
      ]);
    };
  },
});

/** Popover's props, shared by PopoverSearch and PopoverManualAddNew (React: PopoverProps). */
const popoverProps = {
  /** Whether the surface is shown. Default false: pass `open` (with `@open-change` or `v-model:open`) to show it. */
  open: { type: Boolean, default: false },
  /** Label above the options (Figma .Primitives/Popover/Label); it names the option list. Text, or the `label` slot. */
  label: { type: [String, Number] },
  /** The Search row on top (Figma Search/Popover). */
  search: { type: Boolean, default: false },
  searchValue: { type: String, default: "" },
  /** Placeholder and accessible name of the Search row. Default: the locale's "Search". */
  searchPlaceholder: { type: String },
  /** Controls the query: with it the parent filters the items; without it the popover filters them by their text label. */
  onSearchChange: { type: Function as PropType<(value: string) => void> },
  scrollBar: { type: Boolean, default: true },
  items: { type: Array as PropType<PopoverItemData[]> },
  /** Shown when the (filtered) item list is empty. Default: the locale's "No results"; `null` shows nothing. Text, or the `emptyState` slot. */
  emptyState: { type: [String, Number] as PropType<string | number | null>, default: undefined },
  /** Move focus into the popover when it opens (use when it was opened from the keyboard). */
  autoFocus: { type: Boolean, default: false },
  /** Called with `false` on a pointer-down outside the popover (and outside `anchorRef`) or on Escape (`update:open` too). */
  onOpenChange: { type: Function as PropType<(open: boolean) => void> },
  /** The trigger: a template ref, a getter or the element. Pointer-downs on it are left to the trigger's own toggle. */
  anchorRef: { type: null as unknown as PropType<ElementSource>, default: undefined },
  /** Show the Search clear button while it has a value. */
  searchClearable: { type: Boolean, default: true },
  /** Preferred horizontal edge against the anchor box. */
  align: { type: String as PropType<AnchoredAlign>, default: "start" },
  /** `adjacent` (default) 4px below the anchor; `cover` over it. */
  placement: { type: String as PropType<"adjacent" | "cover">, default: "adjacent" },
  /** Multi-select list: every item gets a trailing Checkbox/Mark. */
  multiple: { type: Boolean, default: false },
  /** Horizontal resizing: `"fill"`, `"hug"` or a Fixed width in px; unset keeps Figma's Fixed 240px. */
  width: { type: [String, Number] as PropType<PopoverWidth> },
  /** Maximum width in px when `width` is set (never below 240). */
  maxWidth: { type: Number },
};

type PopoverSlots = { default?: () => VNodeChild; label?: () => VNodeChild; emptyState?: () => VNodeChild };

/**
 * Popover/Default (React: Popover): the floating surface with an optional label, a listbox of `items` (or PopoverItem
 * children in the default slot) and an empty state. It attaches 4px below `anchorRef` (or over it, `placement="cover"`),
 * flips above near the bottom of the viewport, closes on a press outside or Escape (focus back on the trigger) when it has
 * `@open-change` or `v-model:open`, and one popover is open at a time. ↓ ↑ Home End move between the options. Emits
 * `select` with the chosen item. `aria-label` / `aria-labelledby` name the listbox; other attributes go to the surface.
 */
export const Popover = defineComponent({
  name: "Popover",
  inheritAttrs: false,
  props: popoverProps,
  emits: {
    select: (item: PopoverItemData) => Boolean(item),
    "update:open": (open: boolean) => typeof open === "boolean",
  },
  slots: Object as SlotsType<PopoverSlots>,
  setup(props, { attrs, slots, emit }) {
    const labels = useZenLabels();
    const generatedId = useId();
    const instance = getCurrentInstance();
    const root = shallowRef<HTMLElement | null>(null);
    const anchor = () => resolveElement(props.anchorRef);
    // React keys closing on onOpenChange: here `@open-change` (a prop) or a `v-model:open` listener.
    const closable = () => props.onOpenChange !== undefined || Boolean(instance?.vnode.props?.["onUpdate:open"]);
    const requestClose = () => {
      props.onOpenChange?.(false);
      emit("update:open", false);
    };
    // Re-synced on open and close: the component stays mounted while closed, so an uncontrolled query would otherwise
    // survive into the next opening. Control is keyed on onSearchChange, not on searchValue (which defaults to "").
    const ownSearch = ref(props.searchValue);
    watch([() => props.searchValue, () => props.open], () => { ownSearch.value = props.searchValue; });
    const handleSearchChange = (value: string) => {
      ownSearch.value = value;
      props.onSearchChange?.(value);
    };
    const presence = usePresence(() => props.open, 120);
    const widthMode = computed(() => popoverWidthMode(props.width));
    // Attach 4px below the trigger / input box (or over it), flipping above near the bottom of the viewport. Inside an
    // Input the box is the enclosing control (SelectField, field pickers); otherwise the trigger.
    const placement = useAnchoredPosition(root, () => props.open, () => ({
      align: props.align,
      anchor: () => root.value?.parentElement?.closest<HTMLElement>(".zen-input__control") ?? anchor(),
      trackAnchorWidth: widthMode.value === "fill" || widthMode.value === "hug",
      cover: props.placement === "cover",
    }));
    // One popover at a time: opening this one closes another object's open popover (nested ones keep their parent).
    useExclusivePopover(() => props.open, computed(() => (props.open && closable() ? requestClose : undefined)), root, anchor);
    // Keyboard-opened popovers move focus inside: search field first, else the selected or first option. preventScroll:
    // the surface may not be placed yet, and focusing it scrolled the page away from its trigger.
    // Light dismiss: a pointer-down outside the surface, its trigger and any layer opened from it closes it.
    const isOutside = useDismissableLayer(() => props.open, () => [root.value, anchor()]);
    let detach: (() => void) | undefined;
    onMounted(() => {
      watch([() => props.open, () => props.autoFocus], ([open, autoFocus]) => {
        if (!open || !autoFocus || !root.value) return;
        popoverAutoFocusTarget(root.value)?.focus({ preventScroll: true });
      }, { immediate: true, flush: "post" });
      watch([() => props.open, closable], ([open, canClose]) => {
        detach?.();
        detach = undefined;
        if (!open || !canClose) return;
        const onPointerDown = (event: PointerEvent) => {
          if (isOutside(event.target as Node | null)) requestClose();
        };
        // Escape while focus is still on the trigger (the usual case after a mouse click) also closes it; Escape inside
        // the surface is handled by onKeydown, which also restores focus. Either way the key is used up, so a Dialog or
        // Side Panel around the trigger stays open.
        const onKeyDown = (event: KeyboardEvent) => {
          if (event.key !== "Escape" || event.defaultPrevented) return;
          const active = document.activeElement;
          if (!active || !anchor()?.contains(active)) return;
          event.preventDefault();
          event.stopPropagation();
          requestClose();
        };
        document.addEventListener("pointerdown", onPointerDown);
        document.addEventListener("keydown", onKeyDown);
        detach = () => {
          document.removeEventListener("pointerdown", onPointerDown);
          document.removeEventListener("keydown", onKeyDown);
        };
      }, { immediate: true, flush: "post" });
    });
    onBeforeUnmount(() => detach?.());

    const onKeydown = (event: KeyboardEvent) => {
      callListener(attrs.onKeydown, event);
      if (event.defaultPrevented) return;
      if (event.key === "Escape" && closable()) {
        // Closing itself uses the key up, so no parent overlay closes as well; focus goes back to the trigger.
        event.preventDefault();
        event.stopPropagation();
        requestClose();
        popoverTriggerFocusTarget(anchor())?.focus();
        return;
      }
      const surface = root.value;
      if (!surface || !isPopoverOptionKey(event.key) || !surface.querySelector(POPOVER_OPTION)) return;
      event.preventDefault();
      movePopoverFocus(surface, event.key, props.search);
    };

    return () => {
      // Closing keeps the surface for its Fast exit fade (popover.css), inert so it takes no clicks or focus meanwhile.
      if (!presence.value.mounted) return null;
      const closing = presence.value.phase === "closing";
      // Uncontrolled search filters the provided items by their text label.
      const query = props.onSearchChange ? "" : ownSearch.value.trim().toLowerCase();
      const visibleItems = filterPopoverItems(props.items, query);
      const label = slotContent(slots.label) ?? props.label;
      const searchPlaceholder = props.searchPlaceholder ?? labels.value.search;
      const children = slotContent(slots.default);
      // `null` is a deliberate "no empty state" (PopoverManualAddNew), so only a missing prop falls back to the label.
      const emptyState = slotContent(slots.emptyState) ?? (props.emptyState === undefined ? labels.value.noResults : props.emptyState);
      const ariaLabel = attrs["aria-label"] as string | undefined;
      const ariaLabelledBy = attrs["aria-labelledby"] as string | undefined;
      const { "aria-label": _label, "aria-labelledby": _labelledBy, ...rest } = restAttrs(attrs);
      const id = attrs.id as string | undefined;
      // The label (not a heading) names the listbox, so it always gets an id.
      const labelId = popoverLabelId(id, generatedId);
      return h("div", {
        ...rest,
        ref: root,
        class: ["zen-popover", attrs.class],
        style: [placementStyle(placement.value.style), popoverWidthStyle(widthMode.value, props.width, props.maxWidth), attrs.style as never],
        "data-side": placement.value.side,
        "data-width": widthMode.value,
        "data-state": closing ? "closing" : undefined,
        inert: closing || undefined,
        "data-search": props.search ? "true" : "false",
        "data-scroll-bar": props.scrollBar ? "true" : "false",
        onKeydown,
      }, [
        // Figma .Primitives/Popover/Search = Search/Popover (Theme=Default, Icon-Search=No). As React's: the clear button
        // empties the query and keeps focus in the field; every keystroke reports the text.
        props.search
          ? h("div", { class: "zen-popover__search" }, [
            h(Search, {
              variant: "popover",
              iconSearch: false,
              clearable: props.searchClearable,
              onClear: () => {
                handleSearchChange("");
                popoverSearchInput(root.value)?.focus();
              },
              value: props.onSearchChange ? props.searchValue : ownSearch.value,
              onInput: (event: Event) => handleSearchChange((event.target as HTMLInputElement).value),
              placeholder: searchPlaceholder,
              "aria-label": searchPlaceholder,
            }),
          ])
          : null,
        label ? h("div", { id: labelId, class: `zen-popover__label ${typographyStyles["Body/Small/Medium"]}` }, [label]) : null,
        // The name belongs to the listbox: the root is a plain container, where aria-label is not allowed.
        h("div", {
          class: "zen-popover__items",
          role: "listbox",
          "aria-multiselectable": props.multiple || undefined,
          "aria-label": ariaLabel,
          "aria-labelledby": ariaLabelledBy ?? (label && !ariaLabel ? labelId : undefined),
        }, [
          ...(visibleItems ?? []).map((item) => h(PopoverItem, { key: item.id, item, control: props.multiple ? "checkbox" : "check", onSelect: () => emit("select", item) })),
          children,
          visibleItems && visibleItems.length === 0 && !children && emptyState ? h("div", { class: "zen-popover__empty" }, [emptyState]) : null,
        ]),
      ]);
    };
  },
});

const { search: _search, ...popoverSearchProps } = popoverProps;

/** Popover with its Search row (React: PopoverSearch): every Popover prop, `search` always on. */
export const PopoverSearch = defineComponent({
  name: "PopoverSearch",
  inheritAttrs: false,
  props: popoverSearchProps,
  emits: { select: (item: PopoverItemData) => Boolean(item) },
  slots: Object as SlotsType<Omit<PopoverSlots, "default">>,
  setup(props, { attrs, slots, emit }) {
    return () => h(Popover, { ...attrs, ...props, search: true, onSelect: (item: PopoverItemData) => emit("select", item) }, slots);
  },
});

/**
 * Figma Popover/Bunk-Action (9021:28726), React: PopoverBunkAction (alias PopoverBulkAction): a compact action bar on the
 * popover surface (role toolbar; name it with aria-label). The default slot is the Item-List: PopoverBunkActionGroup for
 * button groups and PopoverBunkActionDivider between them.
 */
export const PopoverBunkAction = defineComponent({
  name: "PopoverBunkAction",
  inheritAttrs: false,
  props: {
    theme: { type: String as PropType<"default">, default: "default" },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    return () => h("div", { role: "toolbar", ...restAttrs(attrs), class: ["zen-popover", "zen-popover--bunk-action", attrs.class], style: attrs.style, "data-tone": props.theme }, [
      h("div", { class: "zen-popover__bunk-list" }, [slots.default?.()]),
    ]);
  },
});

/** A group of Bunk-Action buttons (role group, gap 2), React: PopoverBunkActionGroup. */
export const PopoverBunkActionGroup = defineComponent({
  name: "PopoverBunkActionGroup",
  inheritAttrs: false,
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(_props, { attrs, slots }) {
    return () => h("div", { role: "group", ...restAttrs(attrs), class: ["zen-popover__bunk-group", attrs.class], style: attrs.style }, [slots.default?.()]);
  },
});

/** The 40px vertical Divider between Bunk-Action groups (role separator), React: PopoverBunkActionDivider. */
export const PopoverBunkActionDivider = defineComponent({
  name: "PopoverBunkActionDivider",
  inheritAttrs: false,
  setup(_props, { attrs }) {
    return () => h("span", { role: "separator", "aria-orientation": "vertical", ...restAttrs(attrs), class: ["zen-popover__bunk-divider", attrs.class], style: attrs.style });
  },
});

/** Figma renamed the set to Popover/Bulk-Action; the Bunk names stay (React keeps both). */
export const PopoverBulkAction = PopoverBunkAction;
export const PopoverBulkActionGroup = PopoverBunkActionGroup;
export const PopoverBulkActionDivider = PopoverBunkActionDivider;

const { search: _manualSearch, label: _manualLabel, searchValue: _manualSearchValue, items: _manualItems, ...manualAddNewBase } = popoverProps;

/**
 * Figma Popover/Manual-Add-New (React: PopoverManualAddNew): Search (focused) + Label + option list, ending with the
 * Manual-Add-New row — "Create" and an Accent Badge with the typed value. Options are filtered by the query; the create
 * row appears only for a new value, and Enter in the search field creates it too. Emits `select` with an option and
 * `create` with the new value. `searchValue` is controlled when set (with `@search-change`).
 */
export const PopoverManualAddNew = defineComponent({
  name: "PopoverManualAddNew",
  inheritAttrs: false,
  props: {
    ...manualAddNewBase,
    items: { type: Array as PropType<PopoverItemData[]>, default: () => [] },
    /** Label above the options (names the option list). Default: the locale's "Select an option or create one". */
    label: { type: [String, Number] },
    /** Controlled query; leave it out and the composition keeps its own. */
    searchValue: { type: String, default: undefined },
    /** Text of the create row, before the Badge with the typed value. Default: the locale's "Create". */
    createLabel: { type: [String, Number] },
  },
  emits: {
    select: (item: PopoverItemData) => Boolean(item),
    create: (value: string) => typeof value === "string",
  },
  slots: Object as SlotsType<{ label?: () => VNodeChild; createLabel?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const labels = useZenLabels();
    // onSearchChange is called in the handler below, on every keystroke, rather than only on a changed value.
    const query = useControllableState(() => props.searchValue, "");
    return () => {
      const { items, label: _label, searchValue: _value, createLabel: _create, onSearchChange, ...popover } = props;
      const createLabel = slotContent(slots.createLabel) ?? (props.createLabel === undefined ? labels.value.create : props.createLabel);
      const label = slotContent(slots.label) ?? (props.label === undefined ? labels.value.selectOrCreate : props.label);
      const typed = query.current.value;
      const { visible, create } = manualAddNewModel(items, typed);
      return h(Popover, {
        ...attrs,
        ...popover,
        search: true,
        searchValue: typed,
        onSearchChange: (value: string) => { query.set(value); onSearchChange?.(value); },
        emptyState: null,
        onKeydown: (event: KeyboardEvent) => {
          callListener(attrs.onKeydown, event);
          // Enter in the search field creates the typed value when it is not an existing option.
          if (!event.defaultPrevented && event.key === "Enter" && (event.target as HTMLElement).tagName === "INPUT" && create) {
            event.preventDefault();
            emit("create", typed.trim());
          }
        },
      }, {
        label: () => label,
        default: () => [
          ...visible.map((item) => h(PopoverItem, { key: item.id, item, control: props.multiple ? "checkbox" : "check", onSelect: () => emit("select", item) })),
          create
            ? h(PopoverItem, { function: "manual-add-new", onSelect: () => emit("create", typed.trim()) }, {
              label: () => createLabel,
              trailing: () => h(Badge, { size: "medium", theme: "accent", background: "solid", leadingIcon: false }, () => typed.trim()),
            })
            : null,
        ],
      });
    };
  },
});
