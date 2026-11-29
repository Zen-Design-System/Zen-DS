import { defineComponent, h, nextTick, type PropType, type SlotsType, type VNodeChild } from "vue";
import {
  SCHEDULE_ROOM_ICON, scheduleEventCardModel, scheduleHourLabelModel, scheduleItineraryItemModel, scheduleResourceModel, scheduleSlotModel,
  type AvatarTheme, type CalendarDevice, type IconName, type ScheduleColor, type ScheduleSlotSize, type ScheduleStopStatus,
} from "@zen-ds/core";
import { restAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { restoreRadioGroup, useControlledRadio } from "../../_shared/radio-group";
import { slotContent } from "../../_shared/slots";
import { AvatarStack, Avatar } from "../Avatar/Avatar";
import { Badge } from "../Badge/Badge";
import { IconButton } from "../Button/Button";
import { DockIcon } from "../DockIcon/DockIcon";
import { Icon } from "../Icon/Icon";

/*
 * The Schedule primitives (React: components/Schedule/Schedule.tsx): Resource, Slot, Itinerary-Item, Hour-Label and
 * Event-Card, and the folder's data types. What each renders comes from the core's Schedule model; the views (one file
 * each, as React's) draw them with the Calendar's Event-Block, Now-Line and Week-Strip.
 */

export type { ScheduleBookingData, ScheduleCardData, ScheduleColor, ScheduleResourceData, ScheduleSlotData, ScheduleStopData } from "@zen-ds/core";

/** A node prop as Vue takes it: text (or a number) as the prop, anything else in the slot of the same name. */
const nodeProp = { type: [String, Number] as PropType<string | number> };
/** The prop's content: its slot when given, else the prop's text. */
const content = (slot: (() => VNodeChild) | undefined, value: string | number | undefined): VNodeChild => slotContent(slot) ?? value;
/** The prop's value as React's `typeof x === "string"` reads it: a slot is a node, never text. */
const textOf = (slot: (() => VNodeChild) | undefined, value: string | number | undefined) => (slotContent(slot) === undefined ? value : undefined);

/* ── .Primitives/Schedule/Resource (16133:1070) ──────────────────────────────────────────────────────────────────── */

/**
 * Figma `.Primitives/Schedule/Resource` (16133:1070), React: ScheduleResource. The row header of Schedule/Resource-Grid:
 * an Avatar (person: a photo or initials) or a Dock-Icon (room) beside the name over the meta (desktop), or the avatar
 * over the name (mobile). `name` and `meta` take text or a slot of the same name; attributes reach the root.
 */
export const ScheduleResource = defineComponent({
  name: "ScheduleResource",
  inheritAttrs: false,
  props: {
    /** Figma Name ("Alex Duong"; on mobile a short name, "Alex"). One line, truncated. */
    name: nodeProp,
    /** Figma Meta: a role or a capacity ("Designer", "8 seats"). Desktop only. */
    meta: nodeProp,
    /** Figma Type: `person` (an Avatar Small with initials or a photo) or `room` (a Dock-Icon Small, building icon). */
    type: { type: String as PropType<"person" | "room">, default: "person" },
    /** Person: the photo. Without it the Avatar shows the name's initials. */
    avatarSrc: { type: String },
    /** Person: the initials' theme. Default `violet`. */
    avatarTheme: { type: String as PropType<Exclude<AvatarTheme, "photo">>, default: "violet" },
    /** Room: the icon (default `icon-building-02-line`). */
    icon: { type: String as PropType<IconName>, default: SCHEDULE_ROOM_ICON },
    /** Figma Device: `desktop` (200 wide: name and meta) or `mobile` (64 wide: the avatar over a short name). */
    device: { type: String as PropType<CalendarDevice>, default: "desktop" },
  },
  slots: Object as SlotsType<{ name?: () => VNodeChild; meta?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    return () => {
      const model = scheduleResourceModel({ name: textOf(slots.name, props.name), type: props.type, avatarSrc: props.avatarSrc, avatarTheme: props.avatarTheme, device: props.device });
      const name = content(slots.name, props.name);
      const meta = content(slots.meta, props.meta);
      const visual = props.type === "room" ? h(DockIcon, { ...model.dockIcon, icon: props.icon }) : h(Avatar, { ...model.avatar, alt: model.label });
      return h("div", { ...restAttrs(attrs), class: ["zen-schedule-resource", attrs.class], style: attrs.style, ...model.attributes }, [
        h("span", { class: "zen-schedule-resource__visual", "aria-hidden": "true" }, [visual]),
        model.mobile
          ? h("span", { class: model.nameClass }, [name])
          : h("span", { class: "zen-schedule-resource__text" }, [
            h("span", { class: model.nameClass }, [name]),
            meta ? h("span", { class: model.metaClass }, [meta]) : null,
          ]),
      ]);
    };
  },
});

/* ── .Primitives/Schedule/Slot (16133:1087) ──────────────────────────────────────────────────────────────────────── */

/**
 * Figma `.Primitives/Schedule/Slot` (16133:1087), React: ScheduleSlot. One bookable time: a native radio inside a label,
 * so the arrow keys move within its group. `class` and `style` go on the label; every other attribute and listener
 * (`name`, `value`, `aria-label`, `@change`, `data-*`) reaches the radio. `time` takes text or the `time` slot.
 */
export const ScheduleSlot = defineComponent({
  name: "ScheduleSlot",
  inheritAttrs: false,
  props: {
    /** Figma Time ("10:30"). */
    time: nodeProp,
    /** Figma Size: `md` (Select-Item Medium height; phones and the main picker, default) or `sm`; short or Figma spelling. */
    size: { type: String as PropType<ScheduleSlotSize>, default: "md" },
    /** Figma State=Selected: the chosen time (`checked` of its radio). Unset leaves the radio to the browser. */
    checked: { type: Boolean, default: undefined },
    /** Figma State=Disabled: taken or past — struck through, never hidden, so the day keeps its rhythm. */
    disabled: { type: Boolean, default: undefined },
  },
  slots: Object as SlotsType<{ time?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    // Controlled, as React's radio: after a pick the group shows `checked` again, so a pick the parent refuses (or
    // delays) leaves the slot it had checked (_shared/radio-group.ts).
    const input = useControlledRadio(() => props.checked);
    const restore = () => void nextTick(() => { if (input.value) restoreRadioGroup(input.value); });
    return () => {
      const model = scheduleSlotModel({ size: props.size, checked: props.checked, disabled: props.disabled });
      return h("label", { class: [model.className, attrs.class], style: attrs.style, ...model.attributes }, [
        h("input", { ...restAttrs(attrs), ref: input, onChange: [attrs.onChange, restore].flat().filter(Boolean), class: "zen-schedule-slot__input", type: "radio", checked: props.checked, disabled: props.disabled }),
        h("span", { class: "zen-schedule-slot__time" }, [content(slots.time, props.time)]),
      ]);
    };
  },
});

/* ── .Primitives/Schedule/Itinerary-Item (16133:1131) ────────────────────────────────────────────────────────────── */

/**
 * Figma `.Primitives/Schedule/Itinerary-Item` (16133:1131), React: ScheduleItineraryItem. One stop of a timed plan: the
 * time column (start over duration), the rail (marker and connector) and the title (with a Now badge) over the meta.
 * `start`, `duration`, `title` and `meta` take text or a slot of the same name; attributes reach the root.
 */
export const ScheduleItineraryItem = defineComponent({
  name: "ScheduleItineraryItem",
  inheritAttrs: false,
  props: {
    /** Figma Start ("13:00"). */
    start: nodeProp,
    /** Figma Duration ("90 min"). */
    duration: nodeProp,
    /** Figma Title. */
    title: nodeProp,
    /** Figma Meta: place · who ("Room 2 · Linh Tran"). */
    meta: nodeProp,
    /** Figma Status: `past` (Accent dot and rail, quiet text), `now` (Accent ring and a Now badge) or `upcoming`. */
    status: { type: String as PropType<ScheduleStopStatus>, default: "upcoming" },
    /** Figma Connector: the rail down to the next stop (off on the last one). Default true. */
    connector: { type: Boolean, default: true },
  },
  slots: Object as SlotsType<{ start?: () => VNodeChild; duration?: () => VNodeChild; title?: () => VNodeChild; meta?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const t = useZenLabels();
    return () => {
      const model = scheduleItineraryItemModel({ status: props.status });
      const duration = content(slots.duration, props.duration);
      const meta = content(slots.meta, props.meta);
      return h("div", { ...restAttrs(attrs), class: ["zen-schedule-stop", attrs.class], style: attrs.style, ...model.attributes }, [
        h("span", { class: "zen-schedule-stop__time" }, [
          h("span", { class: model.startClass }, [content(slots.start, props.start)]),
          duration ? h("span", { class: model.durationClass }, [duration]) : null,
        ]),
        h("span", { class: "zen-schedule-stop__rail", "aria-hidden": "true" }, [
          h("i", { class: "zen-schedule-stop__marker" }),
          props.connector ? h("b", { class: "zen-schedule-stop__connector" }) : null,
        ]),
        h("span", { class: "zen-schedule-stop__content" }, [
          h("span", { class: "zen-schedule-stop__header" }, [
            h("span", { class: model.titleClass }, [content(slots.title, props.title)]),
            model.showBadge ? h(Badge, model.badge, () => [t.value.now]) : null,
          ]),
          meta ? h("span", { class: model.metaClass }, [meta]) : null,
        ]),
      ]);
    };
  },
});

/* ── .Primitives/Schedule/Hour-Label (16143:488) ─────────────────────────────────────────────────────────────────── */

/**
 * Figma `.Primitives/Schedule/Hour-Label` (16143:488), React: ScheduleHourLabel. An hour on the day planner's rail; Now
 * is an Accent Flat pill. `hour` takes text or the `hour` slot; attributes reach the root.
 */
export const ScheduleHourLabel = defineComponent({
  name: "ScheduleHourLabel",
  inheritAttrs: false,
  props: {
    /** Figma Hour ("13:00"). */
    hour: nodeProp,
    /** Figma State=Now: the current hour. */
    now: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{ hour?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    return () => {
      const model = scheduleHourLabelModel({ now: props.now });
      return h("span", { ...restAttrs(attrs), class: [model.className, attrs.class], style: attrs.style, ...model.attributes }, [content(slots.hour, props.hour)]);
    };
  },
});

/* ── .Primitives/Schedule/Event-Card (16143:817) ─────────────────────────────────────────────────────────────────── */

/**
 * Figma `.Primitives/Schedule/Event-Card` (16143:817), React: ScheduleEventCard. An event as a card on the day planner:
 * a coloured rule, the title over the status beside the ⋮ (with `onMenuClick`), the attendees and the time, and an
 * optional note. `title`, `status`, `time` and `note` take text or a slot of the same name; attributes reach the root.
 */
export const ScheduleEventCard = defineComponent({
  name: "ScheduleEventCard",
  inheritAttrs: false,
  props: {
    /** Figma Title (two lines, truncated). */
    title: nodeProp,
    /** Figma Status, in words ("Done", "In progress", "Upcoming"). */
    status: nodeProp,
    /** Figma Time ("13:00 – 16:00"), after the clock icon. */
    time: nodeProp,
    /** Figma Color: the rule's hue (default brand; `neutral` for personal blocks). */
    color: { type: String as PropType<ScheduleColor>, default: "brand" },
    /** Figma Attendees: AvatarStack items (Small, Subtle, up to 3). */
    attendees: { type: Array as PropType<Array<{ src?: string; alt?: string }>> },
    /** Figma Note + Note-Text: a Surface/Alt box under the meta. */
    note: nodeProp,
    /** Figma Menu: the ⋮ button. Without it the menu is left out. */
    onMenuClick: { type: Function as PropType<(event: MouseEvent) => void> },
    /** The ⋮ button's accessible name (default the locale's "Actions for {title}"). */
    menuLabel: { type: String },
  },
  slots: Object as SlotsType<{ title?: () => VNodeChild; status?: () => VNodeChild; time?: () => VNodeChild; note?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const t = useZenLabels();
    return () => {
      const time = content(slots.time, props.time);
      const status = content(slots.status, props.status);
      const note = content(slots.note, props.note);
      const model = scheduleEventCardModel({ title: textOf(slots.title, props.title), menuLabel: props.menuLabel, color: props.color, attendees: props.attendees, hasTime: Boolean(time) }, t.value);
      return h("article", { ...restAttrs(attrs), class: ["zen-schedule-card", attrs.class], style: attrs.style, ...model.attributes }, [
        h("span", { class: "zen-schedule-card__rule", "aria-hidden": "true" }),
        h("div", { class: "zen-schedule-card__content" }, [
          h("div", { class: "zen-schedule-card__header" }, [
            h("div", { class: "zen-schedule-card__text" }, [
              h("span", { class: model.titleClass }, [content(slots.title, props.title)]),
              status ? h("span", { class: model.statusClass }, [status]) : null,
            ]),
            props.onMenuClick ? h("span", { class: "zen-schedule-card__menu" }, [h(IconButton, { ...model.menuButton, "aria-label": model.menuName, onClick: props.onMenuClick })]) : null,
          ]),
          model.showMeta
            ? h("div", { class: "zen-schedule-card__meta" }, [
              model.showAttendees ? h(AvatarStack, { ...model.attendees, items: props.attendees ?? [] }) : h("span"),
              time ? h("span", { class: model.timeClass }, [h(Icon, { name: model.timeIcon, size: "sm", decorative: true }), time]) : null,
            ])
            : null,
          note ? h("div", { class: model.noteClass }, [note]) : null,
        ]),
      ]);
    };
  },
});
