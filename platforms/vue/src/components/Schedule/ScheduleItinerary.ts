import { defineComponent, h, onBeforeUnmount, onMounted, ref, useId, watch, type PropType, type SlotsType, type VNodeChild } from "vue";
import { MINUTE, scheduleItineraryModel, toDateOr, type CalendarDateInput, type CalendarDevice, type ScheduleStopData } from "@zen-ds/core";
import { restAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { slotContent } from "../../_shared/slots";
import { useCalendarDevice } from "../Calendar/Calendar";
import { useZenLocale } from "../Provider/Provider";
import { ScheduleItineraryItem } from "./Schedule";

/**
 * Figma `Schedule/Itinerary` (16135:13820), React: ScheduleItinerary. A day's programme: a kicker (the `title`, text or
 * the `title` slot) over an ordered list of Itinerary-Items; stops that ended are Past, the running one Now
 * (`aria-current="step"`), the rest Upcoming, and the last has no connector. Without `now` the clock is read every
 * minute. Attributes reach the root.
 */
export const ScheduleItinerary = defineComponent({
  name: "ScheduleItinerary",
  inheritAttrs: false,
  props: {
    /** The stops, in order. */
    stops: { type: Array as PropType<ScheduleStopData[]>, required: true },
    /** Figma Kicker: the day and the plan's name ("Wed, Sep 30 · Design Day"). */
    title: { type: [String, Number] as PropType<string | number> },
    /** The current time: stops that ended are Past, the running one Now, the rest Upcoming. Default: the device clock. */
    now: { type: [Date, String] as PropType<CalendarDateInput> },
    /** Figma Device: `desktop` (640) or `mobile` (358); the stops are the same. Default: from the breakpoint. */
    device: { type: String as PropType<CalendarDevice> },
  },
  slots: Object as SlotsType<{ title?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const t = useZenLabels();
    const locale = useZenLocale();
    const root = ref<HTMLElement | null>(null);
    const device = useCalendarDevice(() => props.device, root);
    const titleId = useId();
    // The device clock, re-read each minute while no `now` is given.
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
      const plan = scheduleItineraryModel({ stops: props.stops, now: toDateOr(props.now) ?? clock.value, locale: locale.value }, t.value);
      const title = slotContent(slots.title) ?? props.title;
      return h("div", { ...restAttrs(attrs), ref: root, class: ["zen-schedule-itinerary", attrs.class], style: attrs.style, "data-device": device.value }, [
        title ? h("span", { id: titleId, class: plan.kickerClass }, [title]) : null,
        h("ol", { class: "zen-schedule-itinerary__stops", "aria-labelledby": title ? titleId : undefined }, plan.stops.map(({ stop, start, duration, status, connector }) => h("li", { key: stop.id }, [
          h(ScheduleItineraryItem, { start, duration, title: stop.title, meta: stop.meta, status, connector }),
        ]))),
      ]);
    };
  },
});
