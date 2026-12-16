import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode, type Ref, type RefObject } from "react";
import { Icon } from "../Icon";
import { Button, IconButton } from "../Button";
import { Checkbox } from "../Checkbox";
import { Divider } from "../Divider";
import { InputField, InputLeadingTrailing } from "../Input";
import { useAnchoredPosition } from "../Popover/useAnchoredPosition";
import { useExclusivePopover } from "../Popover/useExclusivePopover";
import { useZen, useZenLabels, useZenLocale } from "../_shared/zen-context";
import { typographyStyles } from "../../tokens/typography.generated";
import "./date-picker.css";
import "../Icon/core";
import { useNested, type NestedOverrides } from "../_shared/nested";
import { useDismissableLayer } from "../_shared/layers";
import { useControllableState } from "../_shared/use-controllable-state";
import { useStableCallback } from "../_shared/use-stable-callback";
import { useMergedRefs } from "../_shared/merge-refs";
import { dataAttributes } from "../_shared/data-attributes";
import {
  DATE_PICKER_WHEEL_DRAG_START, datePickerActionsHaveFocus, datePickerAddMonths, datePickerAnchorBox, datePickerAriaLabel, datePickerCommitTime,
  DATE_PICKER_WHEEL_PITCH, datePickerDateKey, datePickerDaySelected, datePickerDayState, datePickerDomBreakpoint, datePickerEventCounts, datePickerFocusDayAfterAction,
  datePickerFocusMonthButton, datePickerFocusTabbableDay, datePickerFocusTrigger, datePickerFocusWheel, datePickerFrom24, datePickerHeaderModel,
  datePickerIsDisabled, datePickerItemModel, datePickerKeyTarget, datePickerMonthNames, datePickerMonthOffset, datePickerMonthShowing, datePickerMonthWeeks,
  datePickerMonthStart, datePickerMonths, datePickerNavIcon, datePickerNextRange, datePickerPrefersReducedMotion, datePickerSameSelection,
  datePickerSelectionKey, datePickerTabbableDay, datePickerTimeKey, datePickerWheelDelta, datePickerWheelEase,
  datePickerWheelKeyStep, datePickerWheelReleaseTarget, datePickerWheelResolve, datePickerWheelRows, datePickerWheelTrimSamples,
  datePickerWeekdayInitials, datePickerWeekdayNames, type DatePickerDevice, type DatePickerEvent, type DatePickerItemEvent, type DatePickerItemState, type DatePickerRange,
  type DatePickerSelection, type DatePickerTime, type DatePickerWheelSample,
} from "./model";

// The types and the calendar maths live in the web core (model.ts, shared with the Vue port).
export type { DatePickerDevice, DatePickerEvent, DatePickerEventColor, DatePickerItemEvent, DatePickerItemState, DatePickerRange, DatePickerTime } from "./model";

export interface DatePickerItemProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  day?: number | string;
  /** The full date of this day. It names the button in the locale ("Wednesday, September 30, 2026"); without it the
   * name is the locale's "Day N". The calendar passes it for every day. */
  date?: Date;
  state?: DatePickerItemState;
  /** Events on this day, drawn as dots under its circle (Figma `.Primitives/Date-Picker/Item/Event-List` 510:36577,
   *  4px under the day by Spacing/Gap/2XSmall, outside its fill): `true` or a count of brand dots, or one calendar colour
   *  per event (`["brand", "blue"]`, Figma `Event-Dot` Color). 1–4 dots (more show 4), 2px apart by Spacing/Gap/3XSmall.
   *  The day's name ends with the count ("…, 2 events"). */
  event?: DatePickerItemEvent;
  /** Medium 32px (default) or Small 24px; short (sm, md…) or Figma (small, medium…) spelling. Ignored on mobile. */
  size?: "md" | "sm" | "medium" | "small";
  /** `mobile`: `.Primitives/Mobile-Date-Picker/Item` (9921:3283), a square that fills its grid column (40px in the
   * component, 50px in the 350px table of a 390px phone) with the day in Body/Base/Medium; same states and tokens as desktop. */
  device?: DatePickerDevice;
}

/** The day primitive from `.Primitives/Date-Picker/Item` (455:33517): Medium 32px on Corner-Radius/Action/Small,
 * Small 24px on Corner-Radius/Action/XSmall. The button paints the In-Range strip, its label span the day.
 * State=Today carries `aria-current="date"` (the calendar sets it on today's day in every state, selected included). */
export function DatePickerItem({ day = "", date, state = "default", event = false, size: sizeProp = "md", device = "desktop", className, "aria-current": ariaCurrent, ...props }: DatePickerItemProps) {
  const t = useZenLabels();
  const locale = useZenLocale();
  const item = datePickerItemModel({ day, date, state, event, size: sizeProp, device, ariaCurrent, tabIndex: props.tabIndex, disabled: props.disabled }, t, locale);
  return (
    <button
      {...props}
      className={[item.className, className].filter(Boolean).join(" ")}
      {...item.attributes}
      type="button"
      tabIndex={item.tabIndex}
      disabled={item.disabled}
    >
      <span>{day}</span>
      {item.dots.length ? <span className="zen-date-picker__events" aria-hidden="true">{item.dots.map((color, index) => <i key={index} data-color={color === "brand" ? undefined : color} />)}</span> : null}
    </button>
  );
}

export interface DatePickerHeaderProps {
  month: Date;
  onPrevious?: () => void;
  onNext?: () => void;
  onMonthYearClick?: () => void;
  /** Figma Header Type: Interactive (month/year opens Select-Month-Year), Static (label only,
   * used by the Dual calendar) or Display (label only, no navigation slots). */
  type?: "interactive" | "static" | "display";
  /** Figma `Back` / `Next`. A hidden button keeps its 32px slot so the label stays centred (desktop). */
  back?: boolean;
  next?: boolean;
  /** `mobile` (Date-Picker/Mobile 9923:3576): month and year in Heading/Subheading at the start, Back and Next together
   * at the end; a hidden button leaves no slot. */
  device?: DatePickerDevice;
  /** Ref to the root `<div>` element. */
  ref?: Ref<HTMLDivElement>;
}

/** Monday-first narrow weekday names in `locale` (en M T W T F S S, vi T2 … CN). */
export const weekdayInitials = datePickerWeekdayInitials;

export function DatePickerHeader({ month, onPrevious, onNext, onMonthYearClick, type = "interactive", back = true, next = true, device = "desktop", ref, ...rest }: DatePickerHeaderProps) {
  const mobile = device === "mobile";
  const t = useZenLabels();
  const nest = useNested();
  const locale = useZenLocale();
  // Shown as two parts, month name then year; the accessible name is the locale's "Month YYYY" ("September 2026").
  // Mobile: the month and year in Heading/Subheading at the start (Date-Container 9923:3576), then Back and Next.
  const { label, fullLabel, labelStyle } = datePickerHeaderModel(month, mobile, locale);
  const slot = (show: boolean, direction: "previous" | "next") => show
    ? nest(direction === "previous" ? "Previous" : "Next", <IconButton className="zen-date-picker__nav" appearance="main" level="tertiary" size="sm" aria-label={direction === "previous" ? t.previousMonth : t.nextMonth} onClick={direction === "previous" ? onPrevious : onNext} icon={<Icon name={datePickerNavIcon(direction)} />} />)
    // Mobile has no centred label to balance: a hidden button leaves no slot.
    : mobile ? null : <span className="zen-date-picker__nav-slot" aria-hidden="true" />;
  const monthLabel = type === "interactive" ? (
    <button className={`zen-date-picker__month ${labelStyle}`} type="button" onClick={onMonthYearClick} aria-label={t.chooseMonthAndYear(fullLabel)}>
      <span>{label[0]}</span><span>{label[1]}</span>
    </button>
  ) : (
    // Display headers (the stacked list) title each month section: a heading under the sheet's h2, read by the outline.
    type === "display"
      ? <h3 className={`zen-date-picker__month ${labelStyle}`}><span>{label[0]}</span><span>{label[1]}</span></h3>
      : <span className={`zen-date-picker__month ${labelStyle}`} aria-live="polite"><span>{label[0]}</span><span>{label[1]}</span></span>
  );
  return (
    // A div, not <header>: outside a sectioning element a header is a banner landmark, and the stacked list has one per month.
    <div {...dataAttributes(rest)} ref={ref} className="zen-date-picker__header" data-type={type} data-device={mobile ? "mobile" : undefined}>
      {!mobile && type !== "display" ? slot(back, "previous") : null}
      {monthLabel}
      {mobile && type !== "display" ? slot(back, "previous") : null}
      {type !== "display" ? slot(next, "next") : null}
    </div>
  );
}

export interface DatePickerActionProps {
  /** Figma Action: `dual` (Cancel + Submit) or `single` (Submit only). */
  action?: "single" | "dual";
  /** Pressing Cancel (the Tertiary button). */
  onCancel?: () => void;
  /** Pressing Submit (the Primary button). */
  onApply?: () => void;
  /** Text of the Tertiary button. Default: the locale's "Cancel". */
  cancelLabel?: ReactNode;
  /** Text of the Primary button. Default: the locale's "Submit". */
  applyLabel?: ReactNode;
  /** Cancel in its Button/Main Disabled state, e.g. while there is nothing to cancel. */
  cancelDisabled?: boolean;
  /** Submit in its Button/Main Disabled state, e.g. until a range has its end date. */
  applyDisabled?: boolean;
  /** Ref to the root `<footer>` element. */
  ref?: Ref<HTMLElement>;
}

/** `.Primitives/Date-Picker/Action` (460:38871): Button/Main Small Tertiary "Cancel" + Primary "Submit", gap Spacing/Gap/XSmall. */
export function DatePickerAction({ action = "dual", onCancel, onApply, cancelLabel: cancelLabelProp, applyLabel: applyLabelProp, cancelDisabled, applyDisabled, ref, ...rest }: DatePickerActionProps) {
  const t = useZenLabels();
  const nest = useNested();
  const cancelLabel = cancelLabelProp === undefined ? t.cancel : cancelLabelProp;
  const applyLabel = applyLabelProp === undefined ? t.apply : applyLabelProp;
  return (
    <footer {...dataAttributes(rest)} ref={ref} className="zen-date-picker__actions">
      {action === "dual" ? nest("Cancel", <Button level="tertiary" size="sm" disabled={cancelDisabled} onClick={onCancel}>{cancelLabel}</Button>) : null}
      {nest("Submit", <Button level="primary" size="sm" disabled={applyDisabled} onClick={onApply}>{applyLabel}</Button>)}
    </footer>
  );
}

/**
 * Carousel-style wheel. `position` is a continuous index (a float): drag moves it 1:1 with the
 * pointer, release adds momentum and glides to the nearest row, wheel/trackpad input and keys move a
 * target the position eases towards. Rows are laid out absolutely from the position, so everything
 * slides instead of stepping.
 */
function WheelColumn({ id, label, value, count, format, onChange, align = "start" }: {
  /** Stable prefix of the option ids (the accessible `label` is translated). */
  id: string;
  label: string;
  value: number;
  /** Wrap modulo `count` (months); omit for an open-ended sequence (years). */
  count?: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
  align?: "start" | "end";
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const resolve = (index: number) => datePickerWheelResolve(index, count);
  const [position, setPosition] = useState(value);
  const motion = useRef({ position: value, target: value, frame: 0, last: 0, emitted: value });
  // Called from animation frames and listeners: always the latest props, without writing refs during render.
  const emitChange = useStableCallback(onChange);
  const resolveLatest = useStableCallback(resolve);

  const apply = (next: number) => {
    const state = motion.current;
    state.position = next;
    setPosition(next);
    const selected = resolveLatest(Math.round(next)) as number;
    if (selected !== state.emitted) {
      state.emitted = selected;
      emitChange(selected);
    }
  };
  // Frame-rate independent ease towards the target (critically damped feel, ~70ms time constant).
  const tick = (time: number) => {
    const state = motion.current;
    const dt = state.last ? Math.min(64, time - state.last) : 16;
    state.last = time;
    const step = datePickerWheelEase(state.position, state.target, dt);
    if (step.done) { state.frame = 0; state.last = 0; apply(step.position); return; }
    apply(step.position);
    state.frame = requestAnimationFrame(tick);
  };
  const glideTo = (target: number) => {
    const state = motion.current;
    state.target = target;
    if (datePickerPrefersReducedMotion()) { cancelAnimationFrame(state.frame); state.frame = 0; apply(target); return; }
    if (!state.frame) { state.last = 0; state.frame = requestAnimationFrame(tick); }
  };
  const stop = () => { cancelAnimationFrame(motion.current.frame); motion.current.frame = 0; motion.current.last = 0; };
  useEffect(() => stop, []);

  // Wheel / trackpad: move the target continuously (one mouse notch ≈ one row), snap once input rests.
  const glideFromWheel = useEffectEvent(glideTo);
  useEffect(() => {
    const list = listRef.current;
    if (!list) return undefined;
    let settle = 0;
    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      glideFromWheel(motion.current.target + datePickerWheelDelta(event.deltaY));
      window.clearTimeout(settle);
      settle = window.setTimeout(() => glideFromWheel(Math.round(motion.current.target)), 120);
    };
    list.addEventListener("wheel", handleWheel, { passive: false });
    return () => { list.removeEventListener("wheel", handleWheel); window.clearTimeout(settle); };
  }, []);

  // Press-and-hold drag with momentum. Capture starts after 4px so a plain press still clicks a row.
  const drag = useRef<{ pointerId: number; startY: number; startPosition: number; moved: boolean; samples: DatePickerWheelSample[] } | null>(null);
  const suppressClick = useRef(false);
  const [dragging, setDragging] = useState(false);
  const release = (event: ReactPointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    drag.current = null;
    setDragging(false);
    if (!current?.moved) return;
    suppressClick.current = true;
    glideTo(datePickerWheelReleaseTarget(motion.current.position, current.samples, event.timeStamp));
  };

  const { selectedIndex, rows } = datePickerWheelRows(position);
  return (
    <div
      ref={listRef}
      className="zen-date-picker__wheel"
      role="listbox"
      tabIndex={0}
      aria-label={label}
      aria-activedescendant={`${id}-${selectedIndex}`}
      data-align={align}
      data-dragging={dragging ? "true" : undefined}
      onKeyDown={(event) => {
        const step = datePickerWheelKeyStep(event.key);
        if (!step) return;
        event.preventDefault();
        glideTo(Math.round(motion.current.target) + step);
      }}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        drag.current = { pointerId: event.pointerId, startY: event.clientY, startPosition: motion.current.position, moved: false, samples: [{ y: event.clientY, t: event.timeStamp }] };
      }}
      onPointerMove={(event) => {
        const current = drag.current;
        if (!current || current.pointerId !== event.pointerId) return;
        const distance = event.clientY - current.startY;
        if (!current.moved) {
          if (Math.abs(distance) < DATE_PICKER_WHEEL_DRAG_START) return;
          current.moved = true;
          setDragging(true);
          stop();
          event.currentTarget.setPointerCapture(event.pointerId);
        }
        current.samples.push({ y: event.clientY, t: event.timeStamp });
        // Velocity from the last ~80ms of movement.
        datePickerWheelTrimSamples(current.samples, event.timeStamp);
        const next = current.startPosition - distance / DATE_PICKER_WHEEL_PITCH;
        motion.current.target = next;
        apply(next);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onClickCapture={(event) => {
        if (!suppressClick.current) return;
        suppressClick.current = false;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      {rows.map(({ index, selected, style }) => (
        <button
          key={index}
          id={`${id}-${index}`}
          type="button"
          role="option"
          aria-selected={selected}
          tabIndex={-1}
          className={`zen-date-picker__wheel-item ${typographyStyles["Heading/4"]}`}
          style={style}
          onClick={() => { glideTo(index); listRef.current?.focus(); }}
        >
          {format(resolve(index))}
        </button>
      ))}
    </div>
  );
}

export interface DatePickerMonthYearProps {
  month: Date;
  onSubmit?: (month: Date) => void;
  onCancel?: () => void;
  /** Ref to the month/year wheels `<div>` (the Cancel / Submit row follows it as a sibling). */
  ref?: Ref<HTMLDivElement>;
}

/** `.Primitives/Date-Picker/Calendar` Type=Select-Month-Year: the focused month/year header, a
 * month wheel and a year wheel (Heading/4, 5 visible rows), then Cancel / Submit. */
export function DatePickerMonthYear({ month, onSubmit, onCancel, ref, ...rest }: DatePickerMonthYearProps) {
  const t = useZenLabels();
  const locale = useZenLocale();
  const monthNames = useMemo(() => datePickerMonthNames(locale), [locale]);
  const [draftMonth, setDraftMonth] = useState(month.getMonth());
  const [draftYear, setDraftYear] = useState(month.getFullYear());
  const rootRef = useRef<HTMLDivElement>(null);
  const monthYearRef = useMergedRefs(rootRef, ref);
  useEffect(() => { datePickerFocusWheel(rootRef.current); }, []);
  return (
    <>
      <div {...dataAttributes(rest)} ref={monthYearRef} className="zen-date-picker__month-year">
        <header className="zen-date-picker__header" data-type="interactive" data-state="focused">
          <button className={`zen-date-picker__month ${typographyStyles["Body/Extra/Bold"]}`} type="button" onClick={onCancel} aria-label={t.backToCalendar}>
            <span>{monthNames[draftMonth]}</span><span>{draftYear}</span>
          </button>
        </header>
        <div className="zen-date-picker__wheels">
          <WheelColumn id="Month" label={t.month} value={draftMonth} count={12} format={(value) => monthNames[value]} onChange={setDraftMonth} />
          <WheelColumn id="Year" label={t.year} value={draftYear} format={String} onChange={setDraftYear} align="end" />
        </div>
      </div>
      <DatePickerAction action="dual" onCancel={onCancel} onApply={() => onSubmit?.(new Date(draftYear, draftMonth, 1))} />
    </>
  );
}

// The props docs read this default from here (the core's datePickerEmptyTime is the same value).
const emptyTime: DatePickerTime = { from: null, to: null, fromAllDay: false, toAllDay: false };

/** One time of the Time-Picker: Input/Text-Field Small ("hh:mm") with the AM/PM picker as its Leading-Trailing
 *  (Label + Dropdown). All day makes it Read-only: the times stay readable. */
function DatePickerTimeField({ label, value, allDay, onValueChange, device = "desktop" }: { label: string; value: string | null; allDay: boolean; onValueChange: (value: string | null) => void; device?: DatePickerDevice }) {
  const t = useZenLabels();
  const shown = datePickerFrom24(value);
  const [text, setText] = useState(shown?.text ?? "");
  const [period, setPeriod] = useState<"AM" | "PM">(shown?.period ?? "AM");
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    const next = datePickerFrom24(value);
    setText(next?.text ?? "");
    if (next) setPeriod(next.period);
    setInvalid(false);
  }, [value]);
  const commit = (raw: string, nextPeriod: "AM" | "PM") => {
    const result = datePickerCommitTime(raw, nextPeriod);
    if (result.kind === "empty") { setInvalid(false); if (value !== null) onValueChange(null); return; }
    if (result.kind === "invalid") { setInvalid(true); return; }
    setInvalid(false);
    setPeriod(result.period);
    setText(result.text);
    if (result.next !== value) onValueChange(result.next);
  };
  return (
    <InputField
      // Figma's Time-Picker fields are Small; on a phone fields stay full size (Medium), like every other input there.
      size={device === "mobile" ? "md" : "sm"}
      label={label}
      placeholder={t.timePlaceholder}
      inputMode="numeric"
      autoComplete="off"
      value={allDay ? "" : text}
      state={allDay ? "read-only" : undefined}
      error={invalid && !allDay ? t.invalidTime : undefined}
      onChange={(event) => { setText(event.target.value); if (invalid) setInvalid(false); }}
      onBlur={() => commit(text, period)}
      onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); commit(text, period); } }}
      trailing={(
        <InputLeadingTrailing
          label={period === "AM" ? t.timeAm : t.timePm}
          options={[{ value: "AM", label: t.timeAm }, { value: "PM", label: t.timePm }]}
          value={period}
          popoverLabel={label}
          interactive={!allDay}
          dropdown
          onValueChange={(next) => { const resolved = next === "PM" ? "PM" : "AM"; setPeriod(resolved); if (text.trim()) commit(text, resolved); }}
        />
      )}
    />
  );
}

export interface DatePickerTimePickerProps {
  /** Figma Type: `single` (From over To, one All day; the Single-Calendar) or `range` (From | To side by side, each with
   *  its own All day; the Dual-Calendar). */
  type?: "single" | "range";
  value: DatePickerTime;
  onValueChange: (time: DatePickerTime) => void;
  /** `mobile`: the time fields are Medium (phones keep full-size inputs); DatePicker passes its own `device`. */
  device?: DatePickerDevice;
  /** Ref to the root `<div>` element. */
  ref?: Ref<HTMLDivElement>;
}

/** Figma `.Primitives/Date-Picker/Time-Picker` (460:38628): Input/Text-Field Small times with an AM/PM picker and
 *  Checkbox/Text "All day", Spacing/Gap/Medium apart (Gap/XSmall between a range side's field and its checkbox). */
export function DatePickerTimePicker({ type = "single", value, onValueChange, device = "desktop", ref, ...rest }: DatePickerTimePickerProps) {
  const t = useZenLabels();
  const set = (patch: Partial<DatePickerTime>) => onValueChange({ ...value, ...patch });
  if (type === "range") {
    return (
      <div {...dataAttributes(rest)} ref={ref} className="zen-date-picker__time" data-type="range">
        <div className="zen-date-picker__time-side">
          <DatePickerTimeField device={device} label={t.timeFrom} value={value.from} allDay={Boolean(value.fromAllDay)} onValueChange={(from) => set({ from })} />
          <Checkbox label={t.allDay} checked={Boolean(value.fromAllDay)} onCheckedChange={(fromAllDay) => set({ fromAllDay })} />
        </div>
        <div className="zen-date-picker__time-side">
          <DatePickerTimeField device={device} label={t.timeTo} value={value.to} allDay={Boolean(value.toAllDay)} onValueChange={(to) => set({ to })} />
          <Checkbox label={t.allDay} checked={Boolean(value.toAllDay)} onCheckedChange={(toAllDay) => set({ toAllDay })} />
        </div>
      </div>
    );
  }
  const allDay = Boolean(value.fromAllDay);
  return (
    <div {...dataAttributes(rest)} ref={ref} className="zen-date-picker__time" data-type="single">
      <div className="zen-date-picker__time-fields">
        <DatePickerTimeField device={device} label={t.timeFrom} value={value.from} allDay={allDay} onValueChange={(from) => set({ from })} />
        <DatePickerTimeField device={device} label={t.timeTo} value={value.to} allDay={allDay} onValueChange={(to) => set({ to })} />
      </div>
      <Checkbox label={t.allDay} checked={allDay} onCheckedChange={(on) => set({ fromAllDay: on, toAllDay: on })} />
    </div>
  );
}

export interface DatePickerProps {
  /** Default true: DatePicker is the calendar panel itself. As a popover, pass `open` with `onOpenChange` (or `onClose`). */
  open?: boolean;
  /** Single mode, controlled: the selected date. With `showActions` it is the applied date; picks stay a draft until Submit. */
  value?: Date | null;
  /** Single mode, uncontrolled: the date selected at first. */
  defaultValue?: Date | null;
  /** Range mode, controlled: the selected range. With `showActions` it is the applied range; picks stay a draft until Submit. */
  range?: DatePickerRange | null;
  /** Range mode, uncontrolled: the range selected at first. */
  defaultRange?: DatePickerRange | null;
  /** First (left) visible month. */
  month?: Date;
  /** Called with each picked date; in range mode with the start, then again with the end (see `onRangeChange`). With
   * `showActions` a pick is a draft: read the applied value in `onApply`. */
  onValueChange?: (date: Date | null) => void;
  /** @deprecated Use onValueChange (same arguments). */
  onChange?: (date: Date | null) => void;
  /** Range mode: called with the new start (end = null) and again once the end date is picked. With `showActions`
   * these are drafts: read the applied range in `onApply`. */
  onRangeChange?: (range: DatePickerRange) => void;
  onMonthChange?: (month: Date) => void;
  /**
   * With `showActions`, pressing Submit (the Primary action) applies the picks, then closes a popover. Called with the
   * picked date (single mode; null in range mode) and the picked range (range mode; null in single mode). An
   * uncontrolled picker keeps what was applied and Cancel returns to it; a controlled one expects `value` / `range` to
   * follow. Inline, Submit is disabled until there is a change, and in range mode until the end date is picked.
   */
  onApply?: (value: Date | null, range: DatePickerRange | null, time?: DatePickerTime) => void;
  /**
   * With `showActions`, pressing Cancel (the Tertiary action) drops the picks made since the last Submit (the
   * calendar shows the applied value again), then calls this and closes a popover. Inline, Cancel is disabled while
   * there is nothing to drop. Escape and an outside click close a popover without applying, too.
   */
  onCancel?: () => void;
  /** Popover behaviour: called on a pointer-down outside the picker (and outside `anchorRef`), on
   * Escape, after a single date / a complete range is picked (without actions), and by the actions. */
  onClose?: () => void;
  /** Called with `false` wherever `onClose` is called (the `open` / `onOpenChange` pair of every Zen overlay). */
  onOpenChange?: (open: boolean) => void;
  /** The trigger. Pointer-downs on it are left to its own toggle; Escape returns focus to it. */
  anchorRef?: RefObject<HTMLElement | null>;
  /** Figma `Actions`: Cancel + Submit under the calendar. Picks are then a draft that Submit applies (`onApply`) and
   * Cancel drops (`onCancel`); without actions a pick applies at once. */
  showActions?: boolean;
  /** `.Primitives/Date-Picker/Action`: `dual` (Cancel + Submit, default) or `single` (Submit only). */
  action?: "single" | "dual";
  selectionMode?: "single" | "range";
  /** Figma Date-Picker/Single-Calendar or Date-Picker/Dual-Calendar (two consecutive months side by
   * side; Static headers with Back on the first and Next on the second). `stacked`: Date-Picker/Mobile Variant=Multiple
   * (9923:3574) — `monthCount` months one under another, Display headers (no Back / Next: the list scrolls), and one
   * weekday row that stays at the top of the scrolling box (`.Primitives/Date-Picker` 9923:2323 Option 2). */
  calendar?: "single" | "dual" | "stacked";
  /** `calendar="stacked"`: how many months follow the first one shown. Default 12. */
  monthCount?: number;
  /**
   * Figma Date-Picker/Mobile (9923:3576) primitives: `mobile` days fill the width (square cells in Body/Base/Medium,
   * `.Primitives/Mobile-Date-Picker/Item` 9921:3283) under a Heading/Subheading month with Back / Next at the end,
   * Spacing/Gap/XLarge apart (Gap/XSmall for the dual calendar, whose months stack Gap/Medium apart). Unset, an inline
   * calendar follows the breakpoint (the nearest `data-breakpoint`, else ZenProvider) and a popover stays `desktop`
   * (Figma has no mobile popover). A `mobile` popover spans its containing block (a DateField's width).
   */
  device?: DatePickerDevice;
  /**
   * Figma `Time-Picker`: a Divider and `.Primitives/Date-Picker/Time-Picker` under the calendar — From / To times
   * (hh:mm + AM/PM) and All day; stacked on the single calendar, side by side on the dual one. Picking a date no longer
   * closes a popover (the times come next): pair it with `showActions`, whose Submit applies date and time together.
   */
  timePicker?: boolean;
  /** Controlled times (with `timePicker`); with `showActions` it is the applied time. */
  time?: DatePickerTime;
  /** Uncontrolled times at first. */
  defaultTime?: DatePickerTime;
  /** Called with each time change; with `showActions` it is a draft, read the applied one in `onApply`. */
  onTimeChange?: (time: DatePickerTime) => void;
  minDate?: Date;
  maxDate?: Date;
  /**
   * Days with events: dots under each day's circle (Figma `.Primitives/Date-Picker/Item` Event, `Event-List` 510:36577),
   * a date for one dot or `{ date, count, color }` for 1–4 in its calendar's colour (more show 4; a date listed twice
   * adds its dots; `color` is a Calendar hue, default `brand`). A month with dots opens up to hold them: the weekday row and weeks Spacing/Gap/Small apart.
   * The day's name says how many ("Thursday, October 1, 2026, 2 events"). Mark what the person is choosing around (a
   * busy day, a booked night).
   */
  events?: ReadonlyArray<Date | DatePickerEvent>;
  /**
   * The day the calendar treats as today: the Today ring (`.Primitives/Date-Picker/Item` State=Today) and the month it
   * opens on without a value. Default: the device clock. Pass your app's date when it is not the device's (a server or
   * business date, a demo world, a test).
   */
  today?: Date;
  /** Accessible name of the calendar. Default: the locale's "Choose date" ("Choose dates" for the dual calendar). Name an
   * inline calendar after what it sets ("Start date") when a form shows more than one. */
  "aria-label"?: string;
  /** id of a visible element that names the calendar (a heading or label next to an inline calendar); wins over `aria-label`. */
  "aria-labelledby"?: string;
  className?: string;
  /** Figma instance overrides: props of the month arrows, time and action buttons it draws, by layer (`{ "Actions/Submit": { level: "accent" }, "Header[0]/Previous": { appearance: "flat" } }`). Written by Zen Studio;
   *  app code sets the actions. */
  overrides?: NestedOverrides;
  /** Ref to the calendar surface (the root `<div>`, a popover or the inline group). */
  ref?: Ref<HTMLDivElement>;
}

/** Figma `Date-Picker/Single-Calendar` (895:31954) and `Date-Picker/Dual-Calendar` on the shared token and
 * Button primitives. The single calendar's month/year opens the Select-Month-Year state. It is
 * also the calendar surface used by Input/Date-Field. With `showActions` (Figma Actions,
 * `.Primitives/Date-Picker/Action` 460:38871) picks are a draft: Submit applies it through `onApply(value, range)`,
 * Cancel drops it (`onCancel`) and the calendar shows the applied `value` / `range` again.
 * As a popover (`onClose` / `onOpenChange` / `anchorRef`) it is the Single-Calendar surface: Color/Background/Popover/
 * Default, Color/Border/Popover/Subtle, Corner-Radius/3XLarge, Spacing/Padding/Medium and Effect/Popover. Inline (none of
 * those) it sits in the flow of its container with no surface, as Figma's in-place calendar (`.Primitives/Date-Picker/
 * Calendar` 478:30561, `Date-Picker/Mobile` 9923:3576: no fill, stroke or effect), so it never casts a popover shadow.
 * Semantics follow: the popover is a `role="dialog"`, the inline calendar a `role="group"` (part of the page, not a
 * window over it); both are named "Choose date" / "Choose dates" unless `aria-label` / `aria-labelledby` name them.
 * Today's day carries `aria-current="date"`. Each month is a `role="grid"` named by its month (weekday column headers, a
 * row per week, `aria-selected` on the days the selection covers). One day of each month is in the tab order (the selected day,
 * else today, else the month's first that can be picked); the arrow keys move it a day or a week, Home / End to the week's ends,
 * Page Up / Down a month and Shift+Page Up / Down a year, turning the month when the day leaves it (WAI-ARIA APG date
 * grid). */
export function DatePicker({
  open = true,
  value,
  defaultValue = null,
  range,
  defaultRange = null,
  month: controlledMonth,
  onValueChange,
  onChange,
  onRangeChange,
  onMonthChange,
  onApply,
  onCancel,
  onClose,
  onOpenChange,
  anchorRef,
  showActions = false,
  action = "dual",
  selectionMode = "single",
  calendar = "single",
  monthCount = 12,
  device: deviceProp,
  timePicker = false,
  time,
  defaultTime = emptyTime,
  onTimeChange,
  minDate,
  maxDate,
  events,
  today: todayProp,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  className,
  overrides,
  ref, ...dataRest
}: DatePickerProps) {
  const nest = useNested(overrides);
  const t = useZenLabels();
  const locale = useZenLocale();
  const weekdays = useMemo(() => weekdayInitials(locale), [locale]);
  const weekdayNames = useMemo(() => datePickerWeekdayNames(locale), [locale]);
  // Events per day (dateKey → count), for the dots under each day.
  const eventCounts = useMemo(() => datePickerEventCounts(events), [events]);
  // The app's today when given, else the device clock (read each render, so an open calendar crosses midnight).
  const today = todayProp ?? new Date();
  // The applied value / range / time: the prop when controlled (null = controlled "none"), else kept here. No onChange:
  // picks call onValueChange / onRangeChange / onTimeChange themselves, also while they are only a draft.
  const [appliedDate, setAppliedDate] = useControllableState<Date | null>({ value, defaultValue, name: "DatePicker value" });
  const [appliedRange, setAppliedRange] = useControllableState<DatePickerRange | null>({ value: range, defaultValue: defaultRange, name: "DatePicker range" });
  const [internalMonth, setInternalMonth] = useState<Date>(() => datePickerMonthStart(value ?? defaultValue ?? range?.start ?? defaultRange?.start ?? today));
  const [view, setView] = useState<"days" | "month-year">("days");
  // The applied selection; with actions, picks are a draft over it until Submit (null: no draft, show the applied one).
  const applied: DatePickerSelection = { date: appliedDate, range: appliedRange };
  const [draft, setDraft] = useState<DatePickerSelection | null>(null);
  const shown = showActions && draft ? draft : applied;
  const selected = shown.date;
  const rangeStart = shown.range?.start ?? null;
  const rangeEnd = shown.range?.end ?? null;
  // Times follow the same draft rule as dates.
  const [appliedTime, setAppliedTime] = useControllableState<DatePickerTime>({ value: time, defaultValue: defaultTime, name: "DatePicker time" });
  const [draftTime, setDraftTime] = useState<DatePickerTime | null>(null);
  const shownTime = showActions && draftTime ? draftTime : appliedTime;
  const timeDirty = Boolean(timePicker && showActions && draftTime && datePickerTimeKey(draftTime) !== datePickerTimeKey(appliedTime));
  const dirty = Boolean(showActions && draft && !datePickerSameSelection(draft, applied, selectionMode)) || timeDirty;
  // A new applied value (Submit, a controlled change such as a date typed into the field) replaces any draft.
  const appliedKey = datePickerSelectionKey(applied, selectionMode);
  useEffect(() => { setDraft(null); }, [appliedKey]);
  const appliedTimeKey = datePickerTimeKey(appliedTime);
  useEffect(() => { setDraftTime(null); }, [appliedTimeKey]);
  const changeTime = (next: DatePickerTime) => {
    if (showActions) setDraftTime(next);
    else setAppliedTime(next);
    onTimeChange?.(next);
  };
  const currentMonth = controlledMonth ? datePickerMonthStart(controlledMonth) : internalMonth;
  const months = useMemo(() => datePickerMonths(calendar, currentMonth, monthCount), [calendar, currentMonth, monthCount]);
  // Smooth view switch: the viewport height follows the measured content (CSS transitions it) and
  // the incoming view plays its enter animation — only after a switch, not on first open.
  const viewRef = useRef<HTMLDivElement>(null);
  const [viewHeight, setViewHeight] = useState<number>();
  const [switched, setSwitched] = useState(false);
  // The viewport clips only while a view switch plays: at rest, hover halos and focus rings (the All day Checkbox's 8px
  // halo) paint past its edge.
  const [switching, setSwitching] = useState(false);
  useLayoutEffect(() => {
    const node = viewRef.current;
    if (!node) return undefined;
    setViewHeight(node.offsetHeight);
    const observer = new ResizeObserver(() => setViewHeight(node.offsetHeight));
    observer.observe(node);
    return () => observer.disconnect();
  }, [view, open]);
  const switchView = (next: "days" | "month-year") => {
    setSwitched(true);
    setSwitching(true);
    setView(next);
    // The focused control unmounts with the old view; land on the month/year header of the day view.
    if (next === "days") requestAnimationFrame(() => datePickerFocusMonthButton(rootRef.current));
  };
  // Light dismiss, as a popover: pointer-down outside the surface and its trigger closes it.
  const rootRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useMergedRefs(rootRef, ref);
  // As a popover (absolutely positioned), sit 4px from the trigger's input box — or above it when
  // the trigger is near the bottom of the viewport. Inline (static) pickers are not moved.
  const placement = useAnchoredPosition(rootRef, open, { anchor: () => datePickerAnchorBox(anchorRef?.current) });
  const hasClose = Boolean(onClose || onOpenChange);
  // Inline: rendered in place (no close callback, no trigger) rather than as a popover. It drops the popover surface.
  const inline = !hasClose && !anchorRef;
  // Device: an inline calendar follows the nearest data-breakpoint (ZenProvider's, or a frame that only sets the attribute,
  // such as a phone preview), else the provider's breakpoint; a popover stays desktop unless `device` says otherwise.
  const zen = useZen();
  const [domBreakpoint, setDomBreakpoint] = useState<string | null>(null);
  useLayoutEffect(() => {
    if (open) setDomBreakpoint(datePickerDomBreakpoint(rootRef.current));
  }, [open, zen?.breakpoint]);
  const device: DatePickerDevice = deviceProp ?? (inline && (domBreakpoint ?? zen?.breakpoint) === "mobile" ? "mobile" : "desktop");
  /** Every close request: `onClose()` and `onOpenChange(false)`. */
  const requestClose = useStableCallback(() => { onClose?.(); onOpenChange?.(false); });
  // One popover at a time (shared with Popover): opening the calendar closes any other object's popover and vice versa.
  useExclusivePopover(open, hasClose ? requestClose : undefined, rootRef, anchorRef);
  const isOutside = useDismissableLayer(open, () => [rootRef.current, anchorRef?.current]);
  useEffect(() => {
    if (!open || !hasClose) return undefined;
    const handlePointerDown = (event: PointerEvent) => {
      if (!isOutside(event.target as Node | null)) return;
      requestClose();
    };
    // Escape while focus is still on the trigger (e.g. an input that opened it on focus).
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      const active = document.activeElement;
      if (active && anchorRef?.current?.contains(active)) requestClose();
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, hasClose, anchorRef]);
  // The day the arrow keys last moved to (it holds its month's tab stop), and the panel it takes focus in once it is drawn.
  const [activeDay, setActiveDay] = useState<Date | null>(null);
  const focusActiveDay = useRef<number | null>(null);
  useEffect(() => {
    if (focusActiveDay.current === null) return;
    const panel = focusActiveDay.current;
    focusActiveDay.current = null;
    datePickerFocusTabbableDay(rootRef.current, panel);
  });
  // Every opening starts on the day view and on the applied value (closing without Submit drops the draft).
  useEffect(() => { if (!open) { setView("days"); setSwitched(false); setDraft(null); setDraftTime(null); setActiveDay(null); } }, [open]);
  // …and on its month: a date typed into the field while the calendar was closed (or set by the app) is where it opens,
  // else today's month. Before paint, so the old month never flashes. A controlled `month` stays the caller's.
  // Only when it opens (deps: open): browsing months while open is the user's.
  const syncMonthOnOpen = useEffectEvent(() => {
    if (!controlledMonth) setInternalMonth(datePickerMonthStart(applied.date ?? applied.range?.start ?? today));
  });
  useLayoutEffect(() => {
    if (open) syncMonthOnOpen();
  }, [open]);
  const close = () => {
    requestClose();
    // Back to the trigger: the anchor itself, else a field's own input (not a label tooltip or action before it), else
    // the anchor's first focusable element.
    datePickerFocusTrigger(anchorRef?.current);
  };
  if (!open) return null;
  const setMonth = (next: Date) => {
    const resolved = datePickerMonthStart(next);
    setInternalMonth(resolved);
    onMonthChange?.(resolved);
  };
  const selectDate = (date: Date) => {
    if (datePickerIsDisabled(date, minDate, maxDate)) return;
    if (selectionMode === "range") {
      // A pick after a complete range (or the first one) starts a new range; the next completes it, in either order.
      const next: DatePickerRange = datePickerNextRange(rangeStart, rangeEnd, date);
      if (showActions) setDraft({ date: shown.date, range: next });
      else setAppliedRange(next);
      onValueChange?.(next.end ?? next.start);
      onChange?.(next.end ?? next.start);
      onRangeChange?.(next);
      // With a Time-Picker the times come after the dates, so a pick never closes the popover.
      if (next.end && !showActions && !timePicker) close();
      return;
    }
    if (showActions) setDraft({ date, range: shown.range });
    else setAppliedDate(date);
    onValueChange?.(date);
    onChange?.(date);
    if (!showActions && !timePicker) close();
  };
  // Inline, both actions turn disabled once nothing is left to apply or drop: keyboard focus on the one just pressed
  // would fall back to the page, so it moves to the calendar (the selected day, else the first day that can be picked).
  const finishAction = () => {
    if (hasClose) { close(); return; }
    const root = rootRef.current;
    if (!root || !datePickerActionsHaveFocus(root)) return;
    requestAnimationFrame(() => datePickerFocusDayAfterAction(root));
  };
  // Submit: the draft becomes the applied value (kept here when uncontrolled; a controlled parent follows onApply).
  const apply = () => {
    if (selectionMode === "range") setAppliedRange(shown.range);
    else setAppliedDate(shown.date);
    if (timePicker) setAppliedTime(shownTime);
    setDraft(null);
    setDraftTime(null);
    onApply?.(selectionMode === "range" ? null : shown.date, selectionMode === "range" ? shown.range : null, timePicker ? shownTime : undefined);
    finishAction();
  };
  // Cancel: drop the draft, so the calendar shows the applied value again.
  const cancel = () => {
    setDraft(null);
    setDraftTime(null);
    onCancel?.();
    finishAction();
  };
  // A range is applied whole: Submit waits for its end date.
  const complete = selectionMode !== "range" || !shown.range || shown.range.end !== null;
  const isDisabled = (date: Date) => datePickerIsDisabled(date, minDate, maxDate);
  const stateFor = (date: Date): DatePickerItemState => datePickerDayState(date, { selectionMode, rangeStart, rangeEnd, selected, today, minDate, maxDate });
  // One day per month is in the tab order; the arrow keys, Home / End and Page Up / Down move it (APG date grid), across
  // months too.
  const tabCandidates = [activeDay, ...(selectionMode === "range" ? [rangeStart, rangeEnd] : [selected]), today];
  const tabbableDays = months.map((month) => datePickerTabbableDay(month, tabCandidates, minDate, maxDate));
  const moveDay = (from: Date, event: ReactKeyboardEvent<HTMLButtonElement>) => {
    const target = datePickerKeyTarget(event, from, minDate, maxDate);
    if (!target) return;
    event.preventDefault();
    const firstMonth = datePickerMonthShowing(currentMonth, months.length, target);
    if (firstMonth !== currentMonth) setMonth(firstMonth);
    setActiveDay(target);
    focusActiveDay.current = datePickerMonthOffset(firstMonth, target);
  };
  const dual = calendar === "dual" || calendar === "stacked";
  const stacked = calendar === "stacked";
  // In a month's grid the weekday row is its column headers, named in full; the stacked calendar's one sticky row is drawn
  // for the eye only.
  const weekdayRow = (header: boolean) => (
    <div className="zen-date-picker__weekdays" role={header ? "row" : undefined} aria-hidden={stacked || undefined}>
      {weekdays.map((day, dayIndex) => <span key={`${day}-${dayIndex}`} role={header ? "columnheader" : undefined} aria-label={header ? weekdayNames[dayIndex] : undefined}>{day}</span>)}
    </div>
  );
  // A month is an APG grid: a row per week, a cell per day (aria-selected on the days the selection covers).
  const dayCell = (date: Date | null, dayIndex: number, tabbableDay: number | null) => {
    if (!date) return <span key={`blank-${dayIndex}`} className="zen-date-picker__cell" role="gridcell"><DatePickerItem device={device} state="blank" /></span>;
    const state = stateFor(date);
    return (
      <span key={date.toISOString()} className="zen-date-picker__cell" role="gridcell" aria-selected={datePickerDaySelected(state) || undefined}>
        <DatePickerItem device={device} day={date.getDate()} date={date} state={state} event={eventCounts.get(datePickerDateKey(date))} aria-current={datePickerDateKey(date) === datePickerDateKey(today) ? "date" : undefined} disabled={isDisabled(date)} tabIndex={datePickerDateKey(date) === tabbableDay ? 0 : -1} onClick={() => selectDate(date)} onKeyDown={(event) => moveDay(date, event)} />
      </span>
    );
  };
  return (
    <div {...dataAttributes(dataRest)}
      ref={surfaceRef}
      className={["zen-date-picker", className].filter(Boolean).join(" ")}
      // A popover is a dialog over the page; an inline calendar is a group within it.
      role={inline ? "group" : "dialog"}
      aria-label={datePickerAriaLabel(ariaLabel, ariaLabelledBy, dual, t)}
      aria-labelledby={ariaLabelledBy}
      data-calendar={calendar}
      data-device={device}
      data-view={view}
      data-placement={inline ? "inline" : "popover"}
      data-side={inline ? undefined : placement.side}
      style={inline ? undefined : placement.style}
      onKeyDown={(event) => {
        // An inner popover (the AM/PM picker) handles its own Escape first.
        if (event.key !== "Escape" || event.defaultPrevented) return;
        // Escape steps back out of Select-Month-Year first, then closes the popover. Either way the key is used up here
        // (preventDefault + stopPropagation), so a Dialog or Side Panel around the field stays open. Inline, on the day
        // view, there is nothing to close: Escape goes on to the page.
        if (view === "month-year") switchView("days");
        else if (hasClose) close();
        else return;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <div className="zen-date-picker__viewport" data-switching={switching || undefined} style={viewHeight === undefined ? undefined : { height: viewHeight + 8 }}
        onTransitionEnd={(event) => { if (event.target === event.currentTarget && event.propertyName === "height") setSwitching(false); }}>
        <div ref={viewRef} key={view} className={["zen-date-picker__view", switched ? "is-entering" : ""].filter(Boolean).join(" ")}
          onAnimationEnd={(event) => { if (event.target === event.currentTarget) setSwitching(false); }}>
          {view === "month-year" ? (
            <DatePickerMonthYear
              month={currentMonth}
              onCancel={() => switchView("days")}
              onSubmit={(next) => { setMonth(next); switchView("days"); }}
            />
          ) : (
            <>
              {stacked ? <div className={`zen-date-picker__sticky-weekdays ${typographyStyles["Body/Small/Medium"]}`}>{weekdayRow(false)}</div> : null}
              <div className="zen-date-picker__panels">
                {months.map((month, index) => (
                  <div className="zen-date-picker__panel" key={month.toISOString()}>
                    {nest("Header", <DatePickerHeader
                      month={month}
                      type={stacked ? "display" : dual ? "static" : "interactive"}
                      back={!dual || index === 0}
                      next={!dual || index === months.length - 1}
                      onPrevious={() => setMonth(datePickerAddMonths(currentMonth, -1))}
                      onNext={() => setMonth(datePickerAddMonths(currentMonth, 1))}
                      onMonthYearClick={() => switchView("month-year")}
                      device={device}
                    />, index)}
                    <div className={`zen-date-picker__calendar ${typographyStyles["Body/Small/Medium"]}`} role="grid" aria-label={datePickerHeaderModel(month, device === "mobile", locale).fullLabel} aria-multiselectable={selectionMode === "range" || undefined}>
                      {stacked ? null : weekdayRow(true)}
                      <div className="zen-date-picker__grid" role="rowgroup">
                        {datePickerMonthWeeks(month).map((week, weekIndex) => <div key={weekIndex} className="zen-date-picker__week" role="row">{week.map((date, dayIndex) => dayCell(date, dayIndex, tabbableDays[index]))}</div>)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              {timePicker ? <><Divider />{nest("Time-Picker", <DatePickerTimePicker type={dual ? "range" : "single"} value={shownTime} onValueChange={changeTime} device={device} />)}</> : null}
              {/* Inline there is nothing to close: the actions are live only while there is a draft to apply or drop. */}
              {showActions ? nest("Actions", <DatePickerAction action={action} onCancel={cancel} onApply={apply} cancelDisabled={!dirty && !hasClose} applyDisabled={!complete || (!dirty && !hasClose)} />) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
