import {
  computed, defineComponent, getCurrentInstance, h, onMounted, ref, toValue, watch,
  type ComputedRef, type MaybeRefOrGetter, type PropType, type SlotsType, type VNodeChild,
} from "vue";
import {
  calendarAgendaItemModel, calendarDateModel, calendarDayCellModel, calendarDayTileModel, calendarDevice, calendarDomBreakpoint, calendarEventBlockModel,
  calendarEventModel,
  type CalendarColor, type CalendarDateSize, type CalendarDateState, type CalendarDayCellState, type CalendarDevice,
} from "@zen-ds/core";
import { restAttrs } from "../../_shared/attrs";
import { useZen, useZenLabels } from "../../_shared/context";
import { resolveElement, type ElementSource } from "../../_shared/element-ref";
import { slotContent } from "../../_shared/slots";
import { AvatarStack } from "../Avatar/Avatar";
import { callListener } from "../Input/field";
import { VisuallyHidden } from "../VisuallyHidden/VisuallyHidden";

/*
 * The Calendar primitives (React: components/Calendar/Calendar.tsx): Event, Event-Block, Date, Now-Line, Day-Cell,
 * Agenda-Item and Day-Tile, and `useCalendarDevice`, which the views (and Schedule, Timeline) read their device with.
 * What each renders comes from the core's Calendar model; the date maths is the core's calendarDates.
 */

export {
  calendarColors, calendarTitle, calendarViews, shiftPeriod, toDate,
  type CalendarColor, type CalendarDateInput, type CalendarDevice, type CalendarEventData, type CalendarView,
} from "@zen-ds/core";

/** A node prop as Vue takes it: text (or a number) as the prop, anything else in the slot of the same name. */
const nodeProp = { type: [String, Number] as PropType<string | number> };
/** The prop's content: its slot when given, else the prop's text. */
const content = (slot: (() => VNodeChild) | undefined, value: string | number | undefined): VNodeChild => slotContent(slot) ?? value;
type Attrs = Record<string, unknown>;

/**
 * The device a view draws (React: useCalendarDevice): the `device` given, else the nearest `data-breakpoint` above `root`
 * (a ZenProvider, or a phone frame that only sets the attribute), else the provider's breakpoint — as DatePicker. Read
 * after mount, so a server render is desktop. Both arguments may be left out: `root` is then the calling component's
 * root element.
 */
export function useCalendarDevice(device?: MaybeRefOrGetter<CalendarDevice | undefined>, root?: ElementSource): ComputedRef<CalendarDevice> {
  const zen = useZen();
  const instance = getCurrentInstance();
  const domBreakpoint = ref<string | null>(null);
  onMounted(() => {
    watch([() => toValue(device), () => zen?.breakpoint], ([value]) => {
      if (!value) domBreakpoint.value = calendarDomBreakpoint(resolveElement(root ?? instance?.proxy));
    }, { immediate: true, flush: "post" });
  });
  return computed(() => calendarDevice(toValue(device), domBreakpoint.value, zen?.breakpoint));
}

/** A pressable primitive: a `<button>` with `onClick`, else a static `<div>`, carrying the caller's attributes. */
function pressable(attrs: Attrs, onClick: ((event: MouseEvent) => void) | undefined, own: Attrs, children: VNodeChild[]) {
  const root = { ...restAttrs(attrs), ...own };
  return onClick ? h("button", { ...root, type: "button", onClick }, children) : h("div", root, children);
}

/* ── .Primitives/Calendar/Event (16123:87) ───────────────────────────────────────────────────────────────────────── */

/**
 * Figma `.Primitives/Calendar/Event` (16123:87), React: CalendarEvent. An event chip in a month cell: timed (Subtle fill,
 * time + title) or all-day (Solid, title only). With `@click` it is a button (open its details), else static text.
 * `title` and `time` take text or a slot of the same name; attributes reach the root.
 */
export const CalendarEvent = defineComponent({
  name: "CalendarEvent",
  inheritAttrs: false,
  props: {
    /** Figma Title: one line, truncated with "…". */
    title: nodeProp,
    /** Figma Time ("09:00"); not shown on an all-day event. */
    time: nodeProp,
    /** Figma Kind: `timed` (Subtle fill, time + title) or `all-day` (Solid fill, title only). */
    kind: { type: String as PropType<"timed" | "all-day">, default: "timed" },
    /** Figma Color: the event's calendar. Brand is the default; other hues only tell calendars apart. */
    color: { type: String as PropType<CalendarColor>, default: "brand" },
    /** Figma State=Selected: while the event's details popover is open (pass `aria-expanded` yourself). */
    selected: { type: Boolean, default: false },
    /** Pressing the chip (open its details). Without it the chip is static text, not a button. */
    onClick: { type: Function as PropType<(event: MouseEvent) => void> },
  },
  slots: Object as SlotsType<{ title?: () => VNodeChild; time?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    return () => {
      const time = content(slots.time, props.time);
      const model = calendarEventModel({ kind: props.kind, color: props.color, selected: props.selected, hasTime: Boolean(time) });
      return pressable(attrs, props.onClick, { class: ["zen-calendar-event", attrs.class], style: attrs.style, ...model.attributes }, [
        model.showTime ? h("span", { class: model.timeClass }, [time]) : null,
        h("span", { class: model.titleClass }, [content(slots.title, props.title)]),
      ]);
    };
  },
});

/* ── .Primitives/Calendar/Event-Block (16123:130) ────────────────────────────────────────────────────────────────── */

/**
 * Figma `.Primitives/Calendar/Event-Block` (16123:130), React: CalendarEventBlock. A timed event in the week / day grid:
 * the title (up to two lines) over the time. With `@click` it is a button, else static. `title` and `time` take text or
 * a slot of the same name.
 */
export const CalendarEventBlock = defineComponent({
  name: "CalendarEventBlock",
  inheritAttrs: false,
  props: {
    /** Figma Title: up to two lines, truncated. */
    title: nodeProp,
    /** Figma Time ("11:00 – 12:00"): one line, truncated. */
    time: nodeProp,
    /** Figma Show-Time (default true). The Time-Grid hides it on a block too short for two lines. */
    showTime: { type: Boolean, default: true },
    /** How many lines the title may take before "…": 2 (Figma, default) or 1. */
    titleLines: { type: Number as PropType<1 | 2>, default: 2 },
    /** Figma Color (default brand). */
    color: { type: String as PropType<CalendarColor>, default: "brand" },
    /** Figma State=Selected: while its details popover is open (Solid fill, On-Colors text). */
    selected: { type: Boolean, default: false },
    /** Pressing the block (open its details). Without it the block is static. */
    onClick: { type: Function as PropType<(event: MouseEvent) => void> },
  },
  slots: Object as SlotsType<{ title?: () => VNodeChild; time?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    return () => {
      const time = content(slots.time, props.time);
      const model = calendarEventBlockModel({ showTime: props.showTime, titleLines: props.titleLines, color: props.color, selected: props.selected, hasTime: Boolean(time) });
      return pressable(attrs, props.onClick, { class: ["zen-calendar-block", attrs.class], style: attrs.style, ...model.attributes }, [
        h("span", { class: model.titleClass }, [content(slots.title, props.title)]),
        model.showTime ? h("span", { class: model.timeClass }, [time]) : null,
      ]);
    };
  },
});

/* ── .Primitives/Calendar/Date (16123:146) ───────────────────────────────────────────────────────────────────────── */

/**
 * Figma `.Primitives/Calendar/Date` (16123:146), React: CalendarDate. The day number in a rounded square: Medium 24
 * (month cells, agenda) or Large 36 (week / day headers); Default, Today (Accent Solid) or Muted. Visual only.
 */
export const CalendarDate = defineComponent({
  name: "CalendarDate",
  inheritAttrs: false,
  props: {
    /** Figma Day: the day number (text or the `day` slot). */
    day: nodeProp,
    /** Figma Size: `md` (24) or `lg` (36); short or Figma spelling. */
    size: { type: String as PropType<CalendarDateSize>, default: "md" },
    /** Figma State: `default`, `today` (Accent Solid circle) or `muted` (a day of the previous or next month). */
    state: { type: String as PropType<CalendarDateState>, default: "default" },
  },
  slots: Object as SlotsType<{ day?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    return () => {
      const model = calendarDateModel({ size: props.size, state: props.state });
      return h("span", { ...restAttrs(attrs), class: [model.className, attrs.class], style: attrs.style, ...model.attributes }, [content(slots.day, props.day)]);
    };
  },
});

/* ── .Primitives/Calendar/Now-Line (16123:153) ───────────────────────────────────────────────────────────────────── */

/**
 * Figma `.Primitives/Calendar/Now-Line` (16123:153), React: CalendarNowLine. An 8px Accent dot and a 2px Accent line,
 * hidden from assistive technology. One per view, and only when now is in the visible range.
 */
export const CalendarNowLine = defineComponent({
  name: "CalendarNowLine",
  inheritAttrs: false,
  props: {
    /** Figma Orientation: `horizontal` (across today's Time-Grid column) or `vertical` (down a resource or Gantt track). */
    orientation: { type: String as PropType<"horizontal" | "vertical">, default: "horizontal" },
  },
  setup(props, { attrs }) {
    return () => h("div", { ...restAttrs(attrs), class: ["zen-calendar-now", attrs.class], style: attrs.style, "data-orientation": props.orientation, "aria-hidden": "true" }, [h("i"), h("b")]);
  },
});

/* ── .Primitives/Calendar/Day-Cell (16124:105) ───────────────────────────────────────────────────────────────────── */

/**
 * Figma `.Primitives/Calendar/Day-Cell` (16124:105), React: CalendarDayCell. One day of the desktop month: the date, the
 * Events slot (the default slot: CalendarEvent chips) and "+N more". With `onSelect` the date is a button (and a press
 * on the cell's empty space selects the day too); with `onMoreClick` "+N more" is a button. `dateProps` reach the date
 * button (`data-*` the month's arrow keys read).
 */
export const CalendarDayCell = defineComponent({
  name: "CalendarDayCell",
  inheritAttrs: false,
  props: {
    /** Figma Day: the day number (text or the `day` slot). */
    day: nodeProp,
    /** The full date: names the date button in the locale ("Wednesday, September 30, 2026, 3 events"). */
    label: { type: String },
    /** Figma State: `default`, `today`, `selected` or `outside` (a day of the previous or next month). */
    state: { type: String as PropType<CalendarDayCellState>, default: "default" },
    /** With `state="selected"`: draw the date as Today too (today is the selected day). */
    today: { type: Boolean, default: false },
    /** Figma More: how many events do not fit. Above 0 it shows "+N more". */
    more: { type: Number, default: 0 },
    /** Pressing "+N more" (show the whole day). Without it "+N more" is text. */
    onMoreClick: { type: Function as PropType<() => void> },
    /** Pressing the date or the cell: select the day. Without it the date is not a button. */
    onSelect: { type: Function as PropType<() => void> },
    /** Whether the date button is in the tab order (the month keeps one day there). Default true. */
    focusable: { type: Boolean, default: true },
    /** Attributes of the date button (`data-*` the month's arrow keys read). */
    dateProps: { type: Object as PropType<Record<string, unknown>> },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild; day?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const t = useZenLabels();
    return () => {
      const model = calendarDayCellModel({ state: props.state, today: props.today, more: props.more, focusable: props.focusable }, t.value);
      const date = h(CalendarDate, { day: props.day, state: model.dateState }, slots.day ? { day: slots.day } : undefined);
      const onSelect = props.onSelect;
      const { tabIndex, ...dateButton } = model.dateButton;
      return h("div", {
        ...restAttrs(attrs),
        class: ["zen-calendar-cell", attrs.class],
        style: attrs.style,
        "data-state": props.state,
        // A press on the cell's empty space selects the day too (pointer only: keyboard users press the date button).
        onClick: onSelect ? (event: MouseEvent) => { callListener(attrs.onClick, event); if (event.target === event.currentTarget) onSelect(); } : attrs.onClick,
      }, [
        onSelect
          ? h("button", { ...props.dateProps, type: "button", class: "zen-calendar-cell__date", "aria-label": props.label, ...dateButton, tabindex: tabIndex, onClick: () => onSelect() }, [date])
          : h("span", { class: "zen-calendar-cell__date" }, [
            h("span", { "aria-hidden": props.label ? true : undefined }, [date]),
            props.label ? h(VisuallyHidden, null, () => [props.label]) : null,
          ]),
        model.showEvents ? h("div", { class: "zen-calendar-cell__events" }, [slots.default?.()]) : null,
        model.more
          ? props.onMoreClick
            ? h("button", { type: "button", class: model.more.className, "aria-label": model.more.label, onClick: () => props.onMoreClick?.() }, [model.more.text])
            : h("span", { class: model.more.className }, [model.more.text])
          : null,
      ]);
    };
  },
});

/* ── .Primitives/Calendar/Agenda-Item (16124:373) ────────────────────────────────────────────────────────────────── */

/**
 * Figma `.Primitives/Calendar/Agenda-Item` (16124:373), React: CalendarAgendaItem. One row of the agenda: the time column
 * (start over end), a coloured rule, the title over the meta, and on desktop the attendees (AvatarStack Small Subtle, up
 * to 3). With `@click` the row is a button. `start`, `end`, `title` and `meta` take text or a slot of the same name.
 */
export const CalendarAgendaItem = defineComponent({
  name: "CalendarAgendaItem",
  inheritAttrs: false,
  props: {
    /** Figma Start ("09:00", or "All day"). */
    start: nodeProp,
    /** Figma End ("09:30"); leave it out for an all-day event. */
    end: nodeProp,
    /** Figma Title (one line, truncated). */
    title: nodeProp,
    /** Figma Meta: place · link (one line, truncated). */
    meta: nodeProp,
    /** Figma Color: the rule's hue (default brand). */
    color: { type: String as PropType<CalendarColor>, default: "brand" },
    /** Figma Attendees (desktop only): AvatarStack items (Size Small, Background Subtle, up to 3). */
    attendees: { type: Array as PropType<Array<{ src?: string; alt?: string }>> },
    /** Figma Device: `desktop` (72px time column, attendees) or `mobile` (48px). */
    device: { type: String as PropType<CalendarDevice>, default: "desktop" },
    /** Pressing the row (open the event). Without it the row is static. */
    onClick: { type: Function as PropType<(event: MouseEvent) => void> },
  },
  slots: Object as SlotsType<{ start?: () => VNodeChild; end?: () => VNodeChild; title?: () => VNodeChild; meta?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    return () => {
      const model = calendarAgendaItemModel({ color: props.color, device: props.device, attendees: props.attendees });
      const end = content(slots.end, props.end);
      const meta = content(slots.meta, props.meta);
      return pressable(attrs, props.onClick, { class: ["zen-calendar-agenda-item", attrs.class], style: attrs.style, ...model.attributes }, [
        h("span", { class: "zen-calendar-agenda-item__time" }, [
          h("span", { class: model.startClass }, [content(slots.start, props.start)]),
          end ? h("span", { class: model.endClass }, [end]) : null,
        ]),
        h("span", { class: "zen-calendar-agenda-item__rule", "aria-hidden": "true" }),
        h("span", { class: "zen-calendar-agenda-item__content" }, [
          h("span", { class: model.titleClass }, [content(slots.title, props.title)]),
          meta ? h("span", { class: model.metaClass }, [meta]) : null,
        ]),
        model.showAttendees ? h(AvatarStack, { class: "zen-calendar-agenda-item__people", size: "sm", background: "subtle", max: 3, showMore: true, items: props.attendees ?? [] }) : null,
      ]);
    };
  },
});

/* ── .Primitives/Calendar/Day-Tile (16142:3915) ──────────────────────────────────────────────────────────────────── */

/**
 * Figma `.Primitives/Calendar/Day-Tile` (16142:3915), React: CalendarDayTile. One day of the Week-Strip's Tile style:
 * the weekday over the date in a button (`aria-pressed` when selected, `aria-current="date"` on today). `weekday` and
 * `day` take text or a slot of the same name; attributes and `@click` reach the button.
 */
export const CalendarDayTile = defineComponent({
  name: "CalendarDayTile",
  inheritAttrs: false,
  props: {
    /** Figma Weekday ("Wed"). */
    weekday: nodeProp,
    /** Figma Day ("30"). */
    day: nodeProp,
    /** Figma State=Selected. */
    selected: { type: Boolean, default: false },
    /** Figma Today=Yes: the weekday in Accent/Strongest, the date in Accent/Base. */
    today: { type: Boolean, default: false },
    /** The full date, the tile's accessible name ("Wednesday, September 30, 2026"). */
    label: { type: String },
  },
  slots: Object as SlotsType<{ weekday?: () => VNodeChild; day?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    return () => {
      const model = calendarDayTileModel({ selected: props.selected, today: props.today });
      return h("button", { ...restAttrs(attrs), type: "button", class: ["zen-calendar-tile", attrs.class], style: attrs.style, ...model.attributes, "aria-label": props.label }, [
        h("span", { class: model.weekdayClass }, [content(slots.weekday, props.weekday)]),
        h("span", { class: model.dayClass }, [content(slots.day, props.day)]),
      ]);
    };
  },
});
