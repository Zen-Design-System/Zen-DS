import { defineComponent, h, onBeforeUnmount, onMounted, onUpdated, provide, ref, shallowRef, useId, watch, type PropType, type Ref, type SlotsType, type VNode, type VNodeChild } from "vue";
import {
  badgeStatuses, propertyAddAria, propertyAddName, propertyCellNaming, propertyChosen, propertyDateOf, propertyDateText, propertyLabelClass, propertyOpener,
  propertyPickerList, propertyPickerNaming, propertyRestoreOpener, propertyReturnFocus, propertyTextKey, propertyToggle, propertyValueState, propertyValueText,
  PROPERTY_CREATE, type BadgeStatusValue, type BadgeTheme, type IconName, type PropertyDateValue, type PropertyIconTone, type PropertyValueState,
} from "@zen-ds/core";
import "../../_shared/core-icons";
import { dataAttrs, restAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { useControllableState } from "../../_shared/controllable";
import { iconPart } from "../../_shared/icon";
import { propertyFieldKey, usePropertyFieldRow, type PropertyAddRequest } from "../../_shared/property-field";
import { slotContent, slotText } from "../../_shared/slots";
import { Badge } from "../Badge/Badge";
import { BadgeStatus } from "../BadgeStatus/BadgeStatus";
import { IconButton } from "../Button/Button";
import { DatePicker } from "../DatePicker/DatePicker";
import { Popover, type PopoverItemData } from "../Popover/Popover";
import { useZenLocale } from "../Provider/Provider";
import { Tag } from "../Tag/Tag";

export type { PropertyDateValue, PropertyIconTone, PropertyValueState } from "@zen-ds/core";

/**
 * One option of PropertySelect, PropertyPeople or PropertyTags (React: PropertyFieldOption). Text or a vnode where React
 * takes a node: an app keeps these in a ref, and `VNodeChild` would make `ref()` unwrap without end.
 */
export type PropertyFieldOption = {
  value: string;
  /** The option's name: plain text reads best (it names the remove button of People and Tags). */
  label: string | number | VNode;
  /** PropertySelect: the option's icon (a priority flag, a project glyph) by name or as a vnode, coloured by `tone`. */
  icon?: IconName | VNode;
  tone?: PropertyIconTone;
  /** PropertyPeople: the person's photo. */
  photoSrc?: string;
  /** PropertyTags: the Badge colour of the label (Subtle). */
  theme?: BadgeTheme;
  disabled?: boolean;
};

type Text = string | number;

/** The value emits of every cell: `valueChange` and `update:value` (so `v-model:value` works). */
const valueEmits = <T>(check: (value: T) => boolean) => ({ valueChange: check, "update:value": check });

/** Props every value cell shares (React: PropertyValueBaseProps); `aria-label` and `class` are attributes. */
const cellProps = {
  /** Shown while there is no value (Figma State=Default). Default: the locale's "Empty". Text, or the `placeholder` slot. */
  placeholder: { type: [String, Number] as PropType<Text> },
  /** Show the value only: no hover, no picker, no remove buttons (a record people may not change). */
  readOnly: { type: Boolean, default: false },
  /** Draw a fixed Figma state (docs, matrices); a live cell finds its own. */
  state: { type: String as PropType<PropertyValueState> },
};

/** The cell's attributes as React forwards them: its `data-*` and class only. */
const cellAttrs = (attrs: Record<string, unknown>) => ({ ...dataAttrs(attrs), class: ["zen-property-value", attrs.class] });

function placeholderPart(slot: (() => VNodeChild) | undefined, placeholder: Text | undefined, empty: string) {
  return h("span", { class: `zen-property-value__placeholder ${propertyValueText}` }, [slotContent(slot) ?? placeholder ?? empty]);
}

const valuePart = (content: VNodeChild) => h("span", { class: `zen-property-value__text ${propertyValueText}` }, [content]);

/** The option icon of PropertySelect (Figma .Primitives/Input/Property-Icon): 20px, its tone's Light colour. */
function toneIcon(icon: IconName | VNode, tone: PropertyIconTone = "neutral") {
  return h("span", { class: "zen-property-value__icon", "data-tone": tone, "aria-hidden": "true" }, [typeof icon === "string" ? iconPart(undefined, icon) : icon]);
}

/** Hands focus back to the cell's button after its picker closes with focus left on nothing. */
function useReturnFocus(open: () => boolean, cell: () => HTMLElement | null) {
  watch(open, (now, was) => { if (was && !now) propertyReturnFocus(cell()); }, { flush: "post" });
}

/** The single-value cell: a button that opens its picker (a `<span>` when read-only). */
function pickerCell(options: {
  attrs: Record<string, unknown>; cellRef: Ref<HTMLElement | null>; state: PropertyValueState; type: string; readOnly: boolean; popup: "listbox" | "dialog"; open: boolean;
  onOpen: () => void; labelledBy?: string; ariaLabel?: string; valueId: string;
}, children: VNodeChild[]) {
  const base = { ...cellAttrs(options.attrs), ref: options.cellRef, id: options.valueId, "data-type": options.type, "data-state": options.state };
  if (options.readOnly) return h("span", { ...base, "data-read-only": "" }, children);
  return h("button", {
    ...base,
    type: "button",
    "data-interactive": "",
    "aria-haspopup": options.popup,
    "aria-expanded": options.open,
    ...propertyCellNaming(options.labelledBy, options.valueId, options.ariaLabel),
    onClick: options.onOpen,
  }, children);
}

/** The picker's label (Popover `label`): the `popoverLabel` slot goes on as Popover's `label` slot; `named` says there is one. */
const pickerLabel = (slot: (() => VNodeChild) | undefined, label: Text | undefined) => ({ named: Boolean(slotContent(slot) ?? label), slots: slot ? { label: slot } : undefined });

/**
 * Figma Input/Property-Field (16923:6031), React: components/PropertyField. A property of a record (a task, ticket, deal
 * or file): an icon and a label on the left, the value on the right, edited in place. The default slot is the value cell
 * (PropertyText, PropertySelect, PropertyStatus, PropertyDate, PropertyPeople or PropertyTags), named by the label.
 * People and Tags put their + after the label; `action` puts an app's own + there. Attributes go to the root
 * `<div role="group">`.
 *
 *   <PropertyField label="Status" icon="icon-loading-02-line"><PropertyStatus default-value="to-do" /></PropertyField>
 */
export const PropertyField = defineComponent({
  name: "PropertyField",
  inheritAttrs: false,
  props: {
    /** The property's name (Figma Label). Text, or the `label` slot. */
    label: { type: [String, Number] as PropType<Text> },
    /** The property's line icon by name; the `icon` slot takes any content. */
    icon: { type: String as PropType<IconName> },
    /** Figma Action: the + after the label, named `label`, calling `onClick`. */
    action: { type: Object as PropType<{ label: string; onClick?: () => void }> },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild; label?: () => VNodeChild; icon?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const labelId = useId();
    const add = shallowRef<PropertyAddRequest | null>(null);
    provide(propertyFieldKey, {
      labelId,
      labelText: () => (typeof props.label === "string" ? props.label : props.label === undefined && slots.label ? slotText(slots.label()) : undefined),
      setAdd: (next) => { add.value = next; },
    });
    return () => {
      const icon = iconPart(slots.icon, props.icon);
      const action = props.action;
      const plus = action ? { label: action.label, open: () => action.onClick?.(), expanded: undefined, controls: undefined } : add.value;
      return h("div", { ...restAttrs(attrs), role: "group", "aria-labelledby": labelId, class: ["zen-property-field", attrs.class], style: attrs.style }, [
        h("div", { class: "zen-property-field__label" }, [
          icon ? h("span", { class: "zen-property-field__icon", "aria-hidden": "true" }, [icon]) : null,
          h("span", { id: labelId, class: propertyLabelClass }, [slotContent(slots.label) ?? props.label]),
          // An open list counts a press on this + as outside it and closes; the click would then open it again, so the
          // press stays here and the click closes it.
          plus
            ? h(IconButton, {
              size: "xs", level: "tertiary", icon: "icon-plus-line", "aria-label": plus.label, onClick: plus.open,
              onPointerdown: plus.expanded ? (event: PointerEvent) => event.stopPropagation() : undefined,
              ...propertyAddAria(plus.expanded, plus.controls),
            })
            : null,
        ]),
        slots.default?.(),
      ]);
    };
  },
});

/**
 * Figma Property-Value Type=Text (React: PropertyText): free text that turns into an input in place. Enter or leaving
 * the field saves (emits `valueChange` / `update:value`), Escape keeps the old text; focus returns to the value.
 */
export const PropertyText = defineComponent({
  name: "PropertyText",
  inheritAttrs: false,
  props: {
    /** The text. Controlled with `v-model:value`; unset, the cell keeps its own. */
    value: { type: String, default: undefined },
    defaultValue: { type: String, default: "" },
    ...cellProps,
  },
  emits: valueEmits<string>((value) => typeof value === "string"),
  slots: Object as SlotsType<{ placeholder?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const labels = useZenLabels();
    const row = usePropertyFieldRow();
    const valueId = useId();
    const value = useControllableState(() => props.value, props.defaultValue, (next) => { emit("valueChange", next); emit("update:value", next); });
    const editing = ref(false);
    const draft = ref(value.current.value);
    const input = shallowRef<HTMLInputElement | null>(null);
    const trigger = shallowRef<HTMLElement | null>(null);
    watch(editing, (now) => { if (now) { input.value?.focus(); input.value?.select(); } }, { flush: "post" });
    const start = () => {
      if (props.readOnly) return;
      draft.value = value.current.value;
      editing.value = true;
    };
    const finish = (save: boolean, refocus: boolean) => {
      if (save && draft.value !== value.current.value) value.set(draft.value);
      editing.value = false;
      if (refocus) requestAnimationFrame(() => trigger.value?.focus({ preventScroll: true }));
    };
    const onKeydown = (event: KeyboardEvent) => {
      const key = propertyTextKey(event.key);
      if (key === "save") { event.preventDefault(); finish(true, true); }
      else if (key === "cancel") { event.preventDefault(); event.stopPropagation(); finish(false, true); }
    };
    return () => {
      const current = value.current.value;
      const ariaLabel = attrs["aria-label"] as string | undefined;
      if (editing.value || props.state === "editing") {
        return h("span", { ...cellAttrs(attrs), "data-type": "text", "data-state": "editing" }, [
          h("input", {
            ref: input,
            class: `zen-property-value__input ${propertyValueText}`,
            value: editing.value ? draft.value : current,
            readOnly: !editing.value,
            "aria-labelledby": row?.labelId,
            "aria-label": row ? undefined : ariaLabel,
            onInput: (event: Event) => { draft.value = (event.target as HTMLInputElement).value; },
            onKeydown,
            onBlur: () => { if (editing.value) finish(true, false); },
          }),
        ]);
      }
      const state = propertyValueState(props.state, editing.value, Boolean(current));
      const content = current ? valuePart(current) : placeholderPart(slots.placeholder, props.placeholder, labels.value.propertyEmpty);
      if (props.readOnly) return h("span", { ...cellAttrs(attrs), id: valueId, "data-type": "text", "data-state": state, "data-read-only": "" }, [content]);
      return h("button", {
        ...cellAttrs(attrs), ref: trigger, type: "button", id: valueId, "data-type": "text", "data-state": state, "data-interactive": "",
        ...propertyCellNaming(row?.labelId, valueId, ariaLabel), onClick: start,
      }, [content]);
    };
  },
});

/** Figma Property-Value Type=Select (React: PropertySelect): one option (its icon and name); opens Popover/Default under the cell. */
export const PropertySelect = defineComponent({
  name: "PropertySelect",
  inheritAttrs: false,
  props: {
    /** The options of the Popover; each may carry an icon and its tone (a priority's flag). */
    options: { type: Array as PropType<PropertyFieldOption[]>, required: true },
    /** The chosen option's value. Controlled with `v-model:value`; null = nothing chosen. */
    value: { type: String as PropType<string | null>, default: undefined },
    defaultValue: { type: String as PropType<string | null>, default: null },
    /** Names the option list (Popover label). Default: the row's label. Text, or the `popoverLabel` slot. */
    popoverLabel: { type: [String, Number] as PropType<Text> },
    ...cellProps,
  },
  emits: valueEmits<string>((value) => typeof value === "string"),
  slots: Object as SlotsType<{ placeholder?: () => VNodeChild; popoverLabel?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const labels = useZenLabels();
    const row = usePropertyFieldRow();
    const valueId = useId();
    const popoverId = useId();
    const value = useControllableState<string | null>(() => props.value, props.defaultValue, (next) => {
      if (next === null) return;
      emit("valueChange", next);
      emit("update:value", next);
    });
    const open = ref(false);
    const cell = shallowRef<HTMLElement | null>(null);
    useReturnFocus(() => open.value, () => cell.value);
    return () => {
      const current = value.current.value;
      const ariaLabel = attrs["aria-label"] as string | undefined;
      const chosen = props.options.find((option) => option.value === current);
      const picker = pickerLabel(slots.popoverLabel, props.popoverLabel);
      const items: PopoverItemData[] = props.options.map((option) => ({
        id: option.value, value: option.value, label: option.label, disabled: option.disabled, selected: option.value === current,
        theme: option.icon ? "icon" : "text-only", leading: option.icon ? toneIcon(option.icon, option.tone) : undefined,
      }));
      return [
        pickerCell({
          attrs, cellRef: cell, state: propertyValueState(props.state, open.value, Boolean(chosen)), type: "select", readOnly: props.readOnly, popup: "listbox",
          open: open.value, onOpen: () => { open.value = !open.value; }, labelledBy: row?.labelId, ariaLabel, valueId,
        }, chosen
          ? [chosen.icon ? toneIcon(chosen.icon, chosen.tone) : null, valuePart(chosen.label)]
          : [placeholderPart(slots.placeholder, props.placeholder, labels.value.propertyEmpty)]),
        props.readOnly
          ? null
          : h(Popover, {
            id: popoverId, open: open.value, onOpenChange: (next: boolean) => { open.value = next; }, anchorRef: cell, autoFocus: true,
            label: props.popoverLabel,
            ...propertyPickerNaming(picker.named, row?.labelId, ariaLabel),
            items,
            onSelect: (item: PopoverItemData) => {
              if (item.value) value.set(item.value);
              open.value = false;
              cell.value?.focus({ preventScroll: true });
            },
          }, picker.slots),
      ];
    };
  },
});

/** Figma Property-Value Type=Status (React: PropertyStatus): a BadgeStatus Medium; opens Popover/Default of BadgeStatus items. */
export const PropertyStatus = defineComponent({
  name: "PropertyStatus",
  inheritAttrs: false,
  props: {
    /** The workflow step (a BadgeStatus). Controlled with `v-model:value`; null = no status yet. */
    value: { type: String as PropType<BadgeStatusValue | null>, default: undefined },
    defaultValue: { type: String as PropType<BadgeStatusValue | null>, default: null },
    /** The steps the picker offers, in order. Default: all six. */
    statuses: { type: Array as PropType<readonly BadgeStatusValue[]>, default: () => badgeStatuses },
    /** A product's own words for the steps (`{ "in-review": "QA" }`); the step keeps its colour and ring. */
    labels: { type: Object as PropType<Partial<Record<BadgeStatusValue, Text | VNode>>> },
    /** The ring's exact value for the current step (0–100), as BadgeStatus `progress`. */
    progress: { type: Number },
    /** Names the list of steps (Popover label). Default: the row's label. Text, or the `popoverLabel` slot. */
    popoverLabel: { type: [String, Number] as PropType<Text> },
    ...cellProps,
  },
  emits: valueEmits<BadgeStatusValue>((value) => typeof value === "string"),
  slots: Object as SlotsType<{ placeholder?: () => VNodeChild; popoverLabel?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const t = useZenLabels();
    const row = usePropertyFieldRow();
    const valueId = useId();
    const popoverId = useId();
    const value = useControllableState<BadgeStatusValue | null>(() => props.value, props.defaultValue, (next) => {
      if (!next) return;
      emit("valueChange", next);
      emit("update:value", next);
    });
    const open = ref(false);
    const cell = shallowRef<HTMLElement | null>(null);
    useReturnFocus(() => open.value, () => cell.value);
    /** The step's BadgeStatus, with the product's own word when it has one. */
    const badge = (status: BadgeStatusValue, progress?: number) => {
      const own = props.labels?.[status];
      return h(BadgeStatus, { status, progress }, own === undefined || own === null ? undefined : () => own);
    };
    return () => {
      const current = value.current.value;
      const ariaLabel = attrs["aria-label"] as string | undefined;
      const picker = pickerLabel(slots.popoverLabel, props.popoverLabel);
      const items: PopoverItemData[] = props.statuses.map((status) => ({ id: status, value: status, theme: "text-only", selected: status === current, label: badge(status) }));
      return [
        pickerCell({
          attrs, cellRef: cell, state: propertyValueState(props.state, open.value, Boolean(current)), type: "status", readOnly: props.readOnly, popup: "listbox",
          open: open.value, onOpen: () => { open.value = !open.value; }, labelledBy: row?.labelId, ariaLabel, valueId,
        }, [current ? badge(current, props.progress) : placeholderPart(slots.placeholder, props.placeholder, t.value.propertyEmpty)]),
        props.readOnly
          ? null
          : h(Popover, {
            id: popoverId, open: open.value, onOpenChange: (next: boolean) => { open.value = next; }, anchorRef: cell, autoFocus: true,
            label: props.popoverLabel,
            ...propertyPickerNaming(picker.named, row?.labelId, ariaLabel),
            items,
            onSelect: (item: PopoverItemData) => {
              if (item.value) value.set(item.value as BadgeStatusValue);
              open.value = false;
              cell.value?.focus({ preventScroll: true });
            },
          }, picker.slots),
      ];
    };
  },
});

/** Figma Property-Value Type=Date (React: PropertyDate): the day as text; opens the Date-Picker under the cell. */
export const PropertyDate = defineComponent({
  name: "PropertyDate",
  inheritAttrs: false,
  props: {
    /** The day: a Date or an ISO string ("2026-06-07", local time). Controlled with `v-model:value`; null = no date. */
    value: { type: [Date, String] as PropType<PropertyDateValue | null>, default: undefined },
    defaultValue: { type: [Date, String] as PropType<PropertyDateValue | null>, default: null },
    /** How the day reads, for the locale (Intl.DateTimeFormat). Default `{ dateStyle: "long" }`: "June 7, 2026". */
    format: { type: Object as PropType<Intl.DateTimeFormatOptions>, default: () => ({ dateStyle: "long" }) },
    minDate: { type: Date },
    maxDate: { type: Date },
    ...cellProps,
  },
  emits: valueEmits<Date | null>((value) => value === null || value instanceof Date),
  slots: Object as SlotsType<{ placeholder?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const labels = useZenLabels();
    const locale = useZenLocale();
    const row = usePropertyFieldRow();
    const valueId = useId();
    const value = useControllableState<Date | null>(() => propertyDateOf(props.value), propertyDateOf(props.defaultValue) ?? null, (next) => {
      emit("valueChange", next);
      emit("update:value", next);
    });
    const open = ref(false);
    const cell = shallowRef<HTMLElement | null>(null);
    useReturnFocus(() => open.value, () => cell.value);
    return () => {
      const current = value.current.value;
      const ariaLabel = attrs["aria-label"] as string | undefined;
      return [
        pickerCell({
          attrs, cellRef: cell, state: propertyValueState(props.state, open.value, Boolean(current)), type: "date", readOnly: props.readOnly, popup: "dialog",
          open: open.value, onOpen: () => { open.value = !open.value; }, labelledBy: row?.labelId, ariaLabel, valueId,
        }, [current ? valuePart(propertyDateText(locale.value, props.format, current)) : placeholderPart(slots.placeholder, props.placeholder, labels.value.propertyEmpty)]),
        props.readOnly || !open.value
          ? null
          : h(DatePicker, {
            open: true, anchorRef: cell, value: current, minDate: props.minDate, maxDate: props.maxDate,
            "aria-labelledby": row?.labelId, "aria-label": row ? undefined : ariaLabel,
            onValueChange: (date: Date | null) => {
              value.set(date);
              open.value = false;
              cell.value?.focus({ preventScroll: true });
            },
            onClose: () => { open.value = false; },
          }),
      ];
    };
  },
});

// ——— PropertyPeople and PropertyTags: removable chips, the + opens the picker ——————————————————————————————

/** Props People and Tags share (React: PropertyMultiProps). */
const multiProps = {
  /** Everyone or every label that can be added. */
  options: { type: Array as PropType<PropertyFieldOption[]>, required: true as const },
  /** The chosen values, in order. Controlled with `v-model:value`; unset, the cell keeps its own. */
  value: { type: Array as PropType<string[]>, default: undefined },
  defaultValue: { type: Array as PropType<string[]>, default: () => [] },
  /** Names the + (Figma Action). Default: the locale's "Add <label>". */
  addLabel: { type: String },
  /** Names the list (Popover label). Default: the row's label. Text, or the `popoverLabel` slot. */
  popoverLabel: { type: [String, Number] as PropType<Text> },
  ...cellProps,
};

type MultiSlots = { placeholder?: () => VNodeChild; popoverLabel?: () => VNodeChild };
type MultiProps = {
  options: PropertyFieldOption[]; value?: string[]; defaultValue: string[]; addLabel?: string; popoverLabel?: Text;
  placeholder?: Text; readOnly: boolean; state?: PropertyValueState;
};

/**
 * The People and Tags cell: removable chips, the + (after the row's label, or ending the cell outside a row) opens a
 * Popover with Search. `single` replaces and closes on a pick; `onCreate` adds a Create "…" row for a new label.
 */
function setupMultiCell(type: "person" | "tags", props: MultiProps, attrs: Record<string, unknown>, slots: MultiSlots, onChange: (next: string[]) => void, parts: {
  single: () => boolean | undefined;
  onCreate: () => ((label: string) => void) | undefined;
  chip: (option: PropertyFieldOption, remove: (() => void) | undefined) => VNode;
  item: (option: PropertyFieldOption, selected: boolean) => PopoverItemData;
}) {
  const labels = useZenLabels();
  const row = usePropertyFieldRow();
  const popoverId = useId();
  const value = useControllableState<string[]>(() => props.value, props.defaultValue, onChange);
  const open = ref(false);
  const query = ref("");
  const cell = shallowRef<HTMLElement | null>(null);
  let opener: HTMLElement | null = null;
  const openPicker = () => {
    opener = propertyOpener();
    query.value = "";
    open.value = !open.value;
  };
  // Closing returns focus to the + that opened the list: Popover's own Escape focuses the cell's first chip instead.
  // Focus that moved elsewhere (a click on another field, Tab) stays where it went.
  const setPickerOpen = (next: boolean) => {
    open.value = next;
    if (next) return;
    const from = opener;
    requestAnimationFrame(() => propertyRestoreOpener(from, cell.value));
  };
  // The +'s name, read in each render: the render then follows the row's label, `addLabel` and `aria-label`.
  let name = "";
  // Inside a PropertyField the + goes after the row's label, once mounted (React: a layout effect); it follows the
  // cell's name and open state after every render, and leaves with the cell.
  let sent: { label: string; expanded: boolean } | null = null;
  const syncAdd = () => {
    if (!row) return;
    const next = props.readOnly ? null : { label: name, expanded: open.value };
    if (next?.label === sent?.label && next?.expanded === sent?.expanded) return;
    sent = next;
    row.setAdd(next ? { ...next, open: openPicker, controls: popoverId } : null);
  };
  onMounted(syncAdd);
  onUpdated(syncAdd);
  onBeforeUnmount(() => { if (sent) row?.setAdd(null); });
  const set = (next: string[]) => value.set(next);
  const onCellClick = (event: MouseEvent) => {
    if (props.readOnly || (event.target as HTMLElement).closest("button")) return;
    openPicker();
  };
  return () => {
    const current = value.current.value;
    const readOnly = props.readOnly;
    const single = parts.single();
    const ariaLabel = attrs["aria-label"] as string | undefined;
    name = propertyAddName(labels.value, props.addLabel, row?.labelText(), ariaLabel);
    const chosen = propertyChosen(props.options, current);
    const { visible, create } = propertyPickerList(props.options, query.value, Boolean(parts.onCreate()));
    const picker = pickerLabel(slots.popoverLabel, props.popoverLabel);
    const items: PopoverItemData[] = [
      ...visible.map((option) => parts.item(option, current.includes(option.value))),
      ...(create ? [{ id: PROPERTY_CREATE, value: PROPERTY_CREATE, label: labels.value.createOption(query.value.trim()), theme: "icon" as const, leading: "icon-plus-line" as IconName }] : []),
    ];
    return [
      h("span", {
        ...cellAttrs(attrs), ref: cell, "data-type": type, "data-state": propertyValueState(props.state, open.value, chosen.length > 0),
        "data-interactive": readOnly ? undefined : "", "data-read-only": readOnly ? "" : undefined, onClick: onCellClick,
      }, [
        // Figma Value-Slot: the people or labels, Spacing/Gap/2XSmall apart across and down (the cell's + stays Gap/XSmall away).
        chosen.length
          ? h("span", { class: "zen-property-value__slot" }, chosen.map((option) => h("span", { key: option.value, class: "zen-property-value__chip" }, [
            parts.chip(option, readOnly ? undefined : () => set(value.current.value.filter((item) => item !== option.value))),
          ])))
          : placeholderPart(slots.placeholder, props.placeholder, labels.value.propertyEmpty),
        // zen-allow-filter-button: the + adds a value to this cell (Figma Action); it is not a filter or sort picker.
        !row && !readOnly ? h(IconButton, { size: "xs", level: "tertiary", icon: "icon-plus-line", "aria-label": name, "aria-haspopup": "listbox", "aria-expanded": open.value, onClick: openPicker }) : null,
      ]),
      readOnly
        ? null
        : h(Popover, {
          id: popoverId, open: open.value, onOpenChange: setPickerOpen, anchorRef: cell, autoFocus: true, multiple: !single,
          label: props.popoverLabel,
          ...propertyPickerNaming(picker.named, row?.labelId, ariaLabel),
          search: true, searchValue: query.value, onSearchChange: (next: string) => { query.value = next; },
          items,
          onSelect: (item: PopoverItemData) => {
            if (item.value === PROPERTY_CREATE) {
              parts.onCreate()?.(query.value.trim());
              query.value = "";
              return;
            }
            if (item.value) set(propertyToggle(value.current.value, item.value, single));
            if (single) setPickerOpen(false);
          },
        }, picker.slots),
    ];
  };
}

const multiEmits = valueEmits<string[]>((value) => Array.isArray(value));

/**
 * Figma Property-Value Type=Person (React: PropertyPeople): Tag Leading-Photo chips with Remove; the + opens
 * Popover/Default with Search and Avatar Small items. Emits `valueChange` / `update:value` with the chosen values.
 */
export const PropertyPeople = defineComponent({
  name: "PropertyPeople",
  inheritAttrs: false,
  props: {
    ...multiProps,
    /** One person only (a Reporter): picking replaces and closes. Default: several (Assignees). */
    single: { type: Boolean, default: false },
  },
  emits: multiEmits,
  slots: Object as SlotsType<MultiSlots>,
  setup(props, { attrs, slots, emit }) {
    return setupMultiCell("person", props, attrs, slots, (next) => { emit("valueChange", next); emit("update:value", next); }, {
      single: () => props.single,
      onCreate: () => undefined,
      chip: (option, remove) => h(Tag, { photoSrc: option.photoSrc, remove: Boolean(remove), onRemove: remove }, () => option.label),
      item: (option, selected) => ({ id: option.value, value: option.value, label: option.label, photoSrc: option.photoSrc, theme: "avatar-small", selected, disabled: option.disabled }),
    });
  },
});

/**
 * Figma Property-Value Type=Tags (React: PropertyTags): Badges Medium Subtle with Remove, wrapping; the + opens
 * Popover/Default with Search. With `onCreate` (`@create`), a label that is not listed can be created from the query.
 */
export const PropertyTags = defineComponent({
  name: "PropertyTags",
  inheritAttrs: false,
  props: {
    ...multiProps,
    /** Lets people create a label that is not listed: called with the typed text (the Create "…" row shows only with it). */
    onCreate: { type: Function as PropType<(label: string) => void> },
  },
  emits: multiEmits,
  slots: Object as SlotsType<MultiSlots>,
  setup(props, { attrs, slots, emit }) {
    return setupMultiCell("tags", props, attrs, slots, (next) => { emit("valueChange", next); emit("update:value", next); }, {
      single: () => undefined,
      onCreate: () => props.onCreate,
      chip: (option, remove) => h(Badge, { theme: option.theme ?? "neutral", background: "subtle", leadingIcon: false, remove: Boolean(remove), onRemove: remove }, () => option.label),
      item: (option, selected) => ({
        id: option.value, value: option.value, theme: "text-only", selected, disabled: option.disabled,
        label: h(Badge, { theme: option.theme ?? "neutral", background: "subtle", leadingIcon: false }, () => option.label),
      }),
    });
  },
});
