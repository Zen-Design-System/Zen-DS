import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode, type Ref } from "react";
import { CalendarNowLine, useCalendarDevice, type CalendarColor, type CalendarDevice } from "../Calendar";
import { startOfDay, toDateOr, type CalendarDateInput } from "../Calendar/calendarDates";
import { useMergedRefs } from "../_shared/merge-refs";
import { useNested, type NestedOverrides } from "../_shared/nested";
import { useZenLabels, useZenLocale } from "../_shared/zen-context";
import { TimelineGanttBar, TimelineGanttLabel, TimelineItem, TimelineMilestone, type TimelineMarkerData } from "./Timeline";
import {
  timelineActivityDays, timelineEntryTime, timelineGanttGroups, timelineGanttModel, timelineGanttScrollLeft, timelineGanttToggle, timelineKicker,
  timelineKickerClass, timelineMilestonesModel,
} from "./model";
import "./timeline.css";

/* ── Timeline/Activity (16131:1311) ──────────────────────────────────────────────────────────────────────────────── */

/** One entry of an activity feed. */
export interface TimelineEntryData {
  id: string;
  /** When it happened ("2026-09-30T10:42" or a Date). */
  at: CalendarDateInput;
  /** Who did it (bold). */
  actor?: string;
  /** What happened, after the actor ("approved your leave request"). */
  title: string;
  /** One line of detail. */
  description?: string;
  /** A comment (text) or your own attachment node. */
  attachment?: ReactNode;
  /** The marker: Avatar when a person acted, Icon when the system did, Dot in compact logs; Tone is status. */
  marker?: TimelineMarkerData;
}

export interface TimelineActivityProps extends HTMLAttributes<HTMLDivElement> {
  /** The entries (any order): shown newest first, grouped by day. */
  entries: TimelineEntryData[];
  /** The day treated as today ("Today", "Yesterday" kickers). Default: the device clock. */
  today?: CalendarDateInput;
  /** Item size: `md` (default) or `sm` (a compact log). */
  size?: "md" | "sm" | "medium" | "small";
  /** Figma Device: `desktop` (640) or `mobile` (358); the items are the same. Default: from the breakpoint. */
  device?: CalendarDevice;
  /** Figma instance overrides of the items (`{ "Item[approve]/Marker": { tone: "positive" } }`). Written by Zen Studio. */
  overrides?: NestedOverrides;
  /** Ref to the root `<div>`. */
  ref?: Ref<HTMLDivElement>;
}

/**
 * Figma `Timeline/Activity` (16131:1311): an activity feed — day kickers (Body/Small/Bold, Neutral/Light: "Today",
 * "Yesterday", then the date) over `Timeline/Item` rows, kicker → items Gap/XSmall, day → day Gap/Large; each day's last
 * item has no connector. Newest first. A list per day, named by its kicker.
 */
export function TimelineActivity({ entries, today: todayProp, size = "md", device: deviceProp, overrides, className, ref, ...rest }: TimelineActivityProps) {
  const t = useZenLabels();
  const locale = useZenLocale();
  const nest = useNested(overrides);
  const rootRef = useRef<HTMLDivElement>(null);
  const mergedRef = useMergedRefs(rootRef, ref);
  const device = useCalendarDevice(deviceProp, rootRef);
  const today = toDateOr(todayProp) ?? new Date();
  const groups = useMemo(() => timelineActivityDays(entries), [entries]);
  const kicker = (day: Date) => timelineKicker(day, today, locale, t);
  return (
    <div {...rest} ref={mergedRef} className={["zen-timeline-activity", className].filter(Boolean).join(" ")} data-device={device}>
      {groups.map(({ day, items }) => {
        const label = kicker(day);
        return (
          <section key={day.toISOString()} className="zen-timeline-activity__day" aria-label={label}>
            <span className={timelineKickerClass} aria-hidden="true">{label}</span>
            <ul className="zen-timeline-activity__items" role="list">
              {items.map(({ entry, at }, index) => (
                <li key={entry.id}>
                  {nest("Item", <TimelineItem size={size} actor={entry.actor} title={entry.title} time={timelineEntryTime(at, locale)} description={entry.description} attachment={entry.attachment} marker={entry.marker} connector={index < items.length - 1} />, entry.id)}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/* ── Timeline/Milestones (16132:777) ─────────────────────────────────────────────────────────────────────────────── */

export interface TimelineMilestoneData {
  id: string;
  date: CalendarDateInput;
  title: string;
  /** Shown on the Current milestone. */
  description?: string;
}

export interface TimelineMilestonesProps extends HTMLAttributes<HTMLOListElement> {
  /** The milestones, in date order. */
  milestones: TimelineMilestoneData[];
  /** The day treated as today: milestones before it are Done, the first on or after it is Current, the rest Upcoming.
   * Default: the device clock. */
  today?: CalendarDateInput;
  /** The Current milestone by id, when it is not the date's (a late phase). */
  currentId?: string;
  /** Figma Device: `desktop` (a row; items share the width) or `mobile` (a column). Default: from the breakpoint. */
  device?: CalendarDevice;
  /** Ref to the root `<ol>`. */
  ref?: Ref<HTMLOListElement>;
}

/**
 * Figma `Timeline/Milestones` (16132:777): a row (desktop, Horizontal) or a column (phone, Vertical) of
 * `.Primitives/Timeline/Milestone` — Done ones in Accent, exactly one Current (with its description), the rest
 * Upcoming; the last one has no connector. A desktop box too narrow for 96px per milestone stacks them as the phone
 * does. An ordered list; the Current milestone carries `aria-current="step"`.
 */
export function TimelineMilestones({ milestones, today: todayProp, currentId, device: deviceProp, className, ref, ...rest }: TimelineMilestonesProps) {
  const locale = useZenLocale();
  const rootRef = useRef<HTMLOListElement>(null);
  const mergedRef = useMergedRefs(rootRef, ref);
  const device = useCalendarDevice(deviceProp, rootRef as never);
  const today = toDateOr(todayProp) ?? new Date();
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const node = rootRef.current;
    if (!node) return undefined;
    const measure = () => setWidth(node.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const model = timelineMilestonesModel({ milestones, today, currentId, device, width, locale });
  return (
    <ol {...rest} ref={mergedRef} className={["zen-timeline-milestones", className].filter(Boolean).join(" ")} data-device={device} data-layout={model.layout}>
      {model.items.map(({ milestone, status, date, description, connector }) => (
        <li key={milestone.id}>
          <TimelineMilestone orientation={model.orientation} status={status} date={date} title={milestone.title} description={description} connector={connector} />
        </li>
      ))}
    </ol>
  );
}

/* ── Timeline/Gantt (16136:859) ──────────────────────────────────────────────────────────────────────────────────── */

export interface TimelineTaskData {
  id: string;
  name: string;
  start: CalendarDateInput;
  /** End (exclusive). A milestone needs none: it sits on its start day. */
  end?: CalendarDateInput;
  /** `task` (default) or `milestone` (a diamond on its date). */
  kind?: "task" | "milestone";
  /** The workstream's colour (default brand). */
  color?: CalendarColor;
  /** The assignee (an Avatar XSmall in the task column; desktop only, the phone's column is too narrow). */
  assignee?: { src?: string; alt?: string };
}

export interface TimelineGroupData {
  id: string;
  name: string;
  tasks: TimelineTaskData[];
}

export interface TimelineGanttProps extends HTMLAttributes<HTMLDivElement> {
  /** The plan: groups of tasks. A group's summary bar spans its tasks. */
  groups: TimelineGroupData[];
  /** First day of the scale (rounded to its Monday). Default: the Monday of the earliest task. */
  start?: CalendarDateInput;
  /** How many weeks the scale shows (default 9). */
  weeks?: number;
  /** The day treated as today: the vertical now line. Default: the device clock. */
  today?: CalendarDateInput;
  /** Pressing a task or milestone bar: open it, anchored to `target`. Without it the bars are static. */
  onTaskClick?: (task: TimelineTaskData, target: HTMLElement) => void;
  /** Groups collapsed at first (by id). */
  defaultCollapsed?: string[];
  /** Figma Device: `desktop` (240px task column, the whole scale) or `mobile` (128px column, three weeks visible; the
   * track scrolls and opens at today, else the plan's start). Default: from the breakpoint. */
  device?: CalendarDevice;
  /** Names the plan (default the locale's "Tasks"). */
  "aria-label"?: string;
  /** Figma instance overrides of the labels and bars (`{ "Bar[ui]": { color: "teal" } }`). Written by Zen Studio. */
  overrides?: NestedOverrides;
  /** Ref to the root `<div>`. */
  ref?: Ref<HTMLDivElement>;
}

/**
 * Figma `Timeline/Gantt` (16136:859): a Border box (`Color/Background/Surface/Default`, 1px Pale, Corner-Radius/Base,
 * clipped) — a 40px header ("Tasks" and the week starts, Caption/Medium Neutral/Light) over a task column of
 * `.Primitives/Timeline/Gantt-Label` rows (240, 128 on a phone) beside a track of 44px rows with week columns, Pale rules
 * outside the layout. `.Primitives/Timeline/Gantt-Bar` bars sit by date — x = days from the first column × day width + 2,
 * width = days × day width − 4, centred in the row — and keep their real dates past the edge (the track scrolls; never
 * squeezed). A group's Summary spans its tasks; the vertical `.Primitives/Calendar/Now-Line` marks today. On a phone,
 * milestone titles live in the task column only, and the 128px column drops the assignees (Figma Assignee off).
 *
 * Semantics: a `role="table"` — the week headers, then per row a row header (the label; a group's is a disclosure that
 * hides its tasks) and one cell with its bar (a button with `onTaskClick`).
 */
export function TimelineGantt({ groups, start: startProp, weeks = 9, today: todayProp, onTaskClick, defaultCollapsed = [], device: deviceProp, "aria-label": ariaLabel, overrides, className, style, ref, ...rest }: TimelineGanttProps) {
  const t = useZenLabels();
  const locale = useZenLocale();
  const nest = useNested(overrides);
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const mergedRef = useMergedRefs(rootRef, ref);
  const device = useCalendarDevice(deviceProp, rootRef);
  const mobile = device === "mobile";
  const today = startOfDay(toDateOr(todayProp) ?? new Date());
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set(defaultCollapsed));
  const plan = useMemo(() => timelineGanttGroups(groups, today), [groups, today.getTime()]); // eslint-disable-line react-hooks/exhaustive-deps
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
  const gantt = timelineGanttModel({ plan, start: startProp, weeks, today, device, width, collapsed, locale });
  const { weekStarts, week, todayAt, todayInside } = gantt;
  // A phone opens at today's week (else the plan's start, the scale's first column).
  useLayoutEffect(() => {
    const node = scrollRef.current;
    const left = timelineGanttScrollLeft({ mobile, todayInside, width, todayAt, week });
    if (!node || left === null) return;
    node.scrollLeft = left;
  }, [mobile, week]); // eslint-disable-line react-hooks/exhaustive-deps
  const cells = weekStarts.map((weekStart) => <span key={weekStart.key} className="zen-timeline-gantt__cell" aria-hidden="true" />);
  const rows: ReactNode[] = gantt.rows.map((row) => (row.level === "group" ? (
    <div key={row.key} className="zen-timeline-gantt__row" role="row">
      <div className="zen-timeline-gantt__label" role="rowheader">
        {nest("Label", <TimelineGanttLabel level="group" name={row.group.name} expanded={row.open} onToggle={() => setCollapsed((previous) => timelineGanttToggle(previous, row.group.id))} />, row.group.id)}
      </div>
      <div className="zen-timeline-gantt__track" role="cell">
        {cells}
        {nest("Bar", <TimelineGanttBar className="zen-timeline-gantt__bar" style={row.bar as CSSProperties} kind="summary" title={row.group.name} aria-hidden="true" />, row.group.id)}
      </div>
    </div>
  ) : (
    <div key={row.key} className="zen-timeline-gantt__row" role="row">
      <div className="zen-timeline-gantt__label" role="rowheader">{nest("Label", <TimelineGanttLabel level="task" name={row.task.name} assignee={mobile ? undefined : row.task.assignee} />, row.task.id)}</div>
      <div className="zen-timeline-gantt__track" role="cell">
        {cells}
        {nest("Bar", (
          <TimelineGanttBar className="zen-timeline-gantt__bar" style={row.bar as CSSProperties} kind={row.milestone ? "milestone" : "task"} color={row.task.color} title={row.task.name} hideTitle={row.milestone && mobile}
            aria-label={row.name} onClick={onTaskClick ? (click) => onTaskClick(row.task, click.currentTarget) : undefined} />
        ), row.task.id)}
      </div>
    </div>
  )));
  const vars = gantt.vars as CSSProperties;
  return (
    <div {...rest} ref={mergedRef} className={["zen-timeline-gantt", className].filter(Boolean).join(" ")} data-device={device} style={{ ...vars, ...style }}>
      <span className="zen-timeline-gantt__sizer" aria-hidden="true" />
      <div ref={scrollRef} className="zen-timeline-gantt__scroll">
        <div className="zen-timeline-gantt__table" role="table" aria-label={ariaLabel ?? t.tasks}>
          <div className="zen-timeline-gantt__header" role="row">
            <span className={gantt.cornerClass} role="columnheader">{t.tasks}</span>
            {weekStarts.map((weekStart) => <span key={weekStart.key} role="columnheader" className={gantt.scaleClass}>{weekStart.label}</span>)}
          </div>
          <div className="zen-timeline-gantt__body" role="rowgroup">
            {rows}
            {todayInside ? <CalendarNowLine orientation="vertical" className="zen-timeline-gantt__now" style={{ "--zen-timeline-at": todayAt } as CSSProperties} /> : null}
          </div>
        </div>
      </div>
    </div>
  );
}
