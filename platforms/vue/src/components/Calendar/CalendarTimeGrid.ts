import { computed, defineComponent, h, onBeforeUnmount, onMounted, ref, watch, type PropType } from "vue";
import {
  calendarSlotStart, calendarTimeGridModel, MINUTE, readEvents, startOfDay, toDateOr,
  type CalendarDateInput, type CalendarDevice, type CalendarEventData, type CalendarTimeGridView,
} from "@zen-ds/core";
import { restAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { useZenLocale } from "../Provider/Provider";
import { CalendarDate, CalendarEvent, CalendarEventBlock, CalendarNowLine, useCalendarDevice } from "./Calendar";

export type { CalendarTimeGridView } from "@zen-ds/core";

const dateInput = [Date, String] as PropType<CalendarDateInput>;

/**
 * Figma `Calendar/Time-Grid` (16127:1172), React: CalendarTimeGrid. The week and day views: the days' header, the all-day
 * row, and the hours (64px each) with each timed event as an Event-Block at its start time; overlapping events share
 * the column in lanes, and the Now-Line crosses today's column. `onEventClick` makes the blocks and chips buttons;
 * `@slot-press` gets the start of the half hour pressed in an empty slot (pointer). Without `now` the clock is read
 * every minute. Give the box a height (or max-height) to scroll the hours under the day header.
 */
export const CalendarTimeGrid = defineComponent({
  name: "CalendarTimeGrid",
  inheritAttrs: false,
  props: {
    /** Figma View: `week` (Monday to Sunday), `day`, or `3-day`. Default `week` on desktop and `3-day` on mobile. */
    view: { type: String as PropType<CalendarTimeGridView> },
    /** The day the view is built around ("2026-09-30" or a Date). Default: today. */
    date: dateInput,
    /** The events: all-day ones in the all-day row, timed ones as blocks at their hours. */
    events: { type: Array as PropType<CalendarEventData[]>, default: () => [] },
    /** First hour shown (default 8: 08:00). */
    startHour: { type: Number, default: 8 },
    /** Hour the grid ends at (default 18). */
    endHour: { type: Number, default: 18 },
    /** The current time: the now line in today's column. Default: the device clock, updated every minute. */
    now: dateInput,
    /** The day treated as today (the Accent date, the now line). Default: `now`'s day. */
    today: dateInput,
    /** Pressing an event: open its details, anchored to `target`. Without it the blocks are static. */
    onEventClick: { type: Function as PropType<(event: CalendarEventData, target: HTMLElement) => void> },
    /** The event whose details are open: its block (or chip) shows State=Selected. */
    selectedEventId: { type: String as PropType<string | null>, default: null },
    /** Figma Device: `desktop` (56px hour gutter) or `mobile` (44px). Default: from the breakpoint. */
    device: { type: String as PropType<CalendarDevice> },
  },
  emits: {
    /** Pressing an empty slot (pointer): the start of that half hour, to create an event there. */
    slotPress: (start: Date) => start instanceof Date,
  },
  setup(props, { attrs, emit }) {
    const t = useZenLabels();
    const locale = useZenLocale();
    const root = ref<HTMLElement | null>(null);
    const device = useCalendarDevice(() => props.device, root);
    const list = computed(() => readEvents(props.events));
    // The device clock, re-read each minute (the now line moves) while no `now` is given.
    const clock = ref(new Date());
    let timer: number | undefined;
    const stop = () => { if (timer !== undefined) window.clearInterval(timer); timer = undefined; };
    onMounted(() => {
      watch(() => !props.now, (enabled) => {
        stop();
        if (enabled) timer = window.setInterval(() => { clock.value = new Date(); }, MINUTE);
      }, { immediate: true });
    });
    onBeforeUnmount(stop);
    return () => {
      const now = toDateOr(props.now) ?? clock.value;
      const today = toDateOr(props.today) ?? now;
      const anchor = startOfDay(toDateOr(props.date) ?? today);
      const grid = calendarTimeGridModel({ view: props.view, device: device.value, anchor, today, now, events: list.value, startHour: props.startHour, endHour: props.endHour, locale: locale.value }, t.value);
      const press = (day: Date) => (event: MouseEvent) => {
        if (event.target !== event.currentTarget) return;
        emit("slotPress", calendarSlotStart(day, grid.first, event.clientY - (event.currentTarget as HTMLElement).getBoundingClientRect().top));
      };
      const open = (event: CalendarEventData) => (props.onEventClick ? (click: MouseEvent) => props.onEventClick?.(event, click.currentTarget as HTMLElement) : undefined);
      return h("div", {
        ...restAttrs(attrs),
        ref: root,
        role: "group",
        "aria-label": (attrs["aria-label"] as string | undefined) ?? grid.label,
        class: ["zen-calendar-time-grid", attrs.class],
        "data-device": device.value,
        "data-view": grid.view,
        style: [{ "--zen-calendar-days": grid.days.length }, attrs.style],
      }, [
        h("div", { class: "zen-calendar-time-grid__days", "aria-hidden": "true" }, [
          h("span", { class: "zen-calendar-time-grid__gutter" }),
          ...grid.days.map((day) => h("span", { key: day.key, class: "zen-calendar-time-grid__day" }, [
            h("span", { class: grid.weekdayClass }, day.weekday),
            h(CalendarDate, { size: "lg", day: day.date.getDate(), state: day.isToday ? "today" : "default" }),
          ])),
        ]),
        h("div", { class: "zen-calendar-time-grid__all-day" }, [
          h("span", { class: grid.allDayClass, "aria-hidden": "true" }, t.value.allDay),
          ...grid.days.map((day) => h("div", { key: day.key, class: "zen-calendar-time-grid__all-day-cell", role: "group", "aria-label": day.allDayLabel }, day.allDay.map((event) => h(CalendarEvent, {
            key: event.id,
            kind: "all-day",
            title: event.title,
            color: event.color,
            selected: event.id === props.selectedEventId,
            "aria-expanded": props.onEventClick ? event.id === props.selectedEventId : undefined,
            onClick: open(event.source),
          })))),
        ]),
        h("div", { class: "zen-calendar-time-grid__hours", style: { "--zen-calendar-hours": grid.hours.length } }, [
          h("div", { class: "zen-calendar-time-grid__gutter", "aria-hidden": "true" }, grid.hours.map((hour) => h("span", { key: hour.hour, class: grid.hourClass }, hour.label))),
          ...grid.days.map((day) => h("div", { key: day.key, class: "zen-calendar-time-grid__column", role: "group", "aria-label": day.label, onClick: press(day.date) }, [
            ...day.blocks.map((block) => h(CalendarEventBlock, {
              key: block.event.id,
              class: "zen-calendar-time-grid__block",
              style: { "--zen-calendar-top": block.top, "--zen-calendar-length": block.length, "--zen-calendar-lane": block.lane, "--zen-calendar-lanes": block.lanes },
              title: block.event.title,
              time: block.time,
              showTime: block.showTime,
              titleLines: block.titleLines,
              color: block.event.color,
              selected: block.event.id === props.selectedEventId,
              "aria-expanded": props.onEventClick ? block.event.id === props.selectedEventId : undefined,
              onClick: open(block.event.source),
            })),
            day.now !== null ? h(CalendarNowLine, { class: "zen-calendar-time-grid__now", style: { "--zen-calendar-top": day.now } }) : null,
          ])),
        ]),
      ]);
    };
  },
});
