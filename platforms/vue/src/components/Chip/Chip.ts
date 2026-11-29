import { defineComponent, h, onMounted, ref, shallowRef, watch, type PropType, type SlotsType, type VNode, type VNodeChild } from "vue";
import {
  chipChoice, chipKeyAction, chipModel, chipPhotoSize, chipPickedIds, chipPressable, chipSheetItems, chipText,
  type ChipLevel, type ChipOwnChoice, type ChipSelectionMode, type ChipSize, type ChipState, type ChipTheme, type ChipVariant, type IconName,
} from "@zen-ds/core";
import "../../_shared/core-icons";
import { boolAttr, restAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { iconPart } from "../../_shared/icon";
import { useDismissableLayer } from "../../_shared/layers";
import { sheetLeading, usePhoneSheet } from "../../_shared/phone-sheet";
import { slotContent, slotText } from "../../_shared/slots";
import { Avatar } from "../Avatar/Avatar";
import { BadgeCounter } from "../Badge/Badge";
import { BottomSheet } from "../BottomSheet/BottomSheet";
import { Icon } from "../Icon/Icon";
import { List, ListItem } from "../ListItem/ListItem";
import { Popover, PopoverManualAddNew, useExclusivePopover, type PopoverItemData } from "../Popover/Popover";
import { ZenPortal } from "../Portal/Portal";
import { Search } from "../Search/Search";
import { VisuallyHidden } from "../VisuallyHidden/VisuallyHidden";

export { chipLevels, chipSizes, chipStates, chipThemes, chipVariants, type ChipLevel, type ChipSelectionMode, type ChipSize, type ChipState, type ChipTheme, type ChipVariant } from "@zen-ds/core";

type Attrs = Record<string, unknown>;
/**
 * Calls the caller's listeners kept in `attrs` under any of `names` (a template writes `onKeydown`, `h()` may write
 * `onKeyDown`; Vue merges several into an array).
 */
function callListeners(attrs: Attrs, names: string[], event: Event) {
  for (const fn of names.flatMap((name) => [attrs[name]].flat())) if (typeof fn === "function") (fn as (event: Event) => unknown)(event);
}
const has = (attrs: Attrs, ...names: string[]) => names.some((name) => attrs[name] !== undefined && attrs[name] !== null && attrs[name] !== false);

/** Button-only attributes a static count (a span) leaves off, in both spellings. */
const buttonOnly = ["form", "formAction", "formaction", "formEncType", "formenctype", "formMethod", "formmethod", "formNoValidate", "formnovalidate", "formTarget", "formtarget", "name", "disabled"];

/**
 * Figma Chip/Pill (React: Chip): `Chip/Advanced` (512:7659, the filter control that owns a Popover), `Chip/Normal`
 * (512:6843, toggle pills) and `Chip/Number-Only` (1536:26687). A chip is a `<button>`; a Number-only chip with nothing to
 * do (no `@click` or other press listener, no `selected`, not disabled) is a count and renders a `<span>`.
 *
 * - The label is the default slot; `leading` and `trailing` take an icon name or the slot of the same name; `popover-label`
 *   and `popover-create-label` take text or a slot.
 * - `selected` controls the Selected state; leave it out with `default-selected` and a Normal chip toggles itself, an
 *   Advanced chip clears itself.
 * - Advanced: `popover-items` open a Popover (on a phone a Bottom Sheet with an optional Search). Without
 *   `@popover-select` the chip keeps the choice and shows the picked value. `popover-open` (`v-model:popover-open`) or
 *   `default-popover-open`; `@popover-open-change` reports every change. `@clear-selection` is the close affordance (and
 *   Delete / Backspace); `@popover-create` adds Figma Popover/Manual-Add-New.
 * - Attributes and listeners go to the `<button>`.
 */
export const Chip = defineComponent({
  name: "Chip",
  inheritAttrs: false,
  props: {
    /** Component set: Advanced, Normal, or Number-only. */
    variant: { type: String as PropType<ChipVariant>, default: "advanced" },
    /** Medium by default; small only inside a genuinely narrow component space. Short (sm, md…) or Figma (small, medium…) spelling. */
    size: { type: String as PropType<ChipSize>, default: "md" },
    /** Secondary (default) or Primary; on a colour band or photo `black-overlay` (or `overlay`) or `white-overlay`. */
    level: { type: String as PropType<ChipLevel>, default: "secondary" },
    theme: { type: String as PropType<ChipTheme> },
    state: { type: String as PropType<ChipState>, default: "default" },
    /** Selected (Figma Select=Yes): Advanced chips show the close affordance, Normal chips the selected styling. */
    selected: { type: Boolean, default: undefined },
    /** Uncontrolled start for `selected`: a Normal chip then toggles itself, an Advanced chip's close affordance clears it. */
    defaultSelected: { type: Boolean, default: undefined },
    /** Figma's Dropdown property: the chevron (Advanced chips show it by default). */
    dropdown: { type: Boolean, default: undefined },
    /** Single keeps the dropdown affordance; multiple shows the Chip/Trailing counter. */
    selectionMode: { type: String as PropType<ChipSelectionMode> },
    /** Selected options of a multiple filter, shown from 2 (the chip is then named "Owner, 3 applied"). */
    selectionCount: { type: Number },
    /** Figma Chip/Advanced Counter: a Badge-Counter after the label. */
    counter: { type: [Number, String] },
    /** The Number-only chip's number. */
    value: { type: [Number, String] },
    /** Leading icon by name; the `leading` slot takes any content. */
    leading: { type: String as PropType<IconName | string> },
    /** Leading-Photo theme: the image, drawn through Avatar (sized per Figma). */
    photoSrc: { type: String },
    photoAlt: { type: String, default: "" },
    /** Trailing icon by name (replaces the chevron and the close affordance); the `trailing` slot takes any content. */
    trailing: { type: String as PropType<IconName | string> },
    /** The Popover's items; without `@popover-select` the chip keeps the choice itself. */
    popoverItems: { type: Array as PropType<PopoverItemData[]> },
    /** Controlled open state of the list (`v-model:popover-open`). */
    popoverOpen: { type: Boolean, default: undefined },
    /** Uncontrolled start for `popoverOpen`. */
    defaultPopoverOpen: { type: Boolean, default: false },
    /** Keep the list open while options are toggled. */
    popoverMultiple: { type: Boolean, default: false },
    /** Called with the picked item: the app keeps the choice (with `default-selected`, the chip keeps it too). */
    onPopoverSelect: { type: Function as PropType<(item: PopoverItemData) => void> },
    /** Clears the current single or multiple selection (the close affordance, Delete / Backspace). */
    onClearSelection: { type: Function as PropType<() => void> },
    /** The list's label (and the phone sheet's title); the `popoverLabel` slot takes any content. */
    popoverLabel: { type: [String, Number] },
    popoverSearch: { type: Boolean, default: false },
    popoverSearchValue: { type: String, default: "" },
    /** With it the app filters the items; without it the list filters them by their text. */
    onPopoverSearchChange: { type: Function as PropType<(value: string) => void> },
    popoverSearchPlaceholder: { type: String },
    popoverScrollBar: { type: Boolean, default: true },
    /** Figma Popover/Manual-Add-New: users can create a value that is not listed. */
    onPopoverCreate: { type: Function as PropType<(value: string) => void> },
    /** The create row's text; the `popoverCreateLabel` slot takes any content. */
    popoverCreateLabel: { type: [String, Number] },
    /** Render the list in the page's overlay layer, anchored under the chip (a row that scrolls sideways clips it otherwise). */
    popoverPortal: { type: Boolean, default: false },
    type: { type: String as PropType<"button" | "submit" | "reset">, default: "button" },
  },
  emits: {
    /** Every open and close of the list. */
    popoverOpenChange: (open: boolean) => typeof open === "boolean",
    "update:popoverOpen": (open: boolean) => typeof open === "boolean",
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild; leading?: () => VNodeChild; trailing?: () => VNodeChild; popoverLabel?: () => VNodeChild; popoverCreateLabel?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const labels = useZenLabels();
    const own = shallowRef<ChipOwnChoice | null>(null);
    const ownOpen = ref(props.defaultPopoverOpen);
    const openedFromKeyboard = ref(false);
    const dropdown = shallowRef<HTMLElement | null>(null);
    const button = shallowRef<HTMLButtonElement | null>(null);
    // The portalled layer (popoverPortal): outside the chip in the DOM, so light dismiss checks it as well.
    const layer = shallowRef<HTMLElement | null>(null);
    const isDisabled = () => boolAttr(attrs.disabled) || props.state === "disabled";
    // The chip owns a Popover only when it has something to show; `dropdown` alone is just the chevron affordance.
    const canOpen = () => props.variant !== "number-only" && !isDisabled() && (props.popoverItems !== undefined || props.onPopoverCreate !== undefined);
    const isOpen = () => props.popoverOpen ?? ownOpen.value;
    // A phone: the items open in a Bottom Sheet (its scrim, Escape, focus trap and focus return), as SelectField's do.
    const phone = usePhoneSheet(button, isOpen);
    const asSheet = () => phone.value && canOpen() && !props.onPopoverCreate;
    // The sheet's own query when the app does not filter, reset on every opening.
    const sheetQuery = ref(props.popoverSearchValue);
    watch([isOpen, () => props.popoverSearchValue], ([open, value]) => { if (open) sheetQuery.value = value; });

    // What the last render derived (the choice, the clear handler): the handlers act on it, as React's close over theirs.
    let view: { choice: ReturnType<typeof chipChoice<PopoverItemData, VNodeChild>>; clear: (() => void) | undefined } | undefined;
    const setOwnChoice = (selected: boolean, ids: string[]) => { if (view) own.value = { key: view.choice.key, selected, ids }; };

    const setPopoverOpen = (next: boolean, { fromKeyboard = false, restoreFocus = false } = {}) => {
      openedFromKeyboard.value = next && fromKeyboard;
      ownOpen.value = next;
      emit("popoverOpenChange", next);
      emit("update:popoverOpen", next);
      if (!next && restoreFocus) button.value?.focus();
    };
    // One popover at a time: opening this chip's list closes another object's open popover (and vice versa).
    useExclusivePopover(() => canOpen() && isOpen(), () => setPopoverOpen(false), dropdown);
    // Light dismiss: a pointer-down outside the chip, its layer and any layer opened from it closes the list.
    const isOutside = useDismissableLayer(() => isOpen() && canOpen() && !asSheet(), () => [dropdown.value, layer.value]);
    onMounted(() => {
      watch([isOpen, canOpen, asSheet], ([open, can, sheet], _was, onCleanup) => {
        if (!open || !can || sheet) return;
        const onPointerDown = (event: PointerEvent) => { if (isOutside(event.target as Node)) setPopoverOpen(false); };
        document.addEventListener("pointerdown", onPointerDown);
        onCleanup(() => document.removeEventListener("pointerdown", onPointerDown));
      }, { immediate: true });
    });

    const handleClick = (event: MouseEvent) => {
      callListeners(attrs, ["onClick"], event);
      if (event.defaultPrevented || !view) return;
      if (view.choice.ownsToggle) setOwnChoice(!view.choice.select, []);
      // detail === 0 means the click came from Enter/Space.
      if (canOpen()) setPopoverOpen(!isOpen(), { fromKeyboard: event.detail === 0 });
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      callListeners(attrs, ["onKeydown", "onKeyDown"], event);
      if (event.defaultPrevented || !view) return;
      // Delete / Backspace clear, Escape closes the list, ↓ opens it.
      const action = chipKeyAction(event.key, { select: view.choice.select, canClear: Boolean(view.clear), canOpenPopover: canOpen(), isPopoverOpen: isOpen() });
      if (!action) return;
      event.preventDefault();
      if (action === "clear") view.clear?.();
      else setPopoverOpen(action === "open", { fromKeyboard: action === "open" });
    };
    const handleClear = (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
      view?.clear?.();
    };
    const handlePopoverSelect = (item: PopoverItemData) => {
      if (view?.choice.ownsChoice) {
        const { ids, picksSelect, select } = view.choice;
        const next = chipPickedIds({ ids, id: item.id, multiple: props.popoverMultiple, picksSelect, select });
        setOwnChoice(next.length > 0, next);
      }
      props.onPopoverSelect?.(item);
      if (!props.popoverMultiple) setPopoverOpen(false, { restoreFocus: true });
    };
    // Escape inside the list closes it and gives the focus back to the chip.
    const onListKeydown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setPopoverOpen(false, { restoreFocus: true });
    };

    return () => {
      const t = labels.value;
      const isNumberOnly = props.variant === "number-only";
      const children = slotContent(slots.default);
      const childrenText = children === undefined ? null : slotText(children) ?? null;
      const popoverLabelSlot = slotContent(slots.popoverLabel);
      const popoverLabel: VNodeChild = popoverLabelSlot ?? props.popoverLabel;
      const popoverLabelText = popoverLabelSlot === undefined ? chipText(props.popoverLabel) : slotText(popoverLabelSlot) ?? null;
      const leadingSource: VNodeChild = slotContent(slots.leading) ?? props.leading;
      const choice = chipChoice<PopoverItemData, VNodeChild>({
        variant: props.variant, selected: props.selected, defaultSelected: props.defaultSelected, popoverItems: props.popoverItems,
        hasCreate: Boolean(props.onPopoverCreate), hasSelectListener: Boolean(props.onPopoverSelect), own: own.value,
        selectionCount: props.selectionCount, children: childrenText, popoverLabel: popoverLabelText, photoSrc: props.photoSrc, leading: leadingSource,
      });
      const clear = choice.ownsClear ? () => { setOwnChoice(false, []); props.onClearSelection?.(); } : props.onClearSelection;
      view = { choice, clear };
      const { select, picked } = choice;
      const label: VNodeChild = choice.labelFrom === "picked" ? picked?.label : choice.labelFrom === "popoverLabel" ? popoverLabel : children;
      const labelText = choice.labelFrom === "picked" ? chipText(picked?.label) : choice.labelFrom === "popoverLabel" ? popoverLabelText : childrenText;
      const leading: VNodeChild = choice.showsPhoto
        ? h(Avatar, { size: chipPhotoSize(props.size), theme: "photo", background: "subtle", src: choice.usedPhoto ?? props.photoSrc, alt: props.photoAlt })
        : typeof choice.leadingIcon === "string" ? iconPart(undefined, choice.leadingIcon, { size: "sm" }) : choice.leadingIcon;
      // Icon names render at the slot's size (leading Small 16, trailing 2XSmall); the slot CSS sizes the glyph.
      const trailing = iconPart(slots.trailing, props.trailing, { size: "2xs" });
      const disabled = isDisabled();
      const canOpenPopover = canOpen();
      const open = isOpen();
      const sheet = asSheet();
      const ownName = attrs["aria-label"] !== undefined || attrs["aria-labelledby"] !== undefined;
      const m = chipModel({
        variant: props.variant, size: props.size, level: props.level, state: props.state, select, hasLeading: Boolean(leading), showsPhoto: choice.showsPhoto,
        theme: props.theme, hasTrailing: Boolean(trailing), dropdown: props.dropdown, selectionMode: props.selectionMode, selectionCount: choice.selectionCount,
        counter: props.counter, canClear: Boolean(clear), canOpenPopover, isPopoverOpen: open, asSheet: sheet, ownName, labelText,
        role: attrs.role, ariaHaspopup: attrs["aria-haspopup"], ariaExpanded: attrs["aria-expanded"], labels: t,
      });
      const pressable = chipPressable({
        handlers: Boolean(props.onClearSelection) || has(attrs, "onClick", "onKeydown", "onKeyDown", "onPointerdown", "onPointerDown", "onPointerup", "onPointerUp", "onMousedown", "onMouseDown", "onMouseup", "onMouseUp", "form", "formAction", "formaction"),
        type: props.type, selection: props.selected !== undefined || props.defaultSelected !== undefined,
        ariaPressed: attrs["aria-pressed"], ariaHaspopup: attrs["aria-haspopup"], ariaExpanded: attrs["aria-expanded"],
      });
      const value = props.value ?? props.counter;

      // A count: the Default state of the chip, not a control. Button-only attributes stay off the span.
      if (isNumberOnly && !disabled && !pressable) {
        const spanAttrs = Object.fromEntries(Object.entries(restAttrs(attrs)).filter(([key]) => !buttonOnly.includes(key)));
        return h("span", { ...spanAttrs, style: attrs.style, class: ["zen-chip", attrs.class], ...m.count }, [h("span", { class: m.valueClass }, [value ?? children])]);
      }

      // The clear affordance lives inside the chip's button: pointer-clickable but not a nested focus stop; keyboard users
      // press Delete / Backspace on the chip (announced through aria-keyshortcuts).
      const clickable = clear ? { "data-clickable": "true", onClick: handleClear } : {};
      const removeIcon = () => h(Icon, { name: "icon-x-circle-solid", decorative: true });
      const multipleTrailing = m.showMultiple
        ? h("span", { class: "zen-chip__multi-trailing", "aria-hidden": "true", ...clickable }, [
          h(BadgeCounter, { class: "zen-chip__multi-count", size: m.size === "medium" ? "small" : "xsmall", theme: "neutral", background: "solid", value: m.multipleCount }),
          h("span", { class: "zen-chip__multi-remove", "aria-hidden": "true" }, [removeIcon()]),
        ])
        : null;
      const resolvedTrailing = trailing ?? (multipleTrailing
        ?? (m.showRemove ? h("span", { class: "zen-chip__remove", "aria-hidden": "true", ...clickable }, [removeIcon()]) : m.showDropdown ? h(Icon, { name: m.chevron, size: "2xs" }) : null));
      const { onClick: _click, onKeydown: _keydown, onKeyDown: _keyDown, ...rest } = restAttrs(attrs);
      const aria = m.button;
      const chip = h("button", {
        ...rest,
        style: attrs.style,
        ref: button,
        type: props.type,
        disabled,
        onClick: handleClick,
        onKeydown: handleKeyDown,
        ...aria,
        "aria-expanded": typeof aria["aria-expanded"] === "boolean" ? String(aria["aria-expanded"]) : aria["aria-expanded"],
        "aria-pressed": typeof aria["aria-pressed"] === "boolean" ? String(aria["aria-pressed"]) : aria["aria-pressed"],
        "aria-label": m.countLabel ?? attrs["aria-label"],
        class: ["zen-chip", attrs.class],
      }, [
        leading && !isNumberOnly ? h("span", { class: m.slotClass }, [leading]) : null,
        isNumberOnly
          ? h("span", { class: m.valueClass }, [value ?? children])
          : h("span", { class: m.labelClass }, [label, m.countSuffix ? h(VisuallyHidden, null, () => m.countSuffix) : null]),
        // Figma Chip/Advanced "Counter": a count → Badge-Counter XSmall · Neutral · Subtle.
        m.showCounter ? h(BadgeCounter, { class: "zen-chip__counter", size: "xsmall", theme: "neutral", background: "subtle", value: props.counter, "aria-hidden": "true" }) : null,
        resolvedTrailing ? h("span", { class: "zen-chip__slot zen-chip__trailing" }, [resolvedTrailing]) : null,
      ]);

      if (!canOpenPopover) return chip;
      if (sheet) {
        // The phone's sheet: the items as List rows (SelectField's sheet), Selected with a check; the Search filters them
        // by their text unless the app does (`@popover-search-change`). Several picks keep it open until Done.
        const items = choice.usedItems ?? props.popoverItems ?? [];
        const shown = chipSheetItems(items, props.onPopoverSearchChange ? "" : sheetQuery.value.trim().toLowerCase());
        const title: VNodeChild = popoverLabel ?? label;
        const titleText = popoverLabel !== undefined && popoverLabel !== null ? popoverLabelText : labelText;
        const sheetProps: Record<string, unknown> = {
          open,
          onOpenChange: (next: boolean) => { if (!next) setPopoverOpen(false); },
          primaryAction: props.popoverMultiple ? { label: t.done } : undefined,
        };
        const sheetSlots: Record<string, () => VNodeChild> = {
          default: () => h(List, { "aria-label": titleText ?? undefined }, () => shown.map((item) => {
            const rowSlots: Record<string, () => VNodeChild> = {};
            const rowLeading = sheetLeading(item);
            if (rowLeading) rowSlots.leading = () => rowLeading;
            if (item.selected) rowSlots.trailing = () => h(Icon, { name: "icon-check-line", size: "base", decorative: true });
            if (typeof item.label === "object") rowSlots.title = () => item.label as VNode;
            if (typeof item.caption === "object") rowSlots.caption = () => item.caption as VNode;
            return h(ListItem, {
              key: item.id,
              title: typeof item.label === "object" ? undefined : item.label,
              caption: typeof item.caption === "object" ? undefined : item.caption,
              selected: Boolean(item.selected),
              class: item.disabled ? "zen-chip__sheet-option--disabled" : undefined,
              "aria-disabled": item.disabled || undefined,
              onClick: item.disabled ? undefined : () => handlePopoverSelect(item),
            }, rowSlots);
          })),
        };
        if (typeof title === "string" || typeof title === "number") sheetProps.title = title;
        else if (title !== undefined && title !== null) sheetSlots.title = () => title;
        if (props.popoverSearch) {
          sheetSlots.search = () => h(Search, {
            value: props.onPopoverSearchChange ? props.popoverSearchValue : sheetQuery.value,
            onValueChange: (next: string) => { sheetQuery.value = next; props.onPopoverSearchChange?.(next); },
            placeholder: props.popoverSearchPlaceholder,
          });
        }
        return h("span", { ref: dropdown, class: "zen-chip__dropdown" }, [chip, h(BottomSheet, sheetProps, sheetSlots)]);
      }
      const anchorRef = props.popoverPortal ? button : undefined;
      const labelPart = (target: Record<string, unknown>, parts: Record<string, () => VNodeChild>) => {
        if (popoverLabelSlot !== undefined) parts.label = () => popoverLabelSlot;
        else target.label = props.popoverLabel;
      };
      let popover: VNode;
      if (props.onPopoverCreate) {
        const create = props.onPopoverCreate;
        const manualProps: Record<string, unknown> = {
          open,
          searchValue: props.popoverSearchValue,
          searchPlaceholder: props.popoverSearchPlaceholder,
          onSearchChange: props.onPopoverSearchChange,
          scrollBar: props.popoverScrollBar,
          items: props.popoverItems,
          multiple: props.popoverMultiple,
          autoFocus: true,
          anchorRef,
          onSelect: handlePopoverSelect,
          onCreate: (created: string) => { create(created); if (!props.popoverMultiple) setPopoverOpen(false, { restoreFocus: true }); },
          onKeydown: onListKeydown,
        };
        const manualSlots: Record<string, () => VNodeChild> = {};
        labelPart(manualProps, manualSlots);
        const createSlot = slotContent(slots.popoverCreateLabel);
        if (createSlot !== undefined) manualSlots.createLabel = () => createSlot;
        else manualProps.createLabel = props.popoverCreateLabel;
        popover = h(PopoverManualAddNew, manualProps, manualSlots);
      } else {
        // Chip owns dismissal (document pointer-down outside, Escape on the chip and in the list).
        const popoverProps: Record<string, unknown> = {
          open,
          search: props.popoverSearch,
          searchValue: props.popoverSearchValue,
          searchPlaceholder: props.popoverSearchPlaceholder,
          onSearchChange: props.onPopoverSearchChange,
          scrollBar: props.popoverScrollBar,
          items: choice.usedItems ?? props.popoverItems,
          multiple: props.popoverMultiple,
          autoFocus: openedFromKeyboard.value,
          anchorRef,
          onSelect: handlePopoverSelect,
          onKeydown: onListKeydown,
        };
        const popoverSlots: Record<string, () => VNodeChild> = {};
        labelPart(popoverProps, popoverSlots);
        popover = h(Popover, popoverProps, popoverSlots);
      }
      return h("span", { ref: dropdown, class: "zen-chip__dropdown" }, [
        chip,
        props.popoverPortal ? h(ZenPortal, null, () => h("div", { ref: layer, class: "zen-chip__layer" }, [popover])) : popover,
      ]);
    };
  },
});
