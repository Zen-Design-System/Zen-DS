import type { ParitySpec } from "../../../parity";

/*
 * The Schedule playground (src/platform/PlatformCalendarPlayground.tsx, SchedulePlayground): the four views on the same
 * demo day, 30 September 2026, with `now` 13:15. Every case passes `now` or `today` (or dates the clock cannot reach),
 * so nothing reads the clock. The device a view draws without `device` is read after mount, so a server render is
 * desktop on both sides; the matrix turns `device="mobile"` on. The Resource-Grid's column width and the Day-Planner's
 * hour height are measured after mount: the server render is the unmeasured first paint (115px columns, 64px hours).
 * The Slot-Picker's radio group `name` made by useId carries a prefix (`zen-slots-_R_0_` / `zen-slots-v-0`), which the
 * canonical HTML does not treat as a generated id (only a whole `name` is), so the cases pass a `name`. Picking a slot with the keys, a bar's press, an itinerary stop's
 * click and the planner's week strip are compared in the browser (tests/vue-behaviour/scenarios/schedule.tsx).
 */
const noop = () => {};
const now = "2026-09-30T13:15";
const people = [{ alt: "Maya Chen" }, { alt: "Linh Tran" }, { alt: "Alex Duong" }, { alt: "Sam Park" }];

const resources = [
  { id: "alex", name: "Alex Duong", meta: "Design Lead" },
  { id: "maya", name: "Maya Chen", meta: "Product lead", avatarSrc: "https://example.com/maya.png" },
  { id: "linh", name: "Linh Tran", meta: "Engineer" },
  { id: "lotus", name: "Room 2 · Lotus", shortName: "Lotus", meta: "8 seats", kind: "room" },
];
const bookings = [
  { id: "q4", resourceId: "alex", title: "Q4 planning", start: "2026-09-30T10:30", end: "2026-09-30T12:00", color: "blue" },
  { id: "1-1", resourceId: "alex", title: "1:1 Maya", start: "2026-09-30T14:00", end: "2026-09-30T15:00", color: "teal" },
  { id: "hiring", resourceId: "maya", title: "Hiring panel", start: "2026-09-30T15:00", end: "2026-09-30T17:00", color: "pink" },
  { id: "leave", resourceId: "linh", title: "Annual leave", start: "2026-09-30T09:00", end: "2026-09-30T12:00", color: "orange", time: "Morning" },
  { id: "critique", resourceId: "lotus", title: "Design critique", start: "2026-09-30T16:00", end: "2026-09-30T17:00", color: "violet" },
];
/** Bars past the range's edges, one too short for its time, one wholly outside, one on a resource that is not listed. */
const edgeBookings = [
  { id: "night", resourceId: "lotus", title: "Night shift", start: "2026-09-30T06:00", end: "2026-09-30T10:00" },
  { id: "late", resourceId: "alex", title: "Late call", start: "2026-09-30T16:30", end: "2026-09-30T19:00", color: "green" },
  { id: "short", resourceId: "maya", title: "Check-in", start: "2026-09-30T11:00", end: "2026-09-30T11:15" },
  { id: "before", resourceId: "linh", title: "Breakfast", start: new Date(2026, 8, 30, 7), end: new Date(2026, 8, 30, 8, 30) },
  { id: "after", resourceId: "linh", title: "Dinner", start: "2026-09-30T19:00", end: "2026-09-30T20:00" },
  { id: "ghost", resourceId: "nobody", title: "Nobody's", start: "2026-09-30T10:00", end: "2026-09-30T11:00" },
];
/** The playground's Days-scale bookings (a few days each). */
const dayBookings = [
  { id: "q4", resourceId: "alex", title: "Q4 planning", start: "2026-09-28", end: "2026-10-01", color: "blue" },
  { id: "1-1", resourceId: "alex", title: "1:1 Maya", start: "2026-09-29", end: "2026-10-02", color: "teal" },
  { id: "hiring", resourceId: "maya", title: "Hiring panel", start: "2026-09-30", end: "2026-10-01", color: "pink" },
  { id: "leave", resourceId: "linh", title: "Annual leave", start: "2026-09-28", end: "2026-10-02", color: "orange", time: "Mon – Thu" },
  { id: "critique", resourceId: "lotus", title: "Design critique", start: "2026-10-01T16:00", end: "2026-10-01T17:00", color: "violet" },
  { id: "weekend", resourceId: "lotus", title: "Offsite", start: "2026-10-03", end: "2026-10-06", color: "green" },
];

const stops = [
  { id: "keynote", title: "Opening keynote", start: "2026-09-30T09:00", end: "2026-09-30T09:45", meta: "Hall A · Alex Duong" },
  { id: "lunch", title: "Lunch", start: "2026-09-30T12:00", end: "2026-09-30T13:00", meta: "Garden" },
  { id: "workshop", title: "Workshop: prototyping in Zen Studio", start: "2026-09-30T13:00", end: "2026-09-30T14:30", meta: "Room 2 · Linh Tran" },
  { id: "closing", title: "Closing talk", start: new Date(2026, 8, 30, 15), end: new Date(2026, 8, 30, 15, 45), meta: "Hall A" },
];

const slots = ["2026-09-30", "2026-10-01", "2026-10-02", "2026-10-05", "2026-10-06"]
  .flatMap((day) => ["09:00", "10:00", "11:00", "14:00", "15:00"].map((hour) => `${day}T${hour}`))
  .map((id, index) => ({ id, start: id, disabled: index % 4 === 1 }));
/** Morning, afternoon and evening on one day, out of order, plus six days (the picker offers five). */
const spreadSlots = [
  { id: "late", start: "2026-09-30T18:30" },
  { id: "noon", start: "2026-09-30T12:00" },
  { id: "early", start: "2026-09-30T08:00", disabled: true },
  { id: "five", start: "2026-09-30T17:00" },
  { id: "thu", start: new Date(2026, 9, 1, 9) },
  { id: "fri", start: "2026-10-02T09:00" },
  { id: "sat", start: "2026-10-03T09:00" },
  { id: "sun", start: "2026-10-04T09:00" },
  { id: "mon", start: "2026-10-05T09:00" },
];

const cards = [
  { id: "wire", title: "Wireframing and brainstorming", start: "2026-09-30T09:00", end: "2026-09-30T10:00", color: "violet", status: "Done" },
  { id: "explore", title: "Exploration phase", start: "2026-09-30T13:00", end: "2026-09-30T16:00", status: "In progress", note: "Review the new high-fidelity screens before the client call.", attendees: people },
  { id: "style", title: "Style finalisation", start: "2026-09-30T16:30", end: "2026-09-30T17:30", color: "teal", status: "Upcoming" },
  { id: "gym", title: "Gym", start: new Date(2026, 8, 30, 7), end: new Date(2026, 8, 30, 8), color: "neutral" },
  { id: "thu", title: "Client call", start: "2026-10-01T10:00", end: "2026-10-01T11:00", color: "blue", attendees: people.slice(0, 2) },
];

export default {
  ScheduleResourceGrid: {
    base: { resources, bookings, date: "2026-09-30", now },
    cases: [
      { scale: "days", bookings: dayBookings, $label: "days: the playground's week" },
      { scale: "days", bookings: dayBookings, device: "mobile", $label: "days on a phone" },
      { scale: "days", bookings: dayBookings, today: "2026-10-02", $label: "days: today another day" },
      { scale: "days", bookings: dayBookings, date: "2026-10-12", $label: "days: a week without today" },
      { bookings: edgeBookings, $label: "bars past the edges, a short bar, bars outside, an unknown row" },
      { bookings: edgeBookings, device: "mobile", $label: "edges on a phone" },
      { onBookingClick: noop, $label: "bars are buttons" },
      { onBookingClick: noop, selectedBookingId: "q4", $label: "the open booking is selected and expanded" },
      { selectedBookingId: "hiring", $label: "selected without onBookingClick" },
      { startHour: 8, endHour: 18 },
      { startHour: 12, endHour: 12, $label: "at least one column" },
      { now: "2026-09-30T07:00", $label: "now before the range: no line" },
      { now: "2026-09-30T17:00", $label: "now at the range's end: the line" },
      { now: "2026-09-30T17:30", $label: "now after the range: no line" },
      { date: undefined, $label: "no date: now's day" },
      { now: undefined, today: "2026-09-30", $label: "no now: the clock (no line)" },
      { resourcesLabel: "People" },
      { resourcesLabel: { $: "strong", children: "Crew" }, $label: "node resources label" },
      { device: "mobile", resourcesLabel: "Crew" },
      { "aria-label": "Team today" },
      { bookings: [], $label: "no bookings" },
      { resources: [], $label: "no rows" },
      { class: "grid", style: { maxHeight: "320px" }, id: "grid", "data-testid": "grid", $label: "attributes reach the root" },
    ],
  },
  ScheduleItinerary: {
    base: { title: "Wed, Sep 30 · Design Day", stops, now },
    cases: [
      { title: undefined, $label: "no title: no kicker, no labelledby" },
      { title: "", $label: "empty title" },
      { title: { $: "strong", children: "Design Day" }, $label: "node title" },
      { now: "2026-09-30T08:00", $label: "all upcoming" },
      { now: "2026-09-30T18:00", $label: "all past" },
      { now: "2026-09-30T12:00", $label: "a stop starting now is Now" },
      { now: new Date(2026, 8, 30, 9, 45), $label: "a stop ending now is Past" },
      { now: undefined, $label: "no now: the clock (all past)" },
      { stops: [], $label: "no stops" },
      { stops: stops.slice(0, 1), $label: "one stop: no connector" },
      { stops: [{ id: "x", title: "Hackathon", start: "2026-09-29T20:00", end: "2026-09-30T14:00" }], $label: "an overnight stop" },
      { class: "plan", id: "plan", "data-testid": "plan", "aria-label": "Programme", $label: "attributes reach the root" },
    ],
  },
  ScheduleSlotPicker: {
    base: { slots, today: "2026-09-30", name: "review" },
    cases: [
      { "aria-label": "Review times" },
      { name: undefined, $label: "the radios' own name, made from a generated id" },
      { value: "2026-09-30T11:00", $label: "controlled value" },
      { value: null, $label: "controlled none" },
      { value: "missing", $label: "a value that is not a slot" },
      { defaultValue: "2026-10-01T14:00", $label: "uncontrolled value" },
      { defaultValue: "2026-10-01T14:00", device: "mobile", $label: "mobile: the chosen slot's day" },
      { device: "mobile", value: "2026-10-02T15:00", "aria-label": "Review times" },
      { device: "mobile", day: "2026-10-05", $label: "mobile: a controlled day" },
      { device: "mobile", day: "2026-10-03", $label: "mobile: a day without slots" },
      { device: "mobile", slots: spreadSlots, day: "2026-09-30", $label: "mobile: morning, afternoon and evening" },
      { device: "mobile", slots: [], $label: "mobile: no slots, today" },
      { slots: spreadSlots, $label: "desktop: sorted, at most five days" },
      { slots: spreadSlots, today: "2026-10-01", $label: "today another day" },
      { days: ["2026-09-30", new Date(2026, 9, 1), "2026-10-07"], $label: "days given, one without slots" },
      { days: [], $label: "no days" },
      { slots: [], $label: "desktop: no slots" },
      { today: undefined, $label: "no today: the clock" },
      { onValueChange: noop, onDayChange: noop },
      { class: "picker", id: "picker", "data-testid": "picker", $label: "attributes reach the root" },
      { device: "mobile", class: "picker", "data-testid": "picker", $label: "attributes reach the mobile root" },
    ],
  },
  ScheduleDayPlanner: {
    base: { events: cards, defaultValue: "2026-09-30", now },
    cases: [
      { value: "2026-09-30", $label: "controlled value" },
      { value: "2026-10-01", $label: "controlled: a day with one card" },
      { value: "2026-10-02", $label: "controlled: a day without cards" },
      { value: null, $label: "controlled none: today" },
      { defaultValue: undefined, today: "2026-09-30", $label: "no default: today" },
      { defaultValue: null, $label: "default none: today" },
      { defaultValue: new Date(2026, 9, 1), $label: "default as a Date" },
      { title: "Sprint 12", $label: "string title" },
      { title: { $: "strong", children: "Q4" }, $label: "node title" },
      { titleLevel: 3 },
      { titleLevel: 4 },
      { onMonthClick: noop, $label: "the month button" },
      { onCardMenu: noop, $label: "cards have a menu" },
      { onValueChange: noop },
      { startHour: 7, endHour: 20, $label: "a longer rail" },
      { startHour: 10, endHour: 9, $label: "at least one hour" },
      { now: "2026-10-01T10:00", $label: "now another day: no Now hour" },
      { today: "2026-10-01", $label: "today another day" },
      { now: "2026-09-30T20:00", $label: "now after the rail" },
      { now: undefined, today: "2026-09-30", $label: "no now: the clock" },
      { events: [], $label: "no cards" },
      { device: "mobile", onMonthClick: noop, onCardMenu: noop },
      { class: "planner", style: { width: "420px" }, id: "planner", "data-testid": "planner", $label: "attributes reach the root" },
    ],
  },
  ScheduleResource: {
    base: { name: "Alex Duong", meta: "Design Lead" },
    cases: [
      { avatarSrc: "https://example.com/alex.png", $label: "a photo" },
      { avatarTheme: "teal" },
      { type: "room", name: "Room 2 · Lotus", meta: "8 seats", $label: "a room" },
      { type: "room", icon: "icon-calendar-line", $label: "a room with its icon" },
      { device: "mobile", name: "Alex", $label: "mobile: the short name, no meta" },
      { device: "mobile", type: "room", name: "Lotus", "aria-label": "Room 2 · Lotus" },
      { meta: undefined },
      { meta: "" },
      { name: { $: "strong", children: "Alex" }, meta: { $: "em", children: "Lead" }, $label: "node name and meta (no avatar name)" },
      { name: { $: "strong", children: "Alex" }, device: "mobile", $label: "node name on mobile" },
      { class: "row", style: { width: "200px" }, id: "res", "data-testid": "res", "data-device": "x", $label: "attributes reach the root; its own data-* win" },
    ],
  },
  ScheduleSlot: {
    base: { time: "10:30" },
    cases: [
      { checked: false },
      { checked: true, size: "sm" },
      { disabled: true, checked: false, $label: "disabled" },
      { name: "slots", value: "2026-09-30T10:30", "aria-label": "Wednesday, September 30, 2026, 10:30", id: "slot", $label: "attributes reach the radio" },
      { class: "slot", style: { width: "80px" }, "data-mobile": true, $label: "class and style on the label, data-* on the radio" },
      { onChange: noop, checked: true },
      { time: { $: "strong", children: "10:30" }, $label: "node time" },
    ],
  },
  ScheduleItineraryItem: {
    base: { start: "13:00", duration: "90 min", title: "Workshop: prototyping", meta: "Room 2 · Linh Tran" },
    cases: [
      { status: "now", connector: false },
      { duration: undefined, meta: undefined, $label: "start and title only" },
      { duration: "", meta: "" },
      { start: { $: "b", children: "13" }, duration: { $: "i", children: "1h" }, title: { $: "strong", children: "Workshop" }, meta: { $: "em", children: "Room 2" }, $label: "node parts" },
      { class: "stop", id: "stop", "data-testid": "stop", "data-status": "x", $label: "attributes reach the root; its own data-* win" },
    ],
  },
  ScheduleHourLabel: {
    base: { hour: "13:00" },
    cases: [
      { hour: { $: "strong", children: "13" }, $label: "node hour" },
      { hour: 13, now: true },
      { class: "hour", id: "hour", "data-testid": "hour", $label: "attributes reach the root" },
    ],
  },
  ScheduleEventCard: {
    base: { title: "Exploration phase", status: "In progress", time: "13:00 – 16:00" },
    cases: [
      { color: "violet" },
      { color: "neutral" },
      { color: "orange" },
      { attendees: people, $label: "attendees: three and +1" },
      { attendees: people.slice(0, 2), time: undefined, $label: "attendees without a time" },
      { attendees: [], time: undefined, $label: "no meta row" },
      { attendees: [], $label: "no attendees: a spacer before the time" },
      { note: "Review the new high-fidelity screens before the client call." },
      { note: { $: "p", children: "A note" }, $label: "node note" },
      { onMenuClick: noop, $label: "the menu: Actions for its title" },
      { onMenuClick: noop, menuLabel: "More for Exploration", $label: "menuLabel" },
      { onMenuClick: noop, title: { $: "strong", children: "Exploration" }, $label: "node title with a menu" },
      { status: undefined, time: "" },
      { status: { $: "em", children: "Done" }, time: { $: "b", children: "13:00" }, $label: "node status and time" },
      { class: "card", id: "card", "data-testid": "card", "data-color": "x", $label: "attributes reach the root; its own data-* win" },
    ],
  },
} satisfies ParitySpec;
