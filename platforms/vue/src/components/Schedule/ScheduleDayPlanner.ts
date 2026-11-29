import { computed, defineComponent, h, onBeforeUnmount, onMounted, ref, watch, type PropType, type SlotsType, type VNodeChild } from "vue";
import {
  MINUTE, SCHEDULE_HOUR_HEIGHT, scheduleDayCards, scheduleDayPlannerModel, scheduleHourHeight, startOfDay, toDateOr,
  type CalendarDateInput, type CalendarDevice, type ScheduleCardData,
} from "@zen-ds/core";
import { restAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { useControllableState } from "../../_shared/controllable";
import { slotContent } from "../../_shared/slots";
import { IconButton } from "../Button/Button";
import { useCalendarDevice } from "../Calendar/Calendar";
import { CalendarWeekStrip } from "../Calendar/CalendarWeekStrip";
import { Divider } from "../Divider/Divider";
import { useZenLocale } from "../Provider/Provider";
import { ScheduleEventCard, ScheduleHourLabel } from "./Schedule";

const dateInput = { type: [Date, String] as PropType<CalendarDateInput | null>, default: undefined };

/**
 * Figma `Schedule/Day-Planner` (16143:1439), React: ScheduleDayPlanner. A person's day: the month as a title (text or the
 * `title` slot) with an optional month selector (`onMonthClick`), a Week-Strip (Tile) to pick the day, a Divider, then
 * an hour rail beside Event-Cards at their start time; the hour height (64) grows so cards never overlap, and the
 * current hour's label is Now on today. `v-model:value` holds the selected day (default today; `@value-change` too);
 * `onCardMenu` gives each card a ⋮. Without `now` the clock is read every minute. Attributes reach the root.
 */
export const ScheduleDayPlanner = defineComponent({
  name: "ScheduleDayPlanner",
  inheritAttrs: false,
  props: {
    /** The cards (any days); the planner shows the selected day's. */
    events: { type: Array as PropType<ScheduleCardData[]>, default: () => [] },
    /** The selected day (controlled). */
    value: dateInput,
    /** The selected day at first (uncontrolled). Default: today. */
    defaultValue: dateInput,
    /** Figma Title: the month ("September 2026"). Default: the selected day's month. */
    title: { type: [String, Number] as PropType<string | number> },
    /** Heading level of the title (default 2). */
    titleLevel: { type: Number as PropType<2 | 3 | 4>, default: 2 },
    /** The month selector beside the title: open your month picker. Without it the button is left out. */
    onMonthClick: { type: Function as PropType<() => void> },
    /** A card's ⋮: open its actions, anchored to `target`. Without it the cards have no menu. */
    onCardMenu: { type: Function as PropType<(card: ScheduleCardData, target: HTMLElement) => void> },
    /** First hour on the rail (default 9). */
    startHour: { type: Number, default: 9 },
    /** Last hour on the rail (default 18). */
    endHour: { type: Number, default: 18 },
    /** The current time: the current hour's label is Now (on today). Default: the device clock. */
    now: { type: [Date, String] as PropType<CalendarDateInput> },
    /** The day treated as today. Default: `now`'s day. */
    today: { type: [Date, String] as PropType<CalendarDateInput> },
    /** Figma Device: `desktop` (420, a side panel) or `mobile` (a phone screen). Default: from the breakpoint. */
    device: { type: String as PropType<CalendarDevice> },
  },
  emits: {
    /** The day picked on the week strip. */
    valueChange: (day: Date) => day instanceof Date,
    "update:value": (day: Date) => day instanceof Date,
  },
  slots: Object as SlotsType<{ title?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const t = useZenLabels();
    const locale = useZenLocale();
    const root = ref<HTMLElement | null>(null);
    const cardsRoot = ref<HTMLElement | null>(null);
    const device = useCalendarDevice(() => props.device, root);
    // The device clock, re-read each minute while no `now` is given.
    const clock = ref(new Date());
    let timer: number | undefined;
    const stop = () => { if (timer !== undefined) window.clearInterval(timer); timer = undefined; };
    const now = () => toDateOr(props.now) ?? clock.value;
    const today = () => toDateOr(props.today) ?? now();
    const selected = useControllableState<Date | null>(() => toDateOr(props.value), props.defaultValue === undefined ? startOfDay(today()) : toDateOr(props.defaultValue));
    const day = () => startOfDay(selected.current.value ?? today());
    // The day's cards, read again only when the events or the day change (React: useMemo on the day's time).
    const dayTime = computed(() => day().getTime());
    const cards = computed(() => scheduleDayCards(props.events, new Date(dayTime.value)));
    const plan = computed(() => scheduleDayPlannerModel({ cards: cards.value, day: day(), today: today(), now: now(), startHour: props.startHour, endHour: props.endHour, locale: locale.value }));
    // The hour height that keeps every card clear of the next one (measured without its minimum height).
    const hour = ref(SCHEDULE_HOUR_HEIGHT);
    let observer: ResizeObserver | undefined;
    onMounted(() => {
      watch(() => !props.now, (enabled) => {
        stop();
        if (enabled) timer = window.setInterval(() => { clock.value = new Date(); }, MINUTE);
      }, { immediate: true });
      watch(cards, () => {
        observer?.disconnect();
        const node = cardsRoot.value;
        if (!node) return;
        const tops = plan.value.cards.map((card) => card.top);
        const measure = () => { hour.value = scheduleHourHeight(node, tops); };
        measure();
        observer = new ResizeObserver(measure);
        observer.observe(node);
      }, { immediate: true, flush: "post" });
    });
    onBeforeUnmount(() => { stop(); observer?.disconnect(); });
    const pick = (next: Date) => { selected.set(next); emit("valueChange", next); emit("update:value", next); };
    return () => {
      const model = plan.value;
      const title = slotContent(slots.title) ?? props.title;
      return h("div", {
        ...restAttrs(attrs),
        ref: root,
        class: ["zen-schedule-planner", attrs.class],
        "data-device": device.value,
        style: [{ "--zen-schedule-hour": `${hour.value}px` }, attrs.style],
      }, [
        h("div", { class: "zen-schedule-planner__header" }, [
          h(`h${props.titleLevel}`, { class: model.titleClass, "aria-live": "polite" }, [title ?? model.title]),
          props.onMonthClick ? h(IconButton, { ...model.monthButton, "aria-label": t.value.chooseMonth, onClick: props.onMonthClick }) : null,
        ]),
        h(CalendarWeekStrip, { variant: "tile", device: device.value, value: day(), today: today(), onValueChange: pick, "aria-label": t.value.chooseDate }),
        h(Divider),
        h("div", { class: "zen-schedule-planner__day" }, [
          h("div", { class: "zen-schedule-planner__rail", "aria-hidden": "true" }, model.hours.map(({ hour: value, label, now: isNow }) => (
            h("span", { key: value, class: "zen-schedule-planner__hour" }, [h(ScheduleHourLabel, { hour: label, now: isNow })])
          ))),
          h("div", { ref: cardsRoot, class: "zen-schedule-planner__cards", role: "list", "aria-label": model.listLabel }, model.cards.map(({ card, top, length, time }) => (
            h("div", { key: card.id, role: "listitem", class: "zen-schedule-planner__card", style: { "--zen-schedule-top": top, "--zen-schedule-length": length } }, [
              h(ScheduleEventCard, {
                title: card.title,
                status: card.status,
                time,
                color: card.color,
                attendees: card.attendees,
                note: card.note,
                onMenuClick: props.onCardMenu ? (click: MouseEvent) => props.onCardMenu?.(card, click.currentTarget as HTMLElement) : undefined,
              }),
            ])
          ))),
        ]),
      ]);
    };
  },
});
