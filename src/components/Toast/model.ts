import type { IconName } from "../../icons/generated/names";
import { typographyStyles } from "../../tokens/typography.generated";
// The icons it names draw at once: the core set registers them (npm run icons:check).
import "../Icon/core";
import type { ZenLabels } from "../_shared/labels";
import { toneFromStatus, type StatusAlias } from "../_shared/status";

/*
 * Toast's framework-free part (the web core, src/core): types, the icon and action button per type, what the toast and
 * the stack render, and the queue's logic (rows that stay while they leave, the countdowns that pause, the overflow, the
 * fixed layer every stack in one portal container shares). React's Toast, ToastStack and ToastProvider and the Vue port
 * draw from it (tools/code-languages/vue-parity.mjs).
 */

export const toastTypes = ["neutral", "subtle", "info", "positive", "warning", "negative"] as const;
export type ToastType = (typeof toastTypes)[number];
export type ToastPlacement = "bottom-center" | "bottom-right" | "top-center" | "top-right";

/** Figma Toast-Message leading icon per Type. */
export const toastTypeIcons: Record<ToastType, IconName> = {
  neutral: "icon-alert-circle-solid",
  subtle: "icon-alert-circle-solid",
  info: "icon-alert-circle-solid",
  positive: "icon-check-circle-solid",
  warning: "icon-alert-triangle-solid",
  negative: "icon-alert-octagon-solid",
};

/** Figma action button per Type: Neutral → Overlay Inverse, Subtle → Main Tertiary, coloured → Overlay White. */
export const toastActionButtons = {
  neutral: { appearance: "overlay", level: "inverse" },
  subtle: { appearance: "main", level: "tertiary" },
  info: { appearance: "overlay", level: "white" },
  positive: { appearance: "overlay", level: "white" },
  warning: { appearance: "overlay", level: "white" },
  negative: { appearance: "overlay", level: "white" },
} as const satisfies Record<ToastType, { appearance: string; level: string }>;

/** Figma Title (Body/Base/Bold) and Caption (Body/Small/Regular). */
export const toastTitleClass = `zen-toast__title ${typographyStyles["Body/Base/Bold"]}`;
export const toastCaptionClass = `zen-toast__caption ${typographyStyles["Body/Small/Regular"]}`;

export type ToastModelInput = { type?: ToastType; status?: StatusAlias; closeLabel?: string; labels: ZenLabels };

/**
 * Figma Toast-Message (1579:13276): the type (a deprecated `status` maps to one), its icon and action button, the role
 * (Negative and Warning interrupt: alert; the others wait their turn: status) and the close control's name.
 */
export function toastModel({ type, status, closeLabel, labels }: ToastModelInput) {
  const resolved: ToastType = type ?? toneFromStatus(status) ?? "neutral";
  return {
    type: resolved,
    icon: toastTypeIcons[resolved],
    role: resolved === "negative" || resolved === "warning" ? "alert" as const : "status" as const,
    button: toastActionButtons[resolved],
    closeLabel: closeLabel ?? labels.dismiss,
  };
}

/** A toast's action finishes its job: run it, then dismiss the toast (unless the caller keeps it open). */
export function runToastAction(action: { onClick?: () => void; keepOpen?: boolean } | undefined, onClose: (() => void) | undefined) {
  action?.onClick?.();
  if (!action?.keepOpen) onClose?.();
}

/* ── the stack ─────────────────────────────────────────────────────────────────────────────────────────────────────── */

export type ToastId = string | number;
/** What the queue needs of a toast: its id, how long it stays and whether it has an action (+3s). */
export type ToastTiming = { id: ToastId; duration?: number | null; action?: unknown };
/** A rendered row: a toast removed from the list stays as "closing" until its exit animation ends. */
export type ToastRow<T extends ToastTiming> = { item: T; exiting: boolean };

/** Drops a closed row if its exit animation never reports its end (a hidden tab); the exit itself is Fast + Base. */
export const TOAST_EXIT_FALLBACK_MS = 600;

/** The first rows: every toast open. */
export const toastRowsOf = <T extends ToastTiming>(toasts: readonly T[]): ToastRow<T>[] => toasts.map((item) => ({ item, exiting: false }));

/** Rows keep their position; a toast no longer in the list turns "closing", a new one joins at the end. */
export function nextToastRows<T extends ToastTiming>(current: readonly ToastRow<T>[], toasts: readonly T[]): ToastRow<T>[] {
  const next = current.map((row) => {
    const live = toasts.find((t) => t.id === row.item.id);
    return live ? { item: live, exiting: false } : { ...row, exiting: true };
  });
  toasts.forEach((t) => { if (!next.some((row) => row.item.id === t.id)) next.push({ item: t, exiting: false }); });
  return next;
}

/** The rows still in the list (the exit fallback). */
export const liveToastRows = <T extends ToastTiming>(current: readonly ToastRow<T>[], toasts: readonly T[]) => current.filter((row) => toasts.some((t) => t.id === row.item.id));

/** The rows without one whose exit ended. */
export const withoutExitedRow = <T extends ToastTiming>(current: readonly ToastRow<T>[], id: ToastId) => current.filter((row) => !(row.exiting && row.item.id === id));

/** The oldest toasts beyond `max`, to dismiss. */
export const overflowToasts = <T extends ToastTiming>(toasts: readonly T[], max: number) => (toasts.length > max ? toasts.slice(0, toasts.length - max) : []);

/** How long a toast stays (ms): its own duration, else the stack's (+3s with an action); null stays until closed. */
export const toastDuration = (toast: ToastTiming, duration: number) => (toast.duration === null ? null : toast.duration ?? (toast.action ? duration + 3000 : duration));

export type ToastClock<T extends ToastTiming> = { item: T; left: number };

/**
 * Auto-dismiss: each toast counts down from when it appears, so a new or closed toast never restarts the others and they
 * leave one by one. The clocks of the toasts now listed: a toast keeps its clock while it is the same item; a new item
 * (or one replaced under the same id) starts over.
 */
export function toastClocks<T extends ToastTiming>(previous: ReadonlyMap<ToastId, ToastClock<T>>, toasts: readonly T[], duration: number) {
  const live = new Map<ToastId, ToastClock<T>>();
  toasts.forEach((t) => {
    const ms = toastDuration(t, duration);
    if (ms === null) return;
    const clock = previous.get(t.id);
    live.set(t.id, clock && clock.item === t ? clock : { item: t, left: ms });
  });
  return live;
}

/** Runs the clocks; the returned stop (hover, focus, a new list) keeps the time each one had left. */
export function runToastClocks<T extends ToastTiming>(clocks: ReadonlyMap<ToastId, ToastClock<T>>, onDismiss: (id: ToastId) => void) {
  const start = Date.now();
  const timers = Array.from(clocks.values(), (clock) => setTimeout(() => onDismiss(clock.item.id), clock.left));
  return () => {
    const elapsed = Date.now() - start;
    clocks.forEach((clock) => { clock.left = Math.max(0, clock.left - elapsed); });
    timers.forEach((id) => clearTimeout(id));
  };
}

/** What the stack's root renders. */
export function toastStackAttributes({ placement, inline, empty }: { placement: ToastPlacement; inline: boolean; empty: boolean }) {
  return { "data-placement": placement, "data-inline": inline ? "true" : undefined, "data-empty": empty ? "true" : undefined } as const;
}

/**
 * Whether an animation that ended on a closing row ends its exit (DOM): the row's collapse; with reduced motion the row
 * does not animate, so the toast's fade does.
 */
export function toastExitEnded(row: HTMLElement, target: EventTarget | null, animationName: string) {
  return animationName === "zen-toast-row-out" ? target === row : animationName === "zen-toast-out" && getComputedStyle(row).animationName === "none";
}

/** How many stacks use each fixed layer; the last one out removes it. */
const layerUsers = new WeakMap<HTMLElement, number>();

/**
 * The fixed layer for one placement in one portal container, shared by every ToastStack portalled there (DOM): sibling
 * ZenProviders each host their own queue, and their toasts must stack, not overlap. Returns the layer and its release.
 */
export function acquireToastLayer(container: HTMLElement, placement: ToastPlacement): { layer: HTMLElement; release: () => void } {
  let node = Array.from(container.children).find((child): child is HTMLElement =>
    child instanceof HTMLElement && child.classList.contains("zen-toast-layer") && child.dataset.placement === placement) ?? null;
  if (!node) {
    node = document.createElement("div");
    node.className = "zen-toast-layer";
    node.dataset.placement = placement;
    container.appendChild(node);
  }
  const current = node;
  layerUsers.set(current, (layerUsers.get(current) ?? 0) + 1);
  return {
    layer: current,
    release: () => {
      const users = (layerUsers.get(current) ?? 1) - 1;
      layerUsers.set(current, users);
      if (users <= 0) current.remove();
    },
  };
}

/* ── the queue (ToastProvider, useToast) ───────────────────────────────────────────────────────────────────────────── */

/** A toast's id: the caller's (reuse one to replace a toast), else the next `zen-toast-<n>`. */
export const toastIdOf = (id: ToastId | undefined, count: number): ToastId => id ?? `zen-toast-${count}`;

/** The list with a toast added at the end; one with the same id is replaced. */
export const withToast = <T extends { id: ToastId }>(list: readonly T[], toast: T): T[] => [...list.filter((item) => item.id !== toast.id), toast];

/** The list without a toast. */
export const withoutToast = <T extends { id: ToastId }>(list: readonly T[], id: ToastId): T[] => list.filter((item) => item.id !== id);
