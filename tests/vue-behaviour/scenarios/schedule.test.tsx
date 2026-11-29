/**
 * Wave 4, group 6: the Schedule views (tests/vue-behaviour/harness.ts). Every view gets fixed dates (the demo day,
 * Wednesday 30 September 2026, `now` 13:15) and draws `device="desktop"` (or "mobile") as given, so nothing depends on
 * the clock or the breakpoint. The Slot-Picker passes its radio group's `name`: a generated one carries a prefix the
 * canonical HTML does not treat as an id (`zen-slots-…`).
 *
 * - Slot-Picker (desktop): a click picks a time, the arrow keys move between the radios across the days and skip the
 *   taken ones (each move picks), Space keeps the checked one.
 * - Slot-Picker (mobile, the app keeps the time and the day): the week strip takes a click, the arrows and Enter (the day's
 *   Morning / Afternoon groups change), then a time takes a click and the arrows skip a taken one.
 * - Resource-Grid: a bar's press opens its booking (the parent marks it selected and expanded), Tab reaches the next
 *   bar and Enter / Space open it.
 * - Itinerary-Item: a stop's click makes it the current one (the parent sets Past / Now / Upcoming), and an Itinerary
 *   moves its Now with the parent's `now`.
 * - Day-Planner: the week strip's tiles pick the day with a click, the arrows and Enter (the cards change), a card's ⋮
 *   reports its card, the month button its click. The ⋮ and the month button are icon buttons with hover tooltips whose
 *   warm window the core shares between the libraries: the scenario first waits the window out, and reaches them with
 *   clicks only (no tooltip opens).
 */
import { h } from "vue";
import * as R from "../../../src/index";
import * as V from "../../../platforms/vue/src/index";
import { reactState, vueState, type Scenario } from "../harness";
import { describeBehaviour } from "../suite";

const now = "2026-09-30T13:15";
/** Longer than the tooltip warm window (600 ms). */
const COLD = 700;
/** A day button of the week strip by its index (Monday 28 September is 0). */
const day = (index: number) => `[data-calendar-day="${index}"]`;

/** The playground's slots: five days, five times each, every fourth one taken. */
const slots: R.ScheduleSlotData[] = ["2026-09-30", "2026-10-01", "2026-10-02", "2026-10-05", "2026-10-06"]
  .flatMap((date) => ["09:00", "10:00", "11:00", "14:00", "15:00"].map((hour) => `${date}T${hour}`))
  .map((id, index) => ({ id, start: id, disabled: index % 4 === 1 }));

const resources: R.ScheduleResourceData[] = [
  { id: "alex", name: "Alex Duong", meta: "Design Lead" },
  { id: "maya", name: "Maya Chen", meta: "Product lead" },
  { id: "lotus", name: "Room 2 · Lotus", shortName: "Lotus", meta: "8 seats", kind: "room" },
];
const bookings: R.ScheduleBookingData[] = [
  { id: "q4", resourceId: "alex", title: "Q4 planning", start: "2026-09-30T10:30", end: "2026-09-30T12:00", color: "blue" },
  { id: "1-1", resourceId: "alex", title: "1:1 Maya", start: "2026-09-30T14:00", end: "2026-09-30T15:00", color: "teal" },
  { id: "hiring", resourceId: "maya", title: "Hiring panel", start: "2026-09-30T15:00", end: "2026-09-30T17:00", color: "pink" },
  { id: "critique", resourceId: "lotus", title: "Design critique", start: "2026-09-30T16:00", end: "2026-09-30T17:00", color: "violet" },
];

const stops: R.ScheduleStopData[] = [
  { id: "keynote", title: "Opening keynote", start: "2026-09-30T09:00", end: "2026-09-30T09:45", meta: "Hall A · Alex Duong" },
  { id: "lunch", title: "Lunch", start: "2026-09-30T12:00", end: "2026-09-30T13:00", meta: "Garden" },
  { id: "workshop", title: "Workshop: prototyping in Zen Studio", start: "2026-09-30T13:00", end: "2026-09-30T14:30", meta: "Room 2 · Linh Tran" },
  { id: "closing", title: "Closing talk", start: "2026-09-30T15:00", end: "2026-09-30T15:45", meta: "Hall A" },
];
/** The itinerary's `now` after each stop's click: the middle of that stop. */
const nowAt = ["2026-09-30T09:20", "2026-09-30T12:30", "2026-09-30T13:45", "2026-09-30T15:20"];
const statusOf = (index: number, current: number) => (index < current ? "past" : index === current ? "now" : "upcoming");

const cards: R.ScheduleCardData[] = [
  { id: "wire", title: "Wireframing and brainstorming", start: "2026-09-30T09:00", end: "2026-09-30T10:00", color: "violet", status: "Done" },
  { id: "explore", title: "Exploration phase", start: "2026-09-30T13:00", end: "2026-09-30T16:00", status: "In progress", note: "Review the new high-fidelity screens before the client call.", attendees: [{ alt: "Maya Chen" }, { alt: "Linh Tran" }] },
  { id: "style", title: "Style finalisation", start: "2026-09-30T16:30", end: "2026-09-30T17:30", color: "teal", status: "Upcoming" },
  { id: "client", title: "Client call", start: "2026-10-01T10:00", end: "2026-10-01T11:00", color: "blue" },
];

type Picked = { value: string | null; day: R.CalendarDateInput };

export const scenarios: Scenario[] = [
  {
    name: "ScheduleSlotPicker (desktop): a click picks a time, the arrows move across the days and skip the taken ones",
    react: (record) => <R.ScheduleSlotPicker device="desktop" slots={slots} today="2026-09-30" name="review" aria-label="Review times" onValueChange={(id, slot) => record("valueChange", id, slot.id)} />,
    vue: (record) => h(V.ScheduleSlotPicker, { device: "desktop", slots, today: "2026-09-30", name: "review", "aria-label": "Review times", onValueChange: (id: string, slot: V.ScheduleSlotData) => record("valueChange", id, slot.id) }),
    steps: [
      { click: 'input[value="2026-09-30T09:00"]' },
      // 10:00 is taken: the arrow skips to 11:00.
      { press: "{ArrowDown}" },
      { press: "{ArrowDown}" },
      { press: "{ArrowUp}" },
      { press: " " },
      // From the day's last time the arrow moves on to Thursday, past its taken 09:00.
      { click: 'input[value="2026-09-30T15:00"]' },
      { press: "{ArrowRight}" },
    ],
  },
  {
    // Review finding (W4): a pick the app refuses leaves the radio it had checked, as React's controlled radios do.
    name: "ScheduleSlotPicker (controlled, the app refuses afternoons): a refused pick leaves the chosen time checked",
    react: (record) => reactState<string | null>("2026-09-30T09:00", (value, set) => (
      <R.ScheduleSlotPicker device="desktop" slots={slots} today="2026-09-30" name="review" aria-label="Review times" value={value}
        onValueChange={(id) => { record("valueChange", id); if (!id.endsWith("T14:00") && !id.endsWith("T15:00")) set(id); }} />
    )),
    vue: (record) => vueState<string | null>("2026-09-30T09:00", (value, set) => h(V.ScheduleSlotPicker, {
      device: "desktop", slots, today: "2026-09-30", name: "review", "aria-label": "Review times", value,
      onValueChange: (id: string) => { record("valueChange", id); if (!id.endsWith("T14:00") && !id.endsWith("T15:00")) set(id); },
    })),
    steps: [
      { click: 'input[value="2026-09-30T14:00"]' },
      { click: 'input[value="2026-09-30T11:00"]' },
      { click: 'input[value="2026-09-30T15:00"]' },
    ],
  },
  {
    name: "ScheduleSlotPicker (mobile, the app keeps the time and the day): the week strip picks the day, a time takes a click and the arrows",
    react: (record) => reactState<Picked>({ value: null, day: "2026-09-30" }, (state, set) => (
      <R.ScheduleSlotPicker device="mobile" slots={slots} today="2026-09-30" name="review" value={state.value} day={state.day}
        onValueChange={(id) => { record("valueChange", id); set({ ...state, value: id }); }}
        onDayChange={(next) => { record("dayChange", next); set({ ...state, day: next }); }} />
    )),
    vue: (record) => vueState<Picked>({ value: null, day: "2026-09-30" }, (state, set) => h(V.ScheduleSlotPicker, {
      device: "mobile", slots, today: "2026-09-30", name: "review", value: state.value, day: state.day,
      onValueChange: (id: string) => { record("valueChange", id); set({ ...state, value: id }); },
      onDayChange: (next: Date) => { record("dayChange", next); set({ ...state, day: next }); },
    })),
    steps: [
      { click: day(3) },
      { press: "{ArrowRight}" },
      { press: "{Enter}" },
      // Friday 2 October: 14:00 is taken.
      { click: 'input[value="2026-10-02T15:00"]' },
      { press: "{ArrowLeft}" },
      // Saturday has no times: "No times".
      { click: day(5) },
    ],
  },
  {
    name: "ScheduleResourceGrid: a bar's press opens its booking (selected, expanded), Tab reaches the next bar, Enter and Space open it",
    react: (record) => reactState<string | null>(null, (selected, set) => (
      <R.ScheduleResourceGrid device="desktop" resources={resources} bookings={bookings} date="2026-09-30" now={now} selectedBookingId={selected}
        onBookingClick={(booking, target) => { record("bookingClick", booking.id, target.tagName); set(booking.id); }} />
    )),
    vue: (record) => vueState<string | null>(null, (selected, set) => h(V.ScheduleResourceGrid, {
      device: "desktop", resources, bookings, date: "2026-09-30", now, selectedBookingId: selected,
      onBookingClick: (booking: V.ScheduleBookingData, target: HTMLElement) => { record("bookingClick", booking.id, target.tagName); set(booking.id); },
    })),
    steps: [
      { click: '.zen-schedule-grid__bar[data-color="blue"]' },
      { press: "{Tab}" },
      { press: "{Enter}" },
      { press: "{Tab}" },
      { press: " " },
    ],
  },
  {
    name: "ScheduleItineraryItem: a stop's click makes it the current one; the Itinerary moves its Now with the parent's now",
    react: (record) => reactState<number>(0, (current, set) => (
      <div>
        <div>
          {stops.map((stop, index) => (
            <R.ScheduleItineraryItem key={stop.id} start={stop.start.toString().slice(11)} duration="45 min" title={stop.title} meta={stop.meta}
              status={statusOf(index, current)} connector={index < stops.length - 1}
              onClick={() => { record("click", stop.id); set(index); }} />
          ))}
        </div>
        <R.ScheduleItinerary device="desktop" title="Wed, Sep 30 · Design Day" stops={stops} now={nowAt[current]} />
      </div>
    )),
    vue: (record) => vueState<number>(0, (current, set) => h("div", [
      h("div", stops.map((stop, index) => h(V.ScheduleItineraryItem, {
        key: stop.id, start: stop.start.toString().slice(11), duration: "45 min", title: stop.title, meta: stop.meta,
        status: statusOf(index, current), connector: index < stops.length - 1,
        onClick: () => { record("click", stop.id); set(index); },
      }))),
      h(V.ScheduleItinerary, { device: "desktop", title: "Wed, Sep 30 · Design Day", stops, now: nowAt[current] }),
    ])),
    steps: [
      { click: ".zen-schedule-stop", nth: 2 },
      { click: ".zen-schedule-stop", nth: 3 },
      { click: ".zen-schedule-stop", nth: 1 },
    ],
  },
  {
    name: "ScheduleDayPlanner: the tiles pick the day (click, arrows, Enter) and the cards follow; a card's ⋮ and the month button report",
    react: (record) => (
      <R.ScheduleDayPlanner device="desktop" events={cards} defaultValue="2026-09-30" now={now}
        onValueChange={(next) => record("valueChange", next)}
        onMonthClick={() => record("monthClick")}
        onCardMenu={(card, target) => record("cardMenu", card.id, target.tagName)} />
    ),
    vue: (record) => h(V.ScheduleDayPlanner, {
      device: "desktop", events: cards, defaultValue: "2026-09-30", now,
      onValueChange: (next: Date) => record("valueChange", next),
      onMonthClick: () => record("monthClick"),
      onCardMenu: (card: V.ScheduleCardData, target: HTMLElement) => record("cardMenu", card.id, target.tagName),
    }),
    steps: [
      { wait: COLD },
      { click: day(3) },
      { press: "{ArrowLeft}" },
      { press: "{Enter}" },
      { click: 'button[aria-label="Actions for Exploration phase"]' },
      { click: 'button[aria-label="Choose month"]' },
      { click: day(6) },
    ],
  },
];

describeBehaviour("schedule", scenarios);
