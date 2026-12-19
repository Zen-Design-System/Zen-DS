import {
  camelize, cloneVNode, Comment, computed, defineComponent, Fragment, h, inject, isVNode, provide, ref, shallowRef, useId, watch,
  type ComputedRef, type InjectionKey, type PropType, type Ref, type SlotsType, type VNode, type VNodeChild,
} from "vue";
import {
  appShellBodyStyle, appShellChromePhone, appShellDrawerNavigates, appShellGridParts, appShellGuessedDesktop, appShellLayoutOf, appShellOnPhone, appShellRootAttributes,
  appShellSidebarBeside, appShellSidePanelDocked, appShellStartCollapsed, appShellStyleVars, appShellToggle, appShellTopNavigationType, observeElementSize,
  startHideOnScroll,
  type AppShellBand, type AppShellCanvas, type AppShellCollapse, type AppShellLayout, type AppShellMobileTop, type AppShellPattern, type SidebarRegistration,
  type SidebarShellState, type ZenGap, type ZenPadding,
} from "@zen-ds/core";
import "../../_shared/core-icons";
import { appShellChromeKey, type AppShellChrome } from "../../_shared/app-shell-chrome";
import { restAttrs } from "../../_shared/attrs";
import { useZen, useZenLabels } from "../../_shared/context";
import { inlineOverlayKey, useModal } from "../../_shared/modal";
import { SearchShapeProvider } from "../../_shared/search-shape";
import { SidebarShellProvider } from "../../_shared/sidebar-shell";
import { slotContent } from "../../_shared/slots";
import { IconButton } from "../Button/Button";
import { Icon } from "../Icon/Icon";
import { usePresence } from "../Motion/usePresence";
import { SidePanel } from "../SidePanel/SidePanel";
import { Sidebar } from "../Sidebar/Sidebar";
import { VisuallyHidden } from "../VisuallyHidden/VisuallyHidden";

export {
  appShellBands, appShellCollapses, appShellMobileTops, appShellPatterns,
  type AppShellBand, type AppShellCollapse, type AppShellLayout, type AppShellMobileTop, type AppShellPattern,
} from "@zen-ds/core";
export { AppShellAccount, AppShellAction, AppShellHeader, appShellHeaderDensities, appShellHeaderThemes, type AppShellActionTone, type AppShellHeaderDensity, type AppShellHeaderTheme } from "./AppShellHeader";
export { AppShellPane, appShellPaneSurfaces, appShellPaneThemes, type AppShellPaneSurface, type AppShellPaneTheme } from "./AppShellPane";

/** The nearest AppShell's layout and navigation state (React: AppShellContextValue). */
export interface AppShellContextValue {
  /** Which structure the shell draws now. */
  layout: AppShellLayout;
  /** Whether the Sidebar is collapsed to its icon rail (desktop). */
  sidebarCollapsed: boolean;
  /** Collapses the Sidebar to its rail or expands it again (desktop). */
  setSidebarCollapsed: (collapsed: boolean) => void;
  /** Collapses an expanded Sidebar, expands a collapsed one. */
  toggleSidebar: () => void;
  /** Whether the navigation drawer is open (drawer and mobile layouts). */
  navOpen: boolean;
  /** Opens the navigation drawer (drawer and mobile layouts), e.g. from a BottomNavigation More. */
  openNav: () => void;
  /** Closes the navigation drawer; focus returns to the button that opened it. */
  closeNav: () => void;
}

const appShellKey: InjectionKey<() => AppShellContextValue> = Symbol("zen-app-shell");

/**
 * The nearest AppShell's layout and navigation state, or null outside one (React: useAppShell). For a navigation of your
 * own: read `sidebarCollapsed` to draw its rail, or call `closeNav()` after a route change the drawer did not see.
 */
export function useAppShell(): ComputedRef<AppShellContextValue | null> {
  const read = inject(appShellKey, null);
  return computed(() => read?.() ?? null);
}

const DRAWER_SHELL: SidebarShellState = { drawer: true };

/** Renders its default slot with overlays in place (React: `<InlineOverlayContext value>`): the modal SidePanel sits next
 *  to the shell, as the drawer does, so a preview frame holds it. */
const InlineOverlay = defineComponent({
  name: "InlineOverlay",
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(_props, { slots }) {
    provide(inlineOverlayKey, () => true);
    return () => slots.default?.();
  },
});

/** The one vnode a slot's content is made of (comments aside, fragments opened), or undefined. */
function onlyVNode(nodes: VNodeChild): VNode | undefined {
  const found: VNode[] = [];
  const walk = (node: VNodeChild) => {
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (!isVNode(node) || node.type === Comment) return;
    if (node.type === Fragment) { walk(node.children as VNodeChild); return; }
    found.push(node);
  };
  walk(nodes);
  return found.length === 1 ? found[0] : undefined;
}

type Listener = ((...args: unknown[]) => unknown) | Array<(...args: unknown[]) => unknown> | undefined;
const call = (listener: Listener, ...args: unknown[]) => { for (const fn of ([] as Array<(...a: unknown[]) => unknown>).concat(listener ?? [])) fn(...args); };

/** What a Sidebar passed straight into the `sidebar` slot says, read from its props (React reads the element's). */
function railOf(node: VNode): SidebarRegistration {
  const props = Object.fromEntries(Object.entries(node.props ?? {}).map(([key, value]) => [camelize(key), value]));
  const collapsed = props.collapsed === "" ? true : (props.collapsed as boolean | undefined);
  const onChange = props.onCollapsedChange as Listener;
  const onUpdate = props["onUpdate:collapsed"] as Listener;
  return {
    canCollapse: props.variant !== "workspace",
    collapsed,
    owns: Boolean(onChange || onUpdate),
    request: (next) => { call(onChange, next); call(onUpdate, next); },
  };
}

/** An element's border-box size on one axis, kept current (the core's observeElementSize): 0 without the element. */
function useElementSize(element: () => HTMLElement | null, axis: "width" | "height"): Ref<number> {
  const size = ref(0);
  watch(element, (current, _previous, onCleanup) => {
    if (!current) { size.value = 0; return; }
    onCleanup(observeElementSize(current, axis, (value) => { size.value = value; }));
  }, { immediate: true, flush: "post" });
  return size;
}

/**
 * The frame of an app (React: AppShell), built on Figma's AppShell patterns (◇ Master-Layout 16254:1057):
 * Pattern/AppShell/Desktop (16258:1857) from 1024px, Pattern/AppShell/Mobile (16261:136204) below it when a mobile part is
 * given, with a "Skip to content" link, a modal navigation drawer and a docked or modal side panel.
 *
 * Desktop (`pattern`): the `sidebar` slot (a Sidebar), the `header` slot (an AppShellHeader), the page (default slot),
 * `leading-pane` / `trailing-pane` (AppShellPane), `progress`, `side-panel` and `floating-actions`. Mobile (`mobile-top`):
 * `top-navigation`, the band's `hero` or the `backdrop`, the page, then `bottom-navigation` or `action-bar`. The rail
 * follows `v-model:sidebar-collapsed` (or its own state), the drawer `v-model:nav-open`; `useAppShell()` reads both. Every
 * attribute reaches the root.
 *
 *   <AppShell>
 *     <template #sidebar><Sidebar :sections="sections" /></template>
 *     <template #header><AppShellHeader>…</AppShellHeader></template>
 *     …the page…
 *   </AppShell>
 */
export const AppShell = defineComponent({
  name: "AppShell",
  inheritAttrs: false,
  props: {
    /** Figma Layout, the desktop structure (from 1024px). */
    pattern: { type: String as PropType<AppShellPattern>, default: "sidebar" },
    /** Figma Collapse: where the Sidebar's collapse toggle sits (`header`, `sidebar`, `none`). */
    collapse: { type: String as PropType<AppShellCollapse>, default: "header" },
    /** Page background layer: default Canvas, alt (a white page) or flat. */
    canvas: { type: String as PropType<AppShellCanvas>, default: "default" },
    /** Figma Pattern/AppShell/Mobile Top, the mobile structure (under 1024px). */
    mobileTop: { type: String as PropType<AppShellMobileTop>, default: "bar" },
    /** Mobile `band` / `band-sheet`: the band's fill. */
    band: { type: String as PropType<AppShellBand>, default: "subtle" },
    /** Sidebar rail state when controlled (`v-model:sidebar-collapsed`). */
    sidebarCollapsed: { type: Boolean, default: undefined },
    /** Rail state to start from, uncontrolled. Default: the Sidebar's own `collapsed`; `list-detail` starts on the rail. */
    defaultSidebarCollapsed: { type: Boolean, default: undefined },
    /** Drawer state when controlled (`v-model:nav-open`). */
    navOpen: { type: Boolean, default: undefined },
    defaultNavOpen: { type: Boolean, default: false },
    /** Accessible name of the navigation drawer. Default: the localized "Navigation". */
    navLabel: { type: String },
    /** Id of the main element, the target of the skip link. */
    mainId: { type: String },
    /** Which structure to draw: `auto` follows the shell's own width, or force `desktop`, `drawer` or `mobile`. */
    layout: { type: String as PropType<"auto" | AppShellLayout>, default: "auto" },
    /** Figma Body's auto layout gap, between the page's sections. Default: the layout's own. */
    bodyGap: { type: String as PropType<ZenGap> },
    /** Figma Body's padding at the sides. Default `margin-comfortable`: the page margin. */
    bodyPaddingX: { type: String as PropType<ZenPadding> },
    /** Figma Body's padding above and below the page. Default: the layout's own. */
    bodyPaddingY: { type: String as PropType<ZenPadding> },
  },
  emits: {
    sidebarCollapsedChange: (collapsed: boolean) => typeof collapsed === "boolean",
    "update:sidebarCollapsed": (collapsed: boolean) => typeof collapsed === "boolean",
    navOpenChange: (open: boolean) => typeof open === "boolean",
    "update:navOpen": (open: boolean) => typeof open === "boolean",
  },
  slots: Object as SlotsType<{
    default?: () => VNodeChild; sidebar?: () => VNodeChild; header?: () => VNodeChild; leadingPane?: () => VNodeChild; trailingPane?: () => VNodeChild;
    sidePanel?: () => VNodeChild; progress?: () => VNodeChild; floatingActions?: () => VNodeChild; banner?: () => VNodeChild; topNavigation?: () => VNodeChild;
    hero?: () => VNodeChild; backdrop?: () => VNodeChild; bottomNavigation?: () => VNodeChild; actionBar?: () => VNodeChild;
  }>,
  setup(props, { attrs, slots, emit }) {
    const t = useZenLabels();
    const zen = useZen();
    const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
    const sidebarId = `zen-sidebar-${uid}`;
    const main = shallowRef<HTMLElement | null>(null);
    const drawer = shallowRef<HTMLElement | null>(null);
    const rootEl = shallowRef<HTMLElement | null>(null);
    const bannerEl = shallowRef<HTMLElement | null>(null);
    const headerEl = shallowRef<HTMLElement | null>(null);
    const sidebarEl = shallowRef<HTMLElement | null>(null);
    const sidePanelEl = shallowRef<HTMLElement | null>(null);
    const shellWidth = useElementSize(() => rootEl.value, "width");

    // Sidebar rail. A Sidebar passed straight in is read from its props (`directRail`, by each render); one deeper
    // (wrapped in an app component) tells the shell the same through `register` (the sidebar-shell key).
    const registered = shallowRef<SidebarRegistration | null>(null);
    const register = (entry: SidebarRegistration) => {
      registered.value = entry;
      return () => { if (registered.value === entry) registered.value = null; };
    };
    let directRail: SidebarRegistration | null = null;
    const innerCollapsed = ref<boolean | undefined>(undefined);
    let startCollapsed: boolean | undefined;
    let seen: { known: boolean; collapsed?: boolean } | null = null;
    const innerOpen = ref(props.defaultNavOpen);

    /** Everything the shell decides from its props, its size and its rail, for the render and the parts reading it. */
    const derive = () => {
      const fromRegistration = registered.value;
      const rail = directRail ?? fromRegistration;
      const hasSidebar = Boolean(slots.sidebar);
      const mobileParts = Boolean(slots.topNavigation || slots.bottomNavigation || slots.actionBar || slots.hero || slots.backdrop);
      const layout = appShellLayoutOf({ layout: props.layout, shellWidth: shellWidth.value, guessedDesktop: appShellGuessedDesktop(zen?.breakpoint), mobileParts });
      const desktop = layout === "desktop";
      const sidebarBeside = desktop && hasSidebar && appShellSidebarBeside(props.pattern);
      const ownCollapse = Boolean(rail?.owns);
      const canCollapse = rail ? rail.canCollapse : hasSidebar;
      const start = startCollapsed ?? appShellStartCollapsed(props.defaultSidebarCollapsed, props.pattern, rail?.collapsed);
      const sidebarCollapsed = ownCollapse ? Boolean(rail?.collapsed) : Boolean(props.sidebarCollapsed ?? innerCollapsed.value ?? start);
      const open = !desktop && hasSidebar && Boolean(props.navOpen ?? innerOpen.value);
      const { shellToggles, toggle } = appShellToggle({ sidebarBeside, canCollapse, ownCollapse, collapse: props.collapse, layout, hasSidebar });
      return { rail, layout, desktop, mobile: layout === "mobile", sidebarBeside, ownCollapse, canCollapse, sidebarCollapsed, open, shellToggles, toggle, grid: appShellGridParts(props.pattern), phone: appShellChromePhone(layout, shellWidth.value) };
    };

    const setSidebarCollapsed = (next: boolean) => {
      const rail = directRail ?? registered.value;
      if (rail?.owns) { rail.request(next); return; }
      if (props.sidebarCollapsed === undefined) innerCollapsed.value = next;
      emit("sidebarCollapsedChange", next);
      emit("update:sidebarCollapsed", next);
    };
    const setNavOpen = (next: boolean) => {
      if (props.navOpen === undefined) innerOpen.value = next;
      emit("navOpenChange", next);
      emit("update:navOpen", next);
    };
    const closeFromModal = (next: boolean) => { if (!next) setNavOpen(false); };

    // Drawer: focus the current page's row (else the drawer), trap Tab, Escape closes, the page stops scrolling, and focus
    // returns to the button that opened it.
    const open = () => derive().open;
    const presence = usePresence(open, 200);
    useModal(open, drawer, true, closeFromModal, '[aria-current="page"]');
    // Choosing a page closes the drawer and moves focus to the new content, not back to the menu button.
    let focusMainAfterClose = false;
    watch(open, (now) => {
      if (now || !focusMainAfterClose) return;
      focusMainAfterClose = false;
      main.value?.focus({ preventScroll: true });
    }, { flush: "post" });
    const onDrawerClick = (event: MouseEvent) => {
      if (!appShellDrawerNavigates(event.target, event.currentTarget as Element)) return;
      focusMainAfterClose = true;
      setNavOpen(false);
    };

    // Measured parts: the banner's and the header's heights (the sticky parts under them), the Sidebar's and the docked
    // side panel's widths (whether the panel still docks).
    const bannerHeight = useElementSize(() => (slots.banner ? bannerEl.value : null), "height");
    const headerHeight = useElementSize(() => (slots.header && !derive().mobile ? headerEl.value : null), "height");
    const sidebarWidth = useElementSize(() => (derive().sidebarBeside ? sidebarEl.value : null), "width");
    const measuredSidePanel = useElementSize(() => (slots.sidePanel ? sidePanelEl.value : null), "width");
    const lastSidePanelWidth = ref(0);
    watch(measuredSidePanel, (width) => { if (width > 0) lastSidePanelWidth.value = width; });

    // On phones the floating actions hide while the page scrolls down and come back on a scroll up.
    const floatingHidden = ref(false);
    watch([() => rootEl.value, () => Boolean(slots.floatingActions) && appShellOnPhone(zen?.breakpoint, rootEl.value)], ([root, enabled], _previous, onCleanup) => {
      if (!enabled || !root) { floatingHidden.value = false; return; }
      onCleanup(startHideOnScroll(root, (hidden) => { floatingHidden.value = hidden; }));
    }, { immediate: true, flush: "post" });

    provide(appShellKey, () => {
      const now = derive();
      return {
        layout: now.layout,
        sidebarCollapsed: now.sidebarCollapsed,
        setSidebarCollapsed,
        toggleSidebar: () => setSidebarCollapsed(!now.sidebarCollapsed),
        navOpen: now.open,
        openNav: () => setNavOpen(true),
        closeNav: () => setNavOpen(false),
      };
    });
    // The header's top row starts with the collapse toggle (desktop, collapse="header") or the drawer's menu button.
    provide(appShellChromeKey, (): AppShellChrome => {
      const now = derive();
      return {
        toggle: now.toggle,
        sidebarCollapsed: now.sidebarCollapsed,
        toggleSidebar: () => setSidebarCollapsed(!now.sidebarCollapsed),
        sidebarId,
        navOpen: now.open,
        openNav: () => setNavOpen(true),
        registerHeader: (element) => { headerEl.value = element; },
        phone: now.phone,
        headerTheme: now.grid.headerTheme,
        headerDensity: now.grid.headerDensity,
      };
    });

    return () => {
      const labels = t.value;
      const sidebar = slotContent(slots.sidebar);
      const direct = onlyVNode(sidebar);
      directRail = direct && direct.type === Sidebar ? railOf(direct) : null;
      // The Sidebar's own `collapsed` is where an uncontrolled shell starts, and a change to it moves the rail too; the
      // toggle and setSidebarCollapsed still change it in between. A wrapped Sidebar first heard of after the first render
      // sets where it starts, unless the shell has its own defaultSidebarCollapsed (or the Sidebar says nothing).
      const rail = directRail ?? registered.value;
      startCollapsed ??= appShellStartCollapsed(props.defaultSidebarCollapsed, props.pattern, rail?.collapsed);
      if (!seen) seen = { known: Boolean(rail), collapsed: rail?.collapsed };
      else if (rail && (!seen.known || rail.collapsed !== seen.collapsed)) {
        const known = seen.known;
        seen = { known: true, collapsed: rail.collapsed };
        if (props.sidebarCollapsed === undefined) {
          if (known) innerCollapsed.value = Boolean(rail.collapsed);
          else if (props.defaultSidebarCollapsed === undefined && rail.collapsed !== undefined) innerCollapsed.value = rail.collapsed;
        }
      }
      const now = derive();
      const { layout, desktop, mobile, sidebarBeside, canCollapse, ownCollapse, sidebarCollapsed, open, shellToggles, grid } = now;
      const pattern = props.pattern;
      const mainId = props.mainId ?? `zen-main-${uid}`;
      // The Body's gap and padding when set (Figma Body's auto layout overrides): inline, over the layout's defaults.
      const bodyStyle = appShellBodyStyle({ bodyGap: props.bodyGap, bodyPaddingX: props.bodyPaddingX, bodyPaddingY: props.bodyPaddingY });

      // Sidebar reads these through the sidebar-shell key, so a Sidebar wrapped in an app component follows the rail too.
      const inlineShell: SidebarShellState = {
        collapsed: canCollapse && !ownCollapse ? sidebarCollapsed : undefined,
        expand: canCollapse && !ownCollapse ? () => setSidebarCollapsed(false) : undefined,
        toggleHere: shellToggles && props.collapse === "sidebar" ? setSidebarCollapsed : undefined,
        register,
        theme: grid.sidebarTheme,
        density: grid.sidebarDensity,
      };

      // The side panel docks beside the page only while the page keeps a Tablet width next to it; otherwise a SidePanel
      // opens as the modal panel and anything else stacks under the page.
      const sidePanel = slotContent(slots.sidePanel);
      const sidePanelNode = onlyVNode(sidePanel);
      const sidePanelElement = sidePanelNode && sidePanelNode.type === SidePanel ? sidePanelNode : null;
      const sidePanelWidth = measuredSidePanel.value > 0 ? measuredSidePanel.value : lastSidePanelWidth.value;
      const sidePanelDocked = appShellSidePanelDocked({ desktop, shellWidth: shellWidth.value, sidebarWidth: sidebarWidth.value, sidePanelWidth });

      // On a phone (the mobile structure, or the drawer under tablet width) a Search that sets no `shape` is Rounded.
      const phoneSearches = (part: VNodeChild): VNodeChild => (mobile || now.phone ? h(SearchShapeProvider, { value: "rounded" }, { default: () => [part] }) : part);
      const skip = h(VisuallyHidden, { as: "a", href: `#${mainId}`, focusable: true, onClick: (event: MouseEvent) => { event.preventDefault(); main.value?.focus(); } }, { default: () => [labels.skipToContent] });
      const banner = slotContent(slots.banner);
      const bannerPart = banner ? h("div", { ref: bannerEl, class: "zen-app-shell__banner" }, [banner]) : null;
      const sidePanelPart = sidePanel && sidePanelDocked ? h("div", { ref: sidePanelEl, class: "zen-app-shell__side-panel" }, [sidePanel]) : null;
      const floating = slotContent(slots.floatingActions);
      const floatingPart = floating ? h("div", { class: "zen-app-shell__floating", "data-hidden": floatingHidden.value ? "true" : undefined }, [h("div", { class: "zen-app-shell__floating-items" }, [floating])]) : null;
      const pane = (part: VNodeChild, side: "leading" | "trailing") => (part ? h("div", { class: "zen-app-shell__pane", "data-side": side }, [part]) : null);
      const children = slots.default?.();
      const leadingPane = slotContent(slots.leadingPane);
      const trailingPane = slotContent(slots.trailingPane);
      const actionBar = slotContent(slots.actionBar);
      const bottomNavigation = slotContent(slots.bottomNavigation);

      let frame: VNodeChild;
      if (mobile) {
        // Pattern/AppShell/Mobile: Top (Bar · Band · Band-Sheet · Media) over the Body, then the Bottom (Tab-Bar · Floating ·
        // Actions); the TopNavigation takes Figma's type for the Top unless it sets its own.
        const topNavigation = slotContent(slots.topNavigation);
        const topNode = onlyVNode(topNavigation);
        const topNav = topNode && topNode.props?.type === undefined
          ? cloneVNode(topNode, { type: appShellTopNavigationType({ mobileTop: props.mobileTop, band: props.band, canvas: props.canvas }) })
          : topNavigation;
        const top = topNav ? h("div", { class: "zen-app-shell__top-nav" }, [topNav]) : null;
        const hero = slotContent(slots.hero);
        const backdrop = slotContent(slots.backdrop);
        const body = h("main", { ref: main, id: mainId, class: "zen-app-shell__body", tabindex: -1, style: bodyStyle }, [children]);
        const bottom = floatingPart || actionBar || bottomNavigation ? h("div", { class: "zen-app-shell__bottom" }, [
          floatingPart,
          actionBar ? actionBar : bottomNavigation ? h("div", { class: "zen-app-shell__bottom-nav" }, [bottomNavigation]) : null,
        ]) : null;
        const mobileTop = props.mobileTop;
        frame = mobileTop === "band" ? [
          h("div", { class: "zen-app-shell__band" }, [top, hero ? h("div", { class: "zen-app-shell__hero" }, [hero]) : null]),
          body, bottom,
        ] : mobileTop === "band-sheet" || mobileTop === "media" ? h("div", { class: "zen-app-shell__stage", "data-top": mobileTop }, [
          mobileTop === "media" && backdrop ? h("div", { class: "zen-app-shell__backdrop" }, [backdrop]) : null,
          top,
          mobileTop === "band-sheet" && hero ? h("div", { class: "zen-app-shell__hero" }, [hero]) : null,
          mobileTop === "media" ? h("div", { class: "zen-app-shell__spacer", "aria-hidden": "true" }) : null,
          body, bottom,
        ]) : [top, body, bottom];
      } else {
        // The header sticks to the top of the page (its own box, so a design canvas can find the slot).
        const header = slotContent(slots.header);
        const headerPart = header ? h("div", { class: "zen-app-shell__header" }, [header]) : null;
        const body = h("main", { ref: main, id: mainId, class: "zen-app-shell__body", tabindex: -1, style: bodyStyle }, [
          pattern === "docs" || pattern === "focus" ? h("div", { class: "zen-app-shell__column" }, [children]) : children,
          // Focus: the summary pane sits beside the column, inside the Body (Figma Body: Column + Trailing-Pane).
          pattern === "focus" && desktop ? pane(trailingPane, "trailing") : null,
        ]);
        // Narrow (drawer): the panes stack around the page, in reading order.
        const stackedPanes = !desktop;
        const progress = slotContent(slots.progress);
        const across = pattern === "workspace" || pattern === "docs";
        frame = desktop && appShellSidebarBeside(pattern) ? h("div", { class: "zen-app-shell__frame" }, [
          sidebarBeside ? h("div", { ref: sidebarEl, id: sidebarId, class: "zen-app-shell__sidebar" }, [h(SidebarShellProvider, { value: inlineShell }, { default: () => [sidebar] })]) : null,
          pattern === "list-detail" ? pane(leadingPane, "leading") : null,
          h("div", { class: "zen-app-shell__main" }, [headerPart, body, floatingPart]),
          sidePanelPart,
        ]) : h("div", { class: "zen-app-shell__frame", "data-across": "true" }, [
          h("div", { class: "zen-app-shell__main" }, [
            headerPart,
            pattern === "focus" && progress ? h("div", { class: "zen-app-shell__progress" }, [progress]) : null,
            h("div", { class: "zen-app-shell__work" }, [
              desktop && across ? pane(leadingPane, "leading") : null,
              h("div", { class: "zen-app-shell__work-main" }, [
                stackedPanes ? pane(leadingPane, "leading") : null,
                body,
                stackedPanes ? pane(trailingPane, "trailing") : null,
              ]),
              desktop && across ? pane(trailingPane, "trailing") : null,
              sidePanelPart,
            ]),
            floatingPart,
          ]),
        ]);
      }

      const phase = presence.value.phase;
      return [
        h("div", {
          ...restAttrs(attrs),
          ref: rootEl,
          class: ["zen-app-shell", attrs.class],
          style: [attrs.style, appShellStyleVars(bannerHeight.value, headerHeight.value)],
          ...appShellRootAttributes({ canvas: props.canvas, layout, pattern, mobileTop: props.mobileTop, band: props.band, actionBar: Boolean(actionBar), bottomNavigation: Boolean(bottomNavigation) }),
          inert: open || undefined,
        }, [
          skip,
          bannerPart,
          phoneSearches(frame),
          // A side panel that is not a SidePanel (no modal of its own) stacks under the page when it cannot dock.
          sidePanel && !sidePanelDocked && !sidePanelElement ? h("div", { class: "zen-app-shell__side-panel", "data-stacked": "true" }, [phoneSearches(sidePanel)]) : null,
        ]),
        // The modal panel renders next to the shell, as the drawer does (in place), so a preview frame holds it.
        sidePanelElement && !sidePanelDocked ? h(InlineOverlay, null, { default: () => [phoneSearches(cloneVNode(sidePanelElement, { type: "modal" }))] }) : null,
        // The drawer sits next to the shell, outside its inert subtree and inside the provider (so it keeps the token modes).
        // Its Sidebar is a second render of the `sidebar` slot.
        sidebar && presence.value.mounted ? h("div", { class: "zen-app-shell__overlay", "data-state": phase }, [
          h("div", { class: "zen-app-shell__scrim", "aria-hidden": "true", onPointerdown: () => setNavOpen(false) }),
          h("div", {
            ref: drawer, class: "zen-app-shell__drawer", role: "dialog", "aria-modal": "true", "aria-label": props.navLabel ?? labels.navigation, tabindex: -1,
            "data-state": phase, inert: phase === "closing" || undefined, onClick: onDrawerClick,
          }, [
            h("div", { class: "zen-app-shell__drawer-panel" }, [h(SidebarShellProvider, { value: DRAWER_SHELL }, { default: () => [phoneSearches(slots.sidebar?.())] })]),
            h("div", { class: "zen-app-shell__drawer-close" }, [
              h(IconButton, { level: "tertiary", size: "md", "aria-label": labels.closeNavigation, onClick: () => setNavOpen(false) }, { icon: () => h(Icon, { name: "icon-x-medium-line" }) }),
            ]),
          ]),
        ]) : null,
      ];
    };
  },
});
