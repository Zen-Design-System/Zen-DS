import { defineComponent, h, onMounted, onUpdated, ref, shallowRef, useId, watch, type PropType, type SlotsType, type VNode, type VNodeChild } from "vue";
import {
  closePopupOnEscape, inputDescribedBy, inputFieldTextStyle, inputSizes, normalizeInputState, scaleKey, selectFieldDefaultValue, selectFieldLabelledBy,
  selectFieldSheetOptions, selectOptionMetaClass,
  type BadgeTheme, type IconName,
} from "@zen-ds/core";
import "../../_shared/core-icons";
import { boolAttr } from "../../_shared/attrs";
import { useControllableState } from "../../_shared/controllable";
import { provideFieldDisabled } from "../../_shared/field-disabled";
import { useDismissableLayer } from "../../_shared/layers";
import { sheetLeading, usePhoneSheet } from "../../_shared/phone-sheet";
import { slotContent } from "../../_shared/slots";
import { BottomSheet } from "../BottomSheet/BottomSheet";
import { Icon } from "../Icon/Icon";
import { List, ListItem } from "../ListItem/ListItem";
import { Popover, useExclusivePopover, type PopoverItemData, type PopoverWidth } from "../Popover/Popover";
import { Search } from "../Search/Search";
import { attrOf, callListener, fieldShell, part, passNode, readOnlyAttr } from "./field";
import { commonFieldProps, type FieldSlots } from "./props";

/** One option of a SelectField (React: SelectFieldOption). The field shows only the label; the rest dresses its row in the list. */
export type SelectFieldOption = {
  label: string;
  value: string;
  disabled?: boolean;
  /** Short text at the end of the option's row in the list, e.g. the value a token stands for: `{ label: "md", meta: "16px" }`. */
  meta?: string;
  /** Figma .Primitives/Popover/Item/Content Theme of the option's row in the list. */
  theme?: "icon" | "text-only" | "photo-small" | "photo-big" | "avatar-small" | "avatar-big" | "dock-icon" | "badge";
  /** Before the label in the list (Theme=Icon): an icon name or a vnode. */
  leading?: IconName | VNode;
  /** Figma Subtext: a second line under the label in the list. */
  caption?: string;
  /** The picture of a Photo / Avatar theme, and its alt text. */
  photoSrc?: string;
  photoAlt?: string;
  /** Theme=Badge: the Badge's colour. */
  badgeTheme?: BadgeTheme;
};

const optionItem = (option: SelectFieldOption, selected: boolean): PopoverItemData => ({
  theme: option.theme, leading: option.leading, caption: option.caption, photoSrc: option.photoSrc, photoAlt: option.photoAlt, badgeTheme: option.badgeTheme,
  id: option.value, label: option.label, value: option.value, disabled: option.disabled, selected,
  trailing: option.meta ? h("span", { class: selectOptionMetaClass }, option.meta) : undefined,
});

/** Focus events re-targeted at the native select, as React hands SelectField's onFocus / onBlur (name, value). */
const selectFocusEvent = (event: FocusEvent, select: HTMLSelectElement | null): FocusEvent =>
  (select ? Object.create(event, { target: { value: select }, currentTarget: { value: select } }) : event) as FocusEvent;

/**
 * Figma Input/Select-Field, React: SelectField. A trigger button that opens the option list (a Popover; a Bottom Sheet on
 * a phone) over a hidden native `<select>` that holds the value (name, form data, autofill): every attribute but `class`
 * goes to that select. `value` (v-model:value) or `default-value`; `@value-change` reports the value and its option.
 * `popover-open` (v-model:popover-open) controls the list. `@focus` / `@blur` belong to the whole field.
 */
export const SelectField = defineComponent({
  name: "SelectField",
  inheritAttrs: false,
  props: {
    ...commonFieldProps,
    options: { type: Array as PropType<SelectFieldOption[]>, default: () => [] },
    /** Shown while no option is selected; with it and no value nothing is preselected, without it the first option is. */
    placeholder: { type: String },
    /** Popover/Label above the options (text or the `popoverLabel` slot); on a phone the Bottom Sheet's title. */
    popoverLabel: { type: [String, Number] as PropType<string | number> },
    /** Adds the Popover Search row; options are filtered by the query. */
    popoverSearch: { type: Boolean, default: false },
    popoverSearchPlaceholder: { type: String },
    /** Width of the option Popover: unset is Figma's 240px; `"fill"` the field's box, `"hug"` the longest option. */
    popoverWidth: { type: [String, Number] as PropType<PopoverWidth> },
    /** Opens the option list from outside (controlled); leave it out and the field opens and closes itself. */
    popoverOpen: { type: Boolean, default: undefined },
    /** Uncontrolled start for `popoverOpen`. */
    defaultPopoverOpen: { type: Boolean, default: false },
    /** Figma State=Read-Only: shows the value, keeps the chevron, never opens. */
    readOnly: { type: Boolean, default: false },
  },
  emits: {
    valueChange: (_value: string, _option: SelectFieldOption) => true,
    "update:value": (_value: string) => true,
    popoverOpenChange: (_open: boolean) => true,
    "update:popoverOpen": (_open: boolean) => true,
    focus: (_event: FocusEvent) => true,
    blur: (_event: FocusEvent) => true,
  },
  slots: Object as SlotsType<FieldSlots & { default?: () => VNodeChild; popoverLabel?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const generated = useId();
    const native = shallowRef<HTMLSelectElement | null>(null);
    // A controlled native select takes its value as React gives it: the `value` property, once the options are drawn.
    // Vue's own `selected` / `value` bindings would also write the attribute (Vue #6007), which React leaves off.
    let controlledNative: string | null = null;
    const syncNative = () => { if (native.value && controlledNative !== null && native.value.value !== controlledNative) native.value.value = controlledNative; };
    onMounted(syncNative);
    onUpdated(syncNative);
    const trigger = shallowRef<HTMLButtonElement | null>(null);
    const open = useControllableState(() => props.popoverOpen, props.defaultPopoverOpen, (next) => {
      emit("popoverOpenChange", next);
      emit("update:popoverOpen", next);
    });
    const isOpen = () => open.current.value;
    const setOpen = (next: boolean) => open.set(next);
    const openedFromKeyboard = ref(false);
    // Focus moves into the list only when the person opened it from the trigger; a list opened from outside
    // (popoverOpen) leaves focus where it is.
    const openedFromTrigger = ref(false);
    const closeAndRestore = () => { setOpen(false); trigger.value?.focus(); };
    // Mobile: the options open in a Bottom Sheet (the nearest data-breakpoint, else the provider's).
    const asSheet = usePhoneSheet(trigger, isOpen);
    const sheetQuery = ref("");
    watch(isOpen, (now) => { if (!now) { sheetQuery.value = ""; openedFromTrigger.value = false; } });
    useExclusivePopover(isOpen, () => setOpen(false), trigger);
    const field = () => trigger.value?.closest(".zen-input-field") ?? null;
    const isOutside = useDismissableLayer(() => isOpen() && !asSheet.value, () => [field()]);
    onMounted(() => {
      watch([isOpen, asSheet], ([now, sheet], _was, onCleanup) => {
        // The Bottom Sheet dismisses itself (scrim, drag, Escape); its taps are outside the field.
        if (!now || sheet) return;
        // Pointer down outside the field (and any layer opened from it) closes the option list.
        const onPointerDown = (event: PointerEvent) => {
          if (!field() || !isOutside(event.target as Node)) return;
          // Focus inside the list would vanish with it (no blur event): hand it to the trigger first, so leaving the field
          // is reported by the trigger's blur when the click moves focus.
          const active = document.activeElement;
          if (active && active !== trigger.value && trigger.value?.closest(".zen-input__control")?.contains(active)) trigger.value?.focus({ preventScroll: true });
          setOpen(false);
        };
        document.addEventListener("pointerdown", onPointerDown);
        onCleanup(() => document.removeEventListener("pointerdown", onPointerDown));
      }, { immediate: true });
    });
    const controlledValue = () => (attrs.value == null ? undefined : String(attrs.value));
    const hasPlaceholder = () => props.placeholder !== undefined && props.placeholder !== "";
    const own = ref(controlledValue() ?? selectFieldDefaultValue(attrOf(attrs, "defaultValue", "default-value"), hasPlaceholder(), props.options));
    watch(controlledValue, (value) => { if (value !== undefined) own.value = value; });
    const current = () => controlledValue() ?? own.value;
    /** A pick from the Popover or the Bottom Sheet: the value, the native select (its change listeners) and valueChange. */
    const pick = (next: string) => {
      if (controlledValue() == null) own.value = next;
      if (native.value) native.value.value = next;
      callListener(attrs.onChange, { target: native.value, currentTarget: native.value });
      const option = props.options.find((entry) => entry.value === next);
      if (option) { emit("valueChange", next, option); emit("update:value", next); }
    };
    // focus / blur belong to the whole field — the trigger and its option list — as on a native select (the hidden
    // <select> never takes focus from the user). Each fires once as focus enters / leaves the field.
    let focusReported = false;
    const inControl = (node: EventTarget | null) => node instanceof Node && Boolean(trigger.value?.closest(".zen-input__control")?.contains(node));
    const reportFocus = (event: FocusEvent) => {
      if (focusReported || inControl(event.relatedTarget)) return;
      focusReported = true;
      emit("focus", selectFocusEvent(event, native.value));
    };
    const reportBlur = (event: FocusEvent) => {
      // Focus moving inside the field, or to nowhere while the list is open (Safari's mouse-down on an option, the list's
      // scrollbar), does not leave it. The open Bottom Sheet takes the focus and gives it back to the trigger.
      if (!focusReported || inControl(event.relatedTarget) || (!event.relatedTarget && isOpen()) || (asSheet.value && isOpen())) return;
      focusReported = false;
      emit("blur", selectFocusEvent(event, native.value));
    };
    provideFieldDisabled(() => boolAttr(attrs.disabled) || normalizeInputState(props.state, part(slots, "error", props.error)) === "disabled");

    return () => {
      const parts = {
        label: part(slots, "label", props.label), helpText: part(slots, "helpText", props.helpText), labelTooltip: part(slots, "labelTooltip", props.labelTooltip),
        labelAction: part(slots, "labelAction", props.labelAction), characterLimit: part(slots, "characterLimit", props.characterLimit) as unknown, error: part(slots, "error", props.error),
        leading: part(slots, "leading", props.leading), trailing: part(slots, "trailing", props.trailing),
      };
      const popoverLabel = part(slots, "popoverLabel", props.popoverLabel);
      const size = scaleKey(props.size, inputSizes);
      const id = (attrs.id as string | undefined) ?? `zen-select-${generated}`;
      const messageId = `${id}-message`;
      const message = parts.error ?? parts.helpText;
      const resolved = normalizeInputState(props.state, parts.error);
      const isDisabled = boolAttr(attrs.disabled) || resolved === "disabled";
      const isReadOnly = props.readOnly || readOnlyAttr(attrs) || resolved === "read-only";
      const ariaLabel = attrs["aria-label"] as string | undefined;
      const ariaLabelledBy = attrs["aria-labelledby"] as string | undefined;
      const ariaDescribedBy = inputDescribedBy(attrs["aria-describedby"] as string | undefined, message ? messageId : undefined);
      const opened = isOpen();
      const sheet = asSheet.value;
      const selected = current();
      const selectedOption = props.options.find((option) => option.value === selected);
      const showPlaceholder = hasPlaceholder() && !selectedOption && !selected;
      // The native select's own value, as React hands `value` / `defaultValue` to it: the server marks the option
      // selected; in the browser a controlled value is set after the render (syncNative above), a default one marks the
      // option `defaultSelected` (as React's first render).
      const nativeValue = attrs.value != null ? { value: String(attrs.value), controlled: true } : attrOf(attrs, "defaultValue", "default-value") != null ? { value: String(attrOf(attrs, "defaultValue", "default-value")), controlled: false } : null;
      controlledNative = nativeValue?.controlled ? nativeValue.value : null;
      const selectedMark = (value: string) => {
        if (!nativeValue || nativeValue.value !== value) return {};
        if (typeof document === "undefined") return { selected: true };
        return nativeValue.controlled ? {} : { defaultSelected: true };
      };
      const { class: className, value: _value, defaultValue: _defaultValue, "default-value": _default, onChange: _onChange, readonly: _readonly, readOnly: _readOnly, "read-only": _readOnly2, ...selectAttrs } = attrs;
      const chevron = h(Icon, { name: "icon-chevron-down-line", size: "2xs", class: "zen-input__picker-icon" });
      const control: VNodeChild[] = [
        h("button", {
          ref: trigger,
          id: `${id}-trigger`,
          class: `zen-input__native zen-select__trigger ${inputFieldTextStyle(size)}`,
          type: "button",
          disabled: isDisabled,
          "aria-haspopup": sheet ? "dialog" : "listbox",
          // Named by the field's label and its own value, as a native select is.
          "aria-labelledby": selectFieldLabelledBy(id, Boolean(parts.label), ariaLabelledBy, ariaLabel),
          "aria-readonly": isReadOnly || undefined,
          "aria-expanded": opened,
          "aria-controls": sheet ? undefined : `${id}-popover`,
          "aria-invalid": parts.error ? true : undefined,
          "aria-describedby": ariaDescribedBy,
          onClick: (event: MouseEvent) => {
            if (isReadOnly) return;
            const now = isOpen();
            openedFromKeyboard.value = event.detail === 0;
            openedFromTrigger.value = !now;
            setOpen(!now);
          },
          onFocus: reportFocus,
          onBlur: (event: FocusEvent) => {
            reportBlur(event);
            // Close when focus leaves both the trigger and its popover (the Bottom Sheet holds the focus while it is open).
            if (asSheet.value) return;
            const next = event.relatedTarget as Node | null;
            if (next && (event.currentTarget as HTMLElement).parentElement?.closest(".zen-input-field")?.contains(next)) return;
            if (next) setOpen(false);
          },
          onKeydown: (event: KeyboardEvent) => {
            if (!isReadOnly && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
              event.preventDefault();
              openedFromKeyboard.value = true;
              openedFromTrigger.value = true;
              setOpen(true);
            }
            // An open list (mouse-opened, focus still here) closes on Escape; a closed one lets Escape reach its Dialog.
            if (isOpen()) closePopupOnEscape(event, () => setOpen(false));
          },
        }, [selectedOption?.label ?? (showPlaceholder ? h("span", { class: "zen-select__placeholder" }, props.placeholder) : selected)]),
        // The name an unlabelled select takes from `aria-label`, read before its value (aria-labelledby on the button).
        !parts.label && !ariaLabelledBy && ariaLabel ? h("span", { id: `${id}-name`, hidden: true }, ariaLabel) : null,
        h("select", {
          ...selectAttrs,
          ref: native,
          id,
          class: "zen-select__native",
          required: boolAttr(attrs.required),
          disabled: isDisabled,
          "aria-invalid": parts.error ? true : undefined,
          "aria-describedby": ariaDescribedBy,
          "aria-hidden": "true",
          tabIndex: -1,
          // The hidden select only changes by itself through autofill; treat that like a pick.
          onChange: (event: Event) => {
            const next = (event.target as HTMLSelectElement).value;
            if (controlledValue() == null) own.value = next;
            callListener(attrs.onChange, event);
            const option = props.options.find((entry) => entry.value === next);
            if (option) { emit("valueChange", next, option); emit("update:value", next); }
          },
          onFocus: reportFocus,
          onBlur: reportBlur,
        }, [
          // The empty "placeholder label option" keeps the native value "" (and `required` invalid) until a pick.
          hasPlaceholder() && !props.options.some((option) => option.value === "") ? h("option", { value: "", ...selectedMark("") }, props.placeholder) : null,
          slotContent(slots.default) ?? props.options.map((option) => h("option", { key: option.value, value: option.value, disabled: option.disabled, ...selectedMark(option.value) }, option.label)),
        ]),
      ];
      if (sheet) {
        const title = popoverLabel ?? parts.label ?? ariaLabel ?? props.placeholder ?? "";
        const sheetProps: Record<string, unknown> = { open: opened && !isDisabled, onOpenChange: (next: boolean) => { if (!next) setOpen(false); } };
        const sheetSlots: Record<string, () => VNodeChild> = {
          default: () => h(List, { "aria-label": typeof (popoverLabel ?? parts.label) === "string" ? String(popoverLabel ?? parts.label) : ariaLabel }, () => selectFieldSheetOptions(props.options, sheetQuery.value).map((option) => {
            const picked = option.value === current();
            const rowSlots: Record<string, () => VNodeChild> = {};
            const leading = sheetLeading(option);
            if (leading) rowSlots.leading = () => leading;
            if (option.meta || picked) rowSlots.trailing = () => [option.meta ? h("span", { class: selectOptionMetaClass }, option.meta) : null, picked ? h(Icon, { name: "icon-check-line", size: "base", decorative: true }) : null];
            return h(ListItem, {
              key: option.value, title: option.label, caption: option.caption, selected: picked,
              class: option.disabled ? "zen-select__sheet-option--disabled" : undefined, "aria-disabled": option.disabled || undefined,
              onClick: option.disabled ? undefined : () => { pick(option.value); setOpen(false); },
            }, rowSlots);
          })),
        };
        passNode(sheetProps, sheetSlots, "title", title);
        if (props.popoverSearch) sheetSlots.search = () => h(Search, { value: sheetQuery.value, onValueChange: (next: string) => { sheetQuery.value = next; }, placeholder: props.popoverSearchPlaceholder });
        control.push(h(BottomSheet, sheetProps, sheetSlots));
      } else {
        const popoverProps: Record<string, unknown> = {
          id: `${id}-popover`,
          open: opened && !isDisabled,
          // Without a Popover label, the option list is named like the field: its label, or the field's own aria-label.
          "aria-labelledby": popoverLabel ? undefined : parts.label ? `${id}-label` : ariaLabelledBy,
          "aria-label": popoverLabel || parts.label ? undefined : ariaLabel,
          search: props.popoverSearch,
          searchPlaceholder: props.popoverSearchPlaceholder,
          width: props.popoverWidth,
          // The search field takes focus on open, so a mouse-opened list is still typeable.
          autoFocus: openedFromTrigger.value && (openedFromKeyboard.value || props.popoverSearch),
          onFocusout: reportBlur,
          onKeydown: (event: KeyboardEvent) => {
            if (closePopupOnEscape(event, closeAndRestore)) return;
            if (event.key === "Tab") {
              setOpen(false);
              // Tab leaves the field: move on from the trigger (the list closes under the focused option), so the
              // trigger's blur reports it. Shift+Tab lands on the trigger anyway.
              if (!event.shiftKey) trigger.value?.focus({ preventScroll: true });
            }
          },
          items: props.options.map((option) => optionItem(option, option.value === current())),
          onSelect: (item: PopoverItemData) => { pick(item.value ?? ""); closeAndRestore(); },
        };
        const popoverSlots: Record<string, () => VNodeChild> = {};
        passNode(popoverProps, popoverSlots, "label", popoverLabel);
        control.push(h(Popover, popoverProps, popoverSlots));
      }
      return fieldShell({
        id, messageId, ...parts, characterLimit: parts.characterLimit === true ? undefined : parts.characterLimit,
        labelOptional: props.labelOptional, required: boolAttr(attrs.required), helpTheme: props.helpTheme, helpIcon: props.helpIcon,
        size, state: isDisabled ? "disabled" : isReadOnly ? "read-only" : props.state, trailing: parts.trailing ?? chevron, layout: props.layout,
        className: [className, opened ? "zen-input-field--popover-open" : ""],
      }, control);
    };
  },
});
