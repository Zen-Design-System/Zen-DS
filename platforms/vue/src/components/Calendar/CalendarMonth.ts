import { computed, defineComponent, h, ref, type PropType } from "vue";
import {
  calendarMonthChip, calendarMonthModel, moveDayFocus, readEvents, toDateOr, typographyStyles,
  type CalendarDateInput, type CalendarDevice, type CalendarEventData,
} from "@zen-ds/core";
import { restAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { useControllableState } from "../../_shared/controllable";
import { DatePickerItem } from "../DatePicker/DatePicker";
import { callListener } from "../Input/field";
import { useZenLocale } from "../Provider/Provider";
import { CalendarDayCell, CalendarEvent, useCalendarDevice } from "./Calendar";

const dateInput = [Date, String] as PropType<CalendarDateInput>;

/**
 * Figma `Calendar/Month` (16126:1093), React: CalendarMonth. Desktop: a bordered grid of Day-Cells, Monday first (5
 * weeks, 6 when the month spans six), each with its event chips (all up to three, else two and "+N more"). Mobile:
 * date-picker days with an event dot; days outside the month are blank. An APG grid: one date in the tab order, the arrow
 * keys move a day or a week, Home / End to the week's ends. `v-model:value` holds the selected day (`@value-change` too);
 * `onEventClick` makes the chips buttons, `onMoreClick` "+N more". Attributes reach the root.
 */
export const CalendarMonth = defineComponent({
  name: "CalendarMonth",
  inheritAttrs: false,
  props: {
    /** The month to show (any day in it). Default: the selected day's month, else today's. Move it with the Toolbar. */
    month: dateInput,
    /** The selected day (controlled): Day-Cell State=Selected on desktop, Single-Selected on mobile. */
    value: { type: [Date, String] as PropType<CalendarDateInput | null>, default: undefined },
    /** The selected day at first (uncontrolled). Default: none. */
    defaultValue: { type: [Date, String] as PropType<CalendarDateInput | null>, default: null },
    /** The events to show: chips in the desktop cells, a dot under the mobile days. */
    events: { type: Array as PropType<CalendarEventData[]>, default: () => [] },
    /** Pressing an event chip (desktop): open its details, anchored to `target`. Without it the chips are static. */
    onEventClick: { type: Function as PropType<(event: CalendarEventData, target: HTMLElement) => void> },
    /** The event whose details are open: its chip shows State=Selected. */
    selectedEventId: { type: String as PropType<string | null>, default: null },
    /** Pressing "+N more" (desktop): show the whole day. Without it "+N more" is text. */
    onMoreClick: { type: Function as PropType<(date: Date) => void> },
    /** Figma Device: `desktop` or `mobile`. Default: from the breakpoint. */
    device: { type: String as PropType<CalendarDevice> },
    /** The day treated as today ("2026-09-30" or a Date). Default: the device clock. */
    today: dateInput,
  },
  emits: {
    /** The day the person presses. */
    valueChange: (date: Date) => date instanceof Date,
    "update:value": (date: Date) => date instanceof Date,
  },
  setup(props, { attrs, emit }) {
    const t = useZenLabels();
    const locale = useZenLocale();
    const root = ref<HTMLElement | null>(null);
    const device = useCalendarDevice(() => props.device, root);
    const list = computed(() => readEvents(props.events));
    const selected = useControllableState<Date | null>(() => toDateOr(props.value), toDateOr(props.defaultValue));
    const pick = (date: Date) => { selected.set(date); emit("valueChange", date); emit("update:value", date); };
    const keys = (event: KeyboardEvent) => { callListener(attrs.onKeydown, event); moveDayFocus(event, root.value, 7); };
    return () => {
      const today = toDateOr(props.today) ?? new Date();
      const current = selected.current.value;
      const model = calendarMonthModel({ month: toDateOr(props.month) ?? current ?? today, selected: current, today, events: list.value, locale: locale.value }, t.value);
      const rootProps = {
        ...restAttrs(attrs),
        ref: root,
        role: "grid",
        "aria-label": (attrs["aria-label"] as string | undefined) ?? model.label,
        class: ["zen-calendar-month", attrs.class],
        style: attrs.style,
        "data-device": device.value,
        onKeydown: keys,
      };
      if (device.value === "mobile") {
        return h("div", rootProps, [
          h("div", { class: "zen-calendar-month__weekdays", "aria-hidden": "true" }, model.weekdays.map((weekday) => h("span", { key: weekday.key, class: typographyStyles["Caption/Medium"] }, weekday.narrow))),
          ...model.weeks.map((week) => h("div", { class: "zen-calendar-month__week", role: "row", key: week.key }, week.days.map((day) => h("span", { key: day.key, role: "gridcell" }, [
            day.inMonth
              ? h(DatePickerItem, {
                "data-calendar-day": day.index,
                device: "mobile",
                day: day.date.getDate(),
                date: day.date,
                state: day.isSelected ? "single-selected" : day.isToday ? "today" : "default",
                event: day.events.map((event) => event.color ?? "brand"),
                "aria-pressed": day.isSelected,
                "aria-current": day.isToday ? "date" : undefined,
                tabindex: day.focusable ? 0 : -1,
                onClick: () => pick(day.date),
              })
              : h(DatePickerItem, { device: "mobile", state: "blank" }),
          ])))),
        ]);
      }
      return h("div", rootProps, [
        h("div", { class: "zen-calendar-month__weekdays", role: "row" }, model.weekdays.map((weekday) => h("span", { key: weekday.key, role: "columnheader", class: model.weekdayClass, "aria-label": weekday.long }, [
          h("span", { class: "zen-calendar-month__weekday-short" }, weekday.short),
          h("span", { class: "zen-calendar-month__weekday-narrow", "aria-hidden": "true" }, weekday.narrow),
        ]))),
        ...model.weeks.map((week) => h("div", { class: "zen-calendar-month__week", role: "row", key: week.key }, week.days.map((day) => {
          if (!day.inMonth) return h(CalendarDayCell, { key: day.key, role: "gridcell", day: day.date.getDate(), label: day.label, state: "outside" });
          return h(CalendarDayCell, {
            key: day.key,
            role: "gridcell",
            day: day.date.getDate(),
            label: day.label,
            state: day.isSelected ? "selected" : day.isToday ? "today" : "default",
            today: day.isToday,
            more: day.more,
            onMoreClick: props.onMoreClick ? () => props.onMoreClick?.(day.date) : undefined,
            onSelect: () => pick(day.date),
            focusable: day.focusable,
            dateProps: { "data-calendar-day": day.index },
          }, () => day.shown.map((event) => h(CalendarEvent, {
            key: event.id,
            title: event.title,
            ...calendarMonthChip(event, locale.value),
            selected: event.id === props.selectedEventId,
            "aria-expanded": props.onEventClick ? event.id === props.selectedEventId : undefined,
            onClick: props.onEventClick ? (click: MouseEvent) => props.onEventClick?.(event.source, click.currentTarget as HTMLElement) : undefined,
          })));
        }))),
      ]);
    };
  },
});
