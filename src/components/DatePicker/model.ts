import type { ZenLabels } from "../_shared/labels";
import { scaleKey } from "../_shared/scale";
import { typographyStyles } from "../../tokens/typography.generated";
// The icons it names draw at once: the core set registers them (npm run icons:check).
import "../Icon/core";

/*
 * The Date Picker's framework-free part (React: DatePicker.tsx, DatePickerSheet.tsx; Vue: platforms/vue DatePicker): the
 * types, the locale's month and weekday names, Monday-first month grids, the selection (a date or a range) and the state
 * of each day, the month/year wheel's rows and motion, the Time-Picker's parsing, the sheet's selection text, and the DOM
 * lookups both frameworks focus with.
 */

export type DatePickerItemState =
  | "default" | "hover" | "single-selected" | "range-selected-start" | "range-selected-end"
  | "in-range" | "today" | "blank" | "weekend" | "disabled";

/** Figma Date Picker primitives: desktop (`.Primitives/Date-Picker/*`) or mobile (`.Primitives/Mobile-Date-Picker/Item`,
 * Date-Picker/Mobile 9923:3576). */
export type DatePickerDevice = "desktop" | "mobile";

/** A date range; `end` is null until the second date is picked. */
export interface DatePickerRange {
  start: Date;
  end: Date | null;
}

/** The calendar colours an event dot takes (Figma `.Primitives/Date-Picker/Item/Event-Dot` Color, the hues of a
 * Calendar event): `brand` is Content/Accent/Light, the others Background/Support/<Hue>/Solid. */
export const datePickerEventColors = ["brand", "blue", "violet", "teal", "green", "orange", "pink"] as const;
export type DatePickerEventColor = (typeof datePickerEventColors)[number];

/** A day with events on the calendar (DatePicker `events`): `count` dots under it, 1–4 (more show 4; default 1), in
 * the `color` of its calendar (default `brand`). A date listed again adds its own dots. */
export interface DatePickerEvent {
  date: Date;
  count?: number;
  color?: DatePickerEventColor;
}

/** A day's `event`: `true` (one dot), a count of brand dots, or one calendar colour per event. */
export type DatePickerItemEvent = boolean | number | ReadonlyArray<DatePickerEventColor | undefined>;

/** What the Time-Picker holds: 24-hour "HH:mm" times (null while a field is empty) and the All day checks. */
export interface DatePickerTime {
  /** Start time, "HH:mm" (24-hour), or null. */
  from: string | null;
  /** End time, "HH:mm" (24-hour), or null. */
  to: string | null;
  /** All day: the start has no time (single calendar: the whole day, both fields). */
  fromAllDay?: boolean;
  /** Range (dual calendar): the end day is all day. */
  toAllDay?: boolean;
}

/* ───────────── Item ───────────── */

/** The values `aria-current` takes (a day passes "date" for today). */
export type DatePickerAriaCurrent = boolean | "true" | "false" | "page" | "step" | "location" | "date" | "time";

/** DatePickerItem CSS / Figma keys (its `data-size` values). */
export const datePickerItemSizes = ["medium", "small"] as const;

/** A day's accessible name in `locale`: weekday, month, day and year ("Wednesday, September 30, 2026", vi "Thứ Tư,
 * 30 tháng 9, 2026"), so a screen reader hears which day it is, not "Day 30". */
const fullDateFormats = new Map<string, Intl.DateTimeFormat>();
export function datePickerFullDateName(date: Date, locale: string) {
  let format = fullDateFormats.get(locale);
  if (!format) {
    format = new Intl.DateTimeFormat(locale, { weekday: "long", year: "numeric", month: "long", day: "numeric" });
    fullDateFormats.set(locale, format);
  }
  return format.format(date);
}

/**
 * What a day button renders for its props: blank (a padding cell), the dots (0–4), its attributes (state, size or
 * device, name, aria-current, aria-hidden) and the tab index and disabled state, which win over the caller's.
 */
export function datePickerItemModel(
  { day, date, state, event, size, device, ariaCurrent, tabIndex, disabled }: {
    day: number | string;
    date?: Date;
    state: DatePickerItemState;
    event: DatePickerItemEvent | undefined;
    size: string;
    device: DatePickerDevice;
    ariaCurrent?: DatePickerAriaCurrent;
    tabIndex?: number;
    disabled?: boolean;
  },
  t: ZenLabels,
  locale: string,
) {
  const blank = state === "blank" || day === "";
  const colors = typeof event === "object" ? event : null;
  const count = colors ? colors.length : event === true ? 1 : typeof event === "number" && event > 0 ? Math.floor(event) : 0;
  // The dots are drawn, not read: the day's name says how many events it has ("…, 2 events").
  const name = date ? datePickerFullDateName(date, locale) : t.day(day);
  return {
    blank,
    // One dot per event, up to 4, each in its calendar's colour (unknown colours fall back to brand).
    dots: Array.from({ length: Math.min(4, count) }, (_, index) => {
      const color = colors?.[index];
      return color && (datePickerEventColors as readonly string[]).includes(color) ? color : ("brand" as DatePickerEventColor);
    }),
    className: ["zen-date-picker__day", blank ? "is-blank" : ""].filter(Boolean).join(" "),
    attributes: {
      "data-state": state,
      "data-size": device === "mobile" ? undefined : scaleKey(size, datePickerItemSizes),
      "data-device": device === "mobile" ? ("mobile" as const) : undefined,
      "aria-label": blank ? undefined : count ? `${name}, ${t.eventCount(count)}` : name,
      "aria-current": blank ? undefined : ariaCurrent ?? (state === "today" ? "date" : undefined),
      // Padding cells before the 1st / after the last day are layout only: keep them out of the accessibility tree.
      "aria-hidden": blank || undefined,
    },
    tabIndex: blank ? -1 : tabIndex,
    disabled: blank || state === "disabled" || disabled,
  };
}

/* ───────────── Header ───────────── */

/** The month name of `month` ("September", vi "Tháng 9") in `locale`. */
export const datePickerMonthName = (month: Date, locale: string) => new Intl.DateTimeFormat(locale, { month: "long" }).format(month);
/** The 12 month names in `locale`, January first. */
export const datePickerMonthNames = (locale: string) => Array.from({ length: 12 }, (_, index) => datePickerMonthName(new Date(2026, index, 1), locale));
/** Monday-first narrow weekday names in `locale` (en M T W T F S S, vi T2 … CN); 5 January 2026 is a Monday. */
export const datePickerWeekdayInitials = (locale: string) => {
  const format = new Intl.DateTimeFormat(locale, { weekday: "narrow" });
  return Array.from({ length: 7 }, (_, index) => format.format(new Date(2026, 0, 5 + index)));
};
/** Monday-first full weekday names in `locale` (Monday … Sunday, vi Thứ Hai … Chủ Nhật): the day grid's column headers. */
export const datePickerWeekdayNames = (locale: string) => {
  const format = new Intl.DateTimeFormat(locale, { weekday: "long" });
  return Array.from({ length: 7 }, (_, index) => format.format(new Date(2026, 0, 5 + index)));
};

/**
 * The header's month label: the two parts it shows (month name, year), the accessible "Month YYYY" ("September 2026"),
 * its text style (Heading/Subheading at the start on mobile, Body/Extra/Bold centred on desktop) and the nav icons.
 */
export function datePickerHeaderModel(month: Date, mobile: boolean, locale: string) {
  return {
    label: [datePickerMonthName(month, locale), String(month.getFullYear())] as const,
    fullLabel: new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(month),
    labelStyle: typographyStyles[mobile ? "Heading/Subheading" : "Body/Extra/Bold"],
  };
}
export const datePickerNavIcon = (direction: "previous" | "next") => (direction === "previous" ? "icon-chevron-left-line-small" : "icon-chevron-right-line-small") as "icon-chevron-left-line-small" | "icon-chevron-right-line-small";

/* ───────────── Month/year wheel ───────────── */

/** Row pitch of the wheel: 28px Heading/4 row + Spacing/Gap/2XSmall. */
export const DATE_PICKER_WHEEL_PITCH = 32;
/** Figma (Calendar 478:30561, Type=Select-Month-Year) fades rows 1 / 0.25 / 0.1 by distance from the selection;
 * interpolated for motion, 0 at 3. */
export function datePickerWheelOpacity(distance: number) {
  const d = Math.abs(distance);
  if (d <= 1) return 1 - 0.75 * d;
  if (d <= 2) return 0.25 - 0.15 * (d - 1);
  return Math.max(0, 0.1 - 0.1 * (d - 2));
}
export const datePickerPrefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
/** A wheel row index as a value: wrapped modulo `count` (months), as it is for an open-ended sequence (years). */
export const datePickerWheelResolve = (index: number, count?: number) => (count ? ((index % count) + count) % count : index);

/**
 * The rows a wheel draws at a continuous `position`: up to 7 slots around it, those closer than 3 rows, each placed
 * from the position (two rows above the selection, 4px block padding) and faded by its distance.
 */
export function datePickerWheelRows(position: number) {
  const selectedIndex = Math.round(position);
  const base = Math.floor(position);
  const centreTop = 4 + 2 * DATE_PICKER_WHEEL_PITCH; // 4px block padding + two rows above the selection
  const rows = Array.from({ length: 7 }, (_, slot) => base - 3 + slot)
    .map((index) => ({ index, distance: index - position }))
    .filter(({ distance }) => Math.abs(distance) < 3)
    .map(({ index, distance }) => ({
      index,
      selected: index === selectedIndex,
      style: { transform: `translateY(${centreTop + distance * DATE_PICKER_WHEEL_PITCH}px)`, opacity: datePickerWheelOpacity(distance) },
    }));
  return { selectedIndex, rows };
}

/** One frame of the ease towards the target (critically damped feel, ~70ms time constant), frame-rate independent:
 * the next position, or the target itself once it is closer than 0.002 of a row. */
export function datePickerWheelEase(position: number, target: number, dt: number) {
  const gap = target - position;
  if (Math.abs(gap) < 0.002) return { position: target, done: true };
  return { position: position + gap * (1 - Math.exp(-dt / 70)), done: false };
}
/** Wheel / trackpad input: how far one event moves the target (one mouse notch ≈ one row). */
export const datePickerWheelDelta = (deltaY: number) => Math.max(-1, Math.min(1, deltaY / DATE_PICKER_WHEEL_PITCH));
/** ArrowDown / ArrowUp step the wheel one row; other keys are not the wheel's (0). */
export const datePickerWheelKeyStep = (key: string) => (key === "ArrowDown" ? 1 : key === "ArrowUp" ? -1 : 0);
/** A drag counts as one after 4px, so a plain press still clicks a row. */
export const DATE_PICKER_WHEEL_DRAG_START = 4;
export type DatePickerWheelSample = { y: number; t: number };
/** Keeps the samples of the last ~80ms of movement (at least two), for the release velocity. */
export function datePickerWheelTrimSamples(samples: DatePickerWheelSample[], timeStamp: number) {
  while (samples.length > 2 && timeStamp - samples[0].t > 80) samples.shift();
}
/**
 * Where a released drag glides to: held still before letting go → no momentum; otherwise the flick velocity (rows/ms)
 * projected ~220ms ahead, capped at ±6 rows so a very fast flick stays controllable, rounded to a row.
 */
export function datePickerWheelReleaseTarget(position: number, samples: DatePickerWheelSample[], timeStamp: number) {
  const first = samples[0];
  const last = samples[samples.length - 1];
  const resting = timeStamp - last.t > 80;
  const velocity = resting ? 0 : -((last.y - first.y) / DATE_PICKER_WHEEL_PITCH) / Math.max(16, last.t - first.t);
  const momentum = Math.max(-6, Math.min(6, velocity * 220));
  return Math.round(position + momentum);
}

/* ───────────── Dates and selection ───────────── */

export function datePickerStartOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}
/** A day (not an instant) as a number: equal keys are the same day. */
export function datePickerDateKey(date: Date) { return datePickerStartOfDay(date).getTime(); }
export function datePickerMonthStart(date: Date) { return new Date(date.getFullYear(), date.getMonth(), 1); }
export function datePickerAddMonths(date: Date, amount: number) { return new Date(date.getFullYear(), date.getMonth() + amount, 1); }
/** Monday-first weeks; `null` is a Blank item. */
export function datePickerMonthDays(month: Date) {
  const first = datePickerMonthStart(month);
  const offset = first.getDay() === 0 ? 6 : first.getDay() - 1;
  const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return Array.from({ length: Math.ceil((offset + count) / 7) * 7 }, (_, index) => {
    const day = index - offset + 1;
    return day < 1 || day > count ? null : new Date(first.getFullYear(), first.getMonth(), day);
  });
}
/** The month's days in weeks of seven, one per row of the day grid (`null` is a Blank item). */
export function datePickerMonthWeeks(month: Date) {
  const days = datePickerMonthDays(month);
  return Array.from({ length: days.length / 7 }, (_, week) => days.slice(week * 7, week * 7 + 7));
}
/** A day the shown selection covers (the grid cell's `aria-selected`): the selected day, a range's ends and the days
 * between them. */
export const datePickerDaySelected = (state: DatePickerItemState) =>
  state === "single-selected" || state === "range-selected-start" || state === "range-selected-end" || state === "in-range";
/** The months a calendar shows from `current`: one (single), two side by side (dual) or `monthCount` stacked (at least one). */
export function datePickerMonths(calendar: "single" | "dual" | "stacked", current: Date, monthCount: number) {
  if (calendar === "stacked") return Array.from({ length: Math.max(1, monthCount) }, (_, index) => datePickerAddMonths(current, index));
  return calendar === "dual" ? [current, datePickerAddMonths(current, 1)] : [current];
}

/** What the calendar shows: the single date and the range (each selection mode reads its own). */
export type DatePickerSelection = { date: Date | null; range: DatePickerRange | null };
/** The selection in `mode` as a key of days (not instants): equal keys are the same selection. */
export function datePickerSelectionKey(selection: DatePickerSelection, mode: "single" | "range") {
  const day = (date: Date | null | undefined) => (date ? datePickerDateKey(date) : "");
  return mode === "range" ? `${day(selection.range?.start)}-${day(selection.range?.end)}` : day(selection.date);
}
export const datePickerSameSelection = (a: DatePickerSelection, b: DatePickerSelection, mode: "single" | "range") => datePickerSelectionKey(a, mode) === datePickerSelectionKey(b, mode);

/** Events per day (day key → one calendar colour per event), for the dots under each day; a date listed twice counts
 * twice. A bare Date is one brand event. */
export function datePickerEventCounts(events: ReadonlyArray<Date | DatePickerEvent> | undefined) {
  const days = new Map<number, DatePickerEventColor[]>();
  for (const entry of events ?? []) {
    const date = entry instanceof Date ? entry : entry.date;
    const key = datePickerDateKey(date);
    const count = entry instanceof Date ? 1 : Math.max(0, Math.floor(entry.count ?? 1));
    const color = entry instanceof Date ? "brand" : entry.color ?? "brand";
    days.set(key, [...(days.get(key) ?? []), ...Array.from({ length: count }, () => color)]);
  }
  return days;
}

/** Outside `minDate` … `maxDate` (by day): the day cannot be picked. */
export const datePickerIsDisabled = (date: Date, minDate?: Date, maxDate?: Date) => Boolean((minDate && datePickerDateKey(date) < datePickerDateKey(minDate)) || (maxDate && datePickerDateKey(date) > datePickerDateKey(maxDate)));

/** A pick in range mode: after a complete range (or as the first pick) it starts a new range; the next completes it, in
 * either order. */
export function datePickerNextRange(rangeStart: Date | null, rangeEnd: Date | null, date: Date): DatePickerRange {
  const before = rangeStart && !rangeEnd ? datePickerDateKey(date) < datePickerDateKey(rangeStart) : false;
  return !rangeStart || rangeEnd ? { start: date, end: null } : { start: before ? date : rangeStart, end: before ? rangeStart : date };
}

/** The state of a day for the shown selection: disabled, in the range, a range end, selected, today, weekend or default. */
export function datePickerDayState(date: Date, { selectionMode, rangeStart, rangeEnd, selected, today, minDate, maxDate }: {
  selectionMode: "single" | "range";
  rangeStart: Date | null;
  rangeEnd: Date | null;
  selected: Date | null;
  today: Date;
  minDate?: Date;
  maxDate?: Date;
}): DatePickerItemState {
  const key = datePickerDateKey(date);
  if (datePickerIsDisabled(date, minDate, maxDate)) return "disabled";
  if (selectionMode === "range" && rangeStart && rangeEnd && key > datePickerDateKey(rangeStart) && key < datePickerDateKey(rangeEnd)) return "in-range";
  if (selectionMode === "range" && rangeStart && key === datePickerDateKey(rangeStart)) return "range-selected-start";
  if (selectionMode === "range" && rangeEnd && key === datePickerDateKey(rangeEnd)) return "range-selected-end";
  if (selected && key === datePickerDateKey(selected)) return "single-selected";
  if (key === datePickerDateKey(today)) return "today";
  if (date.getDay() === 0 || date.getDay() === 6) return "weekend";
  return "default";
}

/* ───────────── Keyboard (APG date grid) ───────────── */

/**
 * The day a key moves to from the focused day `from` (WAI-ARIA APG Date Picker Dialog): ArrowLeft / ArrowRight a day,
 * ArrowUp / ArrowDown a week, Home / End the week's Monday / Sunday, PageUp / PageDown a month and with Shift a year (the
 * same day, or the month's last when it is shorter), held to `minDate` … `maxDate`. Null: not a grid key (or Alt, Ctrl,
 * Meta held: the browser's shortcut).
 */
export function datePickerKeyTarget(
  event: { key: string; shiftKey?: boolean; altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean },
  from: Date,
  minDate?: Date,
  maxDate?: Date,
): Date | null {
  if (event.altKey || event.ctrlKey || event.metaKey) return null;
  const day = (amount: number) => new Date(from.getFullYear(), from.getMonth(), from.getDate() + amount);
  const month = (amount: number) => {
    const length = new Date(from.getFullYear(), from.getMonth() + amount + 1, 0).getDate();
    return new Date(from.getFullYear(), from.getMonth() + amount, Math.min(from.getDate(), length));
  };
  const weekday = (from.getDay() + 6) % 7; // Monday 0 … Sunday 6, as the grid
  const moves: Record<string, () => Date> = {
    ArrowLeft: () => day(-1),
    ArrowRight: () => day(1),
    ArrowUp: () => day(-7),
    ArrowDown: () => day(7),
    Home: () => day(-weekday),
    End: () => day(6 - weekday),
    PageUp: () => month(event.shiftKey ? -12 : -1),
    PageDown: () => month(event.shiftKey ? 12 : 1),
  };
  const target = moves[event.key]?.();
  if (!target) return null;
  if (minDate && datePickerDateKey(target) < datePickerDateKey(minDate)) return datePickerStartOfDay(minDate);
  if (maxDate && datePickerDateKey(target) > datePickerDateKey(maxDate)) return datePickerStartOfDay(maxDate);
  return target;
}

/** Months from `from` to `to`, by their month: 0 for the same month, negative before it (a shown month's panel index). */
export const datePickerMonthOffset = (from: Date, to: Date) => (to.getFullYear() - from.getFullYear()) * 12 + to.getMonth() - from.getMonth();

/** The first of `count` shown months that puts `date` on screen: `current` when it already is, else moved by as few
 * months as it takes. */
export function datePickerMonthShowing(current: Date, count: number, date: Date) {
  const offset = datePickerMonthOffset(current, date);
  if (offset < 0) return datePickerMonthStart(date);
  if (offset >= count) return datePickerAddMonths(date, 1 - count);
  return current;
}

/**
 * The key of a month's one day in the tab order (APG roving tabindex: each month's grid is one tab stop, the arrow keys
 * reach its other days and the next months): the first of `candidates` (the day the keys last moved to, the selection,
 * today) in `month` that can be picked, else the month's first day that can. Null when none can.
 */
export function datePickerTabbableDay(month: Date, candidates: Array<Date | null | undefined>, minDate?: Date, maxDate?: Date) {
  const pickable = (date: Date | null | undefined): date is Date => Boolean(date && datePickerMonthOffset(month, date) === 0 && !datePickerIsDisabled(date, minDate, maxDate));
  const day = candidates.find(pickable) ?? datePickerMonthDays(month).find(pickable);
  return day ? datePickerDateKey(day) : null;
}

/** The calendar's accessible name: none when `aria-labelledby` names it, else `aria-label`, else "Choose date(s)". */
export const datePickerAriaLabel = (ariaLabel: string | undefined, ariaLabelledBy: string | undefined, dual: boolean, t: ZenLabels) =>
  ariaLabelledBy ? undefined : ariaLabel ?? (dual ? t.chooseDates : t.chooseDate);

/* ───────────── Time-Picker ───────────── */

export const datePickerEmptyTime: DatePickerTime = { from: null, to: null, fromAllDay: false, toAllDay: false };
export const datePickerTimeKey = (time: DatePickerTime) => `${time.from ?? ""}|${time.to ?? ""}|${time.fromAllDay ? 1 : 0}|${time.toAllDay ? 1 : 0}`;
const pad2 = (value: number) => String(value).padStart(2, "0");
/** Reads "9", "930", "9:30", "09.30" or a 24-hour "21:30"; hours above 12 pick PM, 0 is 12 AM. */
export function datePickerParseTime(raw: string): { hours: number; minutes: number; period?: "AM" | "PM" } | null {
  const match = raw.trim().match(/^(\d{1,2})(?:[:.h]?(\d{2}))?$/i);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = match[2] ? Number(match[2]) : 0;
  if (hours > 23 || minutes > 59) return null;
  if (hours === 0) return { hours: 12, minutes, period: "AM" };
  if (hours > 12) return { hours: hours - 12, minutes, period: "PM" };
  return { hours, minutes };
}
export const datePickerTo24 = (hours: number, minutes: number, period: "AM" | "PM") => `${pad2((hours % 12) + (period === "PM" ? 12 : 0))}:${pad2(minutes)}`;
/** A 24-hour "HH:mm" as the field shows it ("09:30" + PM), or null when it is not one. */
export function datePickerFrom24(value: string | null): { text: string; period: "AM" | "PM" } | null {
  const match = value?.match(/^(\d{2}):(\d{2})$/);
  if (!match) return null;
  const hours = Number(match[1]);
  return { text: `${pad2(hours % 12 || 12)}:${match[2]}`, period: hours >= 12 ? "PM" : "AM" };
}
/**
 * Committing a time field's text (Enter, blur, a new AM/PM): empty clears the time, unreadable text is invalid (the
 * value stays), else the field shows "hh:mm" in the resolved period and `next` is the 24-hour time.
 */
export function datePickerCommitTime(raw: string, period: "AM" | "PM"):
  | { kind: "empty" }
  | { kind: "invalid" }
  | { kind: "time"; period: "AM" | "PM"; text: string; next: string } {
  if (!raw.trim()) return { kind: "empty" };
  const parsed = datePickerParseTime(raw);
  if (!parsed) return { kind: "invalid" };
  const resolvedPeriod = parsed.period ?? period;
  return { kind: "time", period: resolvedPeriod, text: `${pad2(parsed.hours)}:${pad2(parsed.minutes)}`, next: datePickerTo24(parsed.hours, parsed.minutes, resolvedPeriod) };
}

/* ───────────── DOM (focus and lookups) ───────────── */

/** The box a popover calendar sits against: a field's control box, else the anchor itself. */
export const datePickerAnchorBox = (anchor: HTMLElement | null | undefined) => anchor?.querySelector<HTMLElement>(".zen-input__control") ?? anchor ?? null;
/** The nearest `data-breakpoint` above the calendar (ZenProvider's, or a frame that only sets the attribute), or null. */
export const datePickerDomBreakpoint = (root: HTMLElement | null | undefined) => root?.parentElement?.closest("[data-breakpoint]")?.getAttribute("data-breakpoint") ?? null;
/** Back to the trigger: the anchor itself, else a field's own input (not a label tooltip or action before it), else the
 * anchor's first focusable element. */
export function datePickerFocusTrigger(anchor: HTMLElement | null | undefined) {
  (anchor?.matches("button, input, [tabindex]") ? anchor : anchor?.querySelector<HTMLElement>(".zen-input__native:not(:disabled)") ?? anchor?.querySelector<HTMLElement>("button, input, [tabindex]"))?.focus({ preventScroll: true });
}
/** The day view's month/year button, where focus lands after leaving Select-Month-Year. */
export const datePickerFocusMonthButton = (root: HTMLElement | null | undefined) => root?.querySelector<HTMLElement>("button.zen-date-picker__month")?.focus({ preventScroll: true });
/** Select-Month-Year opens on its month wheel. */
export const datePickerFocusWheel = (root: HTMLElement | null | undefined) => root?.querySelector<HTMLElement>(".zen-date-picker__wheel")?.focus({ preventScroll: true });
/** Whether focus is on the calendar's Cancel / Submit row. */
export const datePickerActionsHaveFocus = (root: HTMLElement | null | undefined) => Boolean(root?.querySelector(".zen-date-picker__actions")?.contains(document.activeElement));
/** After the arrow keys moved the day: focus the tab stop (datePickerTabbableDay) of the month at `panel`, scrolled into
 * view (a stacked calendar). */
export const datePickerFocusTabbableDay = (root: HTMLElement | null | undefined, panel: number) =>
  root?.querySelectorAll(".zen-date-picker__panels .zen-date-picker__calendar")[panel]?.querySelector<HTMLElement>(".zen-date-picker__day[tabindex='0']")?.focus();
/** After an inline Submit / Cancel turned both actions disabled: focus a selected day in the tab order, else the first
 * month's tab stop, so keyboard focus does not fall back to the page. */
export function datePickerFocusDayAfterAction(root: HTMLElement) {
  const days = root.querySelector(".zen-date-picker__panels");
  (days?.querySelector<HTMLElement>(".zen-date-picker__cell[aria-selected='true'] > .zen-date-picker__day[tabindex='0']") ?? days?.querySelector<HTMLElement>(".zen-date-picker__day[tabindex='0']"))?.focus({ preventScroll: true });
}

/* ───────────── DatePickerSheet ───────────── */

/** The sheet's formats in `locale`: a picked date ("Sep 30, 2026") and a range day ("Wed, Sep 30"). */
export const datePickerSheetFormats = (locale: string) => ({
  date: new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", year: "numeric" }),
  rangeDay: new Intl.DateTimeFormat(locale, { weekday: "short", month: "short", day: "numeric" }),
});
/** The range line of `header="selection"`: "Wed, Sep 2 – Sat, Sep 5", the start and a dash, or "No dates selected". */
export function datePickerSheetRangeText(range: DatePickerRange | null, formats: ReturnType<typeof datePickerSheetFormats>, t: ZenLabels) {
  if (!range?.start) return t.noDatesSelected;
  return range.end ? formats.rangeDay.formatRange(range.start, range.end) : `${formats.rangeDay.format(range.start)} –`;
}
