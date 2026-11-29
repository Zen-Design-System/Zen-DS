import type { ZenLabels } from "../_shared/labels";
import { scaleKey } from "../_shared/scale";
import { typographyStyles } from "../../tokens/typography.generated";
// The icons it names draw at once: the core set registers them (npm run icons:check).
import "../Icon/core";
import type { AvatarTheme } from "../Avatar/model";
import { calendarTitle, dayKey, formatFullDate, formatTime, formatTimeRange, startOfDay, toDate, type CalendarDateInput } from "../Calendar/calendarDates";
import type { CalendarDevice } from "../Calendar/model";
import {
  columnsAt, minutesBetween, scaleColumns, stopStatus,
  type ScheduleBookingData, type ScheduleCardData, type ScheduleColor, type ScheduleResourceData, type ScheduleSlotData, type ScheduleStopData,
} from "./scheduleData";

/*
 * Schedule's framework-free part (React: components/Schedule/*.tsx; Vue: platforms/vue Schedule), beside its data types
 * and scale maths in scheduleData.ts and the Calendar's date maths (calendarDates.ts): what each primitive renders for a
 * set of props (Resource, Slot, Itinerary-Item, Hour-Label, Event-Card), and what each view draws — the Resource-Grid's
 * scale, rows and bars, the Itinerary's stops, the Slot-Picker's days and groups, the Day-Planner's rail and cards, and
 * the hour height that keeps its cards apart (DOM only).
 */

export type { ScheduleBookingData, ScheduleCardData, ScheduleColor, ScheduleResourceData, ScheduleSlotData, ScheduleStopData } from "./scheduleData";

/** Class names, the falsy ones left out. */
const join = (...names: Array<string | false | null | undefined>) => names.filter(Boolean).join(" ");

/* ── .Primitives/Schedule/Resource (16133:1070) ──────────────────────────────────────────────────────────────────── */

/** Figma Type of the Resource: a person (Avatar) or a room (Dock-Icon). */
export type ScheduleResourceType = "person" | "room";
/** The room's default icon (Figma: a building). */
export const SCHEDULE_ROOM_ICON = "icon-building-02-line";

/** `.Primitives/Schedule/Resource`: the avatar's name and props, the Dock-Icon's props, the parts' classes and the root's data attributes. */
export function scheduleResourceModel({ name, type = "person", avatarSrc, avatarTheme = "violet", device = "desktop" }: {
  name: unknown; type?: ScheduleResourceType; avatarSrc?: string; avatarTheme?: Exclude<AvatarTheme, "photo">; device?: CalendarDevice;
}) {
  const mobile = device === "mobile";
  return {
    mobile,
    /** The Avatar's name (its initials and accessible name): the name when it is text. */
    label: typeof name === "string" ? name : "",
    avatar: { size: "sm", src: avatarSrc, theme: (avatarSrc ? "photo" : avatarTheme) as AvatarTheme, background: "subtle" } as const,
    dockIcon: { size: "sm", theme: "neutral", background: "subtle" } as const,
    nameClass: join("zen-schedule-resource__name", typographyStyles[mobile ? "Caption/Medium" : "Body/Small/Medium"]),
    metaClass: join("zen-schedule-resource__meta", typographyStyles["Caption/Regular"]),
    attributes: { "data-device": device, "data-type": type },
  };
}

/* ── .Primitives/Schedule/Slot (16133:1087) ──────────────────────────────────────────────────────────────────────── */

/** ScheduleSlot's CSS / Figma sizes (its `data-size` values). */
export const scheduleSlotSizes = ["medium", "small"] as const;
/** Short (canonical) or long Figma spelling. */
export type ScheduleSlotSize = "md" | "sm" | "medium" | "small";

/** `.Primitives/Schedule/Slot`: the label's class (its text style by size) and data attributes. */
export function scheduleSlotModel({ size: sizeProp = "md", checked, disabled }: { size?: ScheduleSlotSize; checked?: boolean; disabled?: boolean }) {
  const size = scaleKey(sizeProp, scheduleSlotSizes);
  return {
    className: join("zen-schedule-slot", typographyStyles[size === "small" ? "Caption/Medium" : "Body/Small/Medium"]),
    attributes: { "data-size": size, "data-checked": checked || undefined, "data-disabled": disabled || undefined },
  };
}

/* ── .Primitives/Schedule/Itinerary-Item (16133:1131) ────────────────────────────────────────────────────────────── */

/** Figma Status of an Itinerary-Item. */
export type ScheduleStopStatus = "past" | "now" | "upcoming";

/** `.Primitives/Schedule/Itinerary-Item`: the parts' classes, whether the Now badge shows (and its props), the root's attributes. */
export function scheduleItineraryItemModel({ status = "upcoming" }: { status?: ScheduleStopStatus }) {
  return {
    startClass: join("zen-schedule-stop__start", typographyStyles["Body/Small/Bold"]),
    durationClass: join("zen-schedule-stop__duration", typographyStyles["Caption/Regular"]),
    titleClass: join("zen-schedule-stop__title", typographyStyles["Body/Base/Medium"]),
    metaClass: join("zen-schedule-stop__meta", typographyStyles["Caption/Regular"]),
    showBadge: status === "now",
    badge: { size: "sm", theme: "accent", background: "subtle" } as const,
    attributes: { "data-status": status, "aria-current": status === "now" ? ("step" as const) : undefined },
  };
}

/* ── .Primitives/Schedule/Hour-Label (16143:488) ─────────────────────────────────────────────────────────────────── */

/** `.Primitives/Schedule/Hour-Label`: the class (Caption/Bold when Now) and data attributes. */
export function scheduleHourLabelModel({ now = false }: { now?: boolean }) {
  return {
    className: join("zen-schedule-hour", typographyStyles[now ? "Caption/Bold" : "Caption/Medium"]),
    attributes: { "data-now": now || undefined },
  };
}

/* ── .Primitives/Schedule/Event-Card (16143:817) ─────────────────────────────────────────────────────────────────── */

/** `.Primitives/Schedule/Event-Card`: the ⋮'s name and icon, the clock icon, the parts' classes, which rows show, the root's data attributes. */
export function scheduleEventCardModel({ title, menuLabel, color = "brand", attendees, hasTime }: {
  title: unknown; menuLabel?: string; color?: ScheduleColor; attendees?: ReadonlyArray<unknown>; hasTime: boolean;
}, t: ZenLabels) {
  const showAttendees = Boolean(attendees?.length);
  return {
    menuName: menuLabel ?? t.actionsFor(typeof title === "string" ? title : ""),
    menuButton: { appearance: "flat", level: "secondary", size: "sm", icon: "icon-dots-vertical-line" } as const,
    timeIcon: "icon-clock-line" as const,
    titleClass: join("zen-schedule-card__title", typographyStyles["Body/Base/Medium"]),
    statusClass: join("zen-schedule-card__status", typographyStyles["Body/Small/Regular"]),
    timeClass: join("zen-schedule-card__time", typographyStyles["Caption/Medium"]),
    noteClass: join("zen-schedule-card__note", typographyStyles["Body/Small/Regular"]),
    /** The attendees and time row (without attendees an empty span keeps the time at the end). */
    showMeta: showAttendees || hasTime,
    showAttendees,
    attendees: { size: "sm", background: "subtle", max: 3, showMore: true } as const,
    attributes: { "data-color": color },
  };
}

/* ── Schedule/Resource-Grid (16135:145822) ───────────────────────────────────────────────────────────────────────── */

/** The resource column's width by device (Figma: 200 desktop, 64 mobile). */
export const SCHEDULE_RESOURCE_WIDTH = { desktop: 200, mobile: 64 } as const;
/** Hours the Hours scale shows at once (the rest scroll). */
export const SCHEDULE_VISIBLE_HOURS = { desktop: 8, mobile: 4 } as const;
/** The Days scale shows the week on desktop and three days on a phone (as Calendar's mobile 3-Day), scrolling the rest. */
export const SCHEDULE_VISIBLE_DAYS = { desktop: 7, mobile: 3 } as const;
/** The narrowest column that still holds its scale label ("09:00", "Wed 30") in the header's padding: narrower, it scrolls. */
export const SCHEDULE_MIN_COLUMN = { hours: 48, days: 64 } as const;
/** Below this width a bar hides its time (Figma: Show-Time off under 80px). */
export const SCHEDULE_SHOW_TIME_MIN = 80;

/**
 * `Schedule/Resource-Grid`: the scale's columns (header text, today on the Days scale), the column width (the measured
 * `width` of the scroll box split over the visible columns, never narrower than its label; unmeasured, 115px), the now
 * line's position (in columns) and whether it is inside the range, the grid's name, the root's CSS variables, and per
 * resource its row-header name and its bars (position and span in columns, the time text and whether it fits).
 */
export function scheduleResourceGridModel({ resources, bookings, scale, date, startHour, endHour, now, today, device, width, ariaLabel, locale }: {
  resources: readonly ScheduleResourceData[]; bookings: readonly ScheduleBookingData[]; scale: "hours" | "days"; date: CalendarDateInput | undefined;
  startHour: number; endHour: number; now: Date; today: Date; device: CalendarDevice; width: number; ariaLabel: string | undefined; locale: string;
}, t: ZenLabels) {
  const mobile = device === "mobile";
  const columns = scaleColumns(date ?? today, scale, startHour, endHour);
  const step = columns[0].end.getTime() - columns[0].start.getTime();
  const from = columns[0].start;
  // Column width: the box split over the visible columns (eight hours or the week on desktop; four hours or three days on
  // a phone), never narrower than its label.
  const visible = Math.min(columns.length, (scale === "days" ? SCHEDULE_VISIBLE_DAYS : SCHEDULE_VISIBLE_HOURS)[device]);
  const resourceWidth = SCHEDULE_RESOURCE_WIDTH[device];
  const column = Math.max(SCHEDULE_MIN_COLUMN[scale], ((width || resourceWidth + visible * 115) - resourceWidth) / visible);
  const nowAt = columnsAt(now, from, step);
  const read = bookings.map((booking) => ({ booking, start: toDate(booking.start), end: toDate(booking.end) }));
  const dayLabel = (day: Date) => `${new Intl.DateTimeFormat(locale, { weekday: "short" }).format(day)} ${day.getDate()}`;
  return {
    mobile,
    column,
    nowAt,
    nowInside: nowAt >= 0 && nowAt <= columns.length,
    label: ariaLabel ?? `${mobile ? t.team : t.teamAndRooms}, ${scale === "days" ? `${dayLabel(columns[0].start)} – ${dayLabel(columns[columns.length - 1].start)}` : new Intl.DateTimeFormat(locale, { weekday: "long", month: "long", day: "numeric" }).format(from)}`,
    resourcesLabel: mobile ? t.team : t.teamAndRooms,
    cornerClass: join("zen-schedule-grid__corner", typographyStyles["Caption/Medium"]),
    scaleClass: join("zen-schedule-grid__scale", typographyStyles["Caption/Medium"]),
    vars: { "--zen-schedule-resource-width": `${resourceWidth}px`, "--zen-schedule-column": `${column}px`, "--zen-schedule-columns": columns.length },
    columns: columns.map((col) => ({
      key: col.start.toISOString(),
      text: scale === "days" ? dayLabel(col.start) : new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(col.start),
      today: scale === "days" && dayKey(col.start) === dayKey(today) ? true : undefined,
    })),
    rows: resources.map((resource) => ({
      resource,
      /** On a phone the 64px column shows the short name and the row header is named in full. */
      name: mobile ? resource.shortName ?? resource.name.split(/\s+/)[0] : resource.name,
      ariaLabel: mobile ? resource.name : undefined,
      bars: read.filter((item) => item.booking.resourceId === resource.id).flatMap(({ booking, start, end }) => {
        const left = columnsAt(start, from, step);
        const right = columnsAt(end, from, step);
        if (right <= 0 || left >= columns.length) return [];
        const barWidth = (right - left) * column - 4;
        const time = booking.time ?? (scale === "days"
          ? [dayLabel(start).split(" ")[0], dayKey(new Date(end.getTime() - 1)) === dayKey(start) ? null : new Intl.DateTimeFormat(locale, { weekday: "short" }).format(new Date(end.getTime() - 1))].filter(Boolean).join(" – ")
          : formatTimeRange(start, end, locale));
        return [{ booking, from: left, span: right - left, time, showTime: barWidth >= SCHEDULE_SHOW_TIME_MIN }];
      }),
    })),
  };
}

/** Where a phone's track opens: the current hour's column (Figma Mobile shows 13:00 first at 13:15), or today's. */
export const scheduleGridScrollLeft = (nowAt: number, column: number) => Math.max(0, Math.floor(nowAt) * column);

/* ── Schedule/Itinerary (16135:13820) ────────────────────────────────────────────────────────────────────────────── */

/** `Schedule/Itinerary`: the kicker's class and each stop's start, duration, status at `now` and connector (off on the last). */
export function scheduleItineraryModel({ stops, now, locale }: { stops: readonly ScheduleStopData[]; now: Date; locale: string }, t: ZenLabels) {
  const read = stops.map((stop) => ({ stop, start: toDate(stop.start), end: toDate(stop.end) }));
  return {
    kickerClass: join("zen-schedule-itinerary__kicker", typographyStyles["Body/Small/Bold"]),
    stops: read.map(({ stop, start, end }, index) => ({
      stop,
      start: formatTime(start, locale),
      duration: t.minutes(minutesBetween(start, end)),
      status: stopStatus(start, end, now),
      connector: index < read.length - 1,
    })),
  };
}

/* ── Schedule/Slot-Picker (16135:14046) ──────────────────────────────────────────────────────────────────────────── */

/** A slot with its start read as a Date. */
export interface ScheduleSlotRead { slot: ScheduleSlotData; start: Date }

/** The slots in time order, their starts read. */
export const scheduleSlotsRead = (slots: readonly ScheduleSlotData[]): ScheduleSlotRead[] =>
  slots.map((slot) => ({ slot, start: toDate(slot.start) })).sort((a, b) => a.start.getTime() - b.start.getTime());

/** The days the picker offers: `days`, else the days the slots fall on, at most five. */
export function scheduleSlotDays(days: readonly CalendarDateInput[] | undefined, read: readonly ScheduleSlotRead[]) {
  if (days) return days.map((item) => startOfDay(toDate(item)));
  const keys = [...new Set(read.map((item) => dayKey(item.start)))].slice(0, 5);
  return keys.map((key) => new Date(key));
}

/** The phone's first day: the chosen slot's day, else the first day offered, else today. */
export function scheduleSlotStartDay(read: readonly ScheduleSlotRead[], days: readonly Date[], chosen: string | null, today: Date) {
  const chosenSlot = read.find((item) => item.slot.id === chosen);
  return chosenSlot ? startOfDay(chosenSlot.start) : days[0] ?? startOfDay(today);
}

/**
 * `Schedule/Slot-Picker`: the group's name, each slot's time and accessible name (its day, time and "unavailable"), the
 * desktop columns (weekday — "Today" — and date, and the day's slots) and the phone's day: its Morning / Afternoon /
 * Evening groups, the radio group's name and the week strip's dots (bookable slots).
 */
export function scheduleSlotPickerModel({ read, days, shownDay, today, ariaLabel, locale }: {
  read: readonly ScheduleSlotRead[]; days: readonly Date[]; shownDay: Date; today: Date; ariaLabel: string | undefined; locale: string;
}, t: ZenLabels) {
  const label = ariaLabel ?? t.availableTimes;
  const slot = (item: ScheduleSlotRead) => ({
    ...item,
    time: formatTime(item.start, locale),
    label: `${formatFullDate(item.start, locale)}, ${formatTime(item.start, locale)}${item.slot.disabled ? `, ${t.unavailable}` : ""}`,
  });
  const dayItems = read.filter((item) => dayKey(item.start) === dayKey(shownDay)).map(slot);
  return {
    label,
    weekdayClass: join("zen-schedule-picker__weekday", typographyStyles["Caption/Medium"]),
    dateClass: join("zen-schedule-picker__date", typographyStyles["Body/Base/Medium"]),
    kickerClass: join("zen-schedule-picker__kicker", typographyStyles["Body/Small/Bold"]),
    noneClass: join("zen-schedule-picker__none", typographyStyles["Body/Small/Regular"]),
    days: days.map((day) => {
      const isToday = dayKey(day) === dayKey(today);
      return {
        key: day.toISOString(),
        label: formatFullDate(day, locale),
        isToday,
        weekday: isToday ? t.today : new Intl.DateTimeFormat(locale, { weekday: "short" }).format(day),
        date: new Intl.DateTimeFormat(locale, { month: "short", day: "numeric" }).format(day),
        slots: read.filter((item) => dayKey(item.start) === dayKey(day)).map(slot),
      };
    }),
    groupsLabel: `${label}, ${formatFullDate(shownDay, locale)}`,
    groups: [
      { id: "morning", label: t.morning, items: dayItems.filter((item) => item.start.getHours() < 12) },
      { id: "afternoon", label: t.afternoon, items: dayItems.filter((item) => item.start.getHours() >= 12 && item.start.getHours() < 17) },
      { id: "evening", label: t.evening, items: dayItems.filter((item) => item.start.getHours() >= 17) },
    ].filter((group) => group.items.length),
    weekEvents: read.filter((item) => !item.slot.disabled).map((item) => ({ id: item.slot.id, title: "", start: item.start })),
  };
}

/* ── Schedule/Day-Planner (16143:1439) ───────────────────────────────────────────────────────────────────────────── */

/** The planner's starting hour height (px). */
export const SCHEDULE_HOUR_HEIGHT = 64;
/** The space kept between two cards (px). */
export const SCHEDULE_CARD_GAP = 8;

/** A card of the day with its dates read. */
export interface ScheduleCardRead { card: ScheduleCardData; start: Date; end: Date }

/** The cards on `day`, in start order. */
export const scheduleDayCards = (events: readonly ScheduleCardData[], day: Date): ScheduleCardRead[] =>
  events.map((card) => ({ card, start: toDate(card.start), end: toDate(card.end) }))
    .filter((item) => dayKey(item.start) === dayKey(day)).sort((a, b) => a.start.getTime() - b.start.getTime());

/**
 * `Schedule/Day-Planner`: the title (the day's month), the cards' list name, the rail's hours (the current one Now, on
 * today only), and each card's top and length in hours from the first hour, and its time.
 */
export function scheduleDayPlannerModel({ cards, day, today, now, startHour, endHour, locale }: {
  cards: readonly ScheduleCardRead[]; day: Date; today: Date; now: Date; startHour: number; endHour: number; locale: string;
}) {
  const hoursFrom = (date: Date) => (date.getTime() - day.getTime()) / 3_600_000 - startHour;
  const nowHour = dayKey(day) === dayKey(today) ? now.getHours() : -1;
  return {
    title: calendarTitle(day, "month", locale),
    titleClass: join("zen-schedule-planner__title", typographyStyles["Heading/3"]),
    /** The month selector beside the title (Button/Icon-Main Small Tertiary). */
    monthButton: { appearance: "main", level: "tertiary", size: "sm", icon: "icon-chevron-selector-vertical-line" } as const,
    listLabel: new Intl.DateTimeFormat(locale, { weekday: "long", month: "long", day: "numeric" }).format(day),
    hours: Array.from({ length: Math.max(1, endHour - startHour + 1) }, (_, index) => startHour + index)
      .map((hour) => ({ hour, label: `${String(hour).padStart(2, "0")}:00`, now: hour === nowHour })),
    cards: cards.map(({ card, start, end }) => ({ card, top: hoursFrom(start), length: (end.getTime() - start.getTime()) / 3_600_000, time: formatTimeRange(start, end, locale) })),
  };
}

/**
 * The hour height that keeps every card clear of the next one: each card's height measured without its minimum height,
 * over the hours to the next card's start (`tops`: each card's start in hours). DOM only.
 */
export function scheduleHourHeight(node: HTMLElement, tops: readonly number[]) {
  const elements = [...node.querySelectorAll<HTMLElement>(".zen-schedule-planner__card")];
  const heights = elements.map((element) => { const min = element.style.minHeight; element.style.minHeight = "0"; const height = element.offsetHeight; element.style.minHeight = min; return height; });
  let next = SCHEDULE_HOUR_HEIGHT;
  for (let index = 0; index + 1 < tops.length; index++) {
    const gap = tops[index + 1] - tops[index];
    if (gap > 0) next = Math.max(next, Math.ceil((heights[index] + SCHEDULE_CARD_GAP) / gap));
  }
  return next;
}
