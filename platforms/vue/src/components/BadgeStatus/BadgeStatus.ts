import { defineComponent, h, type PropType, type SlotsType, type VNodeChild } from "vue";
import { badgeStatusLabel, badgeStatusModel, badgeStatusPercentText, badgeStatusPie, type BadgeStatusSize, type BadgeStatusValue } from "@zen-ds/core";
import "../../_shared/core-icons";
import { restAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { slotContent } from "../../_shared/slots";
import { Icon } from "../Icon/Icon";
import { VisuallyHidden } from "../VisuallyHidden/VisuallyHidden";

export { badgeStatuses, badgeStatusProgress, badgeStatusSizes, type BadgeStatusSize, type BadgeStatusValue } from "@zen-ds/core";

/** The progress ring on Figma's 24 grid: a 2px ring inset 1 and a pie of radius 7 that fills clockwise from the top. */
function statusRing(value: number) {
  const pie = badgeStatusPie(value);
  return h("svg", { class: "zen-badge-status__ring", viewBox: "0 0 24 24", "aria-hidden": "true", focusable: "false" }, [
    h("circle", { cx: "12", cy: "12", r: "10", fill: "none", stroke: "currentColor", "stroke-width": "2" }),
    pie ? h("g", { fill: "currentColor" }, [pie.type === "circle" ? h("circle", { cx: "12", cy: "12", r: "7" }) : h("path", { d: pie.d })]) : null,
  ]);
}

/**
 * Figma Badge-Status (16932:195), React: components/BadgeStatus. A task's or a project's workflow step as a Subtle badge
 * whose ring fills as the work moves on: Status × Size. Blocked and Cancelled show the library's icon instead of the ring.
 * The default slot is the label (default: the step's name from the locale's labels). Attributes go to the root `<span>`.
 *
 *   <BadgeStatus status="in-progress" :progress="60" />
 */
export const BadgeStatus = defineComponent({
  name: "BadgeStatus",
  inheritAttrs: false,
  props: {
    /** The workflow step: to-do · in-progress · in-review · done · blocked · cancelled. */
    status: { type: String as PropType<BadgeStatusValue>, default: "to-do" },
    /** Short (sm, md) or Figma (small, medium) spelling. */
    size: { type: String as PropType<BadgeStatusSize>, default: "md" },
    /** How full the ring is, 0–100; read after the label. Default: the step's own value. Blocked and Cancelled ignore it. */
    progress: { type: Number },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const labels = useZenLabels();
    return () => {
      const { size, textClass, exact, ring, icon } = badgeStatusModel({ status: props.status, size: props.size, progress: props.progress });
      const leading = icon ? h(Icon, { name: icon, decorative: true }) : statusRing(ring ?? 0);
      const label = slotContent(slots.default) ?? badgeStatusLabel(labels.value, props.status);
      return h("span", { ...restAttrs(attrs), class: ["zen-badge", "zen-badge-status", attrs.class], style: attrs.style, "data-size": size, "data-status": props.status }, [
        h("span", { class: "zen-badge-status__leading" }, [leading]),
        h("span", { class: textClass }, [label, exact !== null ? h(VisuallyHidden, null, () => badgeStatusPercentText(labels.value, exact)) : null]),
      ]);
    };
  },
});
