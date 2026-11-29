import { computed, defineComponent, h, shallowRef, useId, watch, type PropType, type SlotsType, type VNode, type VNodeChild } from "vue";
import { autocompleteHasLabel, autocompleteLists, autocompleteRemoval, autocompleteState, closePopupOnEscape, type IconName, type InputHelpTheme } from "@zen-ds/core";
import "../../_shared/core-icons";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { useControllableState } from "../../_shared/controllable";
import { Button } from "../Button/Button";
import { Popover, PopoverManualAddNew, type PopoverItemData } from "../Popover/Popover";
import { Tag } from "../Tag/Tag";
import { part, passNode } from "./field";
import { InputHelpText, InputLabel } from "./InputParts";
import { nodeProp } from "./props";

/** One option of an AutocompleteField: `photoSrc` is a person's photo, on the tag and on the option's row. */
export type AutocompleteOption = { id: string; label: string; leading?: IconName | VNode; photoSrc?: string };


/**
 * Figma Input/Autocomplete-Field (1241:5616), React: AutocompleteField. Label, a wrapping Tag list and an "Add Item"
 * button that opens the option list (Search + label + options) over the Add slot. Selected options become tags
 * (`v-model:value`, an array of ids, or `default-value`); `@value-change` reports them. With an `onCreate` handler
 * (`@create`, returning the new option's id) the list offers to create a typed value. Removing a tag moves focus to the
 * next tag's Remove button, else the previous one's, else Add Item. Only `class` and `data-*` attributes reach the root.
 */
export const AutocompleteField = defineComponent({
  name: "AutocompleteField",
  inheritAttrs: false,
  props: {
    id: { type: String },
    label: nodeProp,
    helpText: nodeProp,
    helpTheme: { type: String as PropType<InputHelpTheme>, default: "neutral" },
    helpIcon: { type: Boolean, default: true },
    /** Blank-Error / Inputted-Error message (Help-Text Theme=Negative). */
    error: nodeProp,
    options: { type: Array as PropType<AutocompleteOption[]>, required: true },
    value: { type: Array as PropType<string[]>, default: undefined },
    defaultValue: { type: Array as PropType<string[]>, default: () => [] },
    /** Ids rendered as Tag State=Error (Inputted-Error). */
    invalidValues: { type: Array as PropType<string[]>, default: () => [] },
    /** Figma State=View-Only: tags without Remove and no Add button. */
    readOnly: { type: Boolean, default: false },
    disabled: { type: Boolean, default: false },
    /** Text of the Add button (or the `addLabel` slot). Default: the locale's "Add Item". */
    addLabel: nodeProp,
    /** Label above the option list (text or the `popoverLabel` slot). Default: the locale's "Search and select". */
    popoverLabel: nodeProp,
    /** Placeholder of the Search row. Default: the locale's "Search". */
    searchPlaceholder: { type: String },
    /** Figma Popover/Manual-Add-New: create a value that isn't in `options` (`@create`). Add the new option to
     * `options` and return its id; the field then selects it as a Tag. */
    onCreate: { type: Function as PropType<(label: string) => string | void> },
    /** Text of the create row (or the `createLabel` slot). */
    createLabel: nodeProp,
  },
  emits: {
    valueChange: (_value: string[]) => true,
    "update:value": (_value: string[]) => true,
  },
  slots: Object as SlotsType<{ label?: () => VNodeChild; helpText?: () => VNodeChild; error?: () => VNodeChild; addLabel?: () => VNodeChild; popoverLabel?: () => VNodeChild; createLabel?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const t = useZenLabels();
    const generated = useId();
    const selected = useControllableState<string[]>(() => props.value, props.defaultValue, (next) => {
      emit("valueChange", next);
      emit("update:value", next);
    });
    const open = shallowRef(false);
    const query = shallowRef("");
    const root = shallowRef<HTMLElement | null>(null);
    const add = shallowRef<HTMLElement | null>(null);
    const addButton = () => add.value?.querySelector<HTMLButtonElement>(".zen-button") ?? null;
    const closePopover = () => { open.value = false; query.value = ""; };
    // Escape in the list (or on the Add button while it is open) closes the list only and returns focus to Add.
    const handlePopoverKeyDown = (event: KeyboardEvent) => closePopupOnEscape(event, () => { closePopover(); addButton()?.focus(); });
    // A removed Tag takes its Remove button with it: focus moves to the next tag's Remove button, else the previous tag's,
    // else Add Item, so it never falls back to the page. It moves once the new value has rendered (a controlled parent that
    // keeps the tag moves nothing), and only when focus was lost with the button or is still in the field.
    let pendingFocus: { key: string; index: number } | null = null;
    const selectedKey = computed(() => selected.current.value.join("\u0000"));
    watch(selectedKey, (key) => {
      const pending = pendingFocus;
      pendingFocus = null;
      const element = root.value;
      if (!pending || pending.key !== key || !element) return;
      const active = element.ownerDocument.activeElement;
      if (active && active !== element.ownerDocument.body && !element.contains(active)) return;
      const removes = Array.from(element.querySelectorAll<HTMLButtonElement>(".zen-autocomplete__tags .zen-tag__remove:not(:disabled)"));
      (removes[Math.min(pending.index, removes.length - 1)] ?? addButton())?.focus();
    }, { flush: "post" });
    const commit = (next: string[]) => selected.set(next);
    return () => {
      const current = selected.current.value;
      const byId = new Map(props.options.map((option) => [option.id, option]));
      const label = part(slots, "label", props.label);
      const helpText = part(slots, "helpText", props.helpText);
      const error = part(slots, "error", props.error);
      const addLabel = part(slots, "addLabel", props.addLabel) ?? t.value.addItem;
      const popoverLabel = part(slots, "popoverLabel", props.popoverLabel) ?? t.value.searchAndSelect;
      const searchPlaceholder = props.searchPlaceholder ?? t.value.search;
      const id = props.id ?? `zen-autocomplete-${generated}`;
      const messageId = `${id}-message`;
      const { available, alreadyAdded } = autocompleteLists(props.options, current, query.value);
      const removeTag = (optionId: string) => {
        const { next, pending } = autocompleteRemoval(current, optionId, (item) => byId.has(item));
        pendingFocus = pending;
        commit(next);
      };
      const row = (option: AutocompleteOption): PopoverItemData => ({ id: option.id, label: option.label, leading: option.leading, photoSrc: option.photoSrc });
      const popoverProps: Record<string, unknown> = {
        open: open.value,
        onOpenChange: (next: boolean) => { if (next) open.value = true; else closePopover(); },
        anchorRef: add,
        // Figma Autocomplete-Field Focused draws the list over the Add slot, not below it.
        placement: "cover",
        autoFocus: true,
        searchPlaceholder,
        searchValue: query.value,
        onSearchChange: (next: string) => { query.value = next; },
        onKeydown: handlePopoverKeyDown,
        onSelect: (item: PopoverItemData) => { commit([...current, item.id]); query.value = ""; },
      };
      const popoverSlots: Record<string, () => VNodeChild> = {};
      passNode(popoverProps, popoverSlots, "label", popoverLabel);
      let list: VNode;
      if (props.onCreate) {
        const onCreate = props.onCreate;
        passNode(popoverProps, popoverSlots, "createLabel", part(slots, "createLabel", props.createLabel));
        // Existing options (even already-selected ones) count as "exists", so Create only offers genuinely new values.
        list = h(PopoverManualAddNew, {
          ...popoverProps,
          items: [...available.map(row), ...alreadyAdded.map((option) => ({ ...row(option), selected: true, disabled: true }))],
          onCreate: (typed: string) => {
            if (autocompleteHasLabel(props.options, typed)) return;
            const createdId = onCreate(typed);
            if (createdId) commit([...current, createdId]);
            query.value = "";
          },
        }, popoverSlots);
      } else {
        list = h(Popover, { ...popoverProps, search: true, items: available.map(row) }, popoverSlots);
      }
      const labelSlots: Record<string, () => VNodeChild> = { default: () => label };
      return h("div", {
        ...dataAttrs(attrs),
        ref: root,
        class: ["zen-autocomplete", attrs.class],
        "data-state": autocompleteState({ disabled: props.disabled, readOnly: props.readOnly, error, open: open.value }),
        "aria-describedby": error || helpText ? messageId : undefined,
      }, [
        label ? h(InputLabel, { id, disabled: props.disabled }, labelSlots) : null,
        current.length ? h("div", { class: "zen-autocomplete__tags", role: "list", "aria-label": typeof label === "string" ? label : undefined }, current.map((optionId) => {
          const option = byId.get(optionId);
          if (!option) return null;
          const tagProps: Record<string, unknown> = { photoSrc: option.photoSrc, error: props.invalidValues.includes(optionId), disabled: props.disabled, remove: !props.readOnly, onRemove: () => removeTag(optionId) };
          const tagSlots: Record<string, () => VNodeChild> = { default: () => option.label };
          passNode(tagProps, tagSlots, "leading", option.leading);
          return h("span", { key: optionId, role: "listitem" }, [h(Tag, tagProps, tagSlots)]);
        })) : null,
        !props.readOnly ? h("div", { class: "zen-autocomplete__add", ref: add }, [
          // Figma Input/Autocomplete-Field (1241:5616) "Add Item" is Button/Main XSmall Secondary, sized to fit the field.
          h(Button, {
            appearance: "main", level: "secondary", size: "xs", disabled: props.disabled, startIcon: "icon-plus-line",
            "aria-haspopup": "listbox", "aria-expanded": open.value,
            onClick: () => { open.value = !open.value; },
            onKeydown: (event: KeyboardEvent) => { if (open.value) handlePopoverKeyDown(event); },
          }, () => addLabel),
          list,
        ]) : null,
        error || helpText ? h(InputHelpText, { id: messageId, theme: error ? "negative" : props.helpTheme, icon: props.helpIcon }, () => error ?? helpText) : null,
      ]);
    };
  },
});
