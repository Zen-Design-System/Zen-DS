import { computed, defineComponent, h, ref, type PropType, type SlotsType, type VNodeChild } from "vue";
import { calendarAgendaModel, readEvents, toDateOr, type CalendarDateInput, type CalendarDevice, type CalendarEventData } from "@zen-ds/core";
import "../../_shared/core-icons";
import { restAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { slotContent } from "../../_shared/slots";
import { EmptyState } from "../EmptyState/EmptyState";
import { useZenLocale } from "../Provider/Provider";
import { CalendarAgendaItem, CalendarDate, useCalendarDevice } from "./Calendar";

const dateInput = [Date, String] as PropType<CalendarDateInput>;

/**
 * Figma `Calendar/Agenda` (16128:1036), React: CalendarAgenda. The days of a range in order, each with its events as
 * Agenda-Item rows (all-day first, then by start time); days without events are left out. Desktop: a bordered box with a
 * date column beside each day's rows; mobile: a kicker ("Today · Wed, Sep 30") over them. A range without events shows
 * the `empty` content (text or the `empty` slot), by default an Empty-State Small. `onEventClick` makes the rows buttons.
 */
export const CalendarAgenda = defineComponent({
  name: "CalendarAgenda",
  inheritAttrs: false,
  props: {
    /** The events; they are listed day by day, all-day first, then by start time. */
    events: { type: Array as PropType<CalendarEventData[]>, default: () => [] },
    /** First day of the range ("2026-09-30" or a Date). Default: today. */
    from: dateInput,
    /** How many days the range covers (default 7). Days without events are left out. */
    days: { type: Number, default: 7 },
    /** Pressing an event: open its details, anchored to `target`. Without it the rows are static. */
    onEventClick: { type: Function as PropType<(event: CalendarEventData, target: HTMLElement) => void> },
    /** Figma Device: `desktop` (a date column beside each day's rows) or `mobile` (a kicker over them). Default: from the breakpoint. */
    device: { type: String as PropType<CalendarDevice> },
    /** The day treated as today (Accent date and kicker, "Today ·"). Default: the device clock. */
    today: dateInput,
    /** Shown when the range has no events (text, or the `empty` slot). Default: an Empty-State Small, "No events". */
    empty: { type: [String, Number] as PropType<string | number> },
  },
  slots: Object as SlotsType<{ empty?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const t = useZenLabels();
    const locale = useZenLocale();
    const root = ref<HTMLElement | null>(null);
    const device = useCalendarDevice(() => props.device, root);
    const list = computed(() => readEvents(props.events));
    return () => {
      const today = toDateOr(props.today) ?? new Date();
      const mobile = device.value === "mobile";
      const agenda = calendarAgendaModel({ events: list.value, from: toDateOr(props.from) ?? today, days: props.days, today, locale: locale.value }, t.value);
      const rootProps = (empty: boolean) => ({ ...restAttrs(attrs), ref: root, class: ["zen-calendar-agenda", attrs.class], style: attrs.style, "data-device": device.value, "data-empty": empty ? "true" : undefined });
      if (!agenda.groups.length) {
        return h("div", rootProps(true), [slotContent(slots.empty) ?? props.empty ?? h(EmptyState, { size: "sm", title: t.value.noEvents, icon: "icon-calendar-line" }, () => [t.value.noEventsDescription])]);
      }
      return h("div", rootProps(false), agenda.groups.map((group) => h("div", { key: group.key, class: "zen-calendar-agenda__day", role: "group", "aria-label": group.name, "data-today": group.isToday || undefined }, [
        mobile
          ? h("span", { class: agenda.kickerClass, "aria-hidden": "true" }, group.kicker)
          : h("span", { class: "zen-calendar-agenda__date", "aria-hidden": "true" }, [
            h("span", { class: agenda.weekdayClass }, group.weekday),
            h(CalendarDate, { size: "lg", day: group.day.getDate(), state: group.isToday ? "today" : "default" }),
          ]),
        h("ul", { class: "zen-calendar-agenda__events", role: "list" }, group.items.map(({ event, start, end }) => h("li", { key: event.id }, [
          h(CalendarAgendaItem, {
            device: device.value,
            start,
            end,
            title: event.title,
            meta: event.meta,
            color: event.color,
            attendees: event.attendees,
            onClick: props.onEventClick ? (click: MouseEvent) => props.onEventClick?.(event.source, click.currentTarget as HTMLElement) : undefined,
          }),
        ]))),
      ])));
    };
  },
});
