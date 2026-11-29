import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode, type Ref } from "react";
import { CalendarEventBlock, CalendarNowLine, useCalendarDevice, type CalendarDevice } from "../Calendar";
import { MINUTE, toDateOr, type CalendarDateInput } from "../Calendar/calendarDates";
import { useMergedRefs } from "../_shared/merge-refs";
import { useNested, type NestedOverrides } from "../_shared/nested";
import { useZenLabels, useZenLocale } from "../_shared/zen-context";
import { ScheduleResource } from "./Schedule";
import { scheduleGridScrollLeft, scheduleResourceGridModel } from "./model";
import type { ScheduleBookingData, ScheduleResourceData } from "./scheduleData";
import "./schedule.css";

export interface ScheduleResourceGridProps extends HTMLAttributes<HTMLDivElement> {
  /** The rows: people and rooms, in order. */
  resources: ScheduleResourceData[];
  /** The bookings, shifts and leave on them (by `resourceId`). */
  bookings?: ScheduleBookingData[];
  /** Figma Scale: `hours` (one day, a column per hour) or `days` (one week, Monday first). Default hours. */
  scale?: "hours" | "days";
  /** The day shown (Hours) or any day of the week shown (Days). Default: today. */
  date?: CalendarDateInput;
  /** First hour of the Hours scale (default 9). */
  startHour?: number;
  /** Hour the Hours scale ends at (default 17: eight working hours). */
  endHour?: number;
  /** The current time: the vertical now line while it is inside the range. Default: the device clock. */
  now?: CalendarDateInput;
  /** The day treated as today (the Days scale writes it in Accent). Default: `now`'s day. */
  today?: CalendarDateInput;
  /** The header of the resource column (default the locale's "Team & rooms"; "Team" on a phone). */
  resourcesLabel?: ReactNode;
  /** Pressing a bar: open the booking, anchored to `target`. Without it the bars are static. */
  onBookingClick?: (booking: ScheduleBookingData, target: HTMLElement) => void;
  /** The booking whose details are open: its bar shows State=Selected. */
  selectedBookingId?: string | null;
  /** Figma Device: `desktop` (200px resource column, the whole scale visible) or `mobile` (64px column, four hours or
   * three days visible: the track scrolls sideways and opens at the current hour or today). Default: from the
   * breakpoint. */
  device?: CalendarDevice;
  /** Names the grid (default: "Team & rooms" and the period). */
  "aria-label"?: string;
  /** Figma instance overrides of the rows' Resource and the bars (`{ "Row[alex]/Resource": { device: "mobile" } }`).
   * Written by Zen Studio. */
  overrides?: NestedOverrides;
  /** Ref to the root `<div>`. */
  ref?: Ref<HTMLDivElement>;
}

/**
 * Figma `Schedule/Resource-Grid` (16135:145822): a resource timeline. A Border box (`Color/Background/Surface/Default`, 1px
 * `Color/Border/Neutral/Pale/Default`, Corner-Radius/Base, clipped): a 40px header (the resource column's label and the
 * scale, Caption/Medium Neutral/Light; today in Accent on the Days scale) over rows of `.Primitives/Schedule/Resource`
 * beside their track (56 desktop, 64 mobile at Compact; a row grows with a larger density), split by Pale rules. Bookings
 * are `.Primitives/Calendar/Event-Block` bars: x = start on the scale × column + 2, width = length × column − 4, 4px from
 * the row's top and bottom; a bar that runs past the range scrolls with the track and is never squeezed to its edge; under
 * 80px it hides its time. A vertical `.Primitives/Calendar/Now-Line` crosses the tracks at now.
 *
 * Semantics: a `role="table"` — the header row's column headers, then per resource a row header and one cell with the
 * bars (buttons with `onBookingClick`, named by title and time). On a phone the resource column stays while the scale
 * scrolls.
 */
export function ScheduleResourceGrid({ resources, bookings = [], scale = "hours", date, startHour = 9, endHour = 17, now: nowProp, today: todayProp, resourcesLabel, onBookingClick, selectedBookingId = null, device: deviceProp, "aria-label": ariaLabel, overrides, className, style, ref, ...rest }: ScheduleResourceGridProps) {
  const t = useZenLabels();
  const locale = useZenLocale();
  const nest = useNested(overrides);
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const mergedRef = useMergedRefs(rootRef, ref);
  const device = useCalendarDevice(deviceProp, rootRef);
  const [clock, setClock] = useState(() => new Date());
  useEffect(() => { if (nowProp) return undefined; const timer = window.setInterval(() => setClock(new Date()), MINUTE); return () => window.clearInterval(timer); }, [nowProp]);
  const now = toDateOr(nowProp) ?? clock;
  const today = toDateOr(todayProp) ?? now;
  // The scroll box's width, measured after mount (0 until then: the model's unmeasured columns).
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const node = scrollRef.current;
    if (!node) return undefined;
    const measure = () => setWidth(node.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const grid = scheduleResourceGridModel({ resources, bookings, scale, date, startHour, endHour, now, today, device, width, ariaLabel, locale }, t);
  const { mobile, column, nowAt, nowInside } = grid;
  // A phone opens at the current hour (Figma Mobile shows 13:00 first at 13:15), or at today on the Days scale.
  useLayoutEffect(() => {
    const node = scrollRef.current;
    if (!node || !mobile || !nowInside) return;
    node.scrollLeft = scheduleGridScrollLeft(nowAt, column);
  }, [mobile, scale, column]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div {...rest} ref={mergedRef} className={["zen-schedule-grid", className].filter(Boolean).join(" ")} data-device={device} data-scale={scale} style={{ ...(grid.vars as CSSProperties), ...style }}>
      <span className="zen-schedule-grid__sizer" aria-hidden="true" />
      <div ref={scrollRef} className="zen-schedule-grid__scroll">
        <div className="zen-schedule-grid__table" role="table" aria-label={grid.label} aria-colcount={grid.columns.length + 1}>
          <div className="zen-schedule-grid__header" role="row">
            <span className={grid.cornerClass} role="columnheader">{resourcesLabel ?? grid.resourcesLabel}</span>
            {grid.columns.map((col) => (
              <span key={col.key} role="columnheader" className={grid.scaleClass} data-today={col.today}>
                {col.text}
              </span>
            ))}
          </div>
          <div className="zen-schedule-grid__body" role="rowgroup">
            {grid.rows.map(({ resource, name, ariaLabel: rowLabel, bars }) => (
              <div key={resource.id} className="zen-schedule-grid__row" role="row">
                <div className="zen-schedule-grid__resource" role="rowheader">
                  {nest("Resource", <ScheduleResource device={device} type={resource.kind} name={name} meta={resource.meta} avatarSrc={resource.avatarSrc} aria-label={rowLabel} />, resource.id)}
                </div>
                <div className="zen-schedule-grid__track" role="cell" aria-colspan={grid.columns.length}>
                  {grid.columns.map((col) => <span key={col.key} className="zen-schedule-grid__cell" aria-hidden="true" />)}
                  {bars.map(({ booking, from, span, time, showTime }) => nest("Booking", (
                    <CalendarEventBlock
                      key={booking.id}
                      className="zen-schedule-grid__bar"
                      style={{ "--zen-schedule-from": from, "--zen-schedule-span": span } as CSSProperties}
                      title={booking.title}
                      time={time}
                      showTime={showTime}
                      titleLines={1}
                      color={booking.color}
                      selected={booking.id === selectedBookingId}
                      aria-expanded={onBookingClick ? booking.id === selectedBookingId : undefined}
                      onClick={onBookingClick ? (click) => onBookingClick(booking, click.currentTarget) : undefined}
                    />
                  ), booking.id))}
                </div>
              </div>
            ))}
            {nowInside ? <CalendarNowLine orientation="vertical" className="zen-schedule-grid__now" style={{ "--zen-schedule-at": nowAt } as CSSProperties} /> : null}
          </div>
        </div>
      </div>
    </div>
  );
}
