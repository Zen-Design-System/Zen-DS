import { useMemo, useRef, type HTMLAttributes, type ReactNode, type Ref } from "react";
import { EmptyState } from "../EmptyState";
import "../Icon/core";
import { useMergedRefs } from "../_shared/merge-refs";
import { useNested, type NestedOverrides } from "../_shared/nested";
import { useZenLabels, useZenLocale } from "../_shared/zen-context";
import { CalendarAgendaItem, CalendarDate, useCalendarDevice, type CalendarDevice } from "./Calendar";
import { readEvents, toDateOr, type CalendarDateInput, type CalendarEventData } from "./calendarDates";
import { calendarAgendaModel } from "./model";
import "./calendar.css";

export interface CalendarAgendaProps extends HTMLAttributes<HTMLDivElement> {
  /** The events; they are listed day by day, all-day first, then by start time. */
  events?: CalendarEventData[];
  /** First day of the range ("2026-09-30" or a Date). Default: today. */
  from?: CalendarDateInput;
  /** How many days the range covers (default 7). Days without events are left out. */
  days?: number;
  /** Pressing an event: open its details, anchored to `target`. Without it the rows are static. */
  onEventClick?: (event: CalendarEventData, target: HTMLElement) => void;
  /** Figma Device: `desktop` (a date column beside each day's rows, in a bordered box) or `mobile` (a kicker over each
   * day's rows). Default: from the breakpoint. */
  device?: CalendarDevice;
  /** The day treated as today (Accent date and kicker, "Today ·"). Default: the device clock. */
  today?: CalendarDateInput;
  /** Shown when the range has no events. Default: an Empty-State Small, "No events". */
  empty?: ReactNode;
  /** Figma instance overrides of the rows it draws (`{ "Day[0]/Item[1]": { color: "teal" } }`). Written by Zen Studio. */
  overrides?: NestedOverrides;
  /** Ref to the root `<div>`. */
  ref?: Ref<HTMLDivElement>;
}

/**
 * Figma `Calendar/Agenda` (16128:1036): days in order, each with its events as `.Primitives/Calendar/Agenda-Item` rows.
 * Desktop: a Border box (`Color/Background/Surface/Default`, 1px `Color/Border/Neutral/Pale/Default`, Corner-Radius/Base)
 * of day rows (Padding Medium · Large, Gap/Large) split by Pale rules: a 48px date column (weekday in All-Caps/S, Large
 * date; Today in Accent) beside the rows (Gap/2XSmall). Mobile: per day a Body/Small/Bold kicker ("Today · Wed, Sep 30"
 * in Accent/Base, other days Neutral/Light), Gap/XSmall to its rows (Gap/3XSmall), Gap/Large between days.
 * Empty days are left out; a range without events shows an Empty-State.
 */
export function CalendarAgenda({ events = [], from, days = 7, onEventClick, device: deviceProp, today: todayProp, empty, overrides, className, ref, ...rest }: CalendarAgendaProps) {
  const t = useZenLabels();
  const locale = useZenLocale();
  const nest = useNested(overrides);
  const today = toDateOr(todayProp) ?? new Date();
  const list = useMemo(() => readEvents(events), [events]);
  const rootRef = useRef<HTMLDivElement>(null);
  const mergedRef = useMergedRefs(rootRef, ref);
  const device = useCalendarDevice(deviceProp, rootRef);
  const mobile = device === "mobile";
  const agenda = calendarAgendaModel({ events: list, from: toDateOr(from) ?? today, days, today, locale }, t);
  const root = (children: ReactNode, list = true) => (
    <div {...rest} ref={mergedRef} className={["zen-calendar-agenda", className].filter(Boolean).join(" ")} data-device={device} data-empty={list ? undefined : "true"}>{children}</div>
  );
  if (!agenda.groups.length) return root(empty ?? <EmptyState size="sm" title={t.noEvents} icon="icon-calendar-line">{t.noEventsDescription}</EmptyState>, false);
  return root(agenda.groups.map((group, dayIndex) => (
    <div key={group.key} className="zen-calendar-agenda__day" role="group" aria-label={group.name} data-today={group.isToday || undefined}>
      {mobile ? (
        <span className={agenda.kickerClass} aria-hidden="true">{group.kicker}</span>
      ) : (
        <span className="zen-calendar-agenda__date" aria-hidden="true">
          <span className={agenda.weekdayClass}>{group.weekday}</span>
          <CalendarDate size="lg" day={group.day.getDate()} state={group.isToday ? "today" : "default"} />
        </span>
      )}
      <ul className="zen-calendar-agenda__events" role="list">
        {group.items.map(({ event, start, end }, index) => (
          <li key={event.id}>
            {nest("Item", <CalendarAgendaItem
              device={device}
              start={start}
              end={end}
              title={event.title}
              meta={event.meta}
              color={event.color}
              attendees={event.attendees}
              onClick={onEventClick ? (click) => onEventClick(event.source, click.currentTarget) : undefined}
            />, `${dayIndex}-${index}`)}
          </li>
        ))}
      </ul>
    </div>
  )));
}
