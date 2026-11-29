import { defineComponent, h, onMounted, onUpdated, ref, type PropType, type SlotsType, type VNode, type VNodeChild } from "vue";
import { resolveSegmentedLevel, revealSelectedSegment, segmentedItemModel, segmentedOptionDisabled, segmentedSize, type IconName, type SegmentedLevel, type SegmentedSize, type SegmentedState } from "@zen-ds/core";
import { boolAttr, dataAttrs, restAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { iconPart } from "../../_shared/icon";
import { slotContent } from "../../_shared/slots";
import { useIconTooltip } from "../../_shared/tooltip";
import { BadgeCounter } from "../Badge/Badge";

export { segmentedLevels, segmentedSizes, segmentedStates, type SegmentedLevel, type SegmentedSize, type SegmentedState } from "@zen-ds/core";

/** One option as data (`options`). */
export type SegmentedOption = {
  id: string;
  /** Text or a vnode; empty (`null`, `""`) for an icon-only segment, named by `aria-label`. */
  label: string | number | VNode | null;
  /** Leading icon: an icon name (`"icon-grid-01-line"`) or a vnode. */
  leading?: IconName | VNode;
  /** A number or text draws the counter; a vnode is drawn as given. */
  badge?: number | string | VNode;
  state?: SegmentedState;
  disabled?: boolean;
  /** Accessible name — required when `label` is empty (Figma Label=false); also the 1s name tooltip such a segment shows. */
  "aria-label"?: string;
};

/**
 * One `Primitives/Segmented/Item` (1204:11690), React: SegmentedItem. The label is the default slot; `leading` takes an
 * icon name or the `leading` slot; `badge` a number or text (the counter) or the `badge` slot. Without a label its
 * `aria-label` shows as the 1s name tooltip (the Zen rule for icon-only actions). `disabled`, `aria-*` and listeners go
 * to the `<button>`.
 */
export const SegmentedItem = defineComponent({
  name: "SegmentedItem",
  inheritAttrs: false,
  props: {
    selected: { type: Boolean, default: false },
    /** Leading icon by name; the `leading` slot takes any content. */
    leading: { type: String as PropType<IconName> },
    /** Figma Badge slot = Badge-Counter XSmall: a number or text; the `badge` slot takes any content. */
    badge: { type: [Number, String] },
    /** Level of the parent Segmented; selects the counter colour when this item is selected. */
    level: { type: String as PropType<SegmentedLevel>, default: "secondary" },
    /** Short (sm, md…) or Figma (small, medium…) spelling. */
    size: { type: String as PropType<SegmentedSize>, default: "md" },
    state: { type: String as PropType<SegmentedState>, default: "default" },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild; leading?: () => VNodeChild; badge?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    let tipLabel: string | false = false;
    const tip = useIconTooltip(() => tipLabel);
    return () => {
      const children = slotContent(slots.default);
      // An empty label renders no label box, so an icon-only segment centres its icon.
      const noLabel = children === undefined;
      tipLabel = noLabel && attrs["aria-label"] ? String(attrs["aria-label"]) : false;
      const item = segmentedItemModel({ level: props.level, size: props.size, state: props.state, disabled: boolAttr(attrs.disabled), selected: props.selected });
      const leading = iconPart(slots.leading, props.leading);
      const badge = props.badge;
      const counter = slotContent(slots.badge)
        ?? (typeof badge === "number" || typeof badge === "string" ? h(BadgeCounter, { size: "xsmall", value: badge, theme: item.counterTheme, background: item.counterBackground }) : undefined);
      return h("button", tip.bind({
        ...restAttrs(attrs),
        style: attrs.style,
        disabled: item.state === "disabled" || boolAttr(attrs.disabled),
        type: "button",
        class: ["zen-segmented__item", attrs.class],
        "data-selected": props.selected ? "true" : "false",
        "data-size": item.size,
        "data-state": item.state,
        "aria-pressed": props.selected ? "true" : "false",
      }), [
        leading ? h("span", { class: "zen-segmented__leading" }, [leading]) : null,
        noLabel ? null : h("span", { class: item.labelClass }, [children]),
        counter !== undefined ? h("span", { class: "zen-segmented__badge" }, [counter]) : null,
        tip.tooltip(),
      ]);
    };
  },
});

/**
 * Figma Segmented (1238:892), React: Segmented. A pill track of toggle segments: options as data (`options`) or
 * SegmentedItem children. `v-model:value` (or `value` + `@value-change`) controls the selection; leave `value` out and it
 * keeps its own, from `default-value` or the first option. Secondary (default) or Primary; on a colour band or photo
 * `black-overlay` (`overlay`) or `white-overlay`. A Segmented wider than its container scrolls sideways and keeps the
 * selected segment in view. Takes `aria-label` (default "Segmented control", from the locale's labels), `class` and
 * `data-*`.
 *
 * Not in Vue yet: React's phone fallback, which after mount swaps the segments for a row of chips (ChipGroup, wave 3)
 * when it sits under a `data-breakpoint="mobile"` (or ZenProvider's mobile breakpoint) and its labels are cut.
 */
export const Segmented = defineComponent({
  name: "Segmented",
  inheritAttrs: false,
  props: {
    options: { type: Array as PropType<SegmentedOption[]> },
    /** The selected option's id (controlled). */
    value: { type: String, default: undefined },
    /** Uncontrolled start; default: the first option. */
    defaultValue: { type: String },
    /** Secondary (default), Primary; `black-overlay` (or `overlay`) and `white-overlay` on a colour band or photo. */
    level: { type: String as PropType<SegmentedLevel>, default: "secondary" },
    /** Short (sm, md…) or Figma (small, medium…) spelling. */
    size: { type: String as PropType<SegmentedSize>, default: "md" },
    disabled: { type: Boolean, default: false },
    /** Stretch to the container and split it into equal items (mobile control bars, sheets, narrow panels). */
    fullWidth: { type: Boolean, default: false },
  },
  emits: {
    /** The selected option's id. */
    valueChange: (value: string) => typeof value === "string",
    "update:value": (value: string) => typeof value === "string",
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const labels = useZenLabels();
    const own = ref<string | undefined>(props.defaultValue ?? props.options?.[0]?.id);
    const current = () => (props.value !== undefined ? props.value : own.value);
    const select = (id: string) => {
      if (id === current()) return;
      if (props.value === undefined) own.value = id;
      emit("valueChange", id);
      emit("update:value", id);
    };
    const group = ref<HTMLElement | null>(null);
    // Bring the selected segment into view inside the group (only when it scrolls) on mount and after a change.
    let shown: Element | null = null;
    const reveal = () => { shown = revealSelectedSegment(group.value, shown); };
    onMounted(reveal);
    onUpdated(reveal);
    return () => {
      const size = segmentedSize(props.size);
      const selected = current();
      return h("div", {
        ...dataAttrs(attrs),
        ref: group,
        class: ["zen-segmented", attrs.class],
        "data-level": resolveSegmentedLevel(props.level),
        "data-size": size,
        "data-full-width": props.fullWidth ? "true" : undefined,
        role: "group",
        "aria-label": (attrs["aria-label"] as string | undefined) ?? labels.value.segmentedControl,
      }, props.options ? props.options.map((option) => {
        const parts: { default?: () => VNodeChild; leading?: () => VNodeChild; badge?: () => VNodeChild } = {};
        const { label, leading, badge } = option;
        if (label !== null && label !== undefined && (label as unknown) !== false && label !== "") parts.default = () => label;
        if (leading !== null && typeof leading === "object") parts.leading = () => leading;
        if (badge !== null && typeof badge === "object") parts.badge = () => badge;
        return h(SegmentedItem, {
          key: option.id,
          level: props.level,
          selected: selected === option.id,
          disabled: props.disabled || segmentedOptionDisabled(option),
          leading: typeof leading === "string" ? leading : undefined,
          badge: typeof badge === "number" || typeof badge === "string" ? badge : undefined,
          state: props.disabled ? "disabled" : option.state,
          size,
          "aria-label": option["aria-label"],
          onClick: () => select(option.id),
        }, parts);
      }) : [slots.default?.()]);
    };
  },
});
