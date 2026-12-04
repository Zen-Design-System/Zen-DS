import { cloneElement, createContext, isValidElement, useContext, useEffect, useId, useInsertionEffect, useLayoutEffect, useRef, useState, type FocusEvent, type CSSProperties, type HTMLAttributes, type PointerEvent, type ReactElement, type ReactNode } from "react";
import { Icon } from "../Icon";
import "../Icon/core";
import { ZenPortal } from "../Portal";
import { useZenLabels } from "../_shared/zen-context";
import { usePresence } from "../Motion";
import { describeFocusedTrigger, hoverWait, iconTooltipEnabled, iconTooltipLayerAttributes, iconTooltipPosition, markTooltipClosed, tooltipDescribedBy, tooltipFloatingAttributes, tooltipLabelClass, tooltipShift, tooltipSizeKey, tooltipSurfaceAttributes, trackIconTooltip, tooltipTrigger, TOOLTIP_EXIT_MS, TOOLTIP_HOVER_DELAY, type IconTooltipPosition, type TooltipColor, type TooltipPlacement, type TooltipSize } from "./model";
import { useControllableState } from "../_shared/use-controllable-state";
import "./tooltip.css";
import { dataAttributes } from "../_shared/data-attributes";

export { tooltipColors, tooltipPlacements, tooltipSizes, type TooltipColor, type TooltipPlacement, type TooltipSize } from "./model";

export interface TooltipSurfaceProps extends HTMLAttributes<HTMLSpanElement> {
  color?: TooltipColor;
  /** Short (sm, md…) or Figma (small, medium…) spelling. */
  size?: TooltipSize;
  children: ReactNode;
  /** Figma Close=Yes: a dismiss X after the label, called when it is pressed. */
  onClose?: () => void;
  /** The X's accessible name. Default: the locale's “Close”. */
  closeLabel?: string;
}

/**
 * Figma Tooltip (1595:2220): Color × Size bubble with the Simple-Label primitive (Caption/Medium). Close (boolean, added
 * 2026-10-07): a Wrapper Element-Size/Popular/Small high, Spacing/Gap/XSmall after the label, holding an
 * icon-x-medium-line at Element-Size/Popular/XSmall centred, in the label's content colour; for a tooltip shown open by
 * default.
 */
export function TooltipSurface({ color = "default", size: sizeProp = "md", className, children, onClose, closeLabel, ...props }: TooltipSurfaceProps) {
  const t = useZenLabels();
  return (
    <span {...props} className={["zen-tooltip", className].filter(Boolean).join(" ")} {...tooltipSurfaceAttributes({ color, size: sizeProp, closable: Boolean(onClose) })}>
      <span className={tooltipLabelClass}>{children}</span>
      {onClose ? (
        // zen-allow-raw-icon-button: Figma Close is a bare XSmall icon in the label's colour (no Button container), and a
        // tooltip's own X takes no second tooltip; its name is aria-label, its hit area 24px (tooltip.css).
        <button type="button" className="zen-tooltip__close" aria-label={closeLabel ?? t.close} onClick={onClose}>
          <Icon name="icon-x-medium-line" size="xs" decorative />
        </button>
      ) : null}
    </span>
  );
}

export interface TooltipProps {
  /** Tooltip text. Keep it short and non-interactive; use Popover for rich content. */
  content: ReactNode;
  /** A single focusable element (Button, IconButton, link…), or a wrapper around one. The focused control receives
   *  aria-describedby. */
  children: ReactElement;
  color?: TooltipColor;
  /** Short (sm, md…) or Figma (small, medium…) spelling. */
  size?: TooltipSize;
  placement?: TooltipPlacement;
  /** Hover delay in ms before showing (focus shows immediately). Zen rule: 1s (`TOOLTIP_HOVER_DELAY`). */
  delay?: number;
  /** Controlled visibility; omit for hover/focus behavior. */
  open?: boolean;
  /** Shown from the start (uncontrolled): an onboarding hint, or a phone, where a tooltip never opens on touch. Pair it
   *  with `closable`. */
  defaultOpen?: boolean;
  /** Called when the tooltip opens or closes (the close X, Escape, hover and focus). */
  onOpenChange?: (open: boolean) => void;
  /** Figma Close=Yes: a dismiss X after the label. The tooltip then stays until it is closed (hover, focus and pointer
   *  presses no longer hide it) and is a `note`, as it holds a button. */
  closable?: boolean;
  disabled?: boolean;
  className?: string;
}

export { TOOLTIP_HOVER_DELAY } from "./model";
/** True inside an explicit <Tooltip>, so a built-in icon tooltip never doubles up with it. */
const InsideTooltipContext = createContext(false);

/** Shows a TooltipSurface next to its trigger on hover (after `delay`) and keyboard focus; Escape dismisses. */
export function Tooltip({ content, children, color = "default", size: sizeProp = "md", placement = "top", delay = TOOLTIP_HOVER_DELAY, open: controlledOpen, defaultOpen = false, onOpenChange, closable = false, disabled = false, className, ...dataRest }: TooltipProps) {
  const size = tooltipSizeKey(sizeProp);
  const id = `zen-tooltip-${useId().replace(/:/g, "")}`;
  // onOpenChange is called below rather than through the hook: it fires against the open state as rendered (disabled
  // included), and once per change even when a controlled parent has not re-rendered yet.
  const [stateOpen, setStateOpen] = useControllableState({ value: controlledOpen, defaultValue: defaultOpen, name: "Tooltip open" });
  const timer = useRef<number | undefined>(undefined);
  const open = !disabled && stateOpen;
  const clear = () => window.clearTimeout(timer.current);
  // The open state as rendered (controlled or not), read by timers and handlers without a stale closure. Synced after
  // render (never during it), and moved ahead by setOpen so two calls in one event see each other.
  const openRef = useRef(open);
  useInsertionEffect(() => {
    openRef.current = open;
  });
  const setOpen = (next: boolean) => {
    if (next === openRef.current) return;
    openRef.current = next;
    if (!next) markTooltipClosed();
    setStateOpen(next);
    onOpenChange?.(next);
  };
  const show = (wait: number) => { clear(); if (wait <= 0) setOpen(true); else timer.current = window.setTimeout(() => setOpen(true), wait); };
  const hide = () => { clear(); setOpen(false); };
  // Closing from inside the tooltip (its X, or Escape while the X has focus) would drop focus on <body> as the X goes:
  // focus goes back to the trigger instead, without the keyboard focus opening the tooltip again.
  const anchorRef = useRef<HTMLSpanElement>(null);
  const returningFocus = useRef(false);
  const hideToTrigger = () => {
    hide();
    const trigger = tooltipTrigger(anchorRef.current);
    if (!trigger) return;
    returningFocus.current = true;
    trigger.focus({ preventScroll: true });
    returningFocus.current = false;
  };
  // A closable tooltip stays until its X (or Escape) closes it.
  const hideOnLeave = closable ? undefined : hide;
  // Hiding fades out at XFast (tooltip.css); Escape dismisses at once.
  const presence = usePresence(open, TOOLTIP_EXIT_MS);
  const [escaped, setEscaped] = useState(false);
  if (open && escaped) setEscaped(false);
  // Above or below its trigger the tooltip is centred on it, and moves along near the edge of what shows it (model.ts).
  const [shift, setShift] = useState(0);
  useLayoutEffect(() => {
    const next = tooltipShift(presence.mounted ? document.getElementById(id) : null, placement, shift);
    if (next !== shift) setShift(next);
  }, [presence.mounted, placement, content, id, shift]);
  useEffect(() => clear, []);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setEscaped(true);
      if (document.activeElement?.closest(".zen-tooltip--floating") && anchorRef.current?.contains(document.activeElement)) hideToTrigger();
      else hide();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  // Focus on a control nested in the trigger (a Button inside a Box) opens the tooltip too: that control gets the
  // aria-describedby while it is open, as the wrapper it sits in has no role to carry it.
  const [focused, setFocused] = useState<HTMLElement | null>(null);
  useEffect(() => (open ? describeFocusedTrigger(focused, id) : undefined), [open, id, focused]);
  const trigger = isValidElement<{ "aria-describedby"?: string }>(children)
    ? cloneElement(children, { "aria-describedby": tooltipDescribedBy(children.props["aria-describedby"], open ? id : undefined) })
    : children;
  const floating = tooltipFloatingAttributes({ open, closable, placement, shift });
  return (
    <span {...dataAttributes(dataRest)} ref={anchorRef}
      className={["zen-tooltip-anchor", className].filter(Boolean).join(" ")}
      onPointerEnter={(event) => { if (event.pointerType !== "touch") show(hoverWait(delay)); }}
      onPointerLeave={hideOnLeave}
      onFocus={(event) => { const target = event.target as HTMLElement; setFocused(target); if (!returningFocus.current && target.matches(":focus-visible")) show(0); }}
      onBlur={() => { setFocused(null); hideOnLeave?.(); }}
      onPointerDown={closable ? undefined : hide}
    >
      <InsideTooltipContext.Provider value={true}>{trigger}</InsideTooltipContext.Provider>
      {presence.mounted && !(escaped && !open) ? <TooltipSurface id={id} role={floating.role} color={color} size={size} className="zen-tooltip--floating" data-placement={floating["data-placement"]} data-state={floating["data-state"]} style={floating.style as CSSProperties | undefined} onClose={closable ? hideToTrigger : undefined}>{content}</TooltipSurface> : null}
    </span>
  );
}

type TriggerHandlers = Pick<HTMLAttributes<HTMLElement>, "onPointerEnter" | "onPointerLeave" | "onPointerDown" | "onFocus" | "onBlur">;

/**
 * Built-in tooltip for icon-only controls (Zen rule: every icon-only action shows its name on hover after 1s, and at once
 * on keyboard focus). No wrapper element: `bind()` merges the pointer/focus handlers into the trigger's own props and
 * `tooltip` portals a fixed-position TooltipSurface (through ZenPortal, so it follows the theme scope). Off when `label`
 * is empty/false or inside an explicit <Tooltip>. The label repeats the accessible name, so it is not aria-describedby.
 */
export function useIconTooltip(label: ReactNode | false | undefined, { placement = "top", delay = TOOLTIP_HOVER_DELAY }: { placement?: "top" | "bottom"; delay?: number } = {}) {
  const inside = useContext(InsideTooltipContext);
  const enabled = iconTooltipEnabled(label, inside);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const clear = () => window.clearTimeout(timer.current);
  const open = (el: HTMLElement, wait: number) => { clear(); if (wait <= 0) setAnchor(el); else timer.current = window.setTimeout(() => setAnchor(el), wait); };
  const close = () => { clear(); setAnchor((was) => { if (was) markTooltipClosed(); return null; }); };
  // Hiding fades out at XFast from the last anchor (tooltip.css); Escape dismisses at once.
  const presence = usePresence(Boolean(anchor), TOOLTIP_EXIT_MS);
  // The last anchor shown, kept while the tooltip fades out (state adjusted during render, not a ref written in it).
  const [lastAnchor, setLastAnchor] = useState<HTMLElement | null>(null);
  if (anchor && anchor !== lastAnchor) setLastAnchor(anchor);
  const [escaped, setEscaped] = useState(false);
  if (anchor && escaped) setEscaped(false);
  useEffect(() => clear, []);
  useEffect(() => {
    if (!anchor) return undefined;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { setEscaped(true); close(); } };
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, true);
    return () => { document.removeEventListener("keydown", onKey); window.removeEventListener("scroll", close, true); };
  }, [anchor]);
  const handlers: TriggerHandlers = {
    onPointerEnter: (event: PointerEvent<HTMLElement>) => { if (event.pointerType !== "touch") open(event.currentTarget, hoverWait(delay)); },
    onPointerLeave: close,
    onPointerDown: close,
    onFocus: (event: FocusEvent<HTMLElement>) => { if (event.currentTarget.matches(":focus-visible")) open(event.currentTarget, 0); },
    onBlur: close,
  };
  /** Merge the tooltip handlers into the trigger's props (the trigger's own handlers run first). */
  const bind = <P extends object>(props: P = {} as P): P => {
    if (!enabled) return props;
    const own = props as TriggerHandlers, merged = { ...props } as P & TriggerHandlers;
    (Object.keys(handlers) as (keyof TriggerHandlers)[]).forEach((key) => {
      const theirs = own[key] as ((event: never) => void) | undefined, ours = handlers[key] as (event: never) => void;
      merged[key] = ((event: never) => { theirs?.(event); ours(event); }) as never;
    });
    return merged;
  };
  const shown = anchor ?? lastAnchor;
  const tooltip = enabled && presence.mounted && shown && !(escaped && !anchor) ? <IconTooltipLayer anchor={shown} placement={placement} closing={!anchor}>{label}</IconTooltipLayer> : null;
  return { bind, tooltip };
}

function IconTooltipLayer({ anchor, placement, closing = false, children }: { anchor: HTMLElement; placement: "top" | "bottom"; closing?: boolean; children: ReactNode }) {
  const layer = useRef<HTMLSpanElement>(null);
  const [position, setPosition] = useState<IconTooltipPosition | null>(null);
  useLayoutEffect(() => {
    const el = layer.current; if (!el) return undefined;
    const first = iconTooltipPosition(anchor, el, placement);
    setPosition(first);
    // Follows the anchor while open (it can move, the label can change: trackIconTooltip).
    return trackIconTooltip(anchor, el, placement, first, setPosition);
  }, [anchor, placement]);
  return (
    <ZenPortal>
      <span ref={layer} className="zen-tooltip-layer" {...iconTooltipLayerAttributes(position, closing)}>
        <TooltipSurface role="tooltip">{children}</TooltipSurface>
      </span>
    </ZenPortal>
  );
}
