import { computed, defineComponent, h, onBeforeUnmount, onMounted, ref, watch, type PropType, type SlotsType, type VNodeChild } from "vue";
import {
  MINUTE, scheduleGridScrollLeft, scheduleResourceGridModel, toDateOr,
  type CalendarDateInput, type CalendarDevice, type ScheduleBookingData, type ScheduleResourceData,
} from "@zen-ds/core";
import { restAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { slotContent } from "../../_shared/slots";
import { CalendarEventBlock, CalendarNowLine, useCalendarDevice } from "../Calendar/Calendar";
import { useZenLocale } from "../Provider/Provider";
import { ScheduleResource } from "./Schedule";

const dateInput = [Date, String] as PropType<CalendarDateInput>;

/**
 * Figma `Schedule/Resource-Grid` (16135:145822), React: ScheduleResourceGrid. A resource timeline: a header (the resource
 * column's label and the scale) over a row per person or room, each booking an Event-Block bar at its time on the scale
 * (a bar that runs past the range scrolls with the track; under 80px it hides its time), and a vertical Now-Line at now.
 * A `role="table"`; `onBookingClick` makes the bars buttons, and `selectedBookingId` marks the open one. On a phone the
 * resource column stays while the scale scrolls, opening at the current hour (or today). Without `now` the clock is read
 * every minute. `aria-label` names the table; other attributes reach the root.
 */
export const ScheduleResourceGrid = defineComponent({
  name: "ScheduleResourceGrid",
  inheritAttrs: false,
  props: {
    /** The rows: people and rooms, in order. */
    resources: { type: Array as PropType<ScheduleResourceData[]>, required: true },
    /** The bookings, shifts and leave on them (by `resourceId`). */
    bookings: { type: Array as PropType<ScheduleBookingData[]>, default: () => [] },
    /** Figma Scale: `hours` (one day, a column per hour) or `days` (one week, Monday first). Default hours. */
    scale: { type: String as PropType<"hours" | "days">, default: "hours" },
    /** The day shown (Hours) or any day of the week shown (Days). Default: today. */
    date: dateInput,
    /** First hour of the Hours scale (default 9). */
    startHour: { type: Number, default: 9 },
    /** Hour the Hours scale ends at (default 17: eight working hours). */
    endHour: { type: Number, default: 17 },
    /** The current time: the vertical now line while it is inside the range. Default: the device clock. */
    now: dateInput,
    /** The day treated as today (the Days scale writes it in Accent). Default: `now`'s day. */
    today: dateInput,
    /** The header of the resource column (default the locale's "Team & rooms"; "Team" on a phone); text or the `resourcesLabel` slot. */
    resourcesLabel: { type: [String, Number] as PropType<string | number> },
    /** Pressing a bar: open the booking, anchored to `target`. Without it the bars are static. */
    onBookingClick: { type: Function as PropType<(booking: ScheduleBookingData, target: HTMLElement) => void> },
    /** The booking whose details are open: its bar shows State=Selected. */
    selectedBookingId: { type: String as PropType<string | null>, default: null },
    /** Figma Device: `desktop` (200px resource column) or `mobile` (64px column, the track scrolls). Default: from the breakpoint. */
    device: { type: String as PropType<CalendarDevice> },
  },
  slots: Object as SlotsType<{ resourcesLabel?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const t = useZenLabels();
    const locale = useZenLocale();
    const root = ref<HTMLElement | null>(null);
    const scroll = ref<HTMLElement | null>(null);
    const device = useCalendarDevice(() => props.device, root);
    // The device clock, re-read each minute while no `now` is given.
    const clock = ref(new Date());
    let timer: number | undefined;
    const stop = () => { if (timer !== undefined) window.clearInterval(timer); timer = undefined; };
    // The scroll box's width, measured after mount (0 until then: the model's unmeasured columns).
    const width = ref(0);
    let observer: ResizeObserver | undefined;
    const grid = computed(() => {
      const now = toDateOr(props.now) ?? clock.value;
      const today = toDateOr(props.today) ?? now;
      return scheduleResourceGridModel({
        resources: props.resources, bookings: props.bookings, scale: props.scale, date: props.date, startHour: props.startHour, endHour: props.endHour,
        // The table's name is read at render (attributes are not reactive): the model's is the default.
        now, today, device: device.value, width: width.value, ariaLabel: undefined, locale: locale.value,
      }, t.value);
    });
    onMounted(() => {
      watch(() => !props.now, (enabled) => {
        stop();
        if (enabled) timer = window.setInterval(() => { clock.value = new Date(); }, MINUTE);
      }, { immediate: true });
      // A phone opens at the current hour (Figma Mobile shows 13:00 first at 13:15), or at today on the Days scale. Set
      // before the first measure, as React's layout effects run, then again once the measured columns are drawn.
      watch([() => grid.value.mobile, () => props.scale, () => grid.value.column], () => {
        const { mobile, nowInside, nowAt, column } = grid.value;
        if (!scroll.value || !mobile || !nowInside) return;
        scroll.value.scrollLeft = scheduleGridScrollLeft(nowAt, column);
      }, { immediate: true, flush: "post" });
      const node = scroll.value;
      if (node) {
        const measure = () => { width.value = node.clientWidth; };
        measure();
        observer = new ResizeObserver(measure);
        observer.observe(node);
      }
    });
    onBeforeUnmount(() => { stop(); observer?.disconnect(); });
    return () => {
      const model = grid.value;
      const { "aria-label": _label, ...rest } = restAttrs(attrs);
      const open = (booking: ScheduleBookingData) => (props.onBookingClick ? (click: MouseEvent) => props.onBookingClick?.(booking, click.currentTarget as HTMLElement) : undefined);
      return h("div", {
        ...rest,
        ref: root,
        class: ["zen-schedule-grid", attrs.class],
        "data-device": device.value,
        "data-scale": props.scale,
        style: [model.vars, attrs.style],
      }, [
        h("span", { class: "zen-schedule-grid__sizer", "aria-hidden": "true" }),
        h("div", { ref: scroll, class: "zen-schedule-grid__scroll" }, [
          h("div", { class: "zen-schedule-grid__table", role: "table", "aria-label": (attrs["aria-label"] as string | undefined) ?? model.label,"aria-colcount": model.columns.length + 1 }, [
            h("div", { class: "zen-schedule-grid__header", role: "row" }, [
              h("span", { class: model.cornerClass, role: "columnheader" }, [slotContent(slots.resourcesLabel) ?? props.resourcesLabel ?? model.resourcesLabel]),
              ...model.columns.map((col) => h("span", { key: col.key, role: "columnheader", class: model.scaleClass, "data-today": col.today }, [col.text])),
            ]),
            h("div", { class: "zen-schedule-grid__body", role: "rowgroup" }, [
              ...model.rows.map(({ resource, name, ariaLabel, bars }) => h("div", { key: resource.id, class: "zen-schedule-grid__row", role: "row" }, [
                h("div", { class: "zen-schedule-grid__resource", role: "rowheader" }, [
                  h(ScheduleResource, { device: device.value, type: resource.kind, name, meta: resource.meta, avatarSrc: resource.avatarSrc, "aria-label": ariaLabel }),
                ]),
                h("div", { class: "zen-schedule-grid__track", role: "cell", "aria-colspan": model.columns.length }, [
                  ...model.columns.map((col) => h("span", { key: col.key, class: "zen-schedule-grid__cell", "aria-hidden": "true" })),
                  ...bars.map(({ booking, from, span, time, showTime }) => h(CalendarEventBlock, {
                    key: booking.id,
                    class: "zen-schedule-grid__bar",
                    style: { "--zen-schedule-from": from, "--zen-schedule-span": span },
                    title: booking.title,
                    time,
                    showTime,
                    titleLines: 1,
                    color: booking.color,
                    selected: booking.id === props.selectedBookingId,
                    "aria-expanded": props.onBookingClick ? booking.id === props.selectedBookingId : undefined,
                    onClick: open(booking),
                  })),
                ]),
              ])),
              model.nowInside ? h(CalendarNowLine, { orientation: "vertical", class: "zen-schedule-grid__now", style: { "--zen-schedule-at": model.nowAt } }) : null,
            ]),
          ]),
        ]),
      ]);
    };
  },
});
