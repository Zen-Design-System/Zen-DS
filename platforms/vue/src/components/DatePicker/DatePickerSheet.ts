import { Fragment, computed, defineComponent, h, onMounted, shallowRef, watch, type PropType, type SlotsType, type VNode, type VNodeChild } from "vue";
import { datePickerSheetFormats, datePickerSheetRangeText, datePickerWeekdayInitials, typographyStyles, type DatePickerEvent, type DatePickerRange } from "@zen-ds/core";
import "../../_shared/core-icons";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { useControllableState } from "../../_shared/controllable";
import { slotContent } from "../../_shared/slots";
import { BottomSheet } from "../BottomSheet/BottomSheet";
import { Button, IconButton } from "../Button/Button";
import { Icon } from "../Icon/Icon";
import { useZenLocale } from "../Provider/Provider";
import { DatePicker } from "./DatePicker";

const nodeProp = { type: [String, Number] as PropType<string | number> };
/** Slot content as one VNode (a modal action's label is text or a VNode). */
const asNode = (content: VNodeChild): string | number | VNode => (typeof content === "string" || typeof content === "number" ? content : h(Fragment, null, ([] as VNodeChild[]).concat(content) as VNode[]));

/**
 * Figma Date-Picker/Mobile (9923:3576), React: DatePickerSheet. The phone date picker: a Bottom Sheet (Heading + Close)
 * around the mobile calendar (days fill the width). `selection-mode="single"` (Variant=Single) shows one month with
 * Back / Next and the sheet's Cancel / OK; `range` (Variant=Multiple) stacks `month-count` months under one weekday row and
 * ends in the Footer-Actions: the `summary` (text or slot) beside a Large Primary OK. Picks are a draft until OK: each
 * emits `valueChange` / `rangeChange`; OK emits `apply(value, range)` (and `update:value` / `update:range`) and closes;
 * Cancel emits `cancel` and closes; the X, the scrim and Escape close without applying. `open` (v-model:open) emits
 * `openChange`, `update:open` and `close`. `header="selection"` swaps the Header-Bar for the picked date(s): single, the
 * title as a caption over the date and, with `@edit`, an edit action; range, the title and Close, the range with Clear
 * dates (it emits `clear`) and the weekday row. `title`, `summary`, `apply-label` and `cancel-label` take text or slots.
 * Only `class` and `data-*` reach the sheet.
 */
export const DatePickerSheet = defineComponent({
  name: "DatePickerSheet",
  inheritAttrs: false,
  props: {
    /** Whether it is shown (`v-model:open`); left out, it shows while mounted. */
    open: { type: Boolean, default: undefined },
    /** Figma Header heading (Heading/3). Default: the locale's "Choose date" ("Choose dates" for a range). */
    title: nodeProp,
    /** `bar` (default): the Bottom-Sheet Header-Bar. `selection`: Figma `.Primitives/Date-Picker` (9923:2323). */
    header: { type: String as PropType<"bar" | "selection">, default: "bar" },
    /** Single `header="selection"`: the edit action beside the picked date (`@edit`); without it the action is hidden. */
    onEdit: { type: Function as PropType<() => void> },
    selectionMode: { type: String as PropType<"single" | "range">, default: "single" },
    /** Applied date (single). The sheet picks a draft over it; OK applies the draft. */
    value: { type: Date as PropType<Date | null>, default: undefined },
    defaultValue: { type: Date as PropType<Date | null>, default: null },
    /** Applied range (range mode). */
    range: { type: Object as PropType<DatePickerRange | null>, default: undefined },
    defaultRange: { type: Object as PropType<DatePickerRange | null>, default: null },
    minDate: { type: Date },
    maxDate: { type: Date },
    events: { type: Array as PropType<ReadonlyArray<Date | DatePickerEvent>> },
    today: { type: Date },
    /** Range mode: how many months the list shows from the first one. */
    monthCount: { type: Number, default: 12 },
    /** Range mode: Figma Footer-Actions Content beside OK (a price, or a hint while no range is picked). */
    summary: nodeProp,
    applyLabel: nodeProp,
    cancelLabel: nodeProp,
  },
  emits: {
    openChange: (open: boolean) => typeof open === "boolean",
    "update:open": (open: boolean) => typeof open === "boolean",
    close: () => true,
    clear: () => true,
    cancel: () => true,
    apply: (_value: Date | null, _range: DatePickerRange | null) => true,
    "update:value": (_value: Date | null) => true,
    "update:range": (_range: DatePickerRange | null) => true,
    valueChange: (_date: Date | null) => true,
    rangeChange: (_range: DatePickerRange) => true,
  },
  slots: Object as SlotsType<{ title?: () => VNodeChild; summary?: () => VNodeChild; applyLabel?: () => VNodeChild; cancelLabel?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const t = useZenLabels();
    const locale = useZenLocale();
    const shown = () => props.open ?? true;
    const setOpen = (next: boolean) => {
      emit("openChange", next);
      emit("update:open", next);
      if (!next) emit("close");
    };
    const rangeMode = () => props.selectionMode === "range";
    // The applied selection (OK reports it through `apply`; draft picks have their own events).
    const appliedValue = useControllableState<Date | null>(() => props.value, props.defaultValue);
    const appliedRange = useControllableState<DatePickerRange | null>(() => props.range, props.defaultRange);
    // Every opening starts from the applied selection.
    const draftValue = shallowRef<Date | null>(appliedValue.current.value);
    const draftRange = shallowRef<DatePickerRange | null>(appliedRange.current.value);
    const resetDraft = () => {
      draftValue.value = appliedValue.current.value;
      draftRange.value = appliedRange.current.value;
    };
    watch(shown, (open) => { if (open) resetDraft(); });
    onMounted(() => { if (shown()) resetDraft(); });
    const complete = () => (rangeMode() ? Boolean(draftRange.value?.start && draftRange.value.end) : Boolean(draftValue.value));
    const apply = () => {
      if (rangeMode()) { appliedRange.set(draftRange.value); emit("update:range", draftRange.value); }
      else { appliedValue.set(draftValue.value); emit("update:value", draftValue.value); }
      emit("apply", rangeMode() ? null : draftValue.value, rangeMode() ? draftRange.value : null);
      setOpen(false);
    };
    const cancel = () => { emit("cancel"); setOpen(false); };
    const formats = computed(() => datePickerSheetFormats(locale.value));
    return () => {
      const titleSlot = slotContent(slots.title);
      const title = titleSlot ?? props.title;
      const heading: VNodeChild = title ?? (rangeMode() ? t.value.chooseDates : t.value.chooseDate);
      const titleText = titleSlot !== undefined ? undefined : typeof props.title === "string" ? props.title : undefined;
      const ok = slotContent(slots.applyLabel) ?? props.applyLabel ?? t.value.ok;
      const cancelText = slotContent(slots.cancelLabel) ?? props.cancelLabel ?? t.value.cancel;
      const weekdays = datePickerWeekdayInitials(locale.value);
      // The visible heading text is aria-hidden: BottomSheet keeps `title` as the dialog's name in a hidden h2.
      const selectionHeader = props.header !== "selection" ? undefined : rangeMode()
        ? h("div", { class: "zen-date-picker-sheet__header", "data-selection": "range" }, [
          h("div", { class: "zen-date-picker-sheet__title-row" }, [
            h("p", { class: `zen-date-picker-sheet__title ${typographyStyles["Heading/3"]}`, "aria-hidden": "true" }, [heading]),
            h("span", { class: "zen-date-picker-sheet__close" }, [
              h(IconButton, { appearance: "flat", size: "sm", "aria-label": t.value.close, icon: "icon-x-small-line", onClick: () => setOpen(false) }),
            ]),
          ]),
          h("div", { class: "zen-date-picker-sheet__range-row" }, [
            h("p", { class: `zen-date-picker-sheet__range ${typographyStyles["Body/Base/Regular"]}` }, datePickerSheetRangeText(draftRange.value, formats.value, t.value)),
            h("button", {
              type: "button",
              class: `zen-date-picker-sheet__clear ${typographyStyles["Body/Base/Bold"]}`,
              disabled: !draftRange.value,
              onClick: () => { draftRange.value = null; emit("clear"); },
            }, t.value.clearDates),
          ]),
          h("div", { class: `zen-date-picker-sheet__weekdays ${typographyStyles["Body/Small/Medium"]}`, "aria-hidden": "true" }, weekdays.map((day, index) => h("span", { key: `${day}-${index}` }, day))),
        ])
        : h("div", { class: "zen-date-picker-sheet__header", "data-selection": "single" }, [
          h("p", { class: `zen-date-picker-sheet__caption ${typographyStyles["Body/Base/Medium"]}`, "aria-hidden": "true" }, [heading]),
          h("div", { class: "zen-date-picker-sheet__date-row" }, [
            h("p", { class: `zen-date-picker-sheet__date ${typographyStyles["Heading/3"]}` }, draftValue.value ? formats.value.date.format(draftValue.value) : t.value.noDateSelected),
            props.onEdit
              ? h("span", { class: "zen-date-picker-sheet__edit" }, [
                h(IconButton, { appearance: "flat", size: "sm", "aria-label": t.value.editDate, onClick: props.onEdit }, { icon: () => h(Icon, { name: "icon-edit-02-solid", tone: "light" }) }),
              ])
              : null,
          ]),
        ]);
      const sheetSlots: Record<string, () => VNodeChild> = {
        default: () => h(DatePicker, {
          device: "mobile",
          calendar: rangeMode() ? "stacked" : "single",
          monthCount: props.monthCount,
          selectionMode: props.selectionMode,
          value: draftValue.value,
          onValueChange: rangeMode() ? undefined : (date: Date | null) => { draftValue.value = date; emit("valueChange", date); },
          range: draftRange.value,
          onRangeChange: rangeMode() ? (next: DatePickerRange) => { draftRange.value = next; emit("rangeChange", next); } : undefined,
          minDate: props.minDate,
          maxDate: props.maxDate,
          events: props.events,
          today: props.today,
          "aria-label": titleText,
        }),
      };
      if (titleSlot !== undefined) sheetSlots.title = () => titleSlot;
      if (selectionHeader) sheetSlots.header = () => selectionHeader;
      if (rangeMode()) {
        sheetSlots.footer = () => h("div", { class: "zen-date-picker-sheet__footer" }, [
          h("div", { class: "zen-date-picker-sheet__summary" }, [slotContent(slots.summary) ?? props.summary]),
          h(Button, { class: "zen-date-picker-sheet__apply", appearance: "main", level: "primary", size: "lg", disabled: !complete(), onClick: apply }, () => [ok]),
        ]);
      }
      return h(BottomSheet, {
        ...dataAttrs(attrs),
        class: ["zen-date-picker-sheet", attrs.class],
        "data-header": props.header,
        open: shown(),
        onOpenChange: setOpen,
        title: titleSlot !== undefined ? undefined : (typeof heading === "string" || typeof heading === "number" ? heading : undefined),
        size: rangeMode() ? "max" : "flex",
        primaryAction: rangeMode() ? undefined : { label: asNode(ok), onClick: apply, disabled: !complete() },
        secondaryAction: rangeMode() ? undefined : { label: asNode(cancelText), onClick: cancel },
      }, sheetSlots);
    };
  },
});
