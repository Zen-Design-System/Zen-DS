import { defineComponent, h, type PropType, type SlotsType, type VNodeChild } from "vue";
import {
  timelineGanttBarModel, timelineGanttLabelModel, timelineItemModel, timelineMarkerModel, timelineMilestoneModel,
  type AvatarTheme, type CalendarColor, type IconName, type TimelineGanttBarKind, type TimelineItemSize, type TimelineMarkerLook, type TimelineMarkerType,
  type TimelineMilestoneStatus, type TimelineTone,
} from "@zen-ds/core";
import "../../_shared/core-icons";
import { restAttrs } from "../../_shared/attrs";
import { slotContent } from "../../_shared/slots";
import { Avatar } from "../Avatar/Avatar";
import { DockIcon } from "../DockIcon/DockIcon";
import { Icon } from "../Icon/Icon";

/*
 * The Timeline primitives (React: components/Timeline/Timeline.tsx): Marker, Item, Milestone, Gantt-Bar and Gantt-Label,
 * which the views (TimelineViews.ts) draw. What each renders comes from the core's Timeline model.
 */

export type { TimelineTone } from "@zen-ds/core";

/**
 * A marker as data (TimelineItem `marker`, TimelineActivity entries): `kind` is the marker's Figma Type. A data object
 * says `kind`, not `type`: an object with a string `type` reads as a component node in an AI UI spec.
 */
export interface TimelineMarkerData extends TimelineMarkerLook {
  /** Figma Type: `dot`, `icon` or `avatar`. */
  kind?: TimelineMarkerType;
}

/** A node prop as Vue takes it: text (or a number) as the prop, anything else in the slot of the same name. */
const nodeProp = { type: [String, Number] as PropType<string | number> };
/** The prop's content: its slot when given, else the prop's text. */
const content = (slot: (() => VNodeChild) | undefined, value: string | number | undefined): VNodeChild => slotContent(slot) ?? value;

/* ── .Primitives/Timeline/Marker (16130:55) ──────────────────────────────────────────────────────────────────────── */

/**
 * Figma `.Primitives/Timeline/Marker` (16130:55), React: TimelineMarker. The marker on a timeline rail, 24px: a 10px dot
 * (Neutral is hollow), a Dock-Icon XSmall Subtle in the tone's theme, or an Avatar XSmall Subtle (one initial, or a
 * photo). Decorative: the item says what happened. Attributes reach the root `<span>`.
 */
export const TimelineMarker = defineComponent({
  name: "TimelineMarker",
  inheritAttrs: false,
  props: {
    /** Figma Type: `dot` (10px; Neutral is hollow), `icon` (Dock-Icon XSmall, Subtle) or `avatar` (Avatar XSmall, one
     * initial). Avatar when a person did it, Icon when the system did, Dot in compact logs. */
    type: { type: String as PropType<TimelineMarkerType>, default: "dot" },
    /** Figma Tone (status, not decoration). Default neutral. */
    tone: { type: String as PropType<TimelineTone>, default: "neutral" },
    /** Type=Icon: the icon, by name (default the tone's: edit, message, check, clock, flag). */
    icon: { type: String as PropType<IconName> },
    /** Type=Avatar: the person's name (its initial). */
    avatarName: { type: String, default: "" },
    /** Type=Avatar: the person's photo. */
    avatarSrc: { type: String },
    /** Type=Avatar without a photo: the initial's theme (default teal). */
    avatarTheme: { type: String as PropType<Exclude<AvatarTheme, "photo">>, default: "teal" },
  },
  setup(props, { attrs }) {
    return () => {
      const model = timelineMarkerModel(props);
      return h("span", { ...restAttrs(attrs), class: ["zen-timeline-marker", attrs.class], style: attrs.style, ...model.attributes }, [
        model.dockIcon ? h(DockIcon, model.dockIcon) : model.avatar ? h(Avatar, model.avatar) : h("i", { class: "zen-timeline-marker__dot" }),
      ]);
    };
  },
});

/* ── Timeline/Item (16131:1090) ──────────────────────────────────────────────────────────────────────────────────── */

/**
 * Figma `Timeline/Item` (16131:1090), React: TimelineItem. One entry of an activity history: the rail (the marker, then
 * the connector down to the next item), then the actor in bold and what they did beside the time, an optional detail
 * and attachment. `actor`, `title`, `time`, `description` and `attachment` take text or a slot of the same name; a text
 * attachment draws the comment box, the `attachment` slot your own content.
 */
export const TimelineItem = defineComponent({
  name: "TimelineItem",
  inheritAttrs: false,
  props: {
    /** The actor, in Body/Small/Bold ("Maya Chen"). */
    actor: nodeProp,
    /** What happened, after the actor (" approved your leave request"). */
    title: nodeProp,
    /** Figma Time ("10:42"). */
    time: nodeProp,
    /** Figma Description + Detail: one line of detail ("Annual leave · Oct 12 – Oct 16"). */
    description: nodeProp,
    /** Figma Attachment: text draws the comment box (Surface/Alt); the `attachment` slot takes your own content. */
    attachment: nodeProp,
    /** Figma Connector: the rail down to the next item (off on a group's last item). Default true. */
    connector: { type: Boolean, default: true },
    /** Figma Size: `md` (24px marker, Large after each item, default) or `sm` (Small after; a Dot marker suits it). */
    size: { type: String as PropType<TimelineItemSize>, default: "md" },
    /** The marker (Kind = Figma Type, Tone, icon, avatar). Default: Icon Accent (Medium), Dot Neutral (Small). */
    marker: { type: Object as PropType<TimelineMarkerData> },
  },
  slots: Object as SlotsType<{ actor?: () => VNodeChild; title?: () => VNodeChild; time?: () => VNodeChild; description?: () => VNodeChild; attachment?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    return () => {
      const model = timelineItemModel({ size: props.size, marker: props.marker });
      const actor = content(slots.actor, props.actor);
      const time = content(slots.time, props.time);
      const description = content(slots.description, props.description);
      const attachmentSlot = slotContent(slots.attachment);
      const attachment = attachmentSlot ?? props.attachment;
      return h("div", { ...restAttrs(attrs), class: ["zen-timeline-item", attrs.class], style: attrs.style, "data-size": model.size }, [
        h("span", { class: "zen-timeline-item__rail" }, [
          h(TimelineMarker, model.marker),
          props.connector ? h("b", { class: "zen-timeline-item__connector", "aria-hidden": "true" }) : null,
        ]),
        h("span", { class: "zen-timeline-item__body" }, [
          h("span", { class: "zen-timeline-item__header" }, [
            h("span", { class: model.titleClass }, [actor ? h("strong", { class: model.actorClass }, [actor]) : null, actor ? " " : null, content(slots.title, props.title)]),
            time ? h("span", { class: model.timeClass }, [time]) : null,
          ]),
          description ? h("span", { class: model.descriptionClass }, [description]) : null,
          attachment
            ? attachmentSlot === undefined && typeof attachment === "string"
              ? h("span", { class: model.commentClass }, [attachment])
              : h("span", { class: "zen-timeline-item__attachment" }, [attachment])
            : null,
        ]),
      ]);
    };
  },
});

/* ── .Primitives/Timeline/Milestone (16130:147) ──────────────────────────────────────────────────────────────────── */

/**
 * Figma `.Primitives/Timeline/Milestone` (16130:147), React: TimelineMilestone. One dated milestone: Horizontal (the
 * marker and connector above the text; desktop) or Vertical (the rail on the left; phones). Done is Accent, Current an
 * Accent ring with the date in Accent and a bold title (`aria-current="step"`), Upcoming a hollow neutral dot. `date`,
 * `title` and `description` take text or a slot of the same name.
 */
export const TimelineMilestone = defineComponent({
  name: "TimelineMilestone",
  inheritAttrs: false,
  props: {
    /** Figma Date ("Sep 25"). */
    date: nodeProp,
    /** Figma Title ("Design sign-off"). */
    title: nodeProp,
    /** Figma Description: one line of detail (shown on the Current milestone). */
    description: nodeProp,
    /** Figma Status: `done`, `current` or `upcoming` (default). */
    status: { type: String as PropType<TimelineMilestoneStatus>, default: "upcoming" },
    /** Figma Orientation: `horizontal` (desktop, default) or `vertical` (phones). */
    orientation: { type: String as PropType<"horizontal" | "vertical">, default: "horizontal" },
    /** Figma Connector (off on the last milestone). Default true. */
    connector: { type: Boolean, default: true },
  },
  slots: Object as SlotsType<{ date?: () => VNodeChild; title?: () => VNodeChild; description?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    return () => {
      const model = timelineMilestoneModel(props);
      const description = content(slots.description, props.description);
      return h("div", { ...restAttrs(attrs), class: ["zen-timeline-milestone", attrs.class], style: attrs.style, ...model.attributes }, [
        h("span", { class: "zen-timeline-milestone__axis", "aria-hidden": "true" }, [
          h("span", { class: "zen-timeline-milestone__marker-box" }, [h("i", { class: "zen-timeline-milestone__marker" })]),
          props.connector ? h("b", { class: "zen-timeline-milestone__connector" }) : null,
        ]),
        h("span", { class: "zen-timeline-milestone__content" }, [
          h("span", { class: model.dateClass }, [content(slots.date, props.date)]),
          h("span", { class: model.titleClass }, [content(slots.title, props.title)]),
          description ? h("span", { class: model.descriptionClass }, [description]) : null,
        ]),
      ]);
    };
  },
});

/* ── .Primitives/Timeline/Gantt-Bar (16130:77) ───────────────────────────────────────────────────────────────────── */

/**
 * Figma `.Primitives/Timeline/Gantt-Bar` (16130:77), React: TimelineGanttBar. A 28px bar: a Task (the workstream's
 * Subtle hue with a Solid leading rule, the title inside), a group's Summary (an 8px Neutral bar) or a Milestone (an
 * Accent diamond with the title beside it). With `@click` it is a button (open the task), else static. `title` takes
 * text or the `title` slot.
 */
export const TimelineGanttBar = defineComponent({
  name: "TimelineGanttBar",
  inheritAttrs: false,
  props: {
    /** Figma Title (inside a task, beside a milestone; a summary shows none). */
    title: nodeProp,
    /** Figma Kind: `task` (default), `summary` or `milestone`. */
    kind: { type: String as PropType<TimelineGanttBarKind>, default: "task" },
    /** Figma Color for tasks: the workstream (default brand). */
    color: { type: String as PropType<CalendarColor>, default: "brand" },
    /** Hide a milestone's title (the phone Gantt shows it in the task column only). */
    hideTitle: { type: Boolean, default: false },
    /** Pressing the bar (open the task). Without it the bar is static. */
    onClick: { type: Function as PropType<(event: MouseEvent) => void> },
  },
  slots: Object as SlotsType<{ title?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    return () => {
      const model = timelineGanttBarModel(props);
      const title = () => h("span", { class: model.titleClass }, [content(slots.title, props.title)]);
      const children = props.kind === "summary" ? [h("i", { class: "zen-timeline-bar__summary", "aria-hidden": "true" })]
        : props.kind === "milestone" ? [h("span", { class: "zen-timeline-bar__diamond", "aria-hidden": "true" }, [h("i")]), props.hideTitle ? null : title()]
        : [title()];
      const root = { ...restAttrs(attrs), class: ["zen-timeline-bar", attrs.class], style: attrs.style, ...model.attributes };
      return props.onClick ? h("button", { ...root, type: "button", onClick: props.onClick }, children) : h("div", root, children);
    };
  },
});

/* ── .Primitives/Timeline/Gantt-Label (16130:90) ─────────────────────────────────────────────────────────────────── */

/**
 * Figma `.Primitives/Timeline/Gantt-Label` (16130:90), React: TimelineGanttLabel. A 44px row of the Gantt's task column:
 * a Group (a chevron and the name in bold; with `onToggle` a disclosure button) or a Task (indented, with the assignee's
 * Avatar XSmall). `name` takes text or the `name` slot.
 */
export const TimelineGanttLabel = defineComponent({
  name: "TimelineGanttLabel",
  inheritAttrs: false,
  props: {
    /** Figma Name. One line, truncated. */
    name: nodeProp,
    /** Figma Level: `group` (a chevron, bold; collapses its tasks) or `task` (default: indented, the assignee). */
    level: { type: String as PropType<"group" | "task">, default: "task" },
    /** Figma Assignee (task): the person, as an Avatar XSmall. */
    assignee: { type: Object as PropType<{ src?: string; alt?: string }> },
    /** Group: whether its tasks show (the chevron points down). Default true. */
    expanded: { type: Boolean, default: true },
    /** Group: show or hide its tasks. With it the label is a disclosure button. */
    onToggle: { type: Function as PropType<() => void> },
  },
  slots: Object as SlotsType<{ name?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    return () => {
      const model = timelineGanttLabelModel(props);
      const text = h("span", { class: model.nameClass }, [content(slots.name, props.name)]);
      const chevron = () => h(Icon, { name: "icon-chevron-down-line", size: "base", decorative: true, class: "zen-timeline-label__chevron" });
      const assignee = props.assignee;
      return h("div", { ...restAttrs(attrs), class: ["zen-timeline-label", attrs.class], style: attrs.style, ...model.attributes }, props.level === "group"
        ? props.onToggle
          ? [h("button", { type: "button", class: "zen-timeline-label__toggle", "aria-expanded": props.expanded, onClick: props.onToggle }, [chevron(), text])]
          : [chevron(), text]
        : [text, assignee ? h(Avatar, { size: "xs", src: assignee.src, theme: assignee.src ? "photo" : "blue", background: "subtle", alt: assignee.alt ?? "" }) : null]);
    };
  },
});
