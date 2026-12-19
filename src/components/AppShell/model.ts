/*
 * AppShell's framework-free part (Code view P4, wave 3; web core, src/core): the patterns, the layout from the shell's
 * width, the toggle the header's top row starts with, what the root, the header and the header parts render for a set
 * of props, where the side panel goes, and the measuring (DOM only, run in the browser: the shell's own size, the
 * floating actions hiding on scroll, the header's top row that stacks). React's AppShell files and Vue's read it.
 */
import type { ZenLabels } from "../_shared/labels";
import { gapValue, paddingValue, type ZenGap, type ZenPadding } from "../_shared/scale";
import type { TopNavigationType } from "../TopNavigation/model";
// The icons it names draw at once: the core set registers them (npm run icons:check).
import "../Icon/core";

/** Figma Pattern/AppShell/Desktop Layout (16258:1857). */
export const appShellPatterns = ["sidebar", "list-detail", "top-bar", "workspace", "docs", "focus", "grid"] as const;
export type AppShellPattern = (typeof appShellPatterns)[number];
/** Figma Pattern/AppShell/Desktop Collapse: where the Sidebar's collapse toggle sits. */
export const appShellCollapses = ["header", "sidebar", "none"] as const;
export type AppShellCollapse = (typeof appShellCollapses)[number];
/** Figma Pattern/AppShell/Mobile Top (16261:136204). */
export const appShellMobileTops = ["bar", "band", "band-sheet", "media"] as const;
export type AppShellMobileTop = (typeof appShellMobileTops)[number];
/** The band's fill (Top=Band, Band-Sheet): Figma's Stage / Band fill on ◇ Master-Layout · Example (D1, E2, E1, D5). */
export const appShellBands = ["subtle", "pale", "soft", "accent"] as const;
export type AppShellBand = (typeof appShellBands)[number];
/** Page background layer: default Canvas, alt (a white page) or flat. */
export type AppShellCanvas = "default" | "alt" | "flat";
/** `desktop`: the pattern's desktop structure (the shell is 1024px or wider) · `drawer`: narrower, without mobile parts:
 *  the header with a menu button, the Sidebar in a modal drawer · `mobile`: narrower, with mobile parts (phones and iPad
 *  portrait): Pattern/AppShell/Mobile. */
export type AppShellLayout = "desktop" | "drawer" | "mobile";

/** Figma Header/AppShell Theme (16783:71068). */
export const appShellHeaderThemes = ["default", "border-divider", "borderless"] as const;
export type AppShellHeaderTheme = (typeof appShellHeaderThemes)[number];
/** Figma Header/AppShell Density. */
export const appShellHeaderDensities = ["medium", "small"] as const;
export type AppShellHeaderDensity = (typeof appShellHeaderDensities)[number];

/** Figma Pane Theme, renamed with Card on 2026-10-21: Flat → Default, Border × Surface=Flat → Flat-Border. */
export const appShellPaneThemes = ["shadow", "default", "border", "flat-border", "pale", "subtle", "on-container", "canvas"] as const;
export type AppShellPaneTheme = (typeof appShellPaneThemes)[number];
export const appShellPaneSurfaces = ["default", "alt"] as const;
export type AppShellPaneSurface = (typeof appShellPaneSurfaces)[number];

export type AppShellActionTone = "default" | "active" | "accent";

/** Below this width the shell leaves the desktop structure (the Tablet and Mobile breakpoints; iPad portrait is 744). */
export const APP_SHELL_DESKTOP_MIN_WIDTH = 1024;
/** The Tablet breakpoint: the least room the page keeps beside a docked side panel. */
export const APP_SHELL_TABLET_MIN_WIDTH = 744;
/** Figma Side-Panel Size=Small, assumed until the docked panel has been measured once. */
const SIDE_PANEL_DEFAULT_WIDTH = 360;
/** The patterns that keep the Sidebar beside the page; the others put the header across the top. */
const SIDEBAR_PATTERNS = new Set<AppShellPattern>(["sidebar", "list-detail", "grid"]);
/** Figma's TopNavigation type for each mobile Top, when the screen's own TopNavigation sets none. */
const TOP_NAV_TYPE: Record<Exclude<AppShellMobileTop, "bar">, TopNavigationType> = { band: "transparent", "band-sheet": "transparent", media: "liquid-overlay" };
/**
 * The Bar's TopNavigation takes the canvas's twin (Figma theme pairing, Theme-01…08; screen-rules §1): Canvas/Default ↔
 * Surface/Alt (Type=Alt), Canvas/Alt ↔ Surface/Default (Type=Default), Canvas/Flat ↔ Surface/Flat, which Top-Navigation
 * has no type for: a Default bar, repainted Surface/Flat in app-shell.css, as Figma screens override it by variable.
 */
const BAR_TYPE: Record<AppShellCanvas, TopNavigationType> = { default: "alt", alt: "default", flat: "default" };

/** Whether the pattern keeps the Sidebar beside the page (sidebar, list-detail, grid). */
export const appShellSidebarBeside = (pattern: AppShellPattern) => SIDEBAR_PATTERNS.has(pattern);

/** Before the shell has been measured (server render): the provider's breakpoint, then the viewport. */
export function appShellGuessedDesktop(breakpoint: string | undefined): boolean {
  if (breakpoint) return breakpoint === "desktop";
  return !(typeof window !== "undefined" && window.matchMedia?.("(max-width: 1023.98px)").matches);
}

/**
 * Which structure to draw: from 1024px the pattern's desktop structure; narrower, Pattern/AppShell/Mobile when the
 * screen has a mobile part (phones and iPad portrait, the user's call 2026-10-18), else the header with the Sidebar in a
 * drawer. `layout` forces one (a forced `mobile` without mobile parts is the drawer). `shellWidth` 0: not measured yet.
 */
export function appShellLayoutOf({ layout, shellWidth, guessedDesktop, mobileParts }: { layout: "auto" | AppShellLayout; shellWidth: number; guessedDesktop: boolean; mobileParts: boolean }): AppShellLayout {
  const wide = shellWidth ? shellWidth >= APP_SHELL_DESKTOP_MIN_WIDTH : guessedDesktop;
  const autoLayout: AppShellLayout = wide ? "desktop" : mobileParts ? "mobile" : "drawer";
  return layout === "auto" ? autoLayout : layout === "mobile" && !mobileParts ? "drawer" : layout;
}

/** On a phone: the provider's breakpoint, or the nearest `[data-breakpoint]` around the shell (a device preview). */
export function appShellOnPhone(breakpoint: string | undefined, root: Element | null): boolean {
  return breakpoint === "mobile" || root?.closest("[data-breakpoint]")?.getAttribute("data-breakpoint") === "mobile";
}

/** Where an uncontrolled rail starts: `defaultSidebarCollapsed`, else List-Detail on the rail (Figma Sidebar Expand=No),
 *  else the Sidebar's own `collapsed`. */
export function appShellStartCollapsed(defaultCollapsed: boolean | undefined, pattern: AppShellPattern, sidebarCollapsed: boolean | undefined): boolean {
  return defaultCollapsed ?? (pattern === "list-detail" ? true : Boolean(sidebarCollapsed));
}

/**
 * The toggle the header's top row starts with: the collapse toggle (desktop, the shell owns the rail, collapse="header")
 * or the drawer's menu button. `shellToggles`: the shell's own toggle moves the rail (the header's, or the Sidebar's with
 * collapse="sidebar").
 */
export function appShellToggle({ sidebarBeside, canCollapse, ownCollapse, collapse, layout, hasSidebar }: { sidebarBeside: boolean; canCollapse: boolean; ownCollapse: boolean; collapse: AppShellCollapse; layout: AppShellLayout; hasSidebar: boolean }) {
  const shellToggles = sidebarBeside && canCollapse && !ownCollapse;
  const toggle: "collapse" | "menu" | null = shellToggles && collapse === "header" ? "collapse" : layout === "drawer" && hasSidebar ? "menu" : null;
  return { shellToggles, toggle };
}

/** The drawer layout on a phone (the shell narrower than 744): the header's trail gives way to Back (§17). */
export const appShellChromePhone = (layout: AppShellLayout, shellWidth: number) => layout === "drawer" && shellWidth > 0 && shellWidth < APP_SHELL_TABLET_MIN_WIDTH;

/** What `pattern="grid"` (Figma Layout=Grid) gives the header and the Sidebar that set none: lines instead of surfaces. */
export function appShellGridParts(pattern: AppShellPattern) {
  const grid = pattern === "grid";
  return {
    headerTheme: grid ? ("border-divider" as const) : undefined,
    headerDensity: grid ? ("small" as const) : undefined,
    sidebarTheme: grid ? ("border" as const) : undefined,
    sidebarDensity: grid ? ("small" as const) : undefined,
  };
}

/** The side panel docks beside the page (Figma Side-Panel Type=Standard) only while the page keeps a Tablet width next
 *  to it (before the shell is measured, it docks on a desktop). */
export function appShellSidePanelDocked({ desktop, shellWidth, sidebarWidth, sidePanelWidth }: { desktop: boolean; shellWidth: number; sidebarWidth: number; sidePanelWidth: number }): boolean {
  return desktop && (!shellWidth || shellWidth - sidebarWidth - (sidePanelWidth || SIDE_PANEL_DEFAULT_WIDTH) >= APP_SHELL_TABLET_MIN_WIDTH);
}

/**
 * The Body's own auto layout when the props set it (Figma Body: its gap and padding, overridable on an instance; Zen
 * Studio writes them from a Screen's Auto layout section, user 2026-12-19). Unset, the stylesheet's defaults stay: the
 * page margin at the sides, and the layout's own gap and top / bottom padding. The bottom padding goes through
 * --zen-app-shell-body-pad-end, which a sticky bottom layer reaches past. Undefined when nothing is set.
 */
export function appShellBodyStyle({ bodyGap, bodyPaddingX, bodyPaddingY }: { bodyGap?: ZenGap; bodyPaddingX?: ZenPadding; bodyPaddingY?: ZenPadding }): Record<string, string> | undefined {
  const style: Record<string, string> = {};
  const gap = gapValue(bodyGap);
  const x = paddingValue(bodyPaddingX);
  const y = paddingValue(bodyPaddingY);
  if (gap !== undefined) style.gap = gap;
  if (x !== undefined) { style.paddingLeft = x; style.paddingRight = x; }
  if (y !== undefined) { style.paddingTop = y; style.paddingBottom = y; style["--zen-app-shell-body-pad-end"] = y; }
  return Object.keys(style).length ? style : undefined;
}

/** The banner's and the header's heights, for the sticky parts under them. */
export const appShellStyleVars = (bannerHeight: number, headerHeight: number) => ({ "--zen-app-shell-banner-height": `${bannerHeight}px`, "--zen-app-shell-header-height": `${headerHeight}px` });

/** The root's attributes for the structure it draws. */
export function appShellRootAttributes({ canvas, layout, pattern, mobileTop, band, actionBar, bottomNavigation }: { canvas: AppShellCanvas; layout: AppShellLayout; pattern: AppShellPattern; mobileTop: AppShellMobileTop; band: AppShellBand; actionBar: boolean; bottomNavigation: boolean }) {
  const mobile = layout === "mobile";
  return {
    "data-canvas": canvas,
    "data-layout": layout,
    "data-pattern": mobile ? undefined : pattern,
    "data-top": mobile ? mobileTop : undefined,
    "data-band": mobile && (mobileTop === "band" || mobileTop === "band-sheet") && band !== "subtle" ? band : undefined,
    "data-bottom": mobile ? (actionBar ? "actions" : bottomNavigation ? "navigation" : "none") : undefined,
  };
}

/** The type a mobile screen's TopNavigation takes when it sets none: Figma's for the Top (Bar: the canvas's twin; the
 *  Accent band: transparent-on-color). */
export function appShellTopNavigationType({ mobileTop, band, canvas }: { mobileTop: AppShellMobileTop; band: AppShellBand; canvas: AppShellCanvas }): TopNavigationType {
  return band === "accent" && (mobileTop === "band" || mobileTop === "band-sheet") ? "transparent-on-color" : mobileTop === "bar" ? BAR_TYPE[canvas] : TOP_NAV_TYPE[mobileTop];
}

/** A choice in the drawer that navigates: a link, a Sidebar row or a Sidebar footer row (not a group, a menu trigger, a section title or the workspace rail). */
const NAVIGATION_TARGET = "a[href], button.zen-sidebar__item, .zen-sidebar__footer-content > button";

/** Whether a click in the drawer chose a page (it then closes and focus moves to the new content). */
export function appShellDrawerNavigates(target: EventTarget | null, drawer: Element): boolean {
  const choice = (target as HTMLElement).closest<HTMLElement>(NAVIGATION_TARGET);
  if (!choice || !drawer.contains(choice) || choice.closest(".zen-sidebar__workspace-rail")) return false;
  return !choice.matches(":disabled, [aria-disabled='true'], [aria-expanded], [aria-haspopup]");
}

/**
 * Reports an element's border-box size on one axis in CSS px, now and on every resize; returns the call that stops. Only
 * sizes above 0 are reported (a hidden element keeps the last size). The layout size (offsetWidth), not the rendered
 * one: inside a scaled preview (a CSS transform, such as a zoomed design canvas) the shell still lays out at its own
 * width and must pick the same layout.
 */
export function observeElementSize(element: HTMLElement, axis: "width" | "height", onSize: (size: number) => void): () => void {
  const read = () => { const value = axis === "width" ? element.offsetWidth : element.offsetHeight; if (value > 0) onSize(value); };
  read();
  if (typeof ResizeObserver === "undefined") return () => undefined;
  // After a resize the observer's own border box: reading offsetWidth there laid the page out again whenever another
  // callback had written a style first (3.3 s on the App Shell board, 2026-10-25). Rounded as offsetWidth is.
  const observer = new ResizeObserver((entries) => {
    const box = entries[entries.length - 1]?.borderBoxSize?.[0];
    if (!box) { read(); return; }
    const value = Math.round(axis === "width" ? box.inlineSize : box.blockSize);
    if (value > 0) onSize(value);
  });
  observer.observe(element);
  return () => observer.disconnect();
}

/**
 * On phones the floating actions hide while the page scrolls down and come back on a scroll up, so they never cover a
 * row's controls mid-scroll. Whatever scrolls the shell (the window or an ancestor) counts; a scroll inside the shell's
 * own parts (a list, a panel) does not. Returns the call that stops listening.
 */
export function startHideOnScroll(root: HTMLElement, setHidden: (hidden: boolean) => void): () => void {
  const last = new WeakMap<object, number>();
  const onScroll = (event: Event) => {
    const target = event.target;
    const scroller = target instanceof Element ? target : document.scrollingElement;
    if (!scroller || !(scroller === document.scrollingElement || scroller.contains(root))) return;
    const top = scroller.scrollTop;
    const before = last.get(scroller) ?? top;
    last.set(scroller, top);
    if (top <= 0) setHidden(false);
    else if (top - before > 4) setHidden(true);
    else if (before - top > 4) setHidden(false);
  };
  document.addEventListener("scroll", onScroll, { capture: true, passive: true });
  return () => document.removeEventListener("scroll", onScroll, { capture: true });
}

/* ───────────── Header ───────────── */

/** The header's attributes: its Theme and Density (unset follows the shell's pattern), the top row stacked on its own
 *  line, a phone's centre stacked under it. */
export function appShellHeaderAttributes({ theme, density, stacked, phone, center }: { theme: AppShellHeaderTheme; density: AppShellHeaderDensity; stacked: boolean; phone: boolean; center: boolean }) {
  return {
    "data-stacked": stacked || undefined,
    "data-stack-center": phone && center ? "true" : undefined,
    "data-phone": phone || undefined,
    "data-theme": theme === "default" ? undefined : theme,
    "data-density": density === "medium" ? undefined : density,
  };
}

/** The header's collapse toggle (Figma Collapse Button): its glyph and name for the rail state. */
export function appShellCollapseToggle(collapsed: boolean, labels: Pick<ZenLabels, "expandSidebar" | "collapseSidebar">) {
  return { icon: collapsed ? ("icon-layout-right-line" as const) : ("icon-layout-left-line" as const), label: collapsed ? labels.expandSidebar : labels.collapseSidebar };
}

/** One header's top row to measure, and how its answer is shown. */
export type AppShellHeaderRow = { row: HTMLElement; content: HTMLElement; toggle: HTMLElement | null; actions: HTMLElement | null; show: (stacked: boolean) => void };

/**
 * The top rows waiting to be measured, all in one pass: every `leading` content is set to its one-line width, every
 * width is read, then every style is put back (one layout for a page of headers; measured one at a time, each write
 * then read laid the page out twice per header, ~7 s on the App Shell board, 2026-10-25). After a commit the pass runs
 * before the paint; after a resize, on the next frame (shown inside the observer's callback, the new row height could
 * not be reported that frame). A row stacks when its `leading` content does not fit on one line beside the toggle and
 * the actions.
 */
export const appShellHeaderRows = (() => {
  let waiting = new Set<AppShellHeaderRow>();
  let mountQueued = false;
  let frame = 0;
  const flush = () => {
    const rows = [...waiting].filter(({ row, content }) => row.isConnected && content.isConnected);
    waiting = new Set();
    const saved = rows.map(({ content }) => {
      const { flex, width } = content.style;
      content.style.flex = "none"; content.style.width = "max-content";
      return { flex, width };
    });
    const answers = rows.map(({ row, content, toggle, actions }) => {
      // The row's own padding is not room (theme="border-divider" or "borderless" pads the top row Margin-Comfortable on both sides).
      const rowStyle = getComputedStyle(row);
      const room = row.clientWidth - (parseFloat(rowStyle.paddingLeft) || 0) - (parseFloat(rowStyle.paddingRight) || 0);
      if (room <= 0) return null;
      const leading = content.parentElement;
      const leadingGap = leading ? parseFloat(getComputedStyle(leading).columnGap) || 0 : 0;
      const rowGap = parseFloat(rowStyle.columnGap) || 0;
      // Rendered widths ÷ the scale the row is drawn at (a CSS transform around the shell): CSS px, as `room` is.
      const scale = row.offsetWidth > 0 ? row.getBoundingClientRect().width / row.offsetWidth || 1 : 1;
      const toggleWidth = (toggle?.getBoundingClientRect().width ?? 0) / scale;
      const actionsWidth = (actions?.getBoundingClientRect().width ?? 0) / scale;
      const natural = content.getBoundingClientRect().width / scale;
      const needed = natural + (toggleWidth ? toggleWidth + rowGap : 0) + (actionsWidth ? actionsWidth + leadingGap : 0);
      // Fits only with a pixel to spare: a trail that fills the row exactly wraps anyway once its sub-pixel width rounds
      // (layout page, 390: 158 + 20 + 16 + 92 + 16 = 302 in a 302 row broke "Settings › Workspace" onto two lines).
      return needed > room - 1;
    });
    rows.forEach(({ content }, index) => { content.style.flex = saved[index].flex; content.style.width = saved[index].width; });
    rows.forEach(({ show }, index) => { const answer = answers[index]; if (answer !== null) show(answer); });
  };
  return {
    afterCommit(row: AppShellHeaderRow) {
      waiting.add(row);
      if (mountQueued) return;
      mountQueued = true;
      queueMicrotask(() => { mountQueued = false; flush(); });
    },
    nextFrame(row: AppShellHeaderRow) {
      waiting.add(row);
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; flush(); });
    },
    cancel(row: AppShellHeaderRow) { waiting.delete(row); },
  };
})();

/** Watches a measured top row: the row keeps its width when a density switch grows the trail or the actions, so they are
 *  watched too. Returns the call that stops. */
export function observeAppShellHeaderRow(entry: AppShellHeaderRow): () => void {
  if (typeof ResizeObserver === "undefined") return () => undefined;
  const observer = new ResizeObserver(() => appShellHeaderRows.nextFrame(entry));
  for (const element of [entry.row, entry.content, entry.actions]) if (element) observer.observe(element);
  return () => observer.disconnect();
}

/** Shows a top row's answer on the header at once (before the paint), beside the state that renders it. */
export function appShellShowStacked(header: HTMLElement | null, stacked: boolean): void {
  if (!header) return;
  if (stacked) header.setAttribute("data-stacked", "true");
  else header.removeAttribute("data-stacked");
}

/** AppShellAction (Figma Primitives/Dashboard/Header/Action-Item): its accessible name with the unread count, the
 *  badge's text (above 99 "99+") or the dot, and its Icon button's look. */
export function appShellActionModel({ count, dot, label, appearance, labels }: { count?: number; dot: boolean; label: string; appearance: "tertiary" | "flat"; labels: Pick<ZenLabels, "withUnread"> }) {
  const unread = typeof count === "number" && count > 0 ? Math.floor(count) : 0;
  return {
    unread,
    name: unread ? labels.withUnread(label, unread) : dot ? labels.withUnread(label) : label,
    badge: unread ? (unread > 99 ? "99+" : unread) : undefined,
    dot: !unread && dot,
    button: { appearance: appearance === "flat" ? ("flat" as const) : ("main" as const), level: appearance === "flat" ? ("primary" as const) : ("tertiary" as const) },
  };
}
