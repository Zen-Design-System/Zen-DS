import { useEffect, useRef, useState, type Ref } from "react";
import { createPortal } from "react-dom";
import { usePortalContainer } from "../Portal";
import { useIsomorphicLayoutEffect } from "../_shared/use-isomorphic-layout-effect";
import "../Motion/motion.css";
import { Toast, type ToastProps } from "./Toast";
import { acquireToastLayer, liveToastRows, nextToastRows, overflowToasts, runToastClocks, toastClocks, toastExitEnded, toastRowsOf, toastStackAttributes, withoutExitedRow, TOAST_EXIT_FALLBACK_MS, type ToastClock, type ToastPlacement, type ToastRow } from "./model";
import { dataAttributes } from "../_shared/data-attributes";

export interface ToastItem extends Omit<ToastProps, "onClose" | "className" | "ref"> {
  id: string | number;
  /** Auto-dismiss after this many ms; `null` keeps it until closed. Defaults to the stack's duration (longer with an action). */
  duration?: number | null;
}

export type { ToastPlacement } from "./model";

export interface ToastStackProps {
  toasts: ToastItem[];
  /** Called when a toast times out, its close button is pressed or its action runs (unless `action.keepOpen`); remove it
   *  from `toasts`. It may be called again for an id already removed (an action that dismisses itself): ignore that. */
  onDismiss: (id: ToastItem["id"]) => void;
  placement?: ToastPlacement;
  /** Default auto-dismiss (ms). Toasts with an action get +3s. Each toast counts down from when it appears; timers
   *  pause while the stack is hovered or focused. */
  duration?: number;
  /** Most toasts shown at once; older ones are dismissed. */
  max?: number;
  /** Render in place (e.g. inside a demo card) instead of the fixed viewport layer. */
  inline?: boolean;
  /** Accessible name of every toast's close button (a toast's own `closeLabel` wins). Default: the locale's “Dismiss”. */
  closeLabel?: string;
  className?: string;
  /** Forwarded to the stack's root `<div>` (portalled into the toast layer unless `inline`). */
  ref?: Ref<HTMLDivElement>;
}

/**
 * The fixed layer for one placement in one portal container, shared by every ToastStack portalled there: sibling
 * ZenProviders each host their own queue, and their toasts must stack, not overlap (model.ts).
 */
function useToastLayer(container: HTMLElement | null, placement: ToastPlacement) {
  const [layer, setLayer] = useState<HTMLElement | null>(null);
  useIsomorphicLayoutEffect(() => {
    if (!container) return undefined;
    const { layer: current, release } = acquireToastLayer(container, placement);
    setLayer(current);
    return release;
  }, [container, placement]);
  return layer;
}

/**
 * Toast queue with motion: a new toast rises in from the screen edge while its row opens (Slow, emphasized); a leaving
 * toast fades and shrinks in place (Fast), then its row closes (Base) so the others slide over. Fixed stacks portal into
 * a shared layer in the ZenPortal container; aria-live is on each Toast.
 */
export function ToastStack({ toasts, onDismiss, placement = "bottom-center", duration = 5000, max = 3, inline = false, closeLabel, className, ref, ...rest }: ToastStackProps) {
  // Rendered rows keep their position; a toast removed from `toasts` stays as "closing" until its exit animation ends.
  const [rows, setRows] = useState<ToastRow<ToastItem>[]>(() => toastRowsOf(toasts));
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    setRows((current) => nextToastRows(current, toasts));
    const timer = window.setTimeout(() => setRows((current) => liveToastRows(current, toasts)), TOAST_EXIT_FALLBACK_MS);
    return () => window.clearTimeout(timer);
  }, [toasts]);
  const removeRow = (id: ToastItem["id"]) => setRows((current) => withoutExitedRow(current, id));

  // Enforce max: the oldest overflow toasts are dismissed.
  useEffect(() => { overflowToasts(toasts, max).forEach((t) => onDismiss(t.id)); }, [toasts, max, onDismiss]);

  // Auto-dismiss: each toast counts down from when it appears, so a new or closed toast never restarts the others and
  // they leave one by one. Hover/focus pauses them all; they resume with the time they had left. A toast replaced under
  // the same id (a new item) starts over.
  const clocks = useRef(new Map<ToastItem["id"], ToastClock<ToastItem>>());
  useEffect(() => {
    const live = toastClocks(clocks.current, toasts, duration);
    clocks.current = live;
    if (paused) return undefined;
    return runToastClocks(live, onDismiss);
  }, [toasts, paused, duration, onDismiss]);

  const container = usePortalContainer();
  const layer = useToastLayer(inline ? null : container, placement);

  const stack = (
    <div
      {...dataAttributes(rest)} ref={ref}
      className={["zen-toast-stack", className].filter(Boolean).join(" ")}
      {...toastStackAttributes({ placement, inline, empty: !rows.length })}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false); }}
    >
      {rows.map(({ item, exiting }) => {
        const { id, duration: _duration, ...props } = item;
        return (
          <div key={id} className="zen-toast-stack__item" data-state={exiting ? "closing" : "open"} inert={exiting} aria-hidden={exiting || undefined}
            onAnimationEnd={(event) => {
              if (!exiting) return;
              // The row's collapse ends the exit; with reduced motion the row does not animate, so the toast's fade does.
              if (toastExitEnded(event.currentTarget, event.target, event.animationName)) removeRow(id);
            }}>
            <div className="zen-toast-stack__clip"><Toast {...props} closeLabel={props.closeLabel ?? closeLabel} onClose={() => onDismiss(id)} /></div>
          </div>
        );
      })}
    </div>
  );
  if (inline) return stack;
  return layer ? createPortal(stack, layer) : null;
}
