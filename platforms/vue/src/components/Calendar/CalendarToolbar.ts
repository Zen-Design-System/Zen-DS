import { defineComponent, h, ref, type PropType, type SlotsType, type VNodeChild } from "vue";
import { calendarToolbarModel, calendarToolbarViews, toDateOr, type CalendarDateInput, type CalendarDevice, type CalendarView } from "@zen-ds/core";
import "../../_shared/core-icons";
import { restAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { slotContent } from "../../_shared/slots";
import { Button, IconButton } from "../Button/Button";
import { useZenLocale } from "../Provider/Provider";
import { Segmented } from "../Segmented/Segmented";
import { useCalendarDevice } from "./Calendar";

const dateInput = [Date, String] as PropType<CalendarDateInput>;

/**
 * Figma `Calendar/Toolbar` (16125:399), React: CalendarToolbar. The control row above a calendar view: Today, Previous /
 * Next and the period (an `aria-live` heading), and the view switch (Segmented). Desktop is one row; mobile puts the
 * title beside the 40px buttons and the full-width switch under them. `onToday` adds the Today button (disabled while
 * the period holds today), `onPrevious` / `onNext` enable the arrows; `v-model:view` (or `@view-change`) follows the
 * switch. `title` takes text or the `title` slot; attributes reach the root.
 */
export const CalendarToolbar = defineComponent({
  name: "CalendarToolbar",
  inheritAttrs: false,
  props: {
    /** Figma Title: the visible period. Default: the period around `date` for `view` (the short form on mobile). */
    title: { type: [String, Number] as PropType<string | number> },
    /** The day the views show ("2026-09-30" or a Date); with no `title` it names the period. */
    date: dateInput,
    /** The day treated as today: while the shown period holds it, Today is disabled. Default: the device clock. */
    today: dateInput,
    /** Heading level of the title: one below the page heading. Default 2. */
    titleLevel: { type: Number as PropType<2 | 3 | 4>, default: 2 },
    /** The selected view of the switch. */
    view: { type: String as PropType<CalendarView>, default: "month" },
    /** The views the switch offers, in order (Month · Week · Day · Agenda); an empty list hides the switch. */
    views: { type: Array as PropType<CalendarView[]>, default: () => [...calendarToolbarViews] },
    /** Today (Tertiary button): back to today's period. Without it the button is left out. */
    onToday: { type: Function as PropType<() => void> },
    /** Previous period (Tertiary icon button); without it the arrow is disabled. */
    onPrevious: { type: Function as PropType<() => void> },
    /** Next period (Tertiary icon button); without it the arrow is disabled. */
    onNext: { type: Function as PropType<() => void> },
    /** Figma Device: `desktop` (one row) or `mobile` (title and buttons, then a full-width switch). Default: from the breakpoint. */
    device: { type: String as PropType<CalendarDevice> },
  },
  emits: {
    /** The view the person picks. */
    viewChange: (view: CalendarView) => typeof view === "string",
    "update:view": (view: CalendarView) => typeof view === "string",
  },
  slots: Object as SlotsType<{ title?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const t = useZenLabels();
    const locale = useZenLocale();
    const root = ref<HTMLElement | null>(null);
    const device = useCalendarDevice(() => props.device, root);
    return () => {
      const mobile = device.value === "mobile";
      const bar = calendarToolbarModel({ date: toDateOr(props.date), today: toDateOr(props.today) ?? new Date(), view: props.view, mobile, locale: locale.value }, t.value);
      const heading = h(`h${props.titleLevel}`, { class: bar.titleClass, "aria-live": "polite" }, [slotContent(slots.title) ?? props.title ?? bar.title]);
      const todayButton = props.onToday ? h(Button, { appearance: "main", level: "tertiary", size: bar.size, onClick: props.onToday, disabled: bar.showsToday }, () => [t.value.today]) : null;
      const arrows = h("div", { class: "zen-calendar-toolbar__arrows" }, [
        h(IconButton, { appearance: "main", level: "tertiary", size: bar.size, icon: "icon-chevron-left-line-small", "aria-label": bar.previousLabel, onClick: props.onPrevious, disabled: !props.onPrevious }),
        h(IconButton, { appearance: "main", level: "tertiary", size: bar.size, icon: "icon-chevron-right-line-small", "aria-label": bar.nextLabel, onClick: props.onNext, disabled: !props.onNext }),
      ]);
      const switcher = props.views.length ? h(Segmented, {
        class: "zen-calendar-toolbar__views",
        size: bar.size,
        fullWidth: mobile,
        "aria-label": t.value.calendarViews,
        value: props.view,
        options: props.views.map((id) => ({ id, label: t.value.calendarView(id) })),
        onValueChange: (id: string) => { emit("viewChange", id as CalendarView); emit("update:view", id as CalendarView); },
      }) : null;
      return h("div", { ...restAttrs(attrs), ref: root, class: ["zen-calendar-toolbar", attrs.class], style: attrs.style, "data-device": device.value }, mobile
        ? [h("div", { class: "zen-calendar-toolbar__navigation" }, [heading, h("div", { class: "zen-calendar-toolbar__actions" }, [todayButton, arrows])]), switcher]
        : [h("div", { class: "zen-calendar-toolbar__navigation" }, [todayButton, arrows, heading]), switcher]);
    };
  },
});
