import { computed, defineComponent, h, ref, useId, type PropType } from "vue";
import {
  scheduleSlotDays, scheduleSlotPickerModel, scheduleSlotsRead, scheduleSlotStartDay, toDateOr,
  type CalendarDateInput, type CalendarDevice, type ScheduleSlotData, type ScheduleSlotRead,
} from "@zen-ds/core";
import { restAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { useControllableState } from "../../_shared/controllable";
import { useCalendarDevice } from "../Calendar/Calendar";
import { CalendarWeekStrip } from "../Calendar/CalendarWeekStrip";
import { useZenLocale } from "../Provider/Provider";
import { ScheduleSlot } from "./Schedule";

/**
 * Figma `Schedule/Slot-Picker` (16135:14046), React: ScheduleSlotPicker. A booking picker, one Slot chosen at a time (a
 * radio group). Desktop: day columns, each a header (weekday — "Today" — over the date) and its slots. Mobile: a
 * Week-Strip over the shown day's Morning / Afternoon / Evening groups. Taken or past times are disabled, struck through,
 * still in place; each radio is named with its day and time, and the arrow keys move between them. `v-model:value` holds
 * the chosen slot's id (`@value-change` gets the id and the slot); on a phone `v-model:day` the shown day
 * (`@day-change`). `aria-label` names the times; other attributes reach the root.
 */
export const ScheduleSlotPicker = defineComponent({
  name: "ScheduleSlotPicker",
  inheritAttrs: false,
  props: {
    /** The bookable times (any days); a day shows its slots in time order. */
    slots: { type: Array as PropType<ScheduleSlotData[]>, required: true },
    /** The days to offer (desktop columns, the phone's week strip). Default: the days the slots fall on, at most five. */
    days: { type: Array as PropType<CalendarDateInput[]> },
    /** The chosen slot's id (controlled). */
    value: { type: String as PropType<string | null>, default: undefined },
    /** The chosen slot at first (uncontrolled). */
    defaultValue: { type: String as PropType<string | null>, default: null },
    /** Phone: the day the slots show (controlled). Default: the chosen slot's day, else the first day. */
    day: { type: [Date, String] as PropType<CalendarDateInput>, default: undefined },
    /** The day treated as today ("Today" in Accent). Default: the device clock. */
    today: { type: [Date, String] as PropType<CalendarDateInput> },
    /** Figma Device: `desktop` (day columns) or `mobile` (a week strip, then Morning / Afternoon groups). Default: from the breakpoint. */
    device: { type: String as PropType<CalendarDevice> },
    /** The radios' group name (default a generated one). */
    name: { type: String },
  },
  emits: {
    /** The slot the person picks: its id and the slot. */
    valueChange: (id: string, _slot: ScheduleSlotData) => typeof id === "string",
    "update:value": (id: string) => typeof id === "string",
    /** Phone: the day picked on the week strip. */
    dayChange: (day: Date) => day instanceof Date,
    "update:day": (day: Date) => day instanceof Date,
  },
  setup(props, { attrs, emit }) {
    const t = useZenLabels();
    const locale = useZenLocale();
    const root = ref<HTMLElement | null>(null);
    const device = useCalendarDevice(() => props.device, root);
    const generated = useId();
    const today = () => toDateOr(props.today) ?? new Date();
    const chosen = useControllableState<string | null>(() => props.value, props.defaultValue);
    const read = computed(() => scheduleSlotsRead(props.slots));
    const days = computed(() => scheduleSlotDays(props.days, read.value));
    const shownDay = useControllableState<Date>(() => toDateOr(props.day), scheduleSlotStartDay(read.value, days.value, chosen.current.value, today()));
    const pick = (item: ScheduleSlotRead) => { chosen.set(item.slot.id); emit("valueChange", item.slot.id, item.slot); emit("update:value", item.slot.id); };
    const showDay = (next: Date) => { shownDay.set(next); emit("dayChange", next); emit("update:day", next); };
    return () => {
      const now = today();
      const picker = scheduleSlotPickerModel({ read: read.value, days: days.value, shownDay: shownDay.current.value, today: now, ariaLabel: attrs["aria-label"] as string | undefined, locale: locale.value }, t.value);
      const name = props.name ?? `zen-slots-${generated}`;
      const { "aria-label": _label, ...rest } = restAttrs(attrs);
      const slotOf = (item: (typeof picker.days)[number]["slots"][number], mobile: boolean) => h(ScheduleSlot, {
        key: item.slot.id,
        class: "zen-schedule-picker__slot",
        name,
        value: item.slot.id,
        time: item.time,
        size: "md",
        checked: item.slot.id === chosen.current.value,
        disabled: item.slot.disabled,
        "aria-label": item.label,
        onChange: () => pick(item),
        "data-mobile": mobile || undefined,
      });

      if (device.value === "mobile") {
        return h("div", { ...rest, ref: root, class: ["zen-schedule-picker", attrs.class], style: attrs.style, "data-device": "mobile" }, [
          h(CalendarWeekStrip, { device: "mobile", value: shownDay.current.value, today: now, events: picker.weekEvents, onValueChange: showDay, "aria-label": t.value.chooseDate }),
          h("div", { class: "zen-schedule-picker__groups", role: "radiogroup", "aria-label": picker.groupsLabel }, picker.groups.length
            ? picker.groups.map((group) => h("div", { key: group.id, class: "zen-schedule-picker__group", role: "group", "aria-label": group.label }, [
              h("span", { class: picker.kickerClass, "aria-hidden": "true" }, [group.label]),
              h("div", { class: "zen-schedule-picker__slots" }, group.items.map((item) => slotOf(item, true))),
            ]))
            : [h("span", { class: picker.noneClass }, [t.value.noTimes])]),
        ]);
      }

      return h("div", { ...rest, ref: root, role: "radiogroup", "aria-label": picker.label, class: ["zen-schedule-picker", attrs.class], style: attrs.style, "data-device": "desktop" }, picker.days.map((day) => (
        h("div", { key: day.key, class: "zen-schedule-picker__day", role: "group", "aria-label": day.label }, [
          h("span", { class: "zen-schedule-picker__header", "aria-hidden": "true" }, [
            h("span", { class: picker.weekdayClass, "data-today": day.isToday || undefined }, [day.weekday]),
            h("span", { class: picker.dateClass }, [day.date]),
          ]),
          ...day.slots.map((item) => slotOf(item, false)),
        ])
      )));
    };
  },
});
