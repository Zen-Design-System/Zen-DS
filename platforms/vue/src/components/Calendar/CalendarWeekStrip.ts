import { computed, defineComponent, h, ref, type PropType } from "vue";
import { calendarWeekStripModel, moveDayFocus, readEvents, toDateOr, type CalendarDateInput, type CalendarDevice, type CalendarEventData } from "@zen-ds/core";
import { restAttrs } from "../../_shared/attrs";
import { useControllableState } from "../../_shared/controllable";
import { DatePickerItem } from "../DatePicker/DatePicker";
import { callListener } from "../Input/field";
import { useZenLocale } from "../Provider/Provider";
import { CalendarDayTile, useCalendarDevice } from "./Calendar";

const dateInput = [Date, String] as PropType<CalendarDateInput>;

/**
 * Figma `Calendar/Week-Strip` (16125:520), React: CalendarWeekStrip. One week of selectable days, Monday first. Dot: a
 * weekday over a date-picker day with event dots (desktop 32, mobile 40); Tile: seven Day-Tiles sharing the width. Days
 * are buttons named with their full date; the arrow keys move between them. `v-model:value` holds the selected day
 * (default today; `@value-change` too). Not to pick a date in a form: use DatePicker. Attributes reach the root.
 */
export const CalendarWeekStrip = defineComponent({
  name: "CalendarWeekStrip",
  inheritAttrs: false,
  props: {
    /** Any day of the week to show (Monday first). Default: the selected day, else today. */
    week: dateInput,
    /** The selected day (controlled). */
    value: { type: [Date, String] as PropType<CalendarDateInput | null>, default: undefined },
    /** The selected day at first (uncontrolled). Default: today. */
    defaultValue: { type: [Date, String] as PropType<CalendarDateInput | null>, default: undefined },
    /** The events of the period: a day shows a dot per event, up to 4 (Dot style). */
    events: { type: Array as PropType<CalendarEventData[]>, default: () => [] },
    /** Figma Style: `dot` (date-picker days with an event dot, default) or `tile` (weekday and date in one tile). */
    variant: { type: String as PropType<"dot" | "tile">, default: "dot" },
    /** Figma Device: `desktop` (32px days) or `mobile` (40px days). Default: from the breakpoint. */
    device: { type: String as PropType<CalendarDevice> },
    /** The day treated as today (Today ring / Accent date). Default: the device clock. */
    today: dateInput,
  },
  emits: {
    /** The day the person picks. */
    valueChange: (date: Date) => date instanceof Date,
    "update:value": (date: Date) => date instanceof Date,
  },
  setup(props, { attrs, emit }) {
    const locale = useZenLocale();
    const root = ref<HTMLElement | null>(null);
    const device = useCalendarDevice(() => props.device, root);
    const list = computed(() => readEvents(props.events));
    const today = () => toDateOr(props.today) ?? new Date();
    const selected = useControllableState<Date | null>(() => toDateOr(props.value), props.defaultValue === undefined ? today() : toDateOr(props.defaultValue));
    const pick = (date: Date) => { selected.set(date); emit("valueChange", date); emit("update:value", date); };
    const keys = (event: KeyboardEvent) => { callListener(attrs.onKeydown, event); moveDayFocus(event, root.value, 0); };
    return () => {
      const now = today();
      const current = selected.current.value;
      const strip = calendarWeekStripModel({ week: toDateOr(props.week) ?? current ?? now, selected: current, today: now, events: list.value, locale: locale.value });
      return h("div", {
        ...restAttrs(attrs),
        ref: root,
        role: "group",
        class: ["zen-calendar-week-strip", attrs.class],
        style: attrs.style,
        "data-variant": props.variant,
        "data-device": device.value,
        onKeydown: keys,
      }, strip.days.map((day) => {
        if (props.variant === "tile") {
          return h(CalendarDayTile, { key: day.key, "data-calendar-day": day.index, weekday: day.weekday, day: day.date.getDate(), label: day.label, selected: day.isSelected, today: day.isToday, onClick: () => pick(day.date) });
        }
        return h("div", { class: "zen-calendar-week-strip__day", key: day.key }, [
          h("span", { class: strip.weekdayClass, "aria-hidden": "true" }, day.weekday),
          h(DatePickerItem, {
            "data-calendar-day": day.index,
            device: device.value,
            day: day.date.getDate(),
            date: day.date,
            state: day.isSelected ? "single-selected" : day.isToday ? "today" : "default",
            event: day.events,
            "aria-pressed": day.isSelected,
            "aria-current": day.isToday ? "date" : undefined,
            onClick: () => pick(day.date),
          }),
        ]);
      }));
    };
  },
});
