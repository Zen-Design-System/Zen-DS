import type { ParitySpec } from "../../../parity";

/*
 * The Date Picker playground (PlatformExamples "date-picker"): an inline single calendar on today's month, no value.
 * Every case passes `today` (30 September 2026), so nothing reads the clock: the Today ring and the month a calendar
 * opens on are the same on every run. The month/year wheels, a pick, Submit / Cancel and the popover's placement happen
 * after a click; tests/vue-behaviour/scenarios/date-form.tsx compares them. A DatePickerSheet is a BottomSheet, which
 * renders nothing on the server: its cases prove the server HTML stays empty on both sides.
 */
const noop = () => {};
const today = new Date(2026, 8, 30);
const day = (date: number, month = 8, year = 2026) => new Date(year, month, date);

export default {
  DatePicker: {
    base: { today },
    // The matrix also turns on showActions (Cancel + Submit, both disabled inline without a draft), timePicker, every
    // calendar, selection mode, action and device.
    cases: [
      { value: day(15), $label: "controlled value" },
      { defaultValue: day(3, 9), $label: "uncontrolled value opens on its month" },
      { value: null, $label: "controlled none" },
      { value: day(30), $label: "value on today: single-selected keeps aria-current" },
      { selectionMode: "range", range: { start: day(8), end: day(14) }, $label: "range: start, in-range, end" },
      { selectionMode: "range", range: { start: day(8), end: null }, $label: "range without its end" },
      { selectionMode: "range", defaultRange: { start: day(28), end: day(5, 9) }, calendar: "dual", $label: "dual range over two months" },
      { selectionMode: "range", range: { start: day(20), end: day(20) }, $label: "one-day range" },
      { month: day(1, 11), $label: "controlled month" },
      { month: day(17, 0, 2027), value: day(2, 0, 2027), calendar: "dual" },
      { minDate: day(10), maxDate: day(25), $label: "min and max dates disable the days outside" },
      { events: [day(1), day(2), { date: day(2), count: 2 }, { date: day(12), count: 6 }, { date: day(20), count: 0 }], $label: "events: dots by count" },
      { calendar: "stacked", monthCount: 3, $label: "stacked, three months" },
      { calendar: "stacked", monthCount: 0, $label: "stacked, at least one month" },
      { calendar: "stacked", device: "mobile", selectionMode: "range", range: { start: day(29), end: day(2, 9) } },
      { device: "mobile", value: day(15), events: [day(15)] },
      { calendar: "dual", device: "mobile" },
      { timePicker: true, time: { from: "09:30", to: "17:00" }, $label: "time picker with times" },
      { timePicker: true, time: { from: "00:05", to: "12:45", fromAllDay: true }, $label: "time picker all day (read-only times)" },
      { timePicker: true, defaultTime: { from: "21:15", to: null }, $label: "uncontrolled time" },
      { timePicker: true, calendar: "dual", selectionMode: "range", time: { from: "08:00", to: "18:30", toAllDay: true }, $label: "range times side by side" },
      { timePicker: true, device: "mobile", time: { from: "13:00", to: null } },
      { showActions: true, action: "single", value: day(4) },
      { showActions: true, timePicker: true, calendar: "dual", selectionMode: "range" },
      { onClose: noop, $label: "popover (onClose): a dialog" },
      { onOpenChange: noop, showActions: true, value: day(12), $label: "popover with actions: both enabled" },
      { onClose: noop, open: false, $label: "closed popover renders nothing" },
      { anchorRef: { current: null }, $label: "anchorRef alone makes it a popover" },
      { onClose: noop, device: "mobile", $label: "a mobile popover" },
      { "aria-label": "Start date" },
      { "aria-labelledby": "start-heading", "aria-label": "Ignored" },
      { calendar: "dual", "aria-label": undefined, $label: "dual: Choose dates" },
      { class: "trip", "data-testid": "picker", id: "dropped", title: "dropped", $label: "only data-* reach the root" },
    ],
  },
  DatePickerItem: {
    base: { day: 15, date: day(15) },
    cases: [
      { date: undefined, $label: "no date: the locale's Day N" },
      { day: "", $label: "empty day: blank" },
      { day: 7, state: "blank", $label: "blank state" },
      { event: true },
      { event: 3, state: "single-selected" },
      { event: 7.6, $label: "more than four events show four dots" },
      { event: 0 },
      { event: -2 },
      { state: "today", "aria-current": "page", $label: "aria-current wins" },
      { state: "default", "aria-current": "date" },
      { tabIndex: -1, disabled: true },
      { state: "blank", tabIndex: 0, $label: "blank keeps tabindex -1" },
      { size: "small", device: "mobile", $label: "mobile drops the size" },
      { class: "busy", id: "day-15", title: "Payday", "data-testid": "day", onClick: noop, $label: "attributes reach the button" },
    ],
  },
  DatePickerHeader: {
    base: { month: day(1) },
    cases: [
      { month: day(31, 11, 2027) },
      { device: "mobile", back: false },
      { device: "mobile", next: false, type: "static" },
      { back: false, next: false, type: "static" },
      { type: "display", device: "mobile" },
      { onPrevious: noop, onNext: noop, onMonthYearClick: noop },
      { "data-testid": "header", class: "dropped", id: "dropped", $label: "only data-* reach the root" },
    ],
  },
  DatePickerAction: {
    cases: [
      { cancelLabel: "Discard", applyLabel: "Apply dates" },
      { applyLabel: { $: "strong", children: "Book" }, cancelLabel: { $: "em", children: "Back" }, $label: "node labels" },
      { cancelLabel: "", applyLabel: 0, $label: "empty labels stay empty" },
      { action: "single", applyDisabled: true },
      { onCancel: noop, onApply: noop, cancelDisabled: true },
      { "data-testid": "actions", class: "dropped", $label: "only data-* reach the root" },
    ],
  },
  DatePickerMonthYear: {
    base: { month: day(1) },
    cases: [
      { month: day(1, 0, 2027), $label: "January: the month wheel wraps to December" },
      { month: day(15, 11, 1999) },
      { onSubmit: noop, onCancel: noop },
      { "data-testid": "month-year", class: "dropped", $label: "only data-* reach the wheels" },
    ],
  },
  DatePickerTimePicker: {
    base: { value: { from: "09:30", to: "17:00" }, onValueChange: noop },
    cases: [
      { value: { from: null, to: null }, $label: "empty times" },
      { value: { from: "00:00", to: "12:00" }, $label: "midnight and noon" },
      { value: { from: "23:59", to: "bad" }, $label: "a time that is not HH:mm shows empty" },
      { value: { from: "09:30", to: "17:00", fromAllDay: true }, $label: "all day: read-only times" },
      { type: "range", value: { from: "08:00", to: "18:00", toAllDay: true } },
      { type: "range", device: "mobile", value: { from: null, to: "06:15", fromAllDay: true } },
      { "data-testid": "time", class: "dropped", $label: "only data-* reach the root" },
    ],
  },
  DatePickerSheet: {
    base: { open: true, today },
    cases: [
      { open: false },
      { selectionMode: "range", summary: "Add dates for prices", header: "selection" },
      { header: "selection", value: day(12), onEdit: noop, title: "Start date" },
    ],
    // The open sheet (its header, footer and the mobile calendar) is compared in the browser.
    skip: ["header", "selectionMode"],
  },
} satisfies ParitySpec;
