import type { ParitySpec } from "../../../parity";

/*
 * The Calendar playground (src/platform/PlatformCalendarPlayground.tsx): a Toolbar over the Month (Week / Day: the
 * Time-Grid; Agenda), all on 30 September 2026 with the playground's events. Every case passes `today` (and the
 * Time-Grid `now`), so nothing reads the clock. The device a view draws without `device` is read after mount (the
 * nearest data-breakpoint), so a server render is desktop on both sides; the matrix turns `device="mobile"` on.
 * Picking a day with the keys, the Toolbar's month steps and an event's click are compared in the browser
 * (tests/vue-behaviour/scenarios/calendar.tsx).
 */
const noop = () => {};
const today = new Date(2026, 8, 30);
const at = (day: number, hour: number, minute = 0, month = 8) => new Date(2026, month, day, hour, minute);
const people = [{ alt: "Maya Chen" }, { alt: "Linh Tran" }, { alt: "Alex Duong" }, { alt: "Sam Park" }];
const events = [
  { id: "standup", title: "Daily standup", start: at(30, 9), end: at(30, 9, 30), meta: "Zoom" },
  { id: "q4", title: "Q4 planning", start: at(30, 10, 30), end: at(30, 12), color: "blue", meta: "Room 2 · Lotus", attendees: people },
  { id: "sync", title: "Vendor sync", start: "2026-09-30T11:00", end: "2026-09-30T11:30", color: "violet" },
  { id: "lunch", title: "Lunch · Linh Tran", start: at(30, 12), end: at(30, 13), color: "green" },
  { id: "maya", title: "1:1 Maya Chen", start: at(30, 14), end: at(30, 14, 45), color: "teal", meta: "Google Meet", attendees: people.slice(0, 2) },
  { id: "kickoff", title: "Q4 kickoff", start: "2026-10-01", allDay: true, meta: "Whole studio" },
  { id: "offsite", title: "Studio offsite", start: "2026-09-28", end: "2026-10-02", allDay: true, color: "orange" },
  { id: "late", title: "Release night", start: "2026-09-29T22:00", end: "2026-09-30T02:00", color: "pink" },
  { id: "review", title: "Design review", start: at(29, 11), end: at(29, 12), color: "violet" },
  { id: "planning", title: "Weekly planning", start: at(28, 9) },
  { id: "payroll", title: "Payroll run", start: at(21, 9), end: at(21, 9, 30), color: "orange" },
];
const block = { $: "CalendarEvent", title: "Standup", time: "09:00" };

export default {
  CalendarMonth: {
    base: { today, month: today, events },
    cases: [
      { value: today, $label: "controlled value on today" },
      { value: "2026-09-15", $label: "controlled value as an ISO day" },
      { value: null, $label: "controlled none" },
      { defaultValue: at(16, 0), $label: "uncontrolled value" },
      { month: undefined, defaultValue: "2026-11-04", $label: "no month: the selected day's month (six weeks)" },
      { month: undefined, $label: "no month: today's" },
      { month: "2026-10-05", value: today, $label: "selected day outside the month: the 1st takes the tab stop" },
      { onEventClick: noop, selectedEventId: "q4", $label: "chips are buttons; the open one is selected" },
      { onEventClick: noop, selectedEventId: "offsite", value: at(28, 0) },
      { onMoreClick: noop, $label: "+N more is a button" },
      { onValueChange: noop },
      { events: [], $label: "no events" },
      { "aria-label": "Team calendar" },
      { device: "mobile", value: "2026-09-15" },
      { device: "mobile", month: "2026-11-01", defaultValue: "2026-11-30" },
      { device: "mobile", events: [], "aria-label": "Pick a day" },
      { class: "team", id: "calendar", "data-testid": "month", $label: "attributes reach the root" },
    ],
  },
  CalendarToolbar: {
    base: { date: today, today, view: "month", onViewChange: noop, onToday: noop, onPrevious: noop, onNext: noop },
    cases: [
      { title: "Q4 2026", $label: "string title" },
      { title: { $: "strong", children: "Q4" }, $label: "node title" },
      { date: undefined, $label: "no date: no title" },
      { date: "2026-10-15", $label: "a period without today: Today is enabled" },
      { date: "2026-10-15", view: "week" },
      { date: "2026-09-29", view: "3-day" },
      { date: "2026-10-01", view: "day" },
      { device: "mobile", view: "week", $label: "mobile week: the 3-day period" },
      { device: "mobile", view: "day", date: "2026-10-03" },
      { device: "mobile", view: "agenda" },
      { titleLevel: 3 },
      { titleLevel: 4, view: "agenda" },
      { views: [], $label: "no views: no switch" },
      { views: ["month", "agenda"], view: "agenda" },
      { views: ["month", "week", "day", "3-day", "agenda"], view: "3-day", device: "mobile" },
      { onToday: undefined, $label: "no onToday: no Today button" },
      { onPrevious: undefined, onNext: undefined, $label: "no handlers: disabled arrows" },
      { onViewChange: undefined },
      { today: undefined, date: "2030-01-15", $label: "no today: the clock (another year)" },
      { class: "bar", "data-testid": "toolbar", id: "toolbar", $label: "attributes reach the root" },
    ],
  },
  CalendarTimeGrid: {
    base: { today, now: at(30, 13, 15), date: today, events },
    cases: [
      { onEventClick: noop, selectedEventId: "q4", $label: "blocks are buttons; the open one is selected" },
      { onEventClick: noop, selectedEventId: "offsite", $label: "all-day chips are buttons" },
      { startHour: 0, endHour: 24, $label: "the whole day: the late event's two parts" },
      { startHour: 9.5, endHour: 17.2, $label: "hours round outwards" },
      { startHour: 30, endHour: -4, $label: "hours clamp" },
      { now: at(30, 7), $label: "now before the first hour: no line" },
      { now: "2026-09-30T18:00", $label: "now at the last hour: no line" },
      { date: "2026-10-12", $label: "a week without today: no line" },
      { today: "2026-10-01", $label: "today another day: the line in its column" },
      { now: undefined, today, date: "2030-01-15", $label: "no now: the clock (another week)" },
      { view: "day", date: "2026-09-29" },
      { view: "3-day", events: [] },
      { device: "mobile", view: "week", $label: "mobile week: three days" },
      { device: "mobile", view: "day" },
      { onSlotPress: noop },
      { "aria-label": "Team week" },
      { class: "grid", style: { maxHeight: "480px" }, "data-testid": "grid", $label: "class and style merge with the columns" },
    ],
  },
  CalendarAgenda: {
    base: { today, from: today, events },
    cases: [
      { from: "2026-09-28", days: 7, $label: "a week: all-day runs and the late event's two days" },
      { from: "2026-09-28", days: 7, device: "mobile", $label: "mobile: Today and Tomorrow kickers" },
      { onEventClick: noop },
      { days: 0, $label: "at least one day" },
      { from: undefined, $label: "no from: today" },
      { events: [], $label: "empty: the Empty-State" },
      { events: [], empty: "Nothing planned", $label: "empty: string" },
      { events: [], empty: { $: "p", children: "Nothing planned" }, $label: "empty: node" },
      { from: "2026-10-05", device: "mobile", $label: "mobile with no events" },
      { class: "agenda", "data-testid": "agenda", id: "agenda", $label: "attributes reach the root" },
    ],
  },
  CalendarWeekStrip: {
    base: { today, events },
    cases: [
      { value: "2026-10-01", $label: "controlled value" },
      { value: null, $label: "controlled none" },
      { defaultValue: "2026-09-29", $label: "uncontrolled value" },
      { defaultValue: null, $label: "uncontrolled none" },
      { week: "2026-10-07", $label: "another week" },
      { variant: "tile", value: today },
      { variant: "tile", device: "mobile", value: "2026-10-02" },
      { device: "mobile", value: "2026-09-28" },
      { onValueChange: noop },
      { events: [] },
      { "aria-label": "Pick a day" },
      { class: "strip", "data-testid": "strip", id: "strip", $label: "attributes reach the root" },
    ],
  },
  CalendarEvent: {
    base: { title: "Daily standup", time: "09:00" },
    cases: [
      { onClick: noop, $label: "a button with onClick" },
      { onClick: noop, selected: true, "aria-expanded": true, $label: "selected button" },
      { kind: "all-day", $label: "all-day hides the time" },
      { kind: "all-day", selected: true, color: "orange" },
      { time: undefined },
      { time: "" },
      { title: { $: "strong", children: "Standup" }, time: { $: "em", children: "9am" }, $label: "node title and time" },
      { class: "chip", id: "event", "data-testid": "event", $label: "attributes reach the root" },
      { class: "chip", onClick: noop, "aria-label": "Daily standup, 09:00", $label: "attributes reach the button" },
    ],
  },
  CalendarEventBlock: {
    base: { title: "Q4 planning", time: "10:30 – 12:00" },
    cases: [
      { onClick: noop },
      { onClick: noop, selected: true, color: "blue" },
      { titleLines: 1 },
      { titleLines: 2 },
      { time: undefined },
      { showTime: false, titleLines: 1 },
      { title: { $: "strong", children: "Q4" }, time: { $: "em", children: "soon" }, $label: "node title and time" },
      { class: "block", style: { top: "4px" }, "data-testid": "block", $label: "attributes reach the root" },
    ],
  },
  CalendarDate: {
    base: { day: 30 },
    cases: [
      { day: "1" },
      { day: { $: "strong", children: "1" }, $label: "node day" },
      { size: "large", state: "today" },
      { size: "medium", state: "muted" },
      { class: "date", id: "date", "aria-hidden": "true", $label: "attributes reach the root" },
    ],
  },
  CalendarNowLine: {
    cases: [
      { class: "now", style: { top: "12px" }, "data-testid": "now", $label: "attributes reach the root" },
    ],
  },
  CalendarDayCell: {
    base: { day: 30, label: "Wednesday, September 30, 2026" },
    cases: [
      { onSelect: noop, $label: "onSelect: the date is a button" },
      { onSelect: noop, state: "selected", today: true, $label: "selected today" },
      { onSelect: noop, state: "today" },
      { onSelect: noop, focusable: false, dateProps: { "data-calendar-day": 3, id: "day-30" }, $label: "dateProps reach the button" },
      { onSelect: noop, label: undefined },
      { label: undefined, $label: "no label: no hidden name" },
      { more: 2, $label: "+2 more as text" },
      { more: 2, onMoreClick: noop, $label: "+2 more as a button" },
      { more: -1 },
      { children: [block, { $: "CalendarEvent", title: "Offsite", kind: "all-day", color: "orange" }], more: 1, $label: "events in the slot" },
      { state: "outside", more: 3, children: [block], $label: "outside: no events, no more" },
      { day: { $: "strong", children: "30" }, $label: "node day" },
      { role: "gridcell", class: "cell", id: "cell", "data-testid": "cell", $label: "attributes reach the root" },
    ],
  },
  CalendarAgendaItem: {
    base: { start: "09:00", end: "09:30", title: "Daily standup", meta: "Zoom" },
    cases: [
      { onClick: noop, $label: "a button with onClick" },
      { start: "All day", end: undefined, $label: "all day: no end" },
      { meta: undefined },
      { meta: "" },
      { attendees: people, $label: "attendees: three and +1" },
      { attendees: people, device: "mobile", $label: "no attendees on mobile" },
      { attendees: [] },
      { title: { $: "strong", children: "Standup" }, meta: { $: "em", children: "Zoom" }, start: { $: "b", children: "9" }, end: { $: "i", children: "10" }, $label: "node parts" },
      { onClick: noop, color: "teal", class: "row", "aria-label": "Daily standup", $label: "attributes reach the button" },
      { class: "row", id: "row", "data-testid": "row", $label: "attributes reach the root" },
    ],
  },
  CalendarDayTile: {
    base: { weekday: "Wed", day: 30, label: "Wednesday, September 30, 2026" },
    cases: [
      { selected: true, today: true },
      { label: undefined },
      { weekday: { $: "strong", children: "W" }, day: { $: "em", children: "30" }, $label: "node parts" },
      { onClick: noop, "data-calendar-day": 2, class: "tile", id: "tile", $label: "attributes reach the button" },
      { disabled: true },
    ],
  },
} satisfies ParitySpec;
