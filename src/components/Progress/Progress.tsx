import { useId, type CSSProperties, type ReactNode, type Ref } from "react";
import { Icon } from "../Icon";
import { useZenLabels } from "../_shared/zen-context";
import { progressBarModel, progressCircleModel, type ProgressBarLayout, type ProgressBarTheme, type ProgressCircleTheme, type ProgressStatusScale } from "./model";
import "./progress.css";
import "../Icon/core";
import { dataAttributes } from "../_shared/data-attributes";

export { progressBarLayouts, progressBarThemes, progressCircleThemes, progressStatus, type ProgressBarLayout, type ProgressBarTheme, type ProgressCircleTheme, type ProgressStatusScale } from "./model";

export interface ProgressBarProps {
  /** 0–100. */
  value: number;
  theme?: ProgressBarTheme;
  /** Figma Layout: `inline` (default: the label trails the bar) · `stacked` (a Label · Value row above a full-width bar). */
  layout?: ProgressBarLayout;
  /** The label (Figma Text, shown with Label=Yes). Inline: trails the bar, and `true` shows the rounded percentage.
   *  Stacked: leads the row above the bar and names it; `true` leaves only the value. */
  label?: ReactNode | true;
  /** Stacked only: the text at the end of the row (Figma Value), such as "3 of 5 steps". Default: the rounded percentage. */
  valueLabel?: ReactNode;
  /** Accessible name when there is no visible label. */
  "aria-label"?: string;
  /** Status theme only: `quota` for usage against a limit (high = bad); default `completion`. */
  scale?: ProgressStatusScale;
  className?: string;
  /** Forwarded to the root `<div>`. */
  ref?: Ref<HTMLDivElement>;
}

/** Figma Progress-Bar (1536:260): 8px Neutral/Subtle track, rounded, Active fill; Body/Base/Regular text, gap XSmall.
 * Layout=Inline puts the label after the bar; Layout=Stacked (15304:45…) puts a Header row (Label Body/Base/Bold fills,
 * Value Body/Base/Regular hugs, baseline-aligned) above the full-width track. */
export function ProgressBar({ value, theme = "neutral", layout = "inline", label, valueLabel, "aria-label": ariaLabel, scale = "completion", className, ref, ...rest }: ProgressBarProps) {
  const t = useZenLabels();
  const labelId = useId();
  const bar = progressBarModel<ReactNode>({ value, theme, layout, label, valueLabel, ariaLabel, scale }, t);
  const labelEl = bar.shown ? <span id={bar.stacked ? labelId : undefined} className={bar.labelClass}>{bar.text}</span> : null;
  const track = (
    <div className="zen-progress-bar__track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={bar.now} aria-label={bar.ariaLabel} aria-labelledby={bar.labelledByLabel ? labelId : undefined} aria-valuetext={bar.ariaValueText}>
      <span className="zen-progress-bar__fill" style={{ "--zen-progress-bar-value": bar.value / 100 } as CSSProperties} hidden={bar.value === 0} />
    </div>
  );
  return (
    <div {...dataAttributes(rest)} ref={ref} className={["zen-progress-bar", className].filter(Boolean).join(" ")} data-layout={layout} data-tone={theme} data-status={bar.status}>
      {bar.stacked ? (
        <>
          <div className="zen-progress-bar__header">
            {labelEl}
            <span className={bar.valueClass}>{bar.end}</span>
          </div>
          {track}
        </>
      ) : <>{track}{labelEl}</>}
    </div>
  );
}

export interface ProgressCircleProps {
  /** 0–100. 100 renders the Done state with a check. */
  value: number;
  theme?: ProgressCircleTheme;
  label?: ReactNode | true;
  "aria-label"?: string;
  /**
   * The ring only repeats what a visible word beside it already says (a status heading, a task's step): it is hidden
   * from screen readers instead of being a second progressbar. Its own `label` text still shows.
   */
  decorative?: boolean;
  className?: string;
  /** Forwarded to the root `<div>`. */
  ref?: Ref<HTMLDivElement>;
}

/** Figma Progress-Circle (1531:13954) + Progress-Circle/Icon (6915:62964): 20px ring (2px Support/Subtle border, no
 * fill) with a 12px Support/Solid pie from 12 o'clock; Done = full solid disc (it covers the ring) + 12px
 * icon-check-solid. */
export function ProgressCircle({ value, theme = "accent", label, "aria-label": ariaLabel, decorative = false, className, ref, ...rest }: ProgressCircleProps) {
  const t = useZenLabels();
  const circle = progressCircleModel<ReactNode>({ value, label, ariaLabel, decorative }, t);
  return (
    <div {...dataAttributes(rest)} ref={ref} className={["zen-progress-circle", className].filter(Boolean).join(" ")} data-tone={theme}>
      <span className="zen-progress-circle__icon" data-done={circle.done ? "true" : "false"} style={{ "--zen-progress-value": circle.value } as CSSProperties} {...circle.ring}>
        {circle.done ? <Icon name="icon-check-solid" decorative /> : null}
      </span>
      {circle.shown ? <span className={circle.labelClass}>{circle.text}</span> : null}
    </div>
  );
}
