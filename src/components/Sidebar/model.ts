/*
 * Sidebar's framework-free part (Code view P4, wave 3; web core, src/core): the variants and themes, what a row and the
 * root render for a set of props, the groups `selectedId` opens, the shell's rail state, the collapse control, the rail
 * tooltip's place and the flyout's light dismiss (DOM only, run in the browser). React's Sidebar.tsx and Vue's
 * Sidebar.ts both read it.
 */
import { fixedLayerSpace } from "../_shared/layer-space";
import type { ZenLabels } from "../_shared/labels";
// The icons it names draw at once: the core set registers them (npm run icons:check).
import "../Icon/core";

export type SidebarVariant = "basic" | "workspace" | "small-density";
/** Figma Patterns/Sidebar Theme. */
export const sidebarThemes = ["default", "border", "borderless", "carved", "carved-floating"] as const;
export type SidebarTheme = (typeof sidebarThemes)[number];
/** Layer 2 (Surface) of the page it sits on: default = Surface/Default (on a Canvas/Default page), alt = Surface/Alt
 *  (on a white Canvas/Alt page), flat = Surface/Flat (navigation on a Canvas/Flat page, seamless in both modes),
 *  inverse = Inverse/Solid. */
export type SidebarBackground = "default" | "alt" | "flat" | "inverse";
/** Figma Side-Bar/Master/Workspace Master-Background (4218:9166). */
export const sidebarRailBackgrounds = ["default", "flat", "inverse"] as const;
export type SidebarRailBackground = (typeof sidebarRailBackgrounds)[number];
export type SidebarItemState = "default" | "hover" | "focus" | "disabled";
export type SidebarItemTheme = "neutral" | "accent";
export type SidebarDensity = "medium" | "small";

/** The fields of a row the model reads (React's and Vue's SidebarItem, whatever their icons and counters are). */
export interface SidebarItemFields {
  id: string;
  label: string;
  active?: boolean;
  selected?: boolean;
  disabled?: boolean;
  state?: SidebarItemState;
  theme?: SidebarItemTheme;
  dropdown?: boolean;
  counter?: unknown;
  notificationDot?: boolean;
  href?: string;
  children?: SidebarItemFields[];
}

/**
 * What a Sidebar tells the AppShell around it (`register`): whether it can collapse to its rail, its own `collapsed`, and
 * whether it owns the rail (its own `onCollapsedChange`, which `request` calls). The shell reads it instead of the
 * element it was given, so a Sidebar wrapped in an app component, a Stack or a Studio component collapses as one passed
 * straight in does.
 */
export interface SidebarRegistration {
  canCollapse: boolean;
  /** The Sidebar's own `collapsed` prop, as written (undefined when it has none). */
  collapsed?: boolean;
  /** Whether the Sidebar has its own `onCollapsedChange`: then it owns the rail and keeps its header control. */
  owns: boolean;
  /** Calls the Sidebar's own `onCollapsedChange` (the shell's toggle and `useAppShell()` go through it). */
  request: (collapsed: boolean) => void;
}

/**
 * What an AppShell tells the Sidebar inside it, however deep (a Sidebar wrapped in an app component included): the rail
 * state the shell owns (`collapsed`, undefined when the Sidebar keeps its own), `expand` for the rail's Search button,
 * `register` for the Sidebar beside the page, and `drawer` while it renders in the navigation drawer (always expanded,
 * no collapse control, never registered). Internal: AppShell provides it, Sidebar reads it.
 */
export interface SidebarShellState {
  collapsed?: boolean;
  expand?: () => void;
  drawer?: boolean;
  /** AppShell collapse="sidebar": the Sidebar draws the collapse control in its header and it calls this (the shell's rail). */
  toggleHere?: (collapsed: boolean) => void;
  /** Tells the shell what the Sidebar is; returns the call that takes it back (on unmount or a change). */
  register?: (registration: SidebarRegistration) => () => void;
  /** The Sidebar's Theme and Density when it sets none: Figma Layout=Grid draws Patterns/Sidebar Theme=Border,
   *  Density=Small (AppShell `pattern="grid"`); unset elsewhere. */
  theme?: "border";
  density?: "small";
}

/** Whether a row's group starts open: it holds the selected row (`selectedId`), or, without one, a selected or active row. */
export function sidebarDefaultExpanded(item: SidebarItemFields, selectedId?: string): boolean {
  if (selectedId !== undefined) return Boolean(item.children?.some((child) => child.id === selectedId || sidebarDefaultExpanded(child, selectedId)));
  return Boolean(item.active || item.selected || item.children?.some((child) => sidebarDefaultExpanded(child)));
}

/** Ids of the items that contain `id` (its parent groups), outermost first. */
export function sidebarAncestorsOf(items: SidebarItemFields[], id: string): string[] {
  for (const item of items) {
    if (!item.children?.length) continue;
    if (item.children.some((child) => child.id === id)) return [item.id];
    const path = sidebarAncestorsOf(item.children, id);
    if (path.length) return [item.id, ...path];
  }
  return [];
}

/** The open groups once `path` (the selected row's parents) is open: the same object when they all are already. */
export function sidebarOpenPath(current: Record<string, boolean>, path: string[]): Record<string, boolean> {
  return path.every((id) => current[id] === true) ? current : { ...current, ...Object.fromEntries(path.map((id) => [id, true])) };
}

/** A counter the collapsed rail hides (Approvals 3): its text, which joins the row's name and shows a Notification-Dot. */
export function sidebarRailCount(counter: unknown, collapsed: boolean): string {
  const shows = typeof counter === "number" ? counter > 0 : typeof counter === "string" ? counter.trim() !== "" && counter.trim() !== "0" : false;
  return collapsed && shows ? String(counter) : "";
}

/**
 * One row (Figma Primitives/Side-Bar/Menu-Item/Master, 1536:27473) for its state: whether it opens a group, is selected,
 * its theme and state, the rail's count and dot, whether it is a link, and the attributes of its button or link (the
 * class `zen-sidebar__item` and the click handler are the renderer's).
 */
export function sidebarItemModel(item: SidebarItemFields, { depth, collapsed, isOpen, selectedId }: { depth: number; collapsed: boolean; isOpen: boolean; selectedId?: string }) {
  const hasChildren = Boolean(item.children?.length);
  const toggles = hasChildren || Boolean(item.dropdown);
  const selected = selectedId !== undefined ? item.id === selectedId : (item.selected ?? item.active ?? false);
  // Figma's Theme defaults to Neutral for Master and Child rows alike (HR-Platform Time Off › Leave Types is grey);
  // child rows were accent before 2026-10-05.
  const theme: SidebarItemTheme = item.theme ?? "neutral";
  const state: SidebarItemState = item.disabled ? "disabled" : (item.state ?? "default");
  const railCount = sidebarRailCount(item.counter, collapsed);
  // The rail has no room for the counter: Figma's Notification-Dot (in every Item's Icon-Wrapper) marks it instead.
  const dot = Boolean(item.notificationDot || railCount);
  // An item with a destination is a link (the Sidebar's router link when given); everything else stays a button.
  const isLink = Boolean(item.href) && !item.disabled;
  const attributes = {
    "data-depth": depth,
    "data-selected": selected ? "true" : "false",
    "data-tone": theme,
    "data-state": state,
    ...(isLink ? { href: item.href } : { type: "button" as const, disabled: item.disabled }),
    "aria-current": selected ? ("page" as const) : undefined,
    "aria-expanded": toggles ? isOpen : undefined,
    "aria-label": collapsed ? (railCount ? `${item.label}, ${railCount}` : item.label) : undefined,
  };
  return { hasChildren, toggles, selected, theme, state, railCount, dot, isLink, attributes, level: depth === 0 ? "master" : "child" };
}

/** The open state a row's click leaves (a group or a dropdown row toggles; others keep it). */
export function sidebarToggleOpen(current: Record<string, boolean>, id: string, isOpen: boolean): Record<string, boolean> {
  return { ...current, [id]: !isOpen };
}

/** The header's collapse control (Figma Basic/Small-Density): its name and glyph for the rail state. */
export function sidebarCollapseControl(collapsed: boolean, labels: Pick<ZenLabels, "expandSidebar" | "collapseSidebar">) {
  return { label: collapsed ? labels.expandSidebar : labels.collapseSidebar, icon: collapsed ? ("icon-layout-right-line" as const) : ("icon-layout-left-line" as const) };
}

/**
 * Where the Sidebar stands inside an AppShell (or none): the shell owns the rail unless the Sidebar has its own
 * onCollapsedChange; its drawer always shows the whole navigation. `pattern="grid"` gives the theme and density it sets
 * none of. `collapsed` unset is not "expanded": the shell's pattern decides where the rail starts.
 */
export function sidebarState({ variant, density, theme, collapsed, owns, shell }: {
  variant?: SidebarVariant;
  density?: SidebarDensity;
  theme?: SidebarTheme;
  collapsed?: boolean;
  owns: boolean;
  shell: SidebarShellState | null | undefined;
}) {
  const collapsedProp = collapsed ?? false;
  const resolvedVariant = variant ?? "basic";
  return {
    variant: resolvedVariant,
    collapsed: shell?.drawer ? false : owns ? collapsedProp : (shell?.collapsed ?? collapsedProp),
    // AppShell pattern="grid" (Figma Layout=Grid) draws Patterns/Sidebar Theme=Border, Density=Small: Basic rows at 36px.
    theme: theme ?? shell?.theme ?? "default",
    density: density ?? shell?.density ?? (resolvedVariant === "small-density" ? "small" : "medium"),
  };
}

/** The header control's handler (the Sidebar's own, else the shell's collapse="sidebar" toggle; none in the drawer) and
 *  the rail Search button's (expand). */
export function sidebarCollapseHandlers(own: ((collapsed: boolean) => void) | undefined, shell: SidebarShellState | null | undefined) {
  const onCollapsedChange = shell?.drawer ? undefined : own ?? shell?.toggleHere;
  return { onCollapsedChange, expandRail: onCollapsedChange ? () => onCollapsedChange(false) : shell?.expand };
}

/** The root `<nav>`'s attributes. The workspace variant has no Expand axis: it never collapses. */
export function sidebarRootAttributes({ variant, background, divider, shadow, theme, collapsed, density }: {
  variant: SidebarVariant;
  background: SidebarBackground;
  divider: boolean;
  shadow: boolean;
  theme: SidebarTheme;
  collapsed: boolean;
  density: SidebarDensity;
}) {
  if (variant === "workspace") return { "data-variant": "workspace", "data-background": background, "data-divider": divider ? "true" : undefined, "data-collapsed": "false" };
  return {
    "data-variant": variant,
    "data-background": background,
    "data-divider": divider ? "true" : undefined,
    "data-shadow": shadow ? undefined : "false",
    "data-theme": theme === "default" ? undefined : theme,
    "data-collapsed": collapsed ? "true" : "false",
    "data-sidebar-density": density,
  };
}

/** The workspace the switcher names: the selected (or active) one, else the first. */
export function sidebarCurrentWorkspace<T extends Pick<SidebarItemFields, "selected" | "active">>(items: T[]): T | undefined {
  return items.find((item) => item.selected ?? item.active) ?? items[0];
}

/** The switcher's trigger keys (APG listbox button): Down / Up Arrow open the list as Enter and Space do. */
export const sidebarWorkspaceOpensOn = (key: string) => key === "ArrowDown" || key === "ArrowUp";

/**
 * The collapsed rail's label beside `target`: in the portal container's own px (it differs inside a scaled frame),
 * vertically centred on the row, 8px past its right edge.
 */
export function sidebarRailTooltipPosition(target: HTMLElement, portal: HTMLElement | null): { top: number; left: number } {
  const rect = target.getBoundingClientRect();
  const space = fixedLayerSpace(portal);
  return { top: (rect.top + rect.height / 2 - space.top) / space.scale, left: (rect.right - space.left) / space.scale + 8 };
}

/** While a rail label shows: Escape and any scroll hide it. Returns the call that stops listening. */
export function startSidebarRailTooltipDismiss(hide: () => void): () => void {
  const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") hide(); };
  document.addEventListener("keydown", onKey);
  window.addEventListener("scroll", hide, true);
  return () => { document.removeEventListener("keydown", onKey); window.removeEventListener("scroll", hide, true); };
}

/** The footer button an event in the collapsed rail's footer is on (the app's own `<button><Icon /><span>Label</span></button>`). */
export function sidebarFooterButtonOf(target: EventTarget | null): HTMLElement | null {
  return target instanceof Element ? target.closest<HTMLElement>(".zen-sidebar__footer-content > button:not(:disabled)") : null;
}

/** A footer button's name for its rail label: its aria-label, else its text. */
export const sidebarFooterNameOf = (button: HTMLElement) => button.getAttribute("aria-label")?.trim() || button.textContent?.trim() || "";

/**
 * What opened the flyout (APG: closing it gives focus back there): the focused element when it renders, read before an
 * autofocused field inside takes focus; null on the server or when nothing had focus.
 */
export function sidebarFlyoutOpener(): HTMLElement | null {
  return typeof document !== "undefined" && document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
}

/** As the flyout leaves while focus is inside it: focus goes back to `opener` once the flyout is really gone. */
export function restoreSidebarFlyoutFocus(surface: HTMLElement | null, opener: HTMLElement | null): void {
  if (!opener || !surface || !surface.contains(document.activeElement)) return;
  const panel = surface;
  // Only once the flyout is really gone (React StrictMode's trial unmount keeps it in the document).
  queueMicrotask(() => { if (!panel.isConnected && opener.isConnected) opener.focus({ preventScroll: true }); });
}

/** The flyout's light dismiss: Escape, or a pointer press outside the sidebar and its flyout (`isOutside`), calls `onClose`. */
export function startSidebarFlyoutDismiss(onClose: (event: KeyboardEvent | PointerEvent) => void, isOutside: (target: Node | null) => boolean): () => void {
  const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(event); };
  const onPointer = (event: PointerEvent) => { if (isOutside(event.target as Node)) onClose(event); };
  document.addEventListener("keydown", onKey);
  document.addEventListener("pointerdown", onPointer);
  return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", onPointer); };
}
