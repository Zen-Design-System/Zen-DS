import {
  computed, defineComponent, getCurrentInstance, h, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch,
  type PropType, type SlotsType, type VNodeChild,
} from "vue";
import {
  DATE_PICKER_WHEEL_DRAG_START, DATE_PICKER_WHEEL_PITCH, datePickerActionsHaveFocus, datePickerAddMonths, datePickerAnchorBox, datePickerAriaLabel,
  datePickerCommitTime, datePickerDateKey, datePickerDaySelected, datePickerDayState, datePickerDomBreakpoint, datePickerEmptyTime, datePickerEventCounts,
  datePickerFocusDayAfterAction, datePickerFocusMonthButton, datePickerFocusTabbableDay, datePickerFocusTrigger, datePickerFocusWheel, datePickerFrom24,
  datePickerHeaderModel, datePickerIsDisabled, datePickerItemModel, datePickerKeyTarget, datePickerMonthNames,
  datePickerMonthOffset, datePickerMonthShowing, datePickerMonthStart, datePickerMonthWeeks, datePickerMonths, datePickerNavIcon, datePickerNextRange, datePickerPrefersReducedMotion,
  datePickerSameSelection, datePickerSelectionKey, datePickerTabbableDay, datePickerTimeKey, datePickerWeekdayInitials, datePickerWeekdayNames,
  datePickerWheelDelta, datePickerWheelEase, datePickerWheelKeyStep, datePickerWheelReleaseTarget, datePickerWheelResolve, datePickerWheelRows,
  datePickerWheelTrimSamples, typographyStyles,
  type AnchoredStyle, type DatePickerAriaCurrent, type DatePickerDevice, type DatePickerEvent, type DatePickerItemEvent, type DatePickerItemState, type DatePickerRange, type DatePickerSelection,
  type DatePickerTime, type DatePickerWheelSample,
} from "@zen-ds/core";
import "../../_shared/core-icons";
import { boolAttr, dataAttrs, restAttrs } from "../../_shared/attrs";
import { useZen, useZenLabels } from "../../_shared/context";
import { resolveElement, type ElementSource } from "../../_shared/element-ref";
import { useDismissableLayer } from "../../_shared/layers";
import { useControllableState } from "../../_shared/controllable";
import { slotContent } from "../../_shared/slots";
import { Button, IconButton } from "../Button/Button";
import { Checkbox } from "../Checkbox/Checkbox";
import { Divider } from "../Divider/Divider";
import { Icon } from "../Icon/Icon";
import { InputField, InputLeadingTrailing } from "../Input/Input";
import { useAnchoredPosition } from "../Popover/useAnchoredPosition";
import { useExclusivePopover } from "../Popover/useExclusivePopover";
import { useZenLocale } from "../Provider/Provider";

export { datePickerWeekdayInitials as weekdayInitials, type DatePickerDevice, type DatePickerEvent, type DatePickerItemState, type DatePickerRange, type DatePickerTime } from "@zen-ds/core";

/** A node prop as Vue takes it: text (or a number) as the prop, anything else in the slot of the same name. */
const nodeProp = { type: [String, Number] as PropType<string | number> };
const handler = <T extends (...args: never[]) => unknown>() => ({ type: Function as PropType<T> });

/** A style object as React writes it: number offsets in px (the anchored placement's). */
const px = (value: number | "auto" | undefined) => (typeof value === "number" ? `${value}px` : value);
const placementStyle = (style: AnchoredStyle | undefined) => (style
  ? { top: px(style.top), bottom: px(style.bottom), left: px(style.left), right: px(style.right), ...(style["--zen-anchor-width"] ? { "--zen-anchor-width": style["--zen-anchor-width"] } : null) }
  : undefined);

/* ───────────── Item ───────────── */

/**
 * The day primitive from `.Primitives/Date-Picker/Item` (455:33517), React: DatePickerItem. Medium 32px on
 * Corner-Radius/Action/Small, Small 24px on Corner-Radius/Action/XSmall; `device="mobile"` fills its grid column. The
 * button paints the In-Range strip, its label span the day. `date` names the button in the locale ("Wednesday, September
 * 30, 2026"); `event` draws 1–4 dots and adds the count to the name. State=Today carries `aria-current="date"`. Attributes
 * and listeners (`@click`, `disabled`, `tabindex`, `aria-current`) go to the `<button>`; a blank day is never focusable.
 */
export const DatePickerItem = defineComponent({
  name: "DatePickerItem",
  inheritAttrs: false,
  props: {
    day: { type: [Number, String] as PropType<number | string>, default: "" },
    /** The full date of this day: it names the button in the locale; without it the name is the locale's "Day N". */
    date: { type: Date },
    state: { type: String as PropType<DatePickerItemState>, default: "default" },
    /** Events on this day, drawn as dots under its circle: `true` or a count of brand dots, or one calendar colour per
     * event (`["brand", "blue"]`); 1–4 dots (more show 4). */
    event: { type: [Boolean, Number, Array] as PropType<DatePickerItemEvent>, default: false },
    /** Medium 32px (default) or Small 24px; short or Figma spelling. Ignored on mobile. */
    size: { type: String as PropType<"md" | "sm" | "medium" | "small">, default: "md" },
    /** `mobile`: `.Primitives/Mobile-Date-Picker/Item` (9921:3283), a square that fills its grid column. */
    device: { type: String as PropType<DatePickerDevice>, default: "desktop" },
  },
  setup(props, { attrs }) {
    const t = useZenLabels();
    const locale = useZenLocale();
    return () => {
      const tabIndex = (attrs.tabindex ?? attrs.tabIndex) as number | undefined;
      const item = datePickerItemModel({
        day: props.day, date: props.date, state: props.state, event: props.event, size: props.size, device: props.device,
        ariaCurrent: attrs["aria-current"] as DatePickerAriaCurrent | undefined, tabIndex, disabled: boolAttr(attrs.disabled),
      }, t.value, locale.value);
      const { tabindex: _tabindex, tabIndex: _tabIndex, "aria-current": _current, ...rest } = restAttrs(attrs);
      return h("button", {
        ...rest,
        class: [item.className, attrs.class],
        style: attrs.style,
        ...item.attributes,
        type: "button",
        tabindex: item.tabIndex,
        disabled: item.disabled,
      }, [
        h("span", String(props.day)),
        item.dots.length ? h("span", { class: "zen-date-picker__events", "aria-hidden": "true" }, item.dots.map((color, index) => h("i", { key: index, "data-color": color === "brand" ? undefined : color }))) : null,
      ]);
    };
  },
});

/* ───────────── Header ───────────── */

/**
 * The calendar header (React: DatePickerHeader): Back, the month and year, Next. `type` Interactive (the month/year
 * button emits `monthYearClick`), Static (a live label, the Dual calendar) or Display (an h3, no navigation: the stacked
 * list). A hidden Back / Next keeps its 32px slot on desktop; `device="mobile"` puts the month at the start in
 * Heading/Subheading and Back and Next together at the end. Emits `previous` and `next`. Only `data-*` reach the root.
 */
export const DatePickerHeader = defineComponent({
  name: "DatePickerHeader",
  inheritAttrs: false,
  props: {
    month: { type: Date, required: true },
    type: { type: String as PropType<"interactive" | "static" | "display">, default: "interactive" },
    /** Figma `Back` / `Next`. A hidden button keeps its 32px slot so the label stays centred (desktop). */
    back: { type: Boolean, default: true },
    next: { type: Boolean, default: true },
    device: { type: String as PropType<DatePickerDevice>, default: "desktop" },
  },
  emits: { previous: () => true, next: () => true, monthYearClick: () => true },
  setup(props, { attrs, emit }) {
    const t = useZenLabels();
    const locale = useZenLocale();
    return () => {
      const mobile = props.device === "mobile";
      const { label, fullLabel, labelStyle } = datePickerHeaderModel(props.month, mobile, locale.value);
      const slot = (show: boolean, direction: "previous" | "next") => (show
        ? h(IconButton, {
          class: "zen-date-picker__nav", appearance: "main", level: "tertiary", size: "sm",
          "aria-label": direction === "previous" ? t.value.previousMonth : t.value.nextMonth,
          onClick: () => (direction === "previous" ? emit("previous") : emit("next")),
        }, { icon: () => h(Icon, { name: datePickerNavIcon(direction) }) })
        // Mobile has no centred label to balance: a hidden button leaves no slot.
        : mobile ? null : h("span", { class: "zen-date-picker__nav-slot", "aria-hidden": "true" }));
      const parts = () => [h("span", label[0]), h("span", label[1])];
      const monthLabel = props.type === "interactive"
        ? h("button", { class: `zen-date-picker__month ${labelStyle}`, type: "button", onClick: () => emit("monthYearClick"), "aria-label": t.value.chooseMonthAndYear(fullLabel) }, parts())
        // Display headers (the stacked list) title each month section: a heading under the sheet's h2, read by the outline.
        : props.type === "display"
          ? h("h3", { class: `zen-date-picker__month ${labelStyle}` }, parts())
          : h("span", { class: `zen-date-picker__month ${labelStyle}`, "aria-live": "polite" }, parts());
      // A div, not <header>: outside a sectioning element a header is a banner landmark, and the stacked list has one per month.
      return h("div", { ...dataAttrs(attrs), class: "zen-date-picker__header", "data-type": props.type, "data-device": mobile ? "mobile" : undefined }, [
        !mobile && props.type !== "display" ? slot(props.back, "previous") : null,
        monthLabel,
        mobile && props.type !== "display" ? slot(props.back, "previous") : null,
        props.type !== "display" ? slot(props.next, "next") : null,
      ]);
    };
  },
});

/* ───────────── Action ───────────── */

/**
 * `.Primitives/Date-Picker/Action` (460:38871), React: DatePickerAction. Button/Main Small Tertiary "Cancel" + Primary
 * "Submit", gap Spacing/Gap/XSmall; `action="single"` drops Cancel. Emits `cancel` and `apply`. `cancel-label` and
 * `apply-label` take text or slots of the same name (default: the locale's Cancel / Submit). Only `data-*` reach the root.
 */
export const DatePickerAction = defineComponent({
  name: "DatePickerAction",
  inheritAttrs: false,
  props: {
    action: { type: String as PropType<"single" | "dual">, default: "dual" },
    cancelLabel: nodeProp,
    applyLabel: nodeProp,
    cancelDisabled: { type: Boolean, default: undefined },
    applyDisabled: { type: Boolean, default: undefined },
  },
  emits: { cancel: () => true, apply: () => true },
  slots: Object as SlotsType<{ cancelLabel?: () => VNodeChild; applyLabel?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const t = useZenLabels();
    return () => {
      const cancelLabel = slotContent(slots.cancelLabel) ?? (props.cancelLabel === undefined ? t.value.cancel : props.cancelLabel);
      const applyLabel = slotContent(slots.applyLabel) ?? (props.applyLabel === undefined ? t.value.apply : props.applyLabel);
      return h("footer", { ...dataAttrs(attrs), class: "zen-date-picker__actions" }, [
        props.action === "dual" ? h(Button, { level: "tertiary", size: "sm", disabled: props.cancelDisabled, onClick: () => emit("cancel") }, () => [cancelLabel]) : null,
        h(Button, { level: "primary", size: "sm", disabled: props.applyDisabled, onClick: () => emit("apply") }, () => [applyLabel]),
      ]);
    };
  },
});

/* ───────────── Month/year wheels ───────────── */

/**
 * Carousel-style wheel (React: DatePicker.tsx WheelColumn). `position` is a continuous index: a drag moves it 1:1 with
 * the pointer, a release adds momentum and glides to the nearest row, wheel / trackpad input and ↑ / ↓ move a target the
 * position eases towards (at once with reduced motion). Rows are laid out absolutely from the position.
 */
const WheelColumn = defineComponent({
  name: "DatePickerWheelColumn",
  props: {
    /** Stable prefix of the option ids (the accessible `label` is translated). */
    id: { type: String, required: true },
    label: { type: String, required: true },
    value: { type: Number, required: true },
    /** Wrap modulo `count` (months); omit for an open-ended sequence (years). */
    count: { type: Number },
    format: { type: Function as PropType<(value: number) => string>, required: true },
    align: { type: String as PropType<"start" | "end">, default: "start" },
  },
  emits: { change: (_value: number) => true },
  setup(props, { emit }) {
    const list = shallowRef<HTMLDivElement | null>(null);
    const position = ref(props.value);
    const motion = { position: props.value, target: props.value, frame: 0, last: 0, emitted: props.value };
    const dragging = ref(false);
    const apply = (next: number) => {
      motion.position = next;
      position.value = next;
      const selected = datePickerWheelResolve(Math.round(next), props.count);
      if (selected !== motion.emitted) {
        motion.emitted = selected;
        emit("change", selected);
      }
    };
    const tick = (time: number) => {
      const dt = motion.last ? Math.min(64, time - motion.last) : 16;
      motion.last = time;
      const step = datePickerWheelEase(motion.position, motion.target, dt);
      if (step.done) { motion.frame = 0; motion.last = 0; apply(step.position); return; }
      apply(step.position);
      motion.frame = requestAnimationFrame(tick);
    };
    const glideTo = (target: number) => {
      motion.target = target;
      if (datePickerPrefersReducedMotion()) { cancelAnimationFrame(motion.frame); motion.frame = 0; apply(target); return; }
      if (!motion.frame) { motion.last = 0; motion.frame = requestAnimationFrame(tick); }
    };
    const stop = () => { cancelAnimationFrame(motion.frame); motion.frame = 0; motion.last = 0; };
    // Wheel / trackpad: move the target continuously (one mouse notch ≈ one row), snap once input rests.
    let settle = 0;
    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      glideTo(motion.target + datePickerWheelDelta(event.deltaY));
      window.clearTimeout(settle);
      settle = window.setTimeout(() => glideTo(Math.round(motion.target)), 120);
    };
    onMounted(() => list.value?.addEventListener("wheel", handleWheel, { passive: false }));
    onBeforeUnmount(() => { stop(); list.value?.removeEventListener("wheel", handleWheel); window.clearTimeout(settle); });
    // Press-and-hold drag with momentum. Capture starts after 4px so a plain press still clicks a row.
    let drag: { pointerId: number; startY: number; startPosition: number; moved: boolean; samples: DatePickerWheelSample[] } | null = null;
    let suppressClick = false;
    const release = (event: PointerEvent) => {
      const current = drag;
      drag = null;
      dragging.value = false;
      if (!current?.moved) return;
      suppressClick = true;
      glideTo(datePickerWheelReleaseTarget(motion.position, current.samples, event.timeStamp));
    };
    return () => {
      const { selectedIndex, rows } = datePickerWheelRows(position.value);
      return h("div", {
        ref: list,
        class: "zen-date-picker__wheel",
        role: "listbox",
        tabindex: 0,
        "aria-label": props.label,
        "aria-activedescendant": `${props.id}-${selectedIndex}`,
        "data-align": props.align,
        "data-dragging": dragging.value ? "true" : undefined,
        onKeydown: (event: KeyboardEvent) => {
          const step = datePickerWheelKeyStep(event.key);
          if (!step) return;
          event.preventDefault();
          glideTo(Math.round(motion.target) + step);
        },
        onPointerdown: (event: PointerEvent) => {
          if (event.button !== 0) return;
          drag = { pointerId: event.pointerId, startY: event.clientY, startPosition: motion.position, moved: false, samples: [{ y: event.clientY, t: event.timeStamp }] };
        },
        onPointermove: (event: PointerEvent) => {
          const current = drag;
          if (!current || current.pointerId !== event.pointerId) return;
          const distance = event.clientY - current.startY;
          if (!current.moved) {
            if (Math.abs(distance) < DATE_PICKER_WHEEL_DRAG_START) return;
            current.moved = true;
            dragging.value = true;
            stop();
            (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
          }
          current.samples.push({ y: event.clientY, t: event.timeStamp });
          // Velocity from the last ~80ms of movement.
          datePickerWheelTrimSamples(current.samples, event.timeStamp);
          const next = current.startPosition - distance / DATE_PICKER_WHEEL_PITCH;
          motion.target = next;
          apply(next);
        },
        onPointerup: release,
        onPointercancel: release,
        onClickCapture: (event: MouseEvent) => {
          if (!suppressClick) return;
          suppressClick = false;
          event.preventDefault();
          event.stopPropagation();
        },
      }, rows.map(({ index, selected, style }) => h("button", {
        key: index,
        id: `${props.id}-${index}`,
        type: "button",
        role: "option",
        "aria-selected": selected ? "true" : "false",
        tabindex: -1,
        class: `zen-date-picker__wheel-item ${typographyStyles["Heading/4"]}`,
        style,
        onClick: () => { glideTo(index); list.value?.focus(); },
      }, props.format(datePickerWheelResolve(index, props.count)))));
    };
  },
});

/**
 * `.Primitives/Date-Picker/Calendar` Type=Select-Month-Year (React: DatePickerMonthYear): the focused month/year header
 * (it emits `cancel`), a month wheel and a year wheel (Heading/4, 5 visible rows), then Cancel / Submit. Submit emits
 * `submit` with the first day of the picked month. Focus starts on the month wheel. Only `data-*` reach the wheels' `<div>`.
 */
export const DatePickerMonthYear = defineComponent({
  name: "DatePickerMonthYear",
  inheritAttrs: false,
  props: {
    month: { type: Date, required: true },
  },
  emits: { submit: (_month: Date) => true, cancel: () => true },
  setup(props, { attrs, emit }) {
    const t = useZenLabels();
    const locale = useZenLocale();
    const monthNames = computed(() => datePickerMonthNames(locale.value));
    const draftMonth = ref(props.month.getMonth());
    const draftYear = ref(props.month.getFullYear());
    const root = shallowRef<HTMLDivElement | null>(null);
    onMounted(() => datePickerFocusWheel(root.value));
    return () => [
      h("div", { ...dataAttrs(attrs), ref: root, class: "zen-date-picker__month-year" }, [
        h("header", { class: "zen-date-picker__header", "data-type": "interactive", "data-state": "focused" }, [
          h("button", { class: `zen-date-picker__month ${typographyStyles["Body/Extra/Bold"]}`, type: "button", onClick: () => emit("cancel"), "aria-label": t.value.backToCalendar }, [
            h("span", monthNames.value[draftMonth.value]), h("span", String(draftYear.value)),
          ]),
        ]),
        h("div", { class: "zen-date-picker__wheels" }, [
          h(WheelColumn, { id: "Month", label: t.value.month, value: draftMonth.value, count: 12, format: (value: number) => monthNames.value[value], onChange: (value: number) => { draftMonth.value = value; } }),
          h(WheelColumn, { id: "Year", label: t.value.year, value: draftYear.value, format: String, onChange: (value: number) => { draftYear.value = value; }, align: "end" }),
        ]),
      ]),
      h(DatePickerAction, { action: "dual", onCancel: () => emit("cancel"), onApply: () => emit("submit", new Date(draftYear.value, draftMonth.value, 1)) }),
    ];
  },
});

/* ───────────── Time-Picker ───────────── */

/** One time of the Time-Picker (React: DatePickerTimeField): Input/Text-Field Small ("hh:mm") with the AM/PM picker as
 *  its Leading-Trailing (Label + Dropdown). All day makes it Read-only: the times stay readable. */
const DatePickerTimeField = defineComponent({
  name: "DatePickerTimeField",
  props: {
    label: { type: String, required: true },
    value: { type: String as PropType<string | null>, default: null },
    allDay: { type: Boolean, default: false },
    device: { type: String as PropType<DatePickerDevice>, default: "desktop" },
  },
  emits: { valueChange: (_value: string | null) => true },
  setup(props, { emit }) {
    const t = useZenLabels();
    const shown = datePickerFrom24(props.value);
    const text = ref(shown?.text ?? "");
    const period = ref<"AM" | "PM">(shown?.period ?? "AM");
    const invalid = ref(false);
    watch(() => props.value, (value) => {
      const next = datePickerFrom24(value);
      text.value = next?.text ?? "";
      if (next) period.value = next.period;
      invalid.value = false;
    });
    const commit = (raw: string, nextPeriod: "AM" | "PM") => {
      const result = datePickerCommitTime(raw, nextPeriod);
      if (result.kind === "empty") { invalid.value = false; if (props.value !== null) emit("valueChange", null); return; }
      if (result.kind === "invalid") { invalid.value = true; return; }
      invalid.value = false;
      period.value = result.period;
      text.value = result.text;
      if (result.next !== props.value) emit("valueChange", result.next);
    };
    return () => h(InputField, {
      // Figma's Time-Picker fields are Small; on a phone fields stay full size (Medium), like every other input there.
      size: props.device === "mobile" ? "md" : "sm",
      label: props.label,
      placeholder: t.value.timePlaceholder,
      inputmode: "numeric",
      autocomplete: "off",
      value: props.allDay ? "" : text.value,
      state: props.allDay ? "read-only" : undefined,
      error: invalid.value && !props.allDay ? t.value.invalidTime : undefined,
      onInput: (event: Event) => { text.value = (event.target as HTMLInputElement).value; if (invalid.value) invalid.value = false; },
      onBlur: () => commit(text.value, period.value),
      onKeydown: (event: KeyboardEvent) => { if (event.key === "Enter") { event.preventDefault(); commit(text.value, period.value); } },
    }, {
      trailing: () => h(InputLeadingTrailing, {
        label: period.value === "AM" ? t.value.timeAm : t.value.timePm,
        options: [{ value: "AM", label: t.value.timeAm }, { value: "PM", label: t.value.timePm }],
        value: period.value,
        popoverLabel: props.label,
        interactive: !props.allDay,
        dropdown: true,
        onValueChange: (next: string) => { const resolved = next === "PM" ? "PM" : "AM"; period.value = resolved; if (text.value.trim()) commit(text.value, resolved); },
      }),
    });
  },
});

/**
 * Figma `.Primitives/Date-Picker/Time-Picker` (460:38628), React: DatePickerTimePicker. Input/Text-Field Small times
 * with an AM/PM picker and Checkbox/Text "All day": `single` stacks From over To with one All day; `range` puts From | To
 * side by side, each with its own All day. Controlled: `value` (v-model:value) with `valueChange` / `update:value`.
 * Only `data-*` reach the root.
 */
export const DatePickerTimePicker = defineComponent({
  name: "DatePickerTimePicker",
  inheritAttrs: false,
  props: {
    type: { type: String as PropType<"single" | "range">, default: "single" },
    value: { type: Object as PropType<DatePickerTime>, required: true },
    /** `mobile`: the time fields are Medium (phones keep full-size inputs). */
    device: { type: String as PropType<DatePickerDevice>, default: "desktop" },
  },
  emits: {
    valueChange: (_time: DatePickerTime) => true,
    "update:value": (_time: DatePickerTime) => true,
  },
  setup(props, { attrs, emit }) {
    const t = useZenLabels();
    const set = (patch: Partial<DatePickerTime>) => {
      const next = { ...props.value, ...patch };
      emit("valueChange", next);
      emit("update:value", next);
    };
    const field = (label: string, value: string | null, allDay: boolean, onValueChange: (value: string | null) => void) =>
      h(DatePickerTimeField, { device: props.device, label, value, allDay, onValueChange });
    const allDayBox = (checked: boolean, onCheckedChange: (on: boolean) => void) => h(Checkbox, { label: t.value.allDay, checked, onCheckedChange });
    return () => {
      const value = props.value;
      if (props.type === "range") {
        return h("div", { ...dataAttrs(attrs), class: "zen-date-picker__time", "data-type": "range" }, [
          h("div", { class: "zen-date-picker__time-side" }, [
            field(t.value.timeFrom, value.from, Boolean(value.fromAllDay), (from) => set({ from })),
            allDayBox(Boolean(value.fromAllDay), (fromAllDay) => set({ fromAllDay })),
          ]),
          h("div", { class: "zen-date-picker__time-side" }, [
            field(t.value.timeTo, value.to, Boolean(value.toAllDay), (to) => set({ to })),
            allDayBox(Boolean(value.toAllDay), (toAllDay) => set({ toAllDay })),
          ]),
        ]);
      }
      const allDay = Boolean(value.fromAllDay);
      return h("div", { ...dataAttrs(attrs), class: "zen-date-picker__time", "data-type": "single" }, [
        h("div", { class: "zen-date-picker__time-fields" }, [
          field(t.value.timeFrom, value.from, allDay, (from) => set({ from })),
          field(t.value.timeTo, value.to, allDay, (to) => set({ to })),
        ]),
        allDayBox(allDay, (on) => set({ fromAllDay: on, toAllDay: on })),
      ]);
    };
  },
});

/* ───────────── DatePicker ───────────── */

/**
 * Figma `Date-Picker/Single-Calendar` (895:31954) and `Date-Picker/Dual-Calendar`, React: DatePicker. Inline (no close
 * handler, no anchor) it is a `role="group"` in the flow of its container; with `@close`, `@open-change`, `v-model:open`
 * or `anchor-ref` it is the popover surface (`role="dialog"`), placed 4px from the anchor's field box, closed by an
 * outside pointer-down, Escape (focus back on the trigger), a pick (without actions or Time-Picker) and the actions; one
 * popover is open at a time.
 *
 * Single mode: `value` (v-model:value, the applied date) or `default-value`; range mode: `range` (v-model:range) or
 * `default-range`; `month` (v-model:month) is the first visible month; `time` (v-model:time) with `time-picker`. Each
 * pick emits `valueChange` (range mode: the start, then the end) and `rangeChange`; `update:value` / `update:range` follow
 * the applied value. With `show-actions` picks are a draft: Submit emits `apply(value, range, time)` and applies it,
 * Cancel emits `cancel` and drops it. The month/year button opens the Select-Month-Year wheels; Escape steps back out.
 * `today` is the day the calendar treats as today (default: the device clock). `aria-label` / `aria-labelledby` name it;
 * only `class` and `data-*` reach the root.
 */
export const DatePicker = defineComponent({
  name: "DatePicker",
  inheritAttrs: false,
  props: {
    /** Default true: DatePicker is the calendar panel itself. As a popover, pass `open` with a close handler. */
    open: { type: Boolean, default: true },
    /** Single mode, controlled: the selected date (`null`: none). With `show-actions` it is the applied date. */
    value: { type: Date as PropType<Date | null>, default: undefined },
    /** Single mode, uncontrolled: the date selected at first. */
    defaultValue: { type: Date as PropType<Date | null>, default: null },
    /** Range mode, controlled: the selected range (`null`: none). */
    range: { type: Object as PropType<DatePickerRange | null>, default: undefined },
    /** Range mode, uncontrolled: the range selected at first. */
    defaultRange: { type: Object as PropType<DatePickerRange | null>, default: null },
    /** First (left) visible month. */
    month: { type: Date },
    /** Popover behaviour: called on an outside pointer-down, Escape, a pick that completes the selection and the actions. */
    onClose: handler<() => void>(),
    /** Called with `false` wherever `onClose` is called (`update:open` too). */
    onOpenChange: handler<(open: boolean) => void>(),
    /** The trigger (a template ref, a getter or the element): pointer-downs on it are left to its own toggle; Escape
     *  returns focus to it. Passing it makes the calendar a popover. */
    anchorRef: { type: null as unknown as PropType<ElementSource>, default: undefined },
    /** Figma `Actions`: Cancel + Submit under the calendar; picks are then a draft that Submit applies. */
    showActions: { type: Boolean, default: false },
    action: { type: String as PropType<"single" | "dual">, default: "dual" },
    selectionMode: { type: String as PropType<"single" | "range">, default: "single" },
    /** Single-Calendar, Dual-Calendar (two months side by side) or `stacked` (Date-Picker/Mobile Variant=Multiple). */
    calendar: { type: String as PropType<"single" | "dual" | "stacked">, default: "single" },
    /** `calendar="stacked"`: how many months follow the first one shown. */
    monthCount: { type: Number, default: 12 },
    /** Unset, an inline calendar follows the breakpoint (the nearest `data-breakpoint`, else ZenProvider) and a popover
     *  stays `desktop`. */
    device: { type: String as PropType<DatePickerDevice> },
    /** Figma `Time-Picker` under the calendar: From / To times and All day. */
    timePicker: { type: Boolean, default: false },
    /** Controlled times (with `time-picker`); with `show-actions` it is the applied time. */
    time: { type: Object as PropType<DatePickerTime>, default: undefined },
    /** Uncontrolled times at first. */
    defaultTime: { type: Object as PropType<DatePickerTime>, default: () => datePickerEmptyTime },
    minDate: { type: Date },
    maxDate: { type: Date },
    /** Days with events: a date for one dot, or `{ date, count }` for 1–4. */
    events: { type: Array as PropType<ReadonlyArray<Date | DatePickerEvent>> },
    /** The day the calendar treats as today. Default: the device clock. */
    today: { type: Date },
  },
  emits: {
    valueChange: (_date: Date | null) => true,
    "update:value": (_date: Date | null) => true,
    rangeChange: (_range: DatePickerRange) => true,
    "update:range": (_range: DatePickerRange | null) => true,
    monthChange: (_month: Date) => true,
    "update:month": (_month: Date) => true,
    timeChange: (_time: DatePickerTime) => true,
    "update:time": (_time: DatePickerTime) => true,
    apply: (_value: Date | null, _range: DatePickerRange | null, _time?: DatePickerTime) => true,
    cancel: () => true,
    "update:open": (_open: boolean) => true,
  },
  setup(props, { attrs, emit }) {
    const t = useZenLabels();
    const locale = useZenLocale();
    const zen = useZen();
    const instance = getCurrentInstance();
    const root = shallowRef<HTMLDivElement | null>(null);
    const viewEl = shallowRef<HTMLDivElement | null>(null);
    const anchor = () => resolveElement(props.anchorRef);
    // The app's today when given, else the device clock (read each render, so an open calendar crosses midnight).
    const today = () => props.today ?? new Date();
    // The applied value / range / time: the prop when controlled (null = controlled "none"), else kept here. Picks emit
    // valueChange / rangeChange / timeChange themselves, also while they are only a draft.
    const appliedDate = useControllableState<Date | null>(() => props.value, props.defaultValue);
    const appliedRange = useControllableState<DatePickerRange | null>(() => props.range, props.defaultRange);
    const appliedTime = useControllableState<DatePickerTime>(() => props.time, props.defaultTime);
    const setAppliedDate = (next: Date | null) => { appliedDate.set(next); emit("update:value", next); };
    const setAppliedRange = (next: DatePickerRange | null) => { appliedRange.set(next); emit("update:range", next); };
    const setAppliedTime = (next: DatePickerTime) => { appliedTime.set(next); emit("update:time", next); };
    const internalMonth = shallowRef<Date>(datePickerMonthStart(props.value ?? props.defaultValue ?? props.range?.start ?? props.defaultRange?.start ?? today()));
    const view = ref<"days" | "month-year">("days");
    // The applied selection; with actions, picks are a draft over it until Submit (null: no draft, show the applied one).
    const applied = (): DatePickerSelection => ({ date: appliedDate.current.value, range: appliedRange.current.value });
    const draft = shallowRef<DatePickerSelection | null>(null);
    const shown = () => (props.showActions && draft.value ? draft.value : applied());
    // Times follow the same draft rule as dates.
    const draftTime = shallowRef<DatePickerTime | null>(null);
    const shownTime = () => (props.showActions && draftTime.value ? draftTime.value : appliedTime.current.value);
    // A new applied value (Submit, a controlled change such as a date typed into the field) replaces any draft.
    watch(() => datePickerSelectionKey(applied(), props.selectionMode), () => { draft.value = null; });
    watch(() => datePickerTimeKey(appliedTime.current.value), () => { draftTime.value = null; });
    const changeTime = (next: DatePickerTime) => {
      if (props.showActions) draftTime.value = next;
      else setAppliedTime(next);
      emit("timeChange", next);
    };
    const currentMonth = () => (props.month ? datePickerMonthStart(props.month) : internalMonth.value);
    // The day the arrow keys last moved to (it holds its month's tab stop).
    const activeDay = shallowRef<Date | null>(null);

    // Smooth view switch: the viewport height follows the measured content (CSS transitions it) and the incoming view
    // plays its enter animation, only after a switch, not on first open. The viewport clips only while a switch plays.
    const viewHeight = ref<number>();
    const switched = ref(false);
    const switching = ref(false);
    let observer: ResizeObserver | undefined;
    const switchView = (next: "days" | "month-year") => {
      switched.value = true;
      switching.value = true;
      view.value = next;
      // The focused control unmounts with the old view; land on the month/year header of the day view.
      if (next === "days") requestAnimationFrame(() => datePickerFocusMonthButton(root.value));
    };

    const closable = () => Boolean(props.onClose || props.onOpenChange || instance?.vnode.props?.["onUpdate:open"]);
    // Inline: rendered in place (no close handler, no trigger) rather than as a popover. It drops the popover surface.
    const inline = () => !closable() && props.anchorRef === undefined;
    // As a popover (absolutely positioned), sit 4px from the trigger's input box, or above it near the bottom of the
    // viewport. Inline (static) pickers are not moved.
    const placement = useAnchoredPosition(root, () => props.open, () => ({ anchor: () => datePickerAnchorBox(anchor()) }));
    // Device: an inline calendar follows the nearest data-breakpoint, else the provider's; a popover stays desktop.
    const domBreakpoint = ref<string | null>(null);
    const device = (): DatePickerDevice => props.device ?? (inline() && (domBreakpoint.value ?? zen?.breakpoint) === "mobile" ? "mobile" : "desktop");
    /** Every close request: `close`, `openChange(false)` and `update:open`. */
    const requestClose = () => { props.onClose?.(); props.onOpenChange?.(false); emit("update:open", false); };
    // One popover at a time (shared with Popover): opening the calendar closes any other object's popover and vice versa.
    useExclusivePopover(() => props.open, computed(() => (closable() ? requestClose : undefined)), root, anchor);
    const isOutside = useDismissableLayer(() => props.open, () => [root.value, anchor()]);
    let detach: (() => void) | undefined;
    onMounted(() => {
      watch([view, () => props.open], () => {
        observer?.disconnect();
        observer = undefined;
        const node = viewEl.value;
        if (!node) return;
        viewHeight.value = node.offsetHeight;
        observer = new ResizeObserver(() => { viewHeight.value = node.offsetHeight; });
        observer.observe(node);
      }, { immediate: true, flush: "post" });
      watch([() => props.open, () => zen?.breakpoint], ([open]) => {
        if (open) domBreakpoint.value = datePickerDomBreakpoint(root.value);
      }, { immediate: true, flush: "post" });
      watch([() => props.open, closable], ([open, canClose]) => {
        detach?.();
        detach = undefined;
        if (!open || !canClose) return;
        const handlePointerDown = (event: PointerEvent) => {
          if (isOutside(event.target as Node | null)) requestClose();
        };
        // Escape while focus is still on the trigger (e.g. an input that opened it on focus).
        const handleKeyDown = (event: KeyboardEvent) => {
          if (event.key !== "Escape" || event.defaultPrevented) return;
          const active = document.activeElement;
          if (active && anchor()?.contains(active)) requestClose();
        };
        document.addEventListener("pointerdown", handlePointerDown);
        document.addEventListener("keydown", handleKeyDown);
        detach = () => {
          document.removeEventListener("pointerdown", handlePointerDown);
          document.removeEventListener("keydown", handleKeyDown);
        };
      }, { immediate: true, flush: "post" });
    });
    onBeforeUnmount(() => { detach?.(); observer?.disconnect(); });
    // Every opening starts on the day view, on the applied value (closing without Submit drops the draft) and on its month:
    // a date typed into the field while the calendar was closed, else today's. A controlled `month` stays the caller's.
    // As React's effects: in the browser only (the server renders the first state), on mount and on each change.
    const syncOpen = (open: boolean) => {
      if (!open) {
        view.value = "days";
        switched.value = false;
        draft.value = null;
        draftTime.value = null;
        activeDay.value = null;
        return;
      }
      if (!props.month) internalMonth.value = datePickerMonthStart(applied().date ?? applied().range?.start ?? today());
    };
    watch(() => props.open, syncOpen);
    onMounted(() => syncOpen(props.open));

    const close = () => {
      requestClose();
      // Back to the trigger: the anchor itself, else a field's own input, else its first focusable element.
      datePickerFocusTrigger(anchor());
    };
    const setMonth = (next: Date) => {
      const resolved = datePickerMonthStart(next);
      internalMonth.value = resolved;
      emit("monthChange", resolved);
      emit("update:month", resolved);
    };
    const selectDate = (date: Date) => {
      if (datePickerIsDisabled(date, props.minDate, props.maxDate)) return;
      const current = shown();
      if (props.selectionMode === "range") {
        // A pick after a complete range (or the first one) starts a new range; the next completes it, in either order.
        const next = datePickerNextRange(current.range?.start ?? null, current.range?.end ?? null, date);
        if (props.showActions) draft.value = { date: current.date, range: next };
        else setAppliedRange(next);
        emit("valueChange", next.end ?? next.start);
        emit("rangeChange", next);
        // With a Time-Picker the times come after the dates, so a pick never closes the popover.
        if (next.end && !props.showActions && !props.timePicker) close();
        return;
      }
      if (props.showActions) draft.value = { date, range: current.range };
      else setAppliedDate(date);
      emit("valueChange", date);
      if (!props.showActions && !props.timePicker) close();
    };
    // Inline, both actions turn disabled once nothing is left to apply or drop: keyboard focus on the one just pressed
    // would fall back to the page, so it moves to the calendar (the selected day, else the first day that can be picked).
    const finishAction = () => {
      if (closable()) { close(); return; }
      const node = root.value;
      if (!node || !datePickerActionsHaveFocus(node)) return;
      requestAnimationFrame(() => datePickerFocusDayAfterAction(node));
    };
    // Submit: the draft becomes the applied value (kept here when uncontrolled; a controlled parent follows `apply`).
    const apply = () => {
      const current = shown();
      const time = shownTime();
      if (props.selectionMode === "range") setAppliedRange(current.range);
      else setAppliedDate(current.date);
      if (props.timePicker) setAppliedTime(time);
      draft.value = null;
      draftTime.value = null;
      emit("apply", props.selectionMode === "range" ? null : current.date, props.selectionMode === "range" ? current.range : null, props.timePicker ? time : undefined);
      finishAction();
    };
    // Cancel: drop the draft, so the calendar shows the applied value again.
    const cancel = () => {
      draft.value = null;
      draftTime.value = null;
      emit("cancel");
      finishAction();
    };
    // One day per month is in the tab order; the arrow keys, Home / End and Page Up / Down move it (APG date grid), across
    // months too.
    const moveDay = (from: Date, event: KeyboardEvent) => {
      const target = datePickerKeyTarget(event, from, props.minDate, props.maxDate);
      if (!target) return;
      event.preventDefault();
      const month = currentMonth();
      const firstMonth = datePickerMonthShowing(month, datePickerMonths(props.calendar, month, props.monthCount).length, target);
      if (firstMonth !== month) setMonth(firstMonth);
      activeDay.value = target;
      const panel = datePickerMonthOffset(firstMonth, target);
      nextTick(() => datePickerFocusTabbableDay(root.value, panel));
    };
    const onKeydown = (event: KeyboardEvent) => {
      // An inner popover (the AM/PM picker) handles its own Escape first.
      if (event.key !== "Escape" || event.defaultPrevented) return;
      // Escape steps back out of Select-Month-Year first, then closes the popover. Either way the key is used up here, so
      // a Dialog or Side Panel around the field stays open. Inline, on the day view, Escape goes on to the page.
      if (view.value === "month-year") switchView("days");
      else if (closable()) close();
      else return;
      event.preventDefault();
      event.stopPropagation();
    };

    return () => {
      if (!props.open) return null;
      const isInline = inline();
      const resolvedDevice = device();
      const current = shown();
      const selected = current.date;
      const rangeStart = current.range?.start ?? null;
      const rangeEnd = current.range?.end ?? null;
      const todayDate = today();
      const eventCounts = datePickerEventCounts(props.events);
      const time = shownTime();
      const timeDirty = Boolean(props.timePicker && props.showActions && draftTime.value && datePickerTimeKey(draftTime.value) !== datePickerTimeKey(appliedTime.current.value));
      const dirty = Boolean(props.showActions && draft.value && !datePickerSameSelection(draft.value, applied(), props.selectionMode)) || timeDirty;
      // A range is applied whole: Submit waits for its end date.
      const complete = props.selectionMode !== "range" || !current.range || current.range.end !== null;
      const hasClose = closable();
      const month = currentMonth();
      const months = datePickerMonths(props.calendar, month, props.monthCount);
      const dual = props.calendar === "dual" || props.calendar === "stacked";
      const stacked = props.calendar === "stacked";
      const weekdays = datePickerWeekdayInitials(locale.value);
      const weekdayNames = datePickerWeekdayNames(locale.value);
      // In a month's grid the weekday row is its column headers, named in full; the stacked calendar's one sticky row is
      // drawn for the eye only.
      const weekdayRow = (header: boolean) => h("div", { class: "zen-date-picker__weekdays", role: header ? "row" : undefined, "aria-hidden": stacked ? "true" : undefined },
        weekdays.map((day, dayIndex) => h("span", { key: `${day}-${dayIndex}`, role: header ? "columnheader" : undefined, "aria-label": header ? weekdayNames[dayIndex] : undefined }, day)));
      const stateFor = (date: Date) => datePickerDayState(date, { selectionMode: props.selectionMode, rangeStart, rangeEnd, selected, today: todayDate, minDate: props.minDate, maxDate: props.maxDate });
      // A month is an APG grid: a row per week, a cell per day (aria-selected on the days the selection covers).
      const dayCell = (date: Date | null, dayIndex: number, tabbableDay: number | null) => {
        if (!date) return h("span", { key: `blank-${dayIndex}`, class: "zen-date-picker__cell", role: "gridcell" }, [h(DatePickerItem, { device: resolvedDevice, state: "blank" })]);
        const state = stateFor(date);
        return h("span", { key: date.toISOString(), class: "zen-date-picker__cell", role: "gridcell", "aria-selected": datePickerDaySelected(state) ? "true" : undefined }, [h(DatePickerItem, {
          device: resolvedDevice, day: date.getDate(), date, state, event: eventCounts.get(datePickerDateKey(date)),
          "aria-current": datePickerDateKey(date) === datePickerDateKey(todayDate) ? "date" : undefined,
          disabled: datePickerIsDisabled(date, props.minDate, props.maxDate),
          tabindex: datePickerDateKey(date) === tabbableDay ? 0 : -1,
          onClick: () => selectDate(date),
          onKeydown: (event: KeyboardEvent) => moveDay(date, event),
        })]);
      };
      const tabCandidates = [activeDay.value, ...(props.selectionMode === "range" ? [rangeStart, rangeEnd] : [selected]), todayDate];
      const tabbableDays = months.map((panelMonth) => datePickerTabbableDay(panelMonth, tabCandidates, props.minDate, props.maxDate));
      const days = () => [
        stacked ? h("div", { class: `zen-date-picker__sticky-weekdays ${typographyStyles["Body/Small/Medium"]}` }, [weekdayRow(false)]) : null,
        h("div", { class: "zen-date-picker__panels" }, months.map((panelMonth, index) => h("div", { class: "zen-date-picker__panel", key: panelMonth.toISOString() }, [
          h(DatePickerHeader, {
            month: panelMonth,
            type: stacked ? "display" : dual ? "static" : "interactive",
            back: !dual || index === 0,
            next: !dual || index === months.length - 1,
            onPrevious: () => setMonth(datePickerAddMonths(month, -1)),
            onNext: () => setMonth(datePickerAddMonths(month, 1)),
            onMonthYearClick: () => switchView("month-year"),
            device: resolvedDevice,
          }),
          h("div", {
            class: `zen-date-picker__calendar ${typographyStyles["Body/Small/Medium"]}`,
            role: "grid",
            "aria-label": datePickerHeaderModel(panelMonth, resolvedDevice === "mobile", locale.value).fullLabel,
            "aria-multiselectable": props.selectionMode === "range" ? "true" : undefined,
          }, [
            stacked ? null : weekdayRow(true),
            h("div", { class: "zen-date-picker__grid", role: "rowgroup" }, datePickerMonthWeeks(panelMonth).map((week, weekIndex) => h("div", { key: weekIndex, class: "zen-date-picker__week", role: "row" }, week.map((date, dayIndex) => dayCell(date, dayIndex, tabbableDays[index]))))),
          ]),
        ]))),
        props.timePicker ? [h(Divider), h(DatePickerTimePicker, { type: dual ? "range" : "single", value: time, onValueChange: changeTime, device: resolvedDevice })] : null,
        // Inline there is nothing to close: the actions are live only while there is a draft to apply or drop.
        props.showActions
          ? h(DatePickerAction, { action: props.action, onCancel: cancel, onApply: apply, cancelDisabled: !dirty && !hasClose, applyDisabled: !complete || (!dirty && !hasClose) })
          : null,
      ];
      return h("div", {
        ...dataAttrs(attrs),
        ref: root,
        class: ["zen-date-picker", attrs.class],
        // A popover is a dialog over the page; an inline calendar is a group within it.
        role: isInline ? "group" : "dialog",
        "aria-label": datePickerAriaLabel(attrs["aria-label"] as string | undefined, attrs["aria-labelledby"] as string | undefined, dual, t.value),
        "aria-labelledby": attrs["aria-labelledby"],
        "data-calendar": props.calendar,
        "data-device": resolvedDevice,
        "data-view": view.value,
        "data-placement": isInline ? "inline" : "popover",
        "data-side": isInline ? undefined : placement.value.side,
        style: isInline ? undefined : placementStyle(placement.value.style),
        onKeydown,
      }, [
        h("div", {
          class: "zen-date-picker__viewport",
          "data-switching": switching.value ? "true" : undefined,
          style: viewHeight.value === undefined ? undefined : { height: `${viewHeight.value + 8}px` },
          onTransitionend: (event: TransitionEvent) => { if (event.target === event.currentTarget && event.propertyName === "height") switching.value = false; },
        }, [
          h("div", {
            ref: viewEl,
            key: view.value,
            class: ["zen-date-picker__view", switched.value ? "is-entering" : undefined],
            onAnimationend: (event: AnimationEvent) => { if (event.target === event.currentTarget) switching.value = false; },
          }, view.value === "month-year"
            ? [h(DatePickerMonthYear, {
              month,
              onCancel: () => switchView("days"),
              onSubmit: (next: Date) => { setMonth(next); switchView("days"); },
            })]
            : days()),
        ]),
      ]);
    };
  },
});
