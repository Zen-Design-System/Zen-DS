/**
 * Wave 4, group 1: the Calendar views (tests/vue-behaviour/harness.ts). Every view gets `today` (30 September 2026, a
 * Wednesday) and the Time-Grid `now`, and draws `device="desktop"` (or "mobile") as given, so nothing depends on the
 * clock or the breakpoint.
 *
 * - Toolbar over Month (the playground's screen): Previous / Next move a month, Today comes back (and turns disabled),
 *   a day takes a click, the switch moves to Week (the Time-Grid, whose arrows move a week) and to Agenda.
 * - Month (desktop, then mobile): one date in the tab order; the arrows move a day or a week, Home / End to the week's
 *   ends, Enter and Space pick the focused day (which takes the tab stop).
 * - Month's chips: a chip's click opens its event (the parent marks it selected), "+N more" reports its day.
 * - Time-Grid: an event block's click opens it, Tab reaches the next block and Enter opens that one, an all-day chip's
 *   click opens it, a press on an empty slot reports the half hour's start.
 * - Week-Strip (Tile and Dot) and Agenda: the arrows move between the days, Enter and Space pick; a row's click opens it.
 *
 * The Toolbar's Previous / Next are icon buttons with hover tooltips whose warm window the core shares between the
 * libraries: that scenario first waits the window out, and every step that reaches them is a click (no tooltip opens).
 */
import { h } from "vue";
import * as R from "../../../src/index";
import * as V from "../../../platforms/vue/src/index";
import { reactState, vueState, type Record as Recorder, type Scenario } from "../harness";
import { describeBehaviour } from "../suite";

const today = new Date(2026, 8, 30);
const now = new Date(2026, 8, 30, 13, 15);
/** Longer than the tooltip warm window (600 ms). */
const COLD = 700;
const at = (day: number, hour: number, minute = 0) => new Date(2026, 8, day, hour, minute);
const events: R.CalendarEventData[] = [
  { id: "standup", title: "Daily standup", start: at(30, 9), end: at(30, 9, 30), meta: "Zoom" },
  { id: "q4", title: "Q4 planning", start: at(30, 10, 30), end: at(30, 12), color: "blue", meta: "Room 2 · Lotus" },
  { id: "sync", title: "Vendor sync", start: "2026-09-30T11:00", end: "2026-09-30T11:30", color: "violet" },
  { id: "lunch", title: "Lunch · Linh Tran", start: at(30, 12), end: at(30, 13), color: "green" },
  { id: "maya", title: "1:1 Maya Chen", start: at(30, 14), end: at(30, 14, 45), color: "teal", meta: "Google Meet" },
  { id: "kickoff", title: "Q4 kickoff", start: "2026-10-01", allDay: true, meta: "Whole studio" },
  { id: "review", title: "Design review", start: at(29, 11), end: at(29, 12), color: "violet" },
  { id: "planning", title: "Weekly planning", start: at(28, 9), end: at(28, 10) },
  { id: "payroll", title: "Payroll run", start: at(21, 9), end: at(21, 9, 30), color: "orange" },
];
/** A day button of the month grid or the week strip by its grid index (Monday 31 August is 0 in September's grid). */
const day = (index: number) => `[data-calendar-day="${index}"]`;
const opened = (record: Recorder) => (event: R.CalendarEventData, target: HTMLElement) => record("eventClick", event.id, target.tagName);

type Screen = { date: Date; view: R.CalendarView };

export const scenarios: Scenario[] = [
  {
    name: "Calendar: the Toolbar moves the month, Today comes back, a day takes a click, the switch shows Week and Agenda",
    react: (record) => reactState<Screen>({ date: today, view: "month" }, (screen, set) => (
      <div>
        <R.CalendarToolbar device="desktop" date={screen.date} today={today} view={screen.view}
          onViewChange={(view) => { record("viewChange", view); set({ ...screen, view }); }}
          onToday={() => { record("today"); set({ ...screen, date: today }); }}
          onPrevious={() => { record("previous"); set({ ...screen, date: R.shiftPeriod(screen.date, screen.view, -1) }); }}
          onNext={() => { record("next"); set({ ...screen, date: R.shiftPeriod(screen.date, screen.view, 1) }); }} />
        {screen.view === "month"
          ? <R.CalendarMonth device="desktop" month={screen.date} value={screen.date} today={today} events={events} onValueChange={(date) => { record("valueChange", date); set({ ...screen, date }); }} />
          : screen.view === "agenda"
            ? <R.CalendarAgenda device="desktop" from={screen.date} today={today} events={events} />
            : <R.CalendarTimeGrid device="desktop" view={screen.view === "day" ? "day" : "week"} date={screen.date} today={today} now={now} events={events} />}
      </div>
    )),
    vue: (record) => vueState<Screen>({ date: today, view: "month" }, (screen, set) => h("div", [
      h(V.CalendarToolbar, {
        device: "desktop", date: screen.date, today, view: screen.view,
        onViewChange: (view: V.CalendarView) => { record("viewChange", view); set({ ...screen, view }); },
        onToday: () => { record("today"); set({ ...screen, date: today }); },
        onPrevious: () => { record("previous"); set({ ...screen, date: V.shiftPeriod(screen.date, screen.view, -1) }); },
        onNext: () => { record("next"); set({ ...screen, date: V.shiftPeriod(screen.date, screen.view, 1) }); },
      }),
      screen.view === "month"
        ? h(V.CalendarMonth, { device: "desktop", month: screen.date, value: screen.date, today, events, onValueChange: (date: Date) => { record("valueChange", date); set({ ...screen, date }); } })
        : screen.view === "agenda"
          ? h(V.CalendarAgenda, { device: "desktop", from: screen.date, today, events })
          : h(V.CalendarTimeGrid, { device: "desktop", view: screen.view === "day" ? "day" : "week", date: screen.date, today, now, events }),
    ])),
    steps: [
      { wait: COLD },
      { click: 'button[aria-label="Next month"]' },
      { click: 'button[aria-label="Next month"]' },
      { click: ".zen-calendar-toolbar__navigation > button" },
      { click: 'button[aria-label="Previous month"]' },
      { click: day(10) },
      { click: ".zen-segmented__item", nth: 1 },
      { click: 'button[aria-label="Next week"]' },
      { click: ".zen-segmented__item", nth: 3 },
    ],
  },
  {
    name: "CalendarMonth (desktop): one date in the tab order, the arrows, Home and End move, Enter and Space pick",
    react: (record) => <R.CalendarMonth device="desktop" month={today} defaultValue={at(16, 0)} today={today} events={events} onValueChange={(date) => record("valueChange", date)} />,
    vue: (record) => h(V.CalendarMonth, { device: "desktop", month: today, defaultValue: at(16, 0), today, events, onValueChange: (date: Date) => record("valueChange", date) }),
    steps: [
      { click: day(16) },
      { press: "{ArrowLeft}" },
      { press: "{ArrowDown}" },
      { press: "{Home}" },
      { press: "{End}" },
      { press: "{Enter}" },
      { press: "{ArrowUp}" },
      { press: "{ArrowRight}" },
      { press: " " },
    ],
  },
  {
    name: "CalendarMonth (mobile): the date-picker days move with the arrows and skip the blank days, Enter picks",
    react: (record) => <R.CalendarMonth device="mobile" month={today} today={today} events={events} aria-label="Pick a day" onValueChange={(date) => record("valueChange", date)} />,
    vue: (record) => h(V.CalendarMonth, { device: "mobile", month: today, today, events, "aria-label": "Pick a day", onValueChange: (date: Date) => record("valueChange", date) }),
    steps: [
      { click: day(1) },
      { press: "{ArrowLeft}" },
      { press: "{ArrowDown}" },
      { press: "{Enter}" },
      { press: "{End}" },
      { press: " " },
    ],
  },
  {
    name: "CalendarMonth: a chip's click opens its event (marked selected), +N more reports its day",
    react: (record) => reactState<string | null>(null, (selected, set) => (
      <R.CalendarMonth device="desktop" month={today} today={today} events={events} selectedEventId={selected}
        onEventClick={(event, target) => { opened(record)(event, target); set(event.id); }}
        onMoreClick={(date) => record("moreClick", date)} />
    )),
    vue: (record) => vueState<string | null>(null, (selected, set) => h(V.CalendarMonth, {
      device: "desktop", month: today, today, events, selectedEventId: selected,
      onEventClick: (event: V.CalendarEventData, target: HTMLElement) => { opened(record)(event, target); set(event.id); },
      onMoreClick: (date: Date) => record("moreClick", date),
    })),
    steps: [
      { click: "button.zen-calendar-event" },
      { click: "button.zen-calendar-event", nth: 2 },
      { click: "button.zen-calendar-cell__more" },
    ],
  },
  {
    name: "CalendarTimeGrid: a block's click opens it, Tab and Enter open the next, an all-day chip opens, an empty slot reports its time",
    react: (record) => reactState<string | null>(null, (selected, set) => (
      <R.CalendarTimeGrid device="desktop" view="week" date={today} today={today} now={now} events={events} selectedEventId={selected}
        onEventClick={(event, target) => { opened(record)(event, target); set(event.id); }}
        onSlotPress={(start) => record("slotPress", start)} />
    )),
    vue: (record) => vueState<string | null>(null, (selected, set) => h(V.CalendarTimeGrid, {
      device: "desktop", view: "week", date: today, today, now, events, selectedEventId: selected,
      onEventClick: (event: V.CalendarEventData, target: HTMLElement) => { opened(record)(event, target); set(event.id); },
      onSlotPress: (start: Date) => record("slotPress", start),
    })),
    steps: [
      { click: '.zen-calendar-block[data-color="blue"]' },
      { press: "{Tab}" },
      { press: "{Enter}" },
      { click: '.zen-calendar-event[data-kind="all-day"]' },
      // Saturday 3 October: a column without events.
      { click: ".zen-calendar-time-grid__column", nth: 5 },
    ],
  },
  {
    name: "CalendarWeekStrip (Tile): a click picks, the arrows move, Enter and Space pick, Home and End reach the ends",
    react: (record) => <R.CalendarWeekStrip device="desktop" variant="tile" today={today} aria-label="Pick a day" onValueChange={(date) => record("valueChange", date)} />,
    vue: (record) => h(V.CalendarWeekStrip, { device: "desktop", variant: "tile", today, "aria-label": "Pick a day", onValueChange: (date: Date) => record("valueChange", date) }),
    steps: [
      { click: day(1) },
      { press: "{ArrowRight}" },
      { press: "{ArrowRight}" },
      { press: "{Enter}" },
      { press: "{End}" },
      { press: "{Home}" },
      { press: " " },
    ],
  },
  {
    name: "CalendarWeekStrip (Dot, the app keeps the day): the arrows move, Enter picks, the event dots stay",
    react: (record) => reactState<Date>(today, (value, set) => (
      <R.CalendarWeekStrip device="mobile" today={today} events={events} value={value} onValueChange={(date) => { record("valueChange", date); set(date); }} />
    )),
    vue: (record) => vueState<Date>(today, (value, set) => h(V.CalendarWeekStrip, {
      device: "mobile", today, events, value, onValueChange: (date: Date) => { record("valueChange", date); set(date); },
    })),
    steps: [
      { click: day(0) },
      { press: "{ArrowRight}" },
      { press: "{Enter}" },
      { press: "{ArrowLeft}" },
      { press: "{ArrowLeft}" },
    ],
  },
  {
    name: "CalendarAgenda: a row's click opens its event, Tab and Enter open the next",
    react: (record) => <R.CalendarAgenda device="desktop" from={at(28, 0)} today={today} events={events} onEventClick={opened(record)} />,
    vue: (record) => h(V.CalendarAgenda, { device: "desktop", from: at(28, 0), today, events, onEventClick: opened(record) }),
    steps: [
      { click: "button.zen-calendar-agenda-item" },
      { press: "{Tab}" },
      { press: "{Enter}" },
    ],
  },
];

describeBehaviour("calendar", scenarios);
