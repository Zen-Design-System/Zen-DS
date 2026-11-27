import type { TypographyStyleName } from "../../tokens/typography.generated";
// The icons it names draw at once: the core set registers them (npm run icons:check).
import "../Icon/core";

/*
 * TopNavigation's framework-free part (the web core, src/core): types, the Nav-Action style per type, the Trailing-Slot
 * places, what the root and its rows render for a set of props, and the scroll-linked fold (DOM at run time only).
 * React's TopNavigation and the Vue port both draw from it (tools/code-languages/vue-parity.mjs).
 */

/**
 * Figma Top-Navigation/Mobile (12014:45167) Type. Each type pairs a background with a Nav-Action style:
 * - default · alt: Surface/Default · Surface/Alt + Nav-Action/Icon-Main Tertiary (44px, bordered).
 * - default-blurring · alt-blurring: the surface fading to transparent (…-Bluring-End) + background blur, Tertiary actions.
 * - liquid-glass: Alt blurring + Nav-Action/Liquid-Glass actions.
 * - default-overlay · liquid-overlay: a Black-Overlay gradient over media + Liquid-Glass Black-Overlay actions, white content.
 * - compact · compact-alt · compact-overlay: the same backgrounds with Nav-Action/Flat (icon-only) actions.
 * - transparent: no fill (the bar sits on a band of the page, AppShell mobileTop="band"), Tertiary actions.
 * - transparent-on-color: no fill over a colour or a photo, Content/On-Black-Overlay content + Liquid-Glass actions.
 */
export const topNavigationTypes = ["default", "alt", "default-blurring", "alt-blurring", "liquid-glass", "default-overlay", "liquid-overlay", "compact", "compact-alt", "compact-overlay", "transparent", "transparent-on-color"] as const;
export type TopNavigationType = (typeof topNavigationTypes)[number];
/** Figma Margin: Comfortable (20px sides) · Compact (16px sides). */
export type TopNavigationMargin = "comfortable" | "compact";
/** The screen title's heading level; for the large title it is also Figma .Primitives/Heading-Text/Basic Type H1 · H2 · H3. */
export type TopNavigationHeading = "h1" | "h2" | "h3";

/** Figma Type=*-Bluring / Liquid Glass / *-Overlay: BACKGROUND_BLUR blurType=PROGRESSIVE, start radius at the top edge
 *  (Default-Bluring 10, the rest 20) → 0 at the bottom edge, under the gradient fill. */
const PROGRESSIVE_TYPES = new Set<string>(["default-blurring", "alt-blurring", "liquid-glass", "default-overlay", "liquid-overlay", "compact-overlay"]);

/** Figma Trailing-Slot maxChildren (Top-Trailing and Header-Trailing, `.Primitives/Mobile/Top-Navigation/Trailling` 12013:39571). */
export const TOP_NAVIGATION_MAX_ACTIONS = 3;

/** The Search action's icon when `searchAction` names none. */
export const topNavigationSearchIcon = "icon-search-medium-line";

/** The Nav-Action style a type draws: Flat (compact), Liquid-Glass, Liquid-Glass Black-Overlay or Tertiary. */
export const topNavigationActionStyle = (type: TopNavigationType) =>
  type.startsWith("compact") ? "flat" : type === "liquid-glass" || type === "transparent-on-color" ? "glass" : type === "default-overlay" || type === "liquid-overlay" ? "glass-dark" : "default";

/** The large title's text style per level (h1 Heading/1 · h2 Heading/2 · h3 Heading/3). */
export const topNavigationHeadingStyle = (level: TopNavigationHeading): TypographyStyleName => (level === "h1" ? "Heading/1" : level === "h2" ? "Heading/2" : "Heading/3");

/** What the places need of an action: its icon and name tell it apart from a visual, `group` pairs it. */
export interface TopNavigationActionLike {
  icon: unknown;
  label: string;
  group?: string;
}

/** An action object (`{ icon, label }`), not a visual. */
export const isTopNavigationAction = (value: unknown): value is TopNavigationActionLike => typeof value === "object" && value !== null && "icon" in value && "label" in value;

/** `null`, `false`, `undefined` and "" items (`cond && <Badge …/>`) take no place. */
export const isTopNavigationDrawn = (item: unknown) => item !== null && item !== undefined && typeof item !== "boolean" && item !== "";

/** One Trailing-Slot place: an action, a run of grouped actions (the dual Nav-Action pill), or a visual. */
export type TopNavigationPlace<A, N> = { actions: A[] } | { node: N };

/** One list's places (`trailing`, or `largeTitleAction` whose Header-Trailing holds the same Nav-Slot/Action, so the
 *  same dual pill): an action or a visual each, actions next to each other with the same `group` sharing one. */
export function topNavigationPlaces<A extends TopNavigationActionLike, N>(list: readonly (A | N)[], pairs: boolean, firstTwo: boolean): TopNavigationPlace<A, N>[] {
  const own: TopNavigationPlace<A, N>[] = [];
  const items = list.filter(isTopNavigationDrawn);
  const named = items.some((item) => isTopNavigationAction(item) && Boolean(item.group));
  items.forEach((item, index) => {
    if (!isTopNavigationAction(item)) { own.push({ node: item as N }); return; }
    const last = own[own.length - 1];
    const prev = items[index - 1];
    if (pairs && last && "actions" in last && isTopNavigationAction(prev) && (named ? Boolean(item.group) && item.group === prev.group : firstTwo && index === 1)) last.actions.push(item as A);
    else own.push({ actions: [item as A] });
  });
  return own;
}

/**
 * The trailing slot in Figma Trailing-Slot terms (up to `slots` places): one action or one visual per place, or a run of
 * actions next to each other with the same `group` as one place, the dual Nav-Action (`firstTwo`: the deprecated
 * `trailingGroup`, used only when no action names a group). On a root the large-title items (`lead`) come first. Flat
 * (compact) actions have no container, and Figma's Nav-Action/Icon-Flat no trailing icon, so they never pair (`pairs`
 * false). A visual between two actions keeps them apart.
 */
export function topNavigationTrailingPlaces<A extends TopNavigationActionLike, N>(lead: readonly (A | N)[], trailing: readonly (A | N)[], pairs: boolean, firstTwo: boolean, slots: number): TopNavigationPlace<A, N>[] {
  return [...topNavigationPlaces<A, N>(lead, pairs, false), ...topNavigationPlaces<A, N>(trailing, pairs, firstTwo)].slice(0, slots);
}

/** Which props are given (React: their truthiness; Vue: a prop or a slot with content). */
export interface TopNavigationLayoutInput {
  /** `collapsed` as given: undefined follows the scroll (with `scrollRef`) or stays expanded. */
  collapsed: boolean | undefined;
  /** A `scrollRef` is given. */
  scrollRef: boolean;
  topBar: boolean | undefined;
  title: boolean;
  largeTitle: boolean;
  /** `subtitle` or `titleLeading`: the bar title is the Heading-Text Type=Sub identity block. */
  identity: boolean;
  leading: boolean;
  controlBar: boolean;
  banner: boolean;
  searchAction: boolean;
  /** `largeTitleCapline` or `largeTitleSubheading`. */
  lines: boolean;
  largeTitleBadges: boolean;
}

/** The parts the header draws, before the scroll is read. */
export function topNavigationLayout(input: TopNavigationLayoutInput) {
  const linked = input.collapsed === undefined && input.scrollRef;
  // Figma Top-bar=false (root screens): the bar row folds into the large-title row instead of sitting above it.
  const barFolds = input.largeTitle && !input.identity && (input.topBar === false || (input.topBar === undefined && !input.leading));
  // Figma Top-bar=false with Expand-Heading off (D2): no navigator-bar row, only the status inset (and a control bar or
  // banner). The title stays the screen's heading for screen readers; with nothing left the root is not a landmark.
  const noBar = input.topBar === false && !input.largeTitle;
  const hiddenTitle = noBar && input.title;
  return {
    /** Follows `scrollRef` (no `collapsed` given). */
    linked,
    barFolds,
    noBar,
    hiddenTitle,
    root: (noBar && !hiddenTitle && !input.controlBar && !input.banner ? "div" : "header") as "div" | "header",
    /** Figma Main-Heading-Text Capline / Subheading: the large title's lines, grouped with it (hgroup) while it shows. */
    lines: input.lines,
    /** A heading that takes more than one line (its lines or its Badges) aligns the large-title row to the top. */
    tall: input.lines || input.largeTitleBadges,
    /** Search control bar ⇄ trailing Search action. */
    foldsSearch: input.searchAction && input.controlBar,
  };
}

/** The scroll-linked state: how far the fold (large title + folding Search) has slid under the bar. */
export type TopNavigationScrollState = { covered: boolean; folded: boolean; scrolled: boolean };

export const topNavigationScrollStart: TopNavigationScrollState = { covered: false, folded: false, scrolled: false };

export interface TopNavigationStateInput {
  type: TopNavigationType;
  scrolledType: TopNavigationType | undefined;
  collapsed: boolean | undefined;
  largeTitle: boolean;
  layout: ReturnType<typeof topNavigationLayout>;
  scroll: TopNavigationScrollState;
}

/** The look and the title in effect once the scroll is read. */
export function topNavigationState({ type: restingType, scrolledType, collapsed: collapsedProp, largeTitle, layout, scroll }: TopNavigationStateInput) {
  // scrolledType: the look once content runs under the bar (iOS standard appearance); `type` is the scroll-edge look.
  const type = scrolledType && layout.linked && scroll.scrolled ? scrolledType : restingType;
  const variant = topNavigationActionStyle(type);
  const collapsed = collapsedProp ?? (layout.linked && scroll.covered);
  const showLarge = largeTitle && !collapsed;
  return {
    type,
    variant,
    /** The dual Nav-Action pill and a single glass action take Liquid-Glass/Normal glass. */
    glass: variant === "glass" || variant === "glass-dark",
    collapsed,
    showLarge,
    // The bar overlays the large-title row while that row is there (always when scroll-linked: the fold stays mounted).
    barOverlay: layout.barFolds && (layout.linked || showLarge),
    pairs: variant !== "flat",
    progressive: PROGRESSIVE_TYPES.has(type),
    // The Search bar shows while expanded, the Search action while collapsed (scroll-linked: once the Search has slid
    // fully under the bar).
    searchFolded: layout.foldsSearch && (layout.linked ? scroll.folded : collapsed),
  };
}

/** Figma Heading-Text Type=Sub Dropdown: the bar title as a button (with a chevron-down when it opens a picker). */
export function topNavigationTitleControl({ onTitleClick, titleMenu, titleDropdown }: { onTitleClick: boolean; titleMenu: boolean; titleDropdown: boolean }) {
  return { clickable: onTitleClick || titleMenu, dropdown: titleMenu || (titleDropdown && onTitleClick) };
}

const prefersReducedMotion = () => typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export interface TopNavigationScrollInput {
  /** The header: --zen-top-nav-fold and --zen-top-nav-shrink go on it. */
  root: HTMLElement;
  /** The element whose scroll moves the content; null follows the window. */
  scroller: HTMLElement | null;
  /** The fold (large title + folding Search). */
  fold: HTMLElement | null;
  /** The large-title row, read again on resize. */
  expand: () => HTMLElement | null;
  /** The bar row when it overlays the large-title row (a root), read on every scroll. */
  overlayBar: () => HTMLElement | null;
  /** Called on every scroll with the three thresholds. */
  onChange: (state: TopNavigationScrollState) => void;
}

/**
 * Follows the scroll for TopNavigation: writes the fold offset to --zen-top-nav-fold on the header every scroll event
 * (no re-render per frame) and reports three thresholds — the large title covered (≤ 10px of it left), the fold fully
 * under the bar, content running under the bar. A scroll that ends inside the fold settles to the nearer end. Returns
 * the cleanup.
 */
export function followTopNavigationScroll({ root, scroller, fold: foldNode, expand: expandNode, overlayBar, onChange }: TopNavigationScrollInput): () => void {
  const target: HTMLElement | Window = scroller ?? window;
  const read = () => (scroller ? scroller.scrollTop : window.scrollY);
  const room = () => (scroller ? scroller.scrollHeight - scroller.clientHeight : document.documentElement.scrollHeight - window.innerHeight);
  let fold = foldNode?.offsetHeight ?? 0;
  let expand = expandNode()?.offsetHeight ?? 0;
  const apply = () => {
    const y = read();
    const offset = Math.min(Math.max(y, 0), fold);
    root.style.setProperty("--zen-top-nav-fold", `${offset}px`);
    // How far the header's own edge moves up: with the bar overlaying the large-title row (a root), the bar takes that
    // row's place once it folds, so only what lies below it (a folding Search) shrinks the header.
    const bar = overlayBar()?.offsetHeight ?? 0;
    root.style.setProperty("--zen-top-nav-shrink", `${Math.min(offset, Math.max(0, fold - bar))}px`);
    onChange({ covered: expand > 0 && offset >= expand - 10, folded: fold > 0 && offset >= fold - 1, scrolled: y > fold });
  };
  // Settle a scroll that stopped inside the fold: under half of it back open, otherwise closed (iOS snaps the same way).
  const settle = () => {
    const y = read();
    if (y <= 0 || y >= fold) return;
    const top = y < fold / 2 ? 0 : fold;
    if (top > room()) return;
    target.scrollTo({ top, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  };
  const hasScrollEnd = "onscrollend" in window;
  let timer = 0;
  const onScroll = () => {
    apply();
    if (!hasScrollEnd) { window.clearTimeout(timer); timer = window.setTimeout(settle, 160); }
  };
  target.addEventListener("scroll", onScroll, { passive: true });
  if (hasScrollEnd) target.addEventListener("scrollend", settle);
  const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => {
    fold = foldNode?.offsetHeight ?? 0;
    expand = expandNode()?.offsetHeight ?? 0;
    apply();
  });
  if (foldNode) observer?.observe(foldNode);
  apply();
  return () => {
    window.clearTimeout(timer);
    target.removeEventListener("scroll", onScroll);
    if (hasScrollEnd) target.removeEventListener("scrollend", settle);
    observer?.disconnect();
    root.style.removeProperty("--zen-top-nav-fold");
    root.style.removeProperty("--zen-top-nav-shrink");
  };
}

/**
 * The Search action without its own onClick: scrolls the content back to the top and focuses the Search field once it
 * is no longer inert under the bar (tried each frame for 1.5s).
 */
export function scrollToTopNavigationSearch(scroller: HTMLElement | Window | null | undefined, control: () => HTMLElement | null) {
  scroller?.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  const started = performance.now();
  const focusWhenBack = () => {
    const field = control()?.querySelector<HTMLElement>("input, textarea");
    if (field && !field.closest("[inert]")) field.focus({ preventScroll: true });
    else if (performance.now() - started < 1500) requestAnimationFrame(focusWhenBack);
  };
  requestAnimationFrame(focusWhenBack);
}
