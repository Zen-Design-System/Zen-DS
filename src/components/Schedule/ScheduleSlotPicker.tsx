import { useId, useMemo, useRef, type HTMLAttributes, type Ref } from "react";
import { CalendarWeekStrip, useCalendarDevice, type CalendarDevice } from "../Calendar";
import { toDateOr, type CalendarDateInput } from "../Calendar/calendarDates";
import { useControllableState } from "../_shared/use-controllable-state";
import { useMergedRefs } from "../_shared/merge-refs";
import { useNested, type NestedOverrides } from "../_shared/nested";
import { useZenLabels, useZenLocale } from "../_shared/zen-context";
import { ScheduleSlot } from "./Schedule";
import { scheduleSlotDays, scheduleSlotPickerModel, scheduleSlotsRead, scheduleSlotStartDay, type ScheduleSlotRead } from "./model";
import type { ScheduleSlotData } from "./scheduleData";
import "./schedule.css";

export interface ScheduleSlotPickerProps extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> {
  /** The bookable times (any days); a day shows its slots in time order. */
  slots: ScheduleSlotData[];
  /** The days to offer (desktop columns, the phone's week strip). Default: the days the slots fall on, at most five. */
  days?: CalendarDateInput[];
  /** The chosen slot's id (controlled). */
  value?: string | null;
  /** The chosen slot at first (uncontrolled). */
  defaultValue?: string | null;
  /** Called with the slot the person picks. The confirm action ("Book 10:00") belongs to the page or sheet footer. */
  onValueChange?: (id: string, slot: ScheduleSlotData) => void;
  /** Phone: the day the slots show (controlled). Default: the chosen slot's day, else the first day. */
  day?: CalendarDateInput;
  /** Phone: called with the day picked on the week strip. */
  onDayChange?: (day: Date) => void;
  /** The day treated as today ("Today" in Accent). Default: the device clock. */
  today?: CalendarDateInput;
  /** Figma Device: `desktop` (day columns) or `mobile` (a week strip, then Morning / Afternoon groups of three per row,
   * 44px touch targets). Default: from the breakpoint. */
  device?: CalendarDevice;
  /** Names the times (default the locale's "Available times"). */
  "aria-label"?: string;
  /** The radios' group name (default a generated one). */
  name?: string;
  /** Figma instance overrides of the slots (`{ "Slot[2026-10-01T10:00]": { size: "sm" } }`). Written by Zen Studio. */
  overrides?: NestedOverrides;
  /** Ref to the root `<div>`. */
  ref?: Ref<HTMLDivElement>;
}

/**
 * Figma `Schedule/Slot-Picker` (16135:14046): a booking picker, one `.Primitives/Schedule/Slot` chosen at a time (a radio
 * group). Desktop: day columns Gap/Small apart, each a header (weekday Caption/Medium Neutral/Light — "Today" in
 * Accent/Base — over the date in Body/Base/Medium) and its slots Gap/XSmall, filling the column. Mobile: a Calendar/
 * Week-Strip (Dot) Gap/Medium over Morning / Afternoon / Evening groups — a Body/Small/Bold Light kicker, Gap/XSmall, then
 * slots three per row Gap/Small apart. Booked or past times are Disabled, struck through, still in place. Each radio is
 * named with its day and time; the arrow keys move between them.
 */
export function ScheduleSlotPicker({ slots, days: daysProp, value, defaultValue = null, onValueChange, day: dayProp, onDayChange, today: todayProp, device: deviceProp, "aria-label": ariaLabel, name: nameProp, overrides, className, ref, ...rest }: ScheduleSlotPickerProps) {
  const t = useZenLabels();
  const locale = useZenLocale();
  const nest = useNested(overrides);
  const rootRef = useRef<HTMLDivElement>(null);
  const mergedRef = useMergedRefs(rootRef, ref);
  const device = useCalendarDevice(deviceProp, rootRef);
  const generated = useId();
  const name = nameProp ?? `zen-slots-${generated}`;
  const today = toDateOr(todayProp) ?? new Date();
  const [chosen, setChosen] = useControllableState<string | null>({ value, defaultValue, name: "ScheduleSlotPicker value" });
  const read = useMemo(() => scheduleSlotsRead(slots), [slots]);
  const days = useMemo(() => scheduleSlotDays(daysProp, read), [daysProp, read]);
  const [shownDay, setShownDay] = useControllableState<Date>({ value: toDateOr(dayProp), defaultValue: scheduleSlotStartDay(read, days, chosen, today), name: "ScheduleSlotPicker day" });
  const picker = scheduleSlotPickerModel({ read, days, shownDay, today, ariaLabel, locale }, t);
  const pick = (item: ScheduleSlotRead) => { setChosen(item.slot.id); onValueChange?.(item.slot.id, item.slot); };
  const slotOf = (item: (typeof picker.groups)[number]["items"][number], mobile: boolean) => nest("Slot", (
    <ScheduleSlot
      key={item.slot.id}
      className="zen-schedule-picker__slot"
      name={name}
      value={item.slot.id}
      time={item.time}
      size="md"
      checked={item.slot.id === chosen}
      disabled={item.slot.disabled}
      aria-label={item.label}
      onChange={() => pick(item)}
      data-mobile={mobile || undefined}
    />
  ), item.slot.id);

  if (device === "mobile") {
    return (
      <div {...rest} ref={mergedRef} className={["zen-schedule-picker", className].filter(Boolean).join(" ")} data-device="mobile">
        {nest("Week", <CalendarWeekStrip device="mobile" value={shownDay} today={today} events={picker.weekEvents}
          onValueChange={(next) => { setShownDay(next); onDayChange?.(next); }} aria-label={t.chooseDate} />)}
        <div className="zen-schedule-picker__groups" role="radiogroup" aria-label={picker.groupsLabel}>
          {picker.groups.length ? picker.groups.map((group) => (
            <div key={group.id} className="zen-schedule-picker__group" role="group" aria-label={group.label}>
              <span className={picker.kickerClass} aria-hidden="true">{group.label}</span>
              <div className="zen-schedule-picker__slots">{group.items.map((item) => slotOf(item, true))}</div>
            </div>
          )) : <span className={picker.noneClass}>{t.noTimes}</span>}
        </div>
      </div>
    );
  }

  return (
    <div {...rest} ref={mergedRef} role="radiogroup" aria-label={picker.label} className={["zen-schedule-picker", className].filter(Boolean).join(" ")} data-device="desktop">
      {picker.days.map((day) => (
        <div key={day.key} className="zen-schedule-picker__day" role="group" aria-label={day.label}>
          <span className="zen-schedule-picker__header" aria-hidden="true">
            <span className={picker.weekdayClass} data-today={day.isToday || undefined}>{day.weekday}</span>
            <span className={picker.dateClass}>{day.date}</span>
          </span>
          {day.slots.map((item) => slotOf(item, false))}
        </div>
      ))}
    </div>
  );
}
