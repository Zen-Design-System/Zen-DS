import type { IconName } from "../../icons/generated/names";
import { typographyStyles } from "../../tokens/typography.generated";
// The icons it names draw at once: the core set registers them (npm run icons:check).
import "../Icon/core";
import type { AvatarTheme } from "../Avatar/model";
import type { DockIconTheme } from "../DockIcon/model";
import type { ZenLabels } from "../_shared/labels";
import { scaleKey } from "../_shared/scale";
import { addDays, dayKey, formatShortDate, formatTime, startOfDay, startOfWeek, toDate, toDateOr, type CalendarColor, type CalendarDateInput } from "../Calendar/calendarDates";
import type { CalendarDevice } from "../Calendar/model";

/*
 * The Timeline's framework-free part (React: Timeline.tsx and TimelineViews.tsx; Vue: platforms/vue Timeline), on the
 * Calendar's date maths (calendarDates.ts): what the Marker, Item, Milestone, Gantt-Bar and Gantt-Label render for a set
 * of props, the Activity feed's days and kickers, the Milestones' statuses and layout, and the Gantt's scale, rows and
 * bar places. React and Vue keep their own data types (an entry's attachment is a node); the functions here take any
 * object of the same shape.
 */

const join = (...names: Array<string | false | null | undefined>) => names.filter(Boolean).join(" ");
const DAY = 86_400_000;

/** A marker's tone is status, never decoration: Accent the current or newest, Positive done / approved, Warning waiting /
 * due, Negative rejected / failed. */
export type TimelineTone = "neutral" | "accent" | "positive" | "warning" | "negative";

/** Figma Type of `.Primitives/Timeline/Marker`: `dot`, `icon` or `avatar`. */
export type TimelineMarkerType = "dot" | "icon" | "avatar";

/** What a marker draws besides its type (TimelineMarker's props, a TimelineMarkerData's fields). */
export interface TimelineMarkerLook {
  tone?: TimelineTone;
  icon?: IconName;
  avatarName?: string;
  avatarSrc?: string;
  avatarTheme?: Exclude<AvatarTheme, "photo">;
}

/* ── .Primitives/Timeline/Marker (16130:55) ──────────────────────────────────────────────────────────────────────── */

/** Dock-Icon themes and default icons per tone (Figma Marker Type=Icon). */
const ICON_TONE: Record<TimelineTone, { theme: DockIconTheme; icon: IconName }> = {
  neutral: { theme: "neutral", icon: "icon-edit-02-line" },
  accent: { theme: "accent", icon: "icon-message-chat-circle-line" },
  positive: { theme: "green", icon: "icon-check-line" },
  warning: { theme: "orange", icon: "icon-clock-line" },
  negative: { theme: "red", icon: "icon-flag-01-line" },
};

/**
 * `.Primitives/Timeline/Marker`: the root's attributes, and the Dock-Icon (Type=Icon) or Avatar (Type=Avatar) props it
 * draws; neither means the dot.
 */
export function timelineMarkerModel({ type = "dot", tone = "neutral", icon, avatarName = "", avatarSrc, avatarTheme = "teal" }: TimelineMarkerLook & { type?: TimelineMarkerType }) {
  return {
    attributes: { "data-type": type, "data-tone": tone, "aria-hidden": "true" as const },
    dockIcon: type === "icon" ? { size: "xs" as const, theme: ICON_TONE[tone].theme, background: "subtle" as const, icon: icon ?? ICON_TONE[tone].icon } : null,
    avatar: type === "avatar" ? { size: "xs" as const, src: avatarSrc, theme: avatarSrc ? "photo" as const : avatarTheme, background: "subtle" as const, alt: avatarName } : null,
  };
}

/* ── Timeline/Item (16131:1090) ──────────────────────────────────────────────────────────────────────────────────── */

export const timelineItemSizes = ["medium", "small"] as const;
export type TimelineItemSize = "md" | "sm" | "medium" | "small";

/**
 * `Timeline/Item`: its size, the marker it draws (the given one, else Icon Accent on Medium and Dot Neutral on Small) and
 * its parts' classes.
 */
export function timelineItemModel({ size: sizeProp = "md", marker }: { size?: TimelineItemSize; marker?: TimelineMarkerLook & { kind?: TimelineMarkerType } }) {
  const size = scaleKey(sizeProp, timelineItemSizes);
  const { kind, ...look } = marker ?? (size === "small" ? { kind: "dot" as const, tone: "neutral" as const } : { kind: "icon" as const, tone: "accent" as const });
  return {
    size,
    marker: { type: kind, ...look },
    titleClass: join("zen-timeline-item__title", typographyStyles["Body/Small/Regular"]),
    actorClass: typographyStyles["Body/Small/Bold"],
    timeClass: join("zen-timeline-item__time", typographyStyles["Caption/Regular"]),
    descriptionClass: join("zen-timeline-item__description", typographyStyles["Body/Small/Regular"]),
    commentClass: join("zen-timeline-item__comment", typographyStyles["Body/Small/Regular"]),
  };
}

/* ── .Primitives/Timeline/Milestone (16130:147) ──────────────────────────────────────────────────────────────────── */

export type TimelineMilestoneStatus = "done" | "current" | "upcoming";

/** `.Primitives/Timeline/Milestone`: the root's attributes (`aria-current="step"` on the Current one) and its parts' classes. */
export function timelineMilestoneModel({ status = "upcoming", orientation = "horizontal" }: { status?: TimelineMilestoneStatus; orientation?: "horizontal" | "vertical" }) {
  return {
    attributes: { "data-status": status, "data-orientation": orientation, "aria-current": status === "current" ? "step" as const : undefined },
    dateClass: join("zen-timeline-milestone__date", typographyStyles["Caption/Medium"]),
    titleClass: join("zen-timeline-milestone__title", typographyStyles[status === "current" ? "Body/Small/Bold" : "Body/Small/Medium"]),
    descriptionClass: join("zen-timeline-milestone__description", typographyStyles["Caption/Regular"]),
  };
}

/* ── .Primitives/Timeline/Gantt-Bar (16130:77) and Gantt-Label (16130:90) ────────────────────────────────────────── */

export type TimelineGanttBarKind = "task" | "summary" | "milestone";

/** `.Primitives/Timeline/Gantt-Bar`: the root's data attributes and the title's class. */
export function timelineGanttBarModel({ kind = "task", color = "brand" }: { kind?: TimelineGanttBarKind; color?: CalendarColor }) {
  return {
    attributes: { "data-kind": kind, "data-color": color },
    titleClass: join("zen-timeline-bar__title", typographyStyles["Caption/Bold"]),
  };
}

/** `.Primitives/Timeline/Gantt-Label`: the root's data attributes (`data-expanded` on a group) and the name's class. */
export function timelineGanttLabelModel({ level = "task", expanded = true }: { level?: "group" | "task"; expanded?: boolean }) {
  return {
    attributes: { "data-level": level, "data-expanded": level === "group" ? expanded : undefined },
    nameClass: join("zen-timeline-label__name", typographyStyles[level === "group" ? "Body/Small/Bold" : "Body/Small/Regular"]),
  };
}

/* ── Timeline/Activity (16131:1311) ──────────────────────────────────────────────────────────────────────────────── */

/** The Activity's kicker class (Body/Small/Bold). */
export const timelineKickerClass = join("zen-timeline-activity__kicker", typographyStyles["Body/Small/Bold"]);

/** The entries newest first, grouped by day (newest day first). */
export function timelineActivityDays<E extends { at: CalendarDateInput }>(entries: readonly E[]) {
  const read = entries.map((entry) => ({ entry, at: toDate(entry.at) })).sort((a, b) => b.at.getTime() - a.at.getTime());
  const byDay = new Map<number, typeof read>();
  for (const item of read) { const key = dayKey(item.at); byDay.set(key, [...(byDay.get(key) ?? []), item]); }
  return [...byDay.entries()].map(([key, items]) => ({ day: new Date(key), items }));
}

/** A day's kicker: "Today", "Yesterday", else the short date ("Mon, Sep 28"). */
export const timelineKicker = (day: Date, today: Date, locale: string, t: ZenLabels) =>
  dayKey(day) === dayKey(today) ? t.today : dayKey(day) === dayKey(addDays(today, -1)) ? t.yesterday : formatShortDate(day, locale);

/** An entry's time in the Item ("10:42"). */
export const timelineEntryTime = (at: Date, locale: string) => formatTime(at, locale);

/* ── Timeline/Milestones (16132:777) ─────────────────────────────────────────────────────────────────────────────── */

/** A day as the Milestones and the Gantt write it ("Sep 25"). */
export const timelineMonthDay = (date: Date, locale: string) => new Intl.DateTimeFormat(locale, { month: "short", day: "numeric" }).format(date);

/** The narrowest a milestone gets in a row (its title's longest word and padding): a narrower box stacks the milestones
 * in a column, as a phone does, instead of squeezing their titles. */
export const TIMELINE_MIN_MILESTONE = 96;

/**
 * `Timeline/Milestones`: whether they sit in a row (desktop, unless the measured `width` gives a milestone less than
 * 96px) or a column, and each one's status — before today Done, the first on or after today (or `currentId`) Current,
 * the rest Upcoming; all Done when none is current — its date label, description (Current only) and connector.
 */
export function timelineMilestonesModel<M extends { id: string; date: CalendarDateInput; description?: string }>({ milestones, today: todayInput, currentId, device, width, locale }: {
  milestones: readonly M[]; today: Date; currentId?: string; device: CalendarDevice; width: number; locale: string;
}) {
  const today = startOfDay(todayInput);
  const read = milestones.map((milestone) => ({ milestone, date: toDate(milestone.date) }));
  const current = currentId ?? read.find((item) => dayKey(item.date) >= dayKey(today))?.milestone.id;
  const currentIndex = read.findIndex((item) => item.milestone.id === current);
  const row = device === "desktop" && !(width > 0 && width / Math.max(1, read.length) < TIMELINE_MIN_MILESTONE);
  return {
    layout: row ? "row" as const : "column" as const,
    orientation: row ? "horizontal" as const : "vertical" as const,
    items: read.map(({ milestone, date }, index) => {
      const status: TimelineMilestoneStatus = index === currentIndex ? "current" : currentIndex < 0 || index < currentIndex ? "done" : "upcoming";
      return { milestone, status, date: timelineMonthDay(date, locale), description: status === "current" ? milestone.description : undefined, connector: index < read.length - 1 };
    }),
  };
}

/* ── Timeline/Gantt (16136:859) ──────────────────────────────────────────────────────────────────────────────────── */

/** The task column's width per device (px). */
export const TIMELINE_TASK_COLUMN = { desktop: 240, mobile: 128 } as const;
/** How many weeks fit the track before it scrolls, per device. */
export const TIMELINE_VISIBLE_WEEKS = { desktop: 9, mobile: 3 } as const;

/** A task as the Gantt reads it (React's and Vue's TimelineTaskData). */
type GanttTask = { id: string; start: CalendarDateInput; end?: CalendarDateInput; kind?: "task" | "milestone" };

/** The plan's groups with their tasks' dates and their own span (timelineGanttGroups). */
export type TimelineGanttPlan<G extends { tasks: readonly unknown[] }> = Array<{ group: G; tasks: Array<{ task: G["tasks"][number]; from: Date; to: Date }>; from: Date; to: Date }>;

/**
 * The plan's dates: each task's first day and its end (exclusive; a milestone or a task without an end takes one day),
 * and each group's span over its tasks (today when it has none).
 */
export function timelineGanttGroups<G extends { id: string; tasks: readonly GanttTask[] }>(groups: readonly G[], today: Date): TimelineGanttPlan<G> {
  return groups.map((group) => {
    const tasks = group.tasks.map((task) => {
      const from = startOfDay(toDate(task.start));
      const to = task.kind === "milestone" ? addDays(from, 1) : task.end ? toDate(task.end) : addDays(from, 1);
      return { task, from, to };
    });
    const from = tasks.length ? new Date(Math.min(...tasks.map((item) => item.from.getTime()))) : today;
    const to = tasks.length ? new Date(Math.max(...tasks.map((item) => item.to.getTime()))) : today;
    return { group, tasks, from, to };
  });
}

/** The collapsed groups with `id` shown or hidden. */
export function timelineGanttToggle(collapsed: ReadonlySet<string>, id: string): ReadonlySet<string> {
  const next = new Set(collapsed);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

/**
 * `Timeline/Gantt`: the scale (week starts from `start`'s Monday, else the earliest task's), the column and week widths
 * (the track's measured `width` shares the visible weeks, at least 56px each; unmeasured, 98px), today's place, and the
 * rows — a group, then its tasks while it is open — each with its bar's place (`--zen-timeline-from` days from the first
 * column, `--zen-timeline-span` days long) and a task's accessible name ("Wireframes, Sep 14 – Sep 25").
 */
export function timelineGanttModel<G extends { id: string; tasks: ReadonlyArray<GanttTask & { name: string }> }>({ plan, start, weeks, today: todayInput, device, width, collapsed, locale }: {
  plan: TimelineGanttPlan<G>; start?: CalendarDateInput; weeks: number; today: Date; device: CalendarDevice; width: number; collapsed: ReadonlySet<string>; locale: string;
}) {
  const today = startOfDay(todayInput);
  const earliest = plan.length ? new Date(Math.min(...plan.map((item) => item.from.getTime()))) : today;
  const scaleStart = startOfWeek(toDateOr(start) ?? earliest);
  const weekStarts = Array.from({ length: Math.max(1, weeks) }, (_, index) => addDays(scaleStart, index * 7));
  const visible = Math.min(weekStarts.length, TIMELINE_VISIBLE_WEEKS[device]);
  const taskColumn = TIMELINE_TASK_COLUMN[device];
  const week = Math.max(56, ((width || taskColumn + visible * 98) - taskColumn) / visible);
  const days = (date: Date) => (startOfDay(date).getTime() - scaleStart.getTime()) / DAY;
  const todayAt = days(today);
  const todayInside = todayAt >= 0 && todayAt <= weekStarts.length * 7;
  const bar = (from: Date, to: Date) => ({ "--zen-timeline-from": days(from), "--zen-timeline-span": Math.max(0, (to.getTime() - from.getTime()) / DAY) });
  const rows: Array<
    | { level: "group"; key: string; group: G; open: boolean; bar: ReturnType<typeof bar> }
    | { level: "task"; key: string; task: G["tasks"][number]; milestone: boolean; name: string; bar: ReturnType<typeof bar> }
  > = [];
  for (const { group, tasks, from, to } of plan) {
    const open = !collapsed.has(group.id);
    rows.push({ level: "group", key: group.id, group, open, bar: bar(from, to) });
    if (!open) continue;
    for (const { task, from: taskFrom, to: taskTo } of tasks) {
      const milestone = task.kind === "milestone";
      const name = `${task.name}, ${timelineMonthDay(taskFrom, locale)}${milestone ? "" : ` – ${timelineMonthDay(addDays(taskTo, -1), locale)}`}`;
      rows.push({ level: "task", key: task.id, task, milestone, name, bar: bar(taskFrom, taskTo) });
    }
  }
  return {
    weekStarts: weekStarts.map((date) => ({ key: date.toISOString(), label: timelineMonthDay(date, locale) })),
    taskColumn,
    week,
    todayAt,
    todayInside,
    rows,
    vars: { "--zen-timeline-task-column": `${taskColumn}px`, "--zen-timeline-week": `${week}px`, "--zen-timeline-weeks": weekStarts.length },
    scaleClass: join("zen-timeline-gantt__scale", typographyStyles["Caption/Medium"]),
    cornerClass: join("zen-timeline-gantt__corner", typographyStyles["Caption/Medium"]),
  };
}

/** Where a phone's track opens: today's week (else the scale's first column, left as it is). Null leaves it alone. */
export function timelineGanttScrollLeft({ mobile, todayInside, width, todayAt, week }: { mobile: boolean; todayInside: boolean; width: number; todayAt: number; week: number }) {
  if (!mobile || !todayInside || !width) return null;
  return Math.max(0, Math.floor(todayAt / 7) * week);
}
