import { computed, defineComponent, h, isVNode, onBeforeUnmount, onMounted, ref, watch, type PropType, type VNode } from "vue";
import {
  startOfDay, timelineActivityDays, timelineEntryTime, timelineGanttGroups, timelineGanttModel, timelineGanttScrollLeft, timelineGanttToggle, timelineKicker,
  timelineKickerClass, timelineMilestonesModel, toDateOr,
  type CalendarColor, type CalendarDateInput, type CalendarDevice, type TimelineItemSize,
} from "@zen-ds/core";
import { restAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { CalendarNowLine, useCalendarDevice } from "../Calendar/Calendar";
import { useZenLocale } from "../Provider/Provider";
import { TimelineGanttBar, TimelineGanttLabel, TimelineItem, TimelineMilestone, type TimelineMarkerData } from "./Timeline";

/*
 * The Timeline views (React: components/Timeline/TimelineViews.tsx): the Activity feed, the Milestones and the Gantt, on
 * the primitives in Timeline.ts. Their days, statuses, scale and bar places come from the core's Timeline model; the
 * device is Calendar's useCalendarDevice, and the Milestones' and Gantt's widths are measured after mount, as React's.
 */

const dateInput = [Date, String] as PropType<CalendarDateInput>;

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
  /** A comment (text) or your own attachment (a VNode). */
  attachment?: string | VNode;
  /** The marker: Avatar when a person acted, Icon when the system did, Dot in compact logs; Tone is status. */
  marker?: TimelineMarkerData;
}

export interface TimelineMilestoneData {
  id: string;
  date: CalendarDateInput;
  title: string;
  /** Shown on the Current milestone. */
  description?: string;
}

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

/** The element's width, measured after mount and on every resize (0 on the server and before mount). */
function useMeasuredWidth(element: () => HTMLElement | null) {
  const width = ref(0);
  let observer: ResizeObserver | undefined;
  onMounted(() => {
    const node = element();
    if (!node) return;
    const measure = () => { width.value = node.clientWidth; };
    measure();
    observer = new ResizeObserver(measure);
    observer.observe(node);
  });
  onBeforeUnmount(() => observer?.disconnect());
  return width;
}

/* ── Timeline/Activity (16131:1311) ──────────────────────────────────────────────────────────────────────────────── */

/**
 * Figma `Timeline/Activity` (16131:1311), React: TimelineActivity. An activity feed: day kickers ("Today", "Yesterday",
 * then the date) over `Timeline/Item` rows, newest first; each day's last item has no connector. A list per day, named
 * by its kicker. An entry's attachment is text (the comment box) or a VNode.
 */
export const TimelineActivity = defineComponent({
  name: "TimelineActivity",
  inheritAttrs: false,
  props: {
    /** The entries (any order): shown newest first, grouped by day. */
    entries: { type: Array as PropType<TimelineEntryData[]>, required: true },
    /** The day treated as today ("Today", "Yesterday" kickers). Default: the device clock. */
    today: dateInput,
    /** Item size: `md` (default) or `sm` (a compact log). */
    size: { type: String as PropType<TimelineItemSize>, default: "md" },
    /** Figma Device: `desktop` (640) or `mobile` (358); the items are the same. Default: from the breakpoint. */
    device: { type: String as PropType<CalendarDevice> },
  },
  setup(props, { attrs }) {
    const t = useZenLabels();
    const locale = useZenLocale();
    const root = ref<HTMLElement | null>(null);
    const device = useCalendarDevice(() => props.device, root);
    const days = computed(() => timelineActivityDays(props.entries));
    return () => {
      const today = toDateOr(props.today) ?? new Date();
      return h("div", { ...restAttrs(attrs), ref: root, class: ["zen-timeline-activity", attrs.class], style: attrs.style, "data-device": device.value }, days.value.map(({ day, items }) => {
        const label = timelineKicker(day, today, locale.value, t.value);
        return h("section", { key: day.toISOString(), class: "zen-timeline-activity__day", "aria-label": label }, [
          h("span", { class: timelineKickerClass, "aria-hidden": "true" }, label),
          h("ul", { class: "zen-timeline-activity__items", role: "list" }, items.map(({ entry, at }, index) => {
            const attachment = entry.attachment;
            return h("li", { key: entry.id }, [
              h(TimelineItem, {
                size: props.size,
                actor: entry.actor,
                title: entry.title,
                time: timelineEntryTime(at, locale.value),
                description: entry.description,
                attachment: typeof attachment === "string" ? attachment : undefined,
                marker: entry.marker,
                connector: index < items.length - 1,
              }, isVNode(attachment) ? { attachment: () => attachment } : undefined),
            ]);
          })),
        ]);
      }));
    };
  },
});

/* ── Timeline/Milestones (16132:777) ─────────────────────────────────────────────────────────────────────────────── */

/**
 * Figma `Timeline/Milestones` (16132:777), React: TimelineMilestones. A row (desktop) or a column (phone) of milestones:
 * Done ones in Accent, exactly one Current (with its description), the rest Upcoming; the last one has no connector. A
 * desktop box too narrow for 96px per milestone stacks them as the phone does. An ordered list; the Current milestone
 * carries `aria-current="step"`.
 */
export const TimelineMilestones = defineComponent({
  name: "TimelineMilestones",
  inheritAttrs: false,
  props: {
    /** The milestones, in date order. */
    milestones: { type: Array as PropType<TimelineMilestoneData[]>, required: true },
    /** The day treated as today: milestones before it are Done, the first on or after it is Current, the rest Upcoming.
     * Default: the device clock. */
    today: dateInput,
    /** The Current milestone by id, when it is not the date's (a late phase). */
    currentId: { type: String },
    /** Figma Device: `desktop` (a row; items share the width) or `mobile` (a column). Default: from the breakpoint. */
    device: { type: String as PropType<CalendarDevice> },
  },
  setup(props, { attrs }) {
    const locale = useZenLocale();
    const root = ref<HTMLElement | null>(null);
    const device = useCalendarDevice(() => props.device, root);
    const width = useMeasuredWidth(() => root.value);
    return () => {
      const model = timelineMilestonesModel({ milestones: props.milestones, today: toDateOr(props.today) ?? new Date(), currentId: props.currentId, device: device.value, width: width.value, locale: locale.value });
      return h("ol", { ...restAttrs(attrs), ref: root, class: ["zen-timeline-milestones", attrs.class], style: attrs.style, "data-device": device.value, "data-layout": model.layout }, model.items.map(({ milestone, status, date, description, connector }) => h("li", { key: milestone.id }, [
        h(TimelineMilestone, { orientation: model.orientation, status, date, title: milestone.title, description, connector }),
      ])));
    };
  },
});

/* ── Timeline/Gantt (16136:859) ──────────────────────────────────────────────────────────────────────────────────── */

/**
 * Figma `Timeline/Gantt` (16136:859), React: TimelineGantt. A bordered box: the header ("Tasks" and the week starts) over
 * a task column of Gantt-Label rows beside a track of week columns, with the bars placed by date (they keep their real
 * dates past the edge: the track scrolls). A group's Summary spans its tasks and its label collapses them; the vertical
 * Now-Line marks today. On a phone (128px column, three weeks visible) the track opens at today's week and milestone
 * titles live in the task column only. A `role="table"`; with `onTaskClick` the task and milestone bars are buttons.
 * `aria-label` names the plan (default the locale's "Tasks"); other attributes reach the root.
 */
export const TimelineGantt = defineComponent({
  name: "TimelineGantt",
  inheritAttrs: false,
  props: {
    /** The plan: groups of tasks. A group's summary bar spans its tasks. */
    groups: { type: Array as PropType<TimelineGroupData[]>, required: true },
    /** First day of the scale (rounded to its Monday). Default: the Monday of the earliest task. */
    start: dateInput,
    /** How many weeks the scale shows (default 9). */
    weeks: { type: Number, default: 9 },
    /** The day treated as today: the vertical now line. Default: the device clock. */
    today: dateInput,
    /** Pressing a task or milestone bar: open it, anchored to `target`. Without it the bars are static. */
    onTaskClick: { type: Function as PropType<(task: TimelineTaskData, target: HTMLElement) => void> },
    /** Groups collapsed at first (by id). */
    defaultCollapsed: { type: Array as PropType<string[]>, default: () => [] },
    /** Figma Device: `desktop` (240px task column, the whole scale) or `mobile` (128px column, three weeks visible; the
     * track scrolls and opens at today, else the plan's start). Default: from the breakpoint. */
    device: { type: String as PropType<CalendarDevice> },
  },
  setup(props, { attrs }) {
    const t = useZenLabels();
    const locale = useZenLocale();
    const root = ref<HTMLElement | null>(null);
    const scroll = ref<HTMLElement | null>(null);
    const device = useCalendarDevice(() => props.device, root);
    const collapsed = ref<ReadonlySet<string>>(new Set(props.defaultCollapsed));
    const width = useMeasuredWidth(() => scroll.value);
    // Without a `today` prop the clock is read again whenever the plan is worked out (React reads it on each render), so a
    // chart left open past midnight moves to the new day at its next change.
    const today = () => startOfDay(toDateOr(props.today) ?? new Date());
    const plan = computed(() => timelineGanttGroups(props.groups, today()));
    const gantt = computed(() => timelineGanttModel({
      plan: plan.value, start: props.start, weeks: props.weeks, today: today(), device: device.value, width: width.value, collapsed: collapsed.value, locale: locale.value,
    }));
    // A phone opens at today's week (else the plan's start, the scale's first column), once the track is measured and
    // whenever the device or the week's width changes (React: a layout effect on [mobile, week]). Two sources, not one
    // getter returning an array: a new array would count as a change on every recompute (a group's toggle, new groups)
    // and pull a scrolled track back to today.
    watch([() => device.value === "mobile", () => gantt.value.week], ([mobile, week]) => {
      const left = timelineGanttScrollLeft({ mobile, todayInside: gantt.value.todayInside, width: width.value, todayAt: gantt.value.todayAt, week });
      if (scroll.value && left !== null) scroll.value.scrollLeft = left;
    }, { flush: "post" });
    const cells = () => gantt.value.weekStarts.map((weekStart) => h("span", { key: weekStart.key, class: "zen-timeline-gantt__cell", "aria-hidden": "true" }));
    return () => {
      const model = gantt.value;
      const mobile = device.value === "mobile";
      const { "aria-label": ariaLabel, ...rest } = restAttrs(attrs);
      const rows = model.rows.map((row) => (row.level === "group"
        ? h("div", { key: row.key, class: "zen-timeline-gantt__row", role: "row" }, [
          h("div", { class: "zen-timeline-gantt__label", role: "rowheader" }, [
            h(TimelineGanttLabel, { level: "group", name: row.group.name, expanded: row.open, onToggle: () => { collapsed.value = timelineGanttToggle(collapsed.value, row.group.id); } }),
          ]),
          h("div", { class: "zen-timeline-gantt__track", role: "cell" }, [
            ...cells(),
            h(TimelineGanttBar, { class: "zen-timeline-gantt__bar", style: row.bar, kind: "summary", title: row.group.name, "aria-hidden": "true" }),
          ]),
        ])
        : h("div", { key: row.key, class: "zen-timeline-gantt__row", role: "row" }, [
          h("div", { class: "zen-timeline-gantt__label", role: "rowheader" }, [h(TimelineGanttLabel, { level: "task", name: row.task.name, assignee: mobile ? undefined : row.task.assignee })]),
          h("div", { class: "zen-timeline-gantt__track", role: "cell" }, [
            ...cells(),
            h(TimelineGanttBar, {
              class: "zen-timeline-gantt__bar",
              style: row.bar,
              kind: row.milestone ? "milestone" : "task",
              color: row.task.color,
              title: row.task.name,
              hideTitle: row.milestone && mobile,
              "aria-label": row.name,
              onClick: props.onTaskClick ? (click: MouseEvent) => props.onTaskClick?.(row.task, click.currentTarget as HTMLElement) : undefined,
            }),
          ]),
        ])));
      return h("div", { ...rest, ref: root, class: ["zen-timeline-gantt", attrs.class], "data-device": device.value, style: [model.vars, attrs.style] }, [
        h("span", { class: "zen-timeline-gantt__sizer", "aria-hidden": "true" }),
        h("div", { ref: scroll, class: "zen-timeline-gantt__scroll" }, [
          h("div", { class: "zen-timeline-gantt__table", role: "table", "aria-label": (ariaLabel as string | undefined) ?? t.value.tasks }, [
            h("div", { class: "zen-timeline-gantt__header", role: "row" }, [
              h("span", { class: model.cornerClass, role: "columnheader" }, t.value.tasks),
              ...model.weekStarts.map((weekStart) => h("span", { key: weekStart.key, role: "columnheader", class: model.scaleClass }, weekStart.label)),
            ]),
            h("div", { class: "zen-timeline-gantt__body", role: "rowgroup" }, [
              ...rows,
              model.todayInside ? h(CalendarNowLine, { orientation: "vertical", class: "zen-timeline-gantt__now", style: { "--zen-timeline-at": model.todayAt } }) : null,
            ]),
          ]),
        ]),
      ]);
    };
  },
});
