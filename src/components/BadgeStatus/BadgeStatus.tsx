import { type HTMLAttributes, type ReactNode, type Ref } from "react";
import { Icon } from "../Icon";
import { VisuallyHidden } from "../VisuallyHidden";
import { useZenLabels } from "../_shared/zen-context";
import { badgeStatusLabel, badgeStatusModel, badgeStatusPercentText, badgeStatusPie, type BadgeStatusSize, type BadgeStatusValue } from "./model";
import "../Badge/badge.css";
import "./badge-status.css";
import "../Icon/core";

export { badgeStatuses, badgeStatusSizes, badgeStatusProgress, type BadgeStatusSize, type BadgeStatusValue } from "./model";

/** Standard HTML attributes (`id`, `data-*`, `aria-*`, `style`…) go to the root `<span>`. */
export interface BadgeStatusProps extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  /** The root `<span>`. */
  ref?: Ref<HTMLSpanElement>;
  /** The workflow step: to-do (Neutral) · in-progress (Info) · in-review (Warning) · done (Positive) · blocked (Negative) · cancelled (Neutral, muted label). */
  status?: BadgeStatusValue;
  /** Short (sm, md) or Figma (small, medium) spelling. Medium is 28 high with a 20px ring, Small 20 with a 16px ring. */
  size?: BadgeStatusSize;
  /**
   * How full the ring is, 0–100 (Figma: the Progress layer's arc). Default: the step's own value (to-do 0, in-progress 25,
   * in-review 50, done 100). Set it for an exact value (a project at 60%); it is then read after the label. Blocked and
   * Cancelled have no ring and ignore it.
   */
  progress?: number;
  /** The label. Default: the step's name from the locale's labels (en "In Progress", vi "Đang làm"). */
  children?: ReactNode;
  className?: string;
}

/** The progress ring, drawn on Figma's 24 grid (Component Size Comfortable): a 2px ring inset 1 and a pie of radius 7 that
 *  fills clockwise from the top. It scales with the Element-Size token, so it is 20 with a 1.67px ring in Compact. */
function StatusRing({ value }: { value: number }) {
  const pie = badgeStatusPie(value);
  return (
    <svg className="zen-badge-status__ring" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="2" />
      {pie ? <g fill="currentColor">{pie.type === "circle" ? <circle cx="12" cy="12" r="7" /> : <path d={pie.d} />}</g> : null}
    </svg>
  );
}

/**
 * Figma Badge-Status (16932:195, page ❖ Badge): Status × Size, promoted from the HR-Platform template. A task's or a
 * project's workflow step as a Subtle badge whose ring fills as the work moves on. Built on the Badge tokens
 * (Badge/Size, Badge/Spacing; the ring Element-Size/Popular/Base on Medium, Popular/Small on Small, left padding
 * Spacing/Padding/2XSmall · 3XSmall so the ring is concentric with the pill). Colours per step:
 * Color/Background/<Tone>/Subtle/Default, the label Content/<Tone>/Strongest, the ring Content/<Tone>/Light. Blocked and
 * Cancelled use the library's icon-slash-circle-01-line and icon-x-circle-line. The ring is
 * .Primitives/Badge/Progress-Icon (16943:171).
 */
export function BadgeStatus({ ref, status = "to-do", size: sizeProp = "md", progress, children, className, ...rest }: BadgeStatusProps) {
  const t = useZenLabels();
  const { size, textClass, exact, ring, icon } = badgeStatusModel({ status, size: sizeProp, progress });
  const leading = icon ? <Icon name={icon} decorative /> : <StatusRing value={ring ?? 0} />;
  const label = children ?? badgeStatusLabel(t, status);
  return (
    <span {...rest} ref={ref} className={["zen-badge", "zen-badge-status", className].filter(Boolean).join(" ")} data-size={size} data-status={status}>
      <span className="zen-badge-status__leading">{leading}</span>
      <span className={textClass}>{label}{exact !== null ? <VisuallyHidden>{badgeStatusPercentText(t, exact)}</VisuallyHidden> : null}</span>
    </span>
  );
}
