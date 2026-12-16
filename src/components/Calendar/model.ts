import type { ZenLabels } from "../_shared/labels";
import { scaleKey } from "../_shared/scale";
import { typographyStyles } from "../../tokens/typography.generated";
import {
  addDays, calendarTitle, dayKey, eventEnd, eventsOnDay, formatFullDate, formatShortDate, formatTime, formatTimeRange, formatWeekday,
  formatWeekdayNarrow, layoutDay, MINUTE, monthStart, monthWeeks, startOfDay, startOfWeek, weekDays,
  type CalendarColor, type CalendarEventDates, type CalendarView,
} from "./calendarDates";

/*
 * The Calendar's framework-free part (React: Calendar.tsx and the view files; Vue: platforms/vue Calendar), beside the
 * date maths in calendarDates.ts: the device a view draws, the arrow keys between day buttons (DOM only), and what each
 * primitive and view renders for a set of props — the month's cells, the Time-Grid's columns and placed blocks, the
 * Agenda's day groups, the Week-Strip's days and the Toolbar's period, labels and Today state.
 */

/** Figma Device of the Calendar sets: `desktop` or `mobile` (phones). */
export type CalendarDevice = "desktop" | "mobile";

/** The nearest `data-breakpoint` above `root` (a ZenProvider, or a phone frame that only sets the attribute). DOM only. */
export const calendarDomBreakpoint = (root: HTMLElement | null | undefined) => root?.parentElement?.closest("[data-breakpoint]")?.getAttribute("data-breakpoint") ?? null;

/** The device a view draws: the `device` prop, else the nearest `data-breakpoint` (read after mount), else the provider's. */
export const calendarDevice = (device: CalendarDevice | undefined, domBreakpoint: string | null | undefined, zenBreakpoint: string | undefined): CalendarDevice =>
  device ?? ((domBreakpoint ?? zenBreakpoint) === "mobile" ? "mobile" : "desktop");

/** Class names, the falsy ones left out. */
export const calendarJoin = (...names: Array<string | false | null | undefined>) => names.filter(Boolean).join(" ");

/**
 * Arrow keys between the day buttons of a calendar grid (month cells, the mobile month, the week strip): each button
 * carries `data-calendar-day="<grid index>"`; ArrowLeft / ArrowRight move a day, ArrowUp / ArrowDown a week (`columns`
 * days; 0 on a single row), Home / End to the row's ends. Days that are not buttons (blank cells) are skipped over.
 */
export function moveDayFocus(event: { key: string; target: EventTarget | null; preventDefault: () => void }, root: HTMLElement | null, columns: number) {
  const target = event.target as HTMLElement;
  if (!root || !target?.hasAttribute?.("data-calendar-day")) return;
  const from = Number(target.getAttribute("data-calendar-day"));
  const days = new Map(Array.from(root.querySelectorAll<HTMLElement>("[data-calendar-day]:not(:disabled)")).map((day) => [Number(day.getAttribute("data-calendar-day")), day]));
  const last = Math.max(...days.keys());
  const rowStart = from - (from % 7);
  // Candidate grid indexes in the order to try: the first real day wins (blank cells are skipped).
  const walk = (start: number, step: number, end: number) => { const out: number[] = []; for (let index = start; step > 0 ? index <= end : index >= end; index += step) out.push(index); return out; };
  const order: Record<string, number[]> = {
    ArrowLeft: walk(from - 1, -1, 0),
    ArrowRight: walk(from + 1, 1, last),
    ArrowUp: columns ? walk(from - columns, -columns, 0) : [],
    ArrowDown: columns ? walk(from + columns, columns, last) : [],
    Home: walk(rowStart, 1, rowStart + 6),
    End: walk(rowStart + 6, -1, rowStart),
  };
  const next = (order[event.key] ?? []).map((index) => days.get(index)).find(Boolean);
  if (!next) return;
  event.preventDefault();
  next.focus();
}

/* ── primitives ──────────────────────────────────────────────────────────────────────────────────────────────────── */

/** `.Primitives/Calendar/Event`: whether the time shows, the parts' classes and the root's data attributes. */
export function calendarEventModel({ kind = "timed", color = "brand", selected = false, hasTime }: { kind?: "timed" | "all-day"; color?: CalendarColor; selected?: boolean; hasTime: boolean }) {
  const allDay = kind === "all-day";
  return {
    showTime: !allDay && hasTime,
    timeClass: calendarJoin("zen-calendar-event__time", typographyStyles["Caption/Bold"]),
    titleClass: calendarJoin("zen-calendar-event__title", typographyStyles[allDay ? "Caption/Bold" : "Caption/Medium"]),
    attributes: { "data-color": color, "data-kind": kind, "data-selected": selected || undefined },
  };
}

/** `.Primitives/Calendar/Event-Block`: whether the time shows, the parts' classes and the root's data attributes. */
export function calendarEventBlockModel({ showTime = true, titleLines = 2, color = "brand", selected = false, hasTime }: { showTime?: boolean; titleLines?: 1 | 2; color?: CalendarColor; selected?: boolean; hasTime: boolean }) {
  return {
    showTime: showTime && hasTime,
    titleClass: calendarJoin("zen-calendar-block__title", typographyStyles["Caption/Bold"]),
    timeClass: calendarJoin("zen-calendar-block__time", typographyStyles["Caption/Regular"]),
    attributes: { "data-color": color, "data-selected": selected || undefined, "data-title-lines": titleLines === 1 ? 1 : undefined },
  };
}

/** CalendarDate's CSS / Figma sizes (its `data-size` values). */
export const calendarDateSizes = ["medium", "large"] as const;
export type CalendarDateSize = "md" | "lg" | "medium" | "large";
export type CalendarDateState = "default" | "today" | "muted";

/** `.Primitives/Calendar/Date`: the size key, its text style and the root's data attributes. */
export function calendarDateModel({ size: sizeProp = "md", state = "default" }: { size?: CalendarDateSize; state?: CalendarDateState }) {
  const size = scaleKey(sizeProp, calendarDateSizes);
  return { className: calendarJoin("zen-calendar-date", typographyStyles[size === "large" ? "Heading/4" : "Body/Small/Medium"]), attributes: { "data-size": size, "data-state": state } };
}

export type CalendarDayCellState = "default" | "today" | "selected" | "outside";

/** `.Primitives/Calendar/Day-Cell`: the date's state, the date button's attributes and the "+N more" part. */
export function calendarDayCellModel({ state = "default", today = false, more = 0, focusable = true }: { state?: CalendarDayCellState; today?: boolean; more?: number; focusable?: boolean }, t: ZenLabels) {
  const dateState: CalendarDateState = state === "today" || today ? "today" : state === "outside" ? "muted" : "default";
  return {
    dateState,
    showEvents: state !== "outside",
    dateButton: { "aria-pressed": state === "selected", "aria-current": dateState === "today" ? ("date" as const) : undefined, tabIndex: focusable ? 0 : -1 },
    more: more > 0 && state !== "outside" ? { text: t.moreEvents(more), label: t.showMoreEvents(more), className: calendarJoin("zen-calendar-cell__more", typographyStyles["Caption/Medium"]) } : null,
  };
}

/** `.Primitives/Calendar/Agenda-Item`: the parts' classes, the root's data attributes and whether the attendees show. */
export function calendarAgendaItemModel({ color = "brand", device = "desktop", attendees }: { color?: CalendarColor; device?: CalendarDevice; attendees?: ReadonlyArray<unknown> }) {
  return {
    startClass: calendarJoin("zen-calendar-agenda-item__start", typographyStyles["Body/Small/Medium"]),
    endClass: calendarJoin("zen-calendar-agenda-item__end", typographyStyles["Caption/Regular"]),
    titleClass: calendarJoin("zen-calendar-agenda-item__title", typographyStyles["Body/Base/Medium"]),
    metaClass: calendarJoin("zen-calendar-agenda-item__meta", typographyStyles["Caption/Regular"]),
    showAttendees: device === "desktop" && Boolean(attendees?.length),
    attributes: { "data-color": color, "data-device": device },
  };
}

/** `.Primitives/Calendar/Day-Tile`: the parts' classes and the button's attributes. */
export function calendarDayTileModel({ selected = false, today = false }: { selected?: boolean; today?: boolean }) {
  return {
    weekdayClass: calendarJoin("zen-calendar-tile__weekday", typographyStyles["Caption/Medium"]),
    dayClass: calendarJoin("zen-calendar-tile__day", typographyStyles["Body/Base/Bold"]),
    attributes: { "data-selected": selected || undefined, "data-today": today || undefined, "aria-pressed": selected, "aria-current": today ? ("date" as const) : undefined },
  };
}

/* ── Calendar/Month ──────────────────────────────────────────────────────────────────────────────────────────────── */

/** How many chips a desktop day cell shows: all of them up to three; with more, two and "+N more" (Figma Day-Cell). */
export const CALENDAR_CELL_EVENTS = 3;

/**
 * `Calendar/Month`: the month shown, its name, the weekday headers and each week's days — whether a day is in the month,
 * today, selected or the one day in the tab order, its name with the event count, and the chips it shows (desktop:
 * all up to three, else two and "+N more"; mobile: the count as dots).
 */
export function calendarMonthModel({ month: monthDate, selected, today, events, locale }: { month: Date; selected: Date | null; today: Date; events: readonly CalendarEventDates[]; locale: string }, t: ZenLabels) {
  const month = monthStart(monthDate);
  const weeks = monthWeeks(month);
  const inMonth = (date: Date) => date.getMonth() === month.getMonth();
  // The one day in the tab order: the selected day when it is in this month, else today, else the 1st.
  const focusKey = [selected, today].find((date) => date && inMonth(date)) ?? month;
  const long = new Intl.DateTimeFormat(locale, { weekday: "long" });
  return {
    month,
    label: calendarTitle(month, "month", locale),
    weekdays: weeks[0].map((date) => ({ key: date.getDay(), short: formatWeekday(date, locale), narrow: formatWeekdayNarrow(date, locale), long: long.format(date) })),
    weekdayClass: calendarJoin("zen-calendar-month__weekday", typographyStyles["Caption/Medium"]),
    weeks: weeks.map((week, row) => ({
      key: week[0].toISOString(),
      days: week.map((date, column) => {
        const index = row * 7 + column;
        const isToday = dayKey(date) === dayKey(today);
        const isSelected = Boolean(selected) && dayKey(date) === dayKey(selected as Date);
        if (!inMonth(date)) return { date, key: date.toISOString(), index, inMonth: false, isToday, isSelected, focusable: false, label: formatFullDate(date, locale), events: [], shown: [], more: 0 };
        const dayEvents = eventsOnDay(events, date);
        const shown = dayEvents.length > CALENDAR_CELL_EVENTS ? dayEvents.slice(0, CALENDAR_CELL_EVENTS - 1) : dayEvents;
        return {
          date,
          key: date.toISOString(),
          index,
          inMonth: true,
          isToday,
          isSelected,
          focusable: dayKey(date) === dayKey(focusKey),
          label: [formatFullDate(date, locale), dayEvents.length ? t.eventCount(dayEvents.length) : null].filter(Boolean).join(", "),
          events: dayEvents,
          shown,
          more: dayEvents.length - shown.length,
        };
      }),
    })),
  };
}

/** A desktop month chip's props for an event: its time (timed events), kind and colour. */
export const calendarMonthChip = (event: CalendarEventDates, locale: string) => ({
  time: event.allDay ? undefined : formatTime(event.start, locale),
  kind: (event.allDay ? "all-day" : "timed") as "all-day" | "timed",
  color: event.color,
});

/* ── Calendar/Time-Grid ──────────────────────────────────────────────────────────────────────────────────────────── */

/** The Time-Grid's views: a week (desktop), one day, or three days around the date (mobile). */
export type CalendarTimeGridView = "week" | "day" | "3-day";

/** The pixels of one hour row (Figma Time-Grid: two 32px slots). */
export const CALENDAR_HOUR_HEIGHT = 64;

/**
 * `Calendar/Time-Grid`: the view drawn (`week` on a phone draws three days), its days, hours and name, and per day the
 * all-day events, the placed timed blocks (minutes from the first hour, length, whether the time and a second title line
 * fit) and the now line's minute (today's column only, when now is inside the hours).
 */
export function calendarTimeGridModel({ view: viewProp, device, anchor, today, now, events, startHour, endHour, locale }: {
  view: CalendarTimeGridView | undefined; device: CalendarDevice; anchor: Date; today: Date; now: Date; events: readonly CalendarEventDates[]; startHour: number; endHour: number; locale: string;
}, t: ZenLabels) {
  const view: CalendarTimeGridView = viewProp === "week" && device === "mobile" ? "3-day" : viewProp ?? (device === "mobile" ? "3-day" : "week");
  const days = view === "week" ? Array.from({ length: 7 }, (_, index) => addDays(startOfWeek(anchor), index))
    : view === "3-day" ? [-1, 0, 1].map((offset) => addDays(anchor, offset))
    : [anchor];
  const first = Math.max(0, Math.min(23, Math.floor(startHour)));
  const last = Math.max(first + 1, Math.min(24, Math.ceil(endHour)));
  const hours = Array.from({ length: last - first }, (_, index) => first + index);
  const minutesOf = (value: Date, day: Date) => (value.getTime() - startOfDay(day).getTime()) / MINUTE - first * 60;
  const nowMinutes = minutesOf(now, now);
  const span = hours.length * 60;
  return {
    view,
    first,
    label: calendarTitle(anchor, view, locale),
    hours: hours.map((hour) => ({ hour, label: `${String(hour).padStart(2, "0")}:00` })),
    weekdayClass: calendarJoin("zen-calendar-time-grid__weekday", typographyStyles["Caption/Medium"]),
    allDayClass: calendarJoin("zen-calendar-time-grid__gutter", typographyStyles["Caption/Regular"]),
    hourClass: calendarJoin("zen-calendar-time-grid__hour", typographyStyles["Caption/Regular"]),
    days: days.map((day) => {
      const isToday = dayKey(day) === dayKey(today);
      const name = formatFullDate(day, locale);
      return {
        date: day,
        key: day.toISOString(),
        weekday: formatWeekday(day, locale),
        isToday,
        label: name,
        allDayLabel: `${name}, ${t.allDay}`,
        allDay: eventsOnDay(events, day).filter((event) => event.allDay),
        blocks: layoutDay(events, day).flatMap(({ event, start, end, lane, lanes }) => {
          const top = Math.max(0, minutesOf(start, day));
          const bottom = Math.min(span, minutesOf(end, day));
          if (bottom <= 0 || top >= span) return [];
          const length = bottom - top;
          return [{
            event,
            top,
            length,
            lane,
            lanes,
            time: formatTimeRange(event.start, eventEnd(event), locale),
            showTime: length >= 45,
            // Two title lines and the time need an hour; shorter blocks hold one title line (and the time from 45 minutes).
            titleLines: (length < 60 ? 1 : 2) as 1 | 2,
          }];
        }),
        now: isToday && nowMinutes >= 0 && nowMinutes < span ? nowMinutes : null,
      };
    }),
  };
}

/** The start of the half hour under a press `y` pixels below a Time-Grid column's top (onSlotPress). */
export function calendarSlotStart(day: Date, first: number, y: number) {
  const minutes = Math.max(0, Math.floor((y / CALENDAR_HOUR_HEIGHT) * 2) * 30);
  return new Date(startOfDay(day).getTime() + (first * 60 + minutes) * MINUTE);
}

/* ── Calendar/Agenda ─────────────────────────────────────────────────────────────────────────────────────────────── */

/**
 * `Calendar/Agenda`: the days of the range that hold events, each with its name, kicker (mobile: "Today · Wed, Sep 30")
 * or weekday (desktop), and its rows' start and end text ("All day"; "00:00" / "24:00" where an event runs over midnight).
 */
export function calendarAgendaModel({ events, from, days, today, locale }: { events: readonly CalendarEventDates[]; from: Date; days: number; today: Date; locale: string }, t: ZenLabels) {
  const start = startOfDay(from);
  return {
    kickerClass: calendarJoin("zen-calendar-agenda__kicker", typographyStyles["Body/Small/Bold"]),
    weekdayClass: calendarJoin("zen-calendar-agenda__weekday", typographyStyles["All-Caps/S"]),
    groups: Array.from({ length: Math.max(1, days) }, (_, index) => addDays(start, index))
      .map((day) => ({ day, items: eventsOnDay(events, day) }))
      .filter((group) => group.items.length > 0)
      .map(({ day, items }) => {
        const isToday = dayKey(day) === dayKey(today);
        const isTomorrow = dayKey(day) === dayKey(addDays(today, 1));
        return {
          day,
          key: day.toISOString(),
          isToday,
          name: formatFullDate(day, locale),
          kicker: [isToday ? t.today : isTomorrow ? t.tomorrow : null, formatShortDate(day, locale)].filter(Boolean).join(" · "),
          weekday: formatWeekday(day, locale),
          items: items.map((event) => {
            const startsToday = dayKey(event.start) === dayKey(day);
            const endsToday = dayKey(eventEnd(event)) === dayKey(day) || eventEnd(event).getTime() === addDays(day, 1).getTime();
            return {
              event,
              start: event.allDay ? t.allDay : startsToday ? formatTime(event.start, locale) : "00:00",
              end: event.allDay ? undefined : endsToday ? formatTime(eventEnd(event), locale) : "24:00",
            };
          }),
        };
      }),
  };
}

/* ── Calendar/Week-Strip ─────────────────────────────────────────────────────────────────────────────────────────── */

/** `Calendar/Week-Strip`: the week's days (Monday first) with their weekday, name, states and event count. */
export function calendarWeekStripModel({ week, selected, today, events, locale }: { week: Date; selected: Date | null; today: Date; events: readonly CalendarEventDates[]; locale: string }) {
  return {
    weekdayClass: calendarJoin("zen-calendar-week-strip__weekday", typographyStyles["Caption/Medium"]),
    days: weekDays(week).map((date, index) => ({
      date,
      key: date.toISOString(),
      index,
      weekday: formatWeekday(date, locale),
      label: formatFullDate(date, locale),
      isSelected: Boolean(selected) && dayKey(date) === dayKey(selected as Date),
      isToday: dayKey(date) === dayKey(today),
      // One dot per event, in its calendar's colour (DatePickerItem `event`).
      events: eventsOnDay(events, date).map((event) => event.color ?? "brand"),
    })),
  };
}

/* ── Calendar/Toolbar ────────────────────────────────────────────────────────────────────────────────────────────── */

/** The views the Toolbar's switch offers by default (Figma: Month · Week · Day · Agenda). */
export const calendarToolbarViews: CalendarView[] = ["month", "week", "day", "agenda"];

/** Whether `day` falls in the period `view` shows around `date` (the month, the week, the three days, the day). */
export function calendarInPeriod(day: Date, date: Date, view: CalendarView) {
  if (view === "month") return day.getFullYear() === date.getFullYear() && day.getMonth() === date.getMonth();
  if (view === "week" || view === "agenda") return dayKey(startOfWeek(day)) === dayKey(startOfWeek(date));
  if (view === "3-day") return dayKey(day) >= dayKey(addDays(startOfDay(date), -1)) && dayKey(day) <= dayKey(addDays(startOfDay(date), 1));
  return dayKey(day) === dayKey(date);
}

/**
 * `Calendar/Toolbar`: the period it names (a phone's week is three days), the default title, whether Today is disabled
 * (the period already holds today), the buttons' size and the arrows' names by the view's unit.
 */
export function calendarToolbarModel({ date, today, view, mobile, locale }: { date: Date | undefined; today: Date; view: CalendarView; mobile: boolean; locale: string }, t: ZenLabels) {
  const period: CalendarView = mobile && view === "week" ? "3-day" : view;
  const unit = view === "month" ? "month" : view === "week" || view === "agenda" ? "week" : "day";
  return {
    period,
    title: date ? calendarTitle(date, period, locale, { short: mobile }) : null,
    titleClass: calendarJoin("zen-calendar-toolbar__title", typographyStyles["Heading/3"]),
    showsToday: date ? calendarInPeriod(today, date, period) : false,
    size: (mobile ? "md" : "sm") as "md" | "sm",
    previousLabel: unit === "month" ? t.previousMonth : unit === "week" ? t.previousWeek : t.previousDay,
    nextLabel: unit === "month" ? t.nextMonth : unit === "week" ? t.nextWeek : t.nextDay,
  };
}
