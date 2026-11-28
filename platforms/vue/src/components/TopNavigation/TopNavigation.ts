import { cloneVNode, Comment, defineComponent, Fragment, h, isVNode, onMounted, shallowRef, unref, useId, watch, type PropType, type Ref, type SlotsType, type VNode, type VNodeArrayChildren, type VNodeChild } from "vue";
import {
  followTopNavigationScroll,
  isTopNavigationAction,
  isTopNavigationDrawn,
  scrollToTopNavigationSearch,
  topNavigationHeadingStyle,
  topNavigationLayout,
  topNavigationPlaces,
  topNavigationScrollStart,
  topNavigationSearchIcon,
  topNavigationState,
  topNavigationTitleControl,
  topNavigationTrailingPlaces,
  typographyStyles,
  TOP_NAVIGATION_MAX_ACTIONS,
  type IconName,
  type TopNavigationHeading,
  type TopNavigationMargin,
  type TopNavigationPlace,
  type TopNavigationScrollState,
  type TopNavigationType,
} from "@zen-ds/core";
import "../../_shared/core-icons";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { iconPart } from "../../_shared/icon";
import { useLiquidGlass } from "../../_shared/liquid-glass";
import { notificationDot } from "../../_shared/notification-dot";
import { progressiveBlur } from "../../_shared/progressive-blur";
import { SearchShapeProvider } from "../../_shared/search-shape";
import { hasContent, slotContent } from "../../_shared/slots";
import { useIconTooltip } from "../../_shared/tooltip";
import { Icon } from "../Icon/Icon";
import { Menu, type MenuEntry } from "../Menu/Menu";
import { usePresence } from "../Motion/usePresence";
import { VisuallyHidden } from "../VisuallyHidden/VisuallyHidden";

export { topNavigationTypes, type TopNavigationHeading, type TopNavigationMargin, type TopNavigationType } from "@zen-ds/core";

/** An icon-only action of the bar (Figma Nav-Action). */
export interface TopNavigationAction {
  /** An icon name (drawn at 24px) or a vnode. */
  icon: IconName | VNode;
  /** Accessible name (the action is icon-only). */
  label: string;
  onClick?: () => void;
  /** Figma Noti-Dot: an 8px Negative dot with a 2px Border/Inverse ring. */
  dot?: boolean;
  disabled?: boolean;
  /**
   * In `trailing` and `largeTitleAction`: actions next to each other with the same `group` share one pill (Figma's
   * Nav-Action with a trailing icon), e.g. audio + video call with `group: "call"`. A pill counts as one of the bar's
   * three places; the compact types keep their Flat actions apart.
   */
  group?: string;
  /**
   * The action opens a Menu of these entries (on a phone an action Bottom Sheet, as every Menu): the ⋯ More action that
   * holds what does not fit the bar, or the account's menu. Each entry runs its own `onSelect`; `onClick` still runs
   * first when given.
   */
  menu?: MenuEntry[];
}

/** An item of `trailing` / `largeTitleAction`: an action, or a visual drawn as it is (a vnode: a Badge, an Avatar). */
type TrailingItem = TopNavigationAction | VNode | string | number | null | undefined | false;
type Place = TopNavigationPlace<TopNavigationAction, VNodeChild>;

/** The scroll target `scrollRef` names: an element, a ref to one (or to a component, its root), or the window (null). */
type ScrollTarget = HTMLElement | Ref<HTMLElement | null | undefined> | { $el?: unknown } | "window" | null;

/** An icon name or a vnode (React: renderIcon). */
const iconOf = (icon: IconName | VNode) => (typeof icon === "string" ? iconPart(undefined, icon) : icon);

/** A slot's content, else the prop's value: React's `ReactNode` props are both in Vue. */
const contentOf = (slot: (() => VNodeChild) | undefined, value: VNodeChild): VNodeChild => slotContent(slot) ?? value;
/** React's truthiness of a node (`subtitle ? … : null`): text, a number but 0, or content. */
const filled = (value: VNodeChild) => Boolean(value) && hasContent(value);

/** The slot's top-level content, one item per vnode (fragments from v-for flattened, comments dropped). */
function slotNodes(slot: (() => VNodeChild) | undefined): VNodeChild[] {
  const out: VNodeChild[] = [];
  const walk = (node: VNodeChild) => {
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (isVNode(node) && node.type === Fragment) { walk(node.children as VNodeChild); return; }
    if (isVNode(node) && node.type === Comment) return;
    if (hasContent(node)) out.push(node);
  };
  walk(slot?.());
  return out;
}

/** A second copy of a visual (the room's hidden copy beside the large title). */
const copyOf = (node: VNodeChild) => (isVNode(node) ? cloneVNode(node) : node);

/** Figma Nav-Action (Icon-Main Tertiary · Flat · Liquid-Glass), React: TopNavigationActionButton. A 44px circle with a
 *  24px icon, named by the action's label (shown as a tooltip after 1s hover). */
export const TopNavigationActionButton = defineComponent({
  name: "TopNavigationActionButton",
  inheritAttrs: false,
  props: {
    action: { type: Object as PropType<TopNavigationAction>, required: true },
    /** The Nav-Action style: default · flat · glass · glass-dark · flat-group (a pill's half). */
    variant: { type: String, required: true },
    /** The Search action's presence phase. */
    state: { type: String as PropType<"open" | "closing"> },
  },
  setup(props, { attrs }) {
    // Icon-only: the label shows as a tooltip after 1s hover (Zen rule); below the bar so it never covers the status bar.
    const tip = useIconTooltip(() => (props.state === "closing" ? false : props.action.label), { placement: "bottom" });
    const glass = useLiquidGlass("liquid-glass-normal", () => props.variant === "glass" || props.variant === "glass-dark");
    // Typed: Menu's own types reach back here (its sheet draws a bar), which TypeScript cannot infer around.
    return (): VNode => {
      const { action } = props;
      const button = h("button", tip.bind({
        ...dataAttrs(attrs),
        ref: glass,
        type: "button",
        class: ["zen-top-nav__action", attrs.class],
        "data-style": props.variant,
        "data-state": props.state,
        "aria-label": action.label,
        disabled: action.disabled,
        onClick: action.onClick,
      }), [
        iconOf(action.icon),
        action.dot ? notificationDot({ class: "zen-top-nav__dot" }) : null,
        tip.tooltip(),
      ]);
      // The Menu clones the button as its trigger (its ref and click kept) and opens a sheet on a phone.
      return action.menu?.length ? h(Menu, { items: action.menu, align: "end" }, { trigger: () => button }) : button;
    };
  },
});

/**
 * Figma Top-Navigation/Mobile (12014:45167), React: TopNavigation. A 64px navigator bar (leading action · centred title
 * · up to three trailing places) over an optional large title and a control bar. `title`, `subtitle`, `large-title`,
 * `large-title-capline` and `large-title-subheading` take text or a slot of the same name; `title-leading`,
 * `large-title-badges`, `control-bar` and `banner` are slots. `leading` takes an action object or a slot; `trailing` and
 * `large-title-action` take actions (and vnodes) as data, and their slots add visuals (a Badge, an Avatar) after them.
 * The screen keeps exactly one title heading (`heading-level`): the large title while it shows, else the bar title.
 */
export const TopNavigation = defineComponent({
  name: "TopNavigation",
  inheritAttrs: false,
  props: {
    type: { type: String as PropType<TopNavigationType>, default: "default" },
    margin: { type: String as PropType<TopNavigationMargin>, default: "comfortable" },
    /** A second line under the bar title (Heading-Text Type=Sub with Subheading). */
    subtitle: { type: [String, Number] },
    /** `@title-click`: the bar title is a button (open the profile, a picker of your own). */
    onTitleClick: { type: Function as PropType<() => void> },
    /** Figma Heading-Text Type=Sub Dropdown: the bar title as a button with a chevron-down that opens a Menu of these
     *  entries (on a phone an action Bottom Sheet, as every Menu), e.g. a list of mailboxes. */
    titleMenu: { type: Array as PropType<MenuEntry[]> },
    /** The Dropdown chevron on a clickable title that opens the app's own picker. */
    titleDropdown: { type: Boolean, default: false },
    /** The title button's accessible name, when longer than the title. */
    titleLabel: { type: String },
    /** The bar title (Body/Extra/Bold, centred). */
    title: { type: [String, Number] },
    /** A tab root's large title under the bar (Heading/1–3). */
    largeTitle: { type: [String, Number] },
    /** A line above the large title. */
    largeTitleCapline: { type: [String, Number] },
    /** A line under the large title. */
    largeTitleSubheading: { type: [String, Number] },
    /** Level of the screen title. Default h1. */
    headingLevel: { type: String as PropType<TopNavigationHeading>, default: "h1" },
    /** An action (usually Back); the `leading` slot takes a visual (an Avatar). */
    leading: { type: Object as PropType<TopNavigationAction | VNode> },
    /** Up to three places: actions (a `group` pair shares one pill) or vnodes; the `trailing` slot adds visuals after them. */
    trailing: { type: Array as PropType<TrailingItem[]>, default: () => [] },
    /** One place or a list beside the large title, as `trailing`; the `largeTitleAction` slot adds visuals. */
    largeTitleAction: { type: [Object, Array] as PropType<TrailingItem | TrailingItem[]> },
    /** The navigator-bar row: hidden on a root while the large title shows (undefined), kept (true) or hidden (false). */
    topBar: { type: Boolean, default: undefined },
    /** For a Search control bar: the Search action that takes its place once the bar folds. */
    searchAction: { type: Object as PropType<{ onClick?: () => void; label?: string; icon?: IconName | VNode }> },
    /** Scroll-linked collapse: the element whose scroll moves the content (a template ref), or "window". */
    scrollRef: { type: [Object, String] as PropType<ScrollTarget> },
    /** With `scrollRef`: the type the bar takes once content scrolls under it. */
    scrolledType: { type: String as PropType<TopNavigationType> },
    /** Collapsed by hand; overrides `scrollRef`. */
    collapsed: { type: Boolean, default: undefined },
    /** Stick to the top of the scroll container. */
    sticky: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{
    title?: () => VNodeChild;
    subtitle?: () => VNodeChild;
    titleLeading?: () => VNodeChild;
    largeTitle?: () => VNodeChild;
    largeTitleCapline?: () => VNodeChild;
    largeTitleSubheading?: () => VNodeChild;
    largeTitleBadges?: () => VNodeChild;
    leading?: () => VNodeChild;
    trailing?: () => VNodeChild;
    largeTitleAction?: () => VNodeChild;
    controlBar?: () => VNodeChild;
    banner?: () => VNodeChild;
  }>,
  setup(props, { attrs, slots }) {
    const labels = useZenLabels();
    const titleId = useId();
    const root = shallowRef<HTMLElement | null>(null);
    const foldNode = shallowRef<HTMLElement | null>(null);
    const expandNode = shallowRef<HTMLElement | null>(null);
    const barNode = shallowRef<HTMLElement | null>(null);
    const controlNode = shallowRef<HTMLElement | null>(null);
    const scroll = shallowRef<TopNavigationScrollState>(topNavigationScrollStart);
    // What the last render drew from its slots (slots are read only while rendering): the scroll follower and the
    // Search action's presence follow it. Written only when it changes.
    const drawn = shallowRef({ overlayBar: false, foldsSearch: false });
    let lastDrawn = drawn.value;
    // The dual Nav-Action pill of the glass types is Liquid-Glass/Normal glass, as a single action. Whether the bar is a
    // glass type is worked out while rendering (it follows the scroll): kept here for the glass ref.
    const glassType = shallowRef(false);
    const groupGlass = useLiquidGlass("liquid-glass-normal", () => glassType.value);
    const linked = () => props.collapsed === undefined && props.scrollRef !== undefined;
    const scrollerOf = (target: ScrollTarget | undefined): HTMLElement | null => {
      if (target === undefined || target === null || target === "window") return null;
      const value = unref(target as Ref<unknown>) as unknown;
      if (value instanceof HTMLElement) return value;
      const element = (value as { $el?: unknown } | null)?.$el;
      return element instanceof HTMLElement ? element : null;
    };
    const searchFolded = () => {
      const collapsed = props.collapsed ?? (linked() && scroll.value.covered);
      return drawn.value.foldsSearch && (linked() ? scroll.value.folded : collapsed);
    };
    const search = usePresence(searchFolded, 120);
    onMounted(() => {
      // Follows `scrollRef` (model: followTopNavigationScroll), again whenever the fold mounts again or the scroller changes.
      watch([linked, () => scrollerOf(props.scrollRef), foldNode, () => drawn.value.overlayBar], ([isLinked, scroller], _was, onCleanup) => {
        const header = root.value;
        if (!isLinked || !header || (props.scrollRef !== "window" && !scroller)) return;
        onCleanup(followTopNavigationScroll({
          root: header,
          scroller,
          fold: foldNode.value,
          expand: () => expandNode.value,
          overlayBar: () => (drawn.value.overlayBar ? barNode.value : null),
          onChange: (next) => {
            const now = scroll.value;
            if (now.covered !== next.covered || now.folded !== next.folded || now.scrolled !== next.scrolled) scroll.value = next;
          },
        }));
      }, { immediate: true, flush: "post" });
    });
    // Without its own onClick the Search action scrolls back up and focuses the field once it is no longer inert under the bar.
    const openSearch = () => scrollToTopNavigationSearch(props.scrollRef === "window" ? window : scrollerOf(props.scrollRef), () => controlNode.value);

    return () => {
      const t = labels.value;
      const level = props.headingLevel;
      const title = contentOf(slots.title, props.title);
      const subtitle = contentOf(slots.subtitle, props.subtitle);
      const titleLeading = slotContent(slots.titleLeading);
      const largeTitle = () => contentOf(slots.largeTitle, props.largeTitle);
      const hasLargeTitle = filled(largeTitle());
      const capline = contentOf(slots.largeTitleCapline, props.largeTitleCapline);
      const subheading = contentOf(slots.largeTitleSubheading, props.largeTitleSubheading);
      const badges = slotContent(slots.largeTitleBadges);
      const leading = slotContent(slots.leading) ?? props.leading;
      const controlBar = slotContent(slots.controlBar);
      const banner = slotContent(slots.banner);
      const identity = filled(subtitle) || filled(titleLeading);
      const layout = topNavigationLayout({
        collapsed: props.collapsed,
        scrollRef: props.scrollRef !== undefined,
        topBar: props.topBar,
        title: filled(title),
        largeTitle: hasLargeTitle,
        identity,
        leading: Boolean(leading),
        controlBar: filled(controlBar),
        banner: filled(banner),
        searchAction: Boolean(props.searchAction),
        lines: filled(capline) || filled(subheading),
        largeTitleBadges: filled(badges),
      });
      const { linked: isLinked, barFolds, noBar, hiddenTitle, lines, tall, foldsSearch } = layout;
      const now = { overlayBar: barFolds && isLinked, foldsSearch };
      if (now.overlayBar !== lastDrawn.overlayBar || now.foldsSearch !== lastDrawn.foldsSearch) { lastDrawn = now; drawn.value = now; }
      const { type, variant, glass, collapsed, showLarge, barOverlay, pairs, progressive } = topNavigationState({ type: props.type, scrolledType: props.scrolledType, collapsed: props.collapsed, largeTitle: hasLargeTitle, layout, scroll: scroll.value });
      if (glassType.value !== glass) glassType.value = glass;
      const searchPresence = search.value;

      // Each list of places is built afresh where it is drawn: a visual from a slot is then its own vnode in each place.
      const titleActions = (): TrailingItem[] => {
        const given = props.largeTitleAction;
        const own = given === undefined ? [] : Array.isArray(given) ? given : [given];
        return [...own, ...(slotNodes(slots.largeTitleAction) as TrailingItem[])].filter(isTopNavigationDrawn);
      };
      const trailingList = (): TrailingItem[] => [...props.trailing, ...(slotNodes(slots.trailing) as TrailingItem[])];
      const lead = () => (barFolds ? titleActions() : []);
      const trailingPlaces = (count: number): Place[] => topNavigationTrailingPlaces<TopNavigationAction, VNodeChild>(lead() as (TopNavigationAction | VNodeChild)[], trailingList() as (TopNavigationAction | VNodeChild)[], pairs, false, count);

      const headingStyle = topNavigationHeadingStyle(level);
      const largeHeading = (asHeading: boolean) => {
        const headingClass = `zen-top-nav__heading ${typographyStyles[headingStyle]}`;
        const heading = asHeading
          ? h(level, { class: headingClass, "data-level": level }, [largeTitle()])
          : h("div", { class: headingClass, "data-level": level, "aria-hidden": "true" }, [largeTitle()]);
        const titled = !lines ? heading : h(asHeading ? "hgroup" : "div", { class: "zen-top-nav__heading-group", "data-level": level, "aria-hidden": asHeading ? undefined : true }, [
          filled(capline) ? h("p", { class: `zen-top-nav__capline ${typographyStyles["Body/Base/Regular"]}` }, [capline]) : null,
          heading,
          filled(subheading) ? h("p", { class: `zen-top-nav__subheading ${typographyStyles["Body/Base/Regular"]}` }, [subheading]) : null,
        ]);
        // Figma Main-Heading-Text Contents: the heading, then the Badges row Spacing/Gap/XSmall below it.
        if (!filled(badges)) return titled;
        return h("div", { class: "zen-top-nav__heading-stack", "data-level": level, "aria-hidden": asHeading ? undefined : true }, [titled, h("div", { class: "zen-top-nav__badges" }, [badges])]);
      };
      const renderPlace = (place: Place, index: number) => ("node" in place
        ? h("span", { key: index, class: "zen-top-nav__visual" }, [place.node])
        : place.actions.length > 1
          // The dual Nav-Action: one pill in the bar's action style, two halves that each keep their target and name.
          ? h("span", { key: index, ref: groupGlass, class: "zen-top-nav__group", "data-style": variant, role: "group" }, place.actions.map((action, half) => h(TopNavigationActionButton, { key: half, action, variant: "flat-group" })))
          : h(TopNavigationActionButton, { key: index, action: place.actions[0], variant }));
      /** Keeps the large-title row clear of the bar's trailing places that sit over it on a root: an invisible copy of the
       *  trailing slot (a placeholder per action, a pair keeps its pill, an inert copy of each visual). */
      const actionsRoom = (items: Place[]) => (items.length ? h("span", { class: "zen-top-nav__trailing zen-top-nav__trailing--room", "aria-hidden": "true", inert: true }, items.map((item, index) => ("node" in item
        ? h("span", { key: index, class: "zen-top-nav__visual" }, [copyOf(item.node)])
        : item.actions.length > 1
          ? h("span", { key: index, class: "zen-top-nav__group", "data-style": variant }, item.actions.map((_, half) => h("span", { key: half, class: "zen-top-nav__action", "data-style": "flat-group" })))
          : h("span", { key: index, class: "zen-top-nav__action", "data-style": variant })))) : null);
      // Figma Expand-Trailing (Header-Trailing): the same places as the bar's, up to three, a `group` pair as one pill.
      const expandTrailing = () => {
        const own = titleActions();
        return own.length ? h("div", { class: "zen-top-nav__expand-trailing" }, topNavigationPlaces<TopNavigationAction, VNodeChild>(own as (TopNavigationAction | VNodeChild)[], pairs, false).slice(0, TOP_NAVIGATION_MAX_ACTIONS).map(renderPlace)) : null;
      };
      const besideLargeTitle = () => (barFolds ? actionsRoom(trailingPlaces(TOP_NAVIGATION_MAX_ACTIONS)) : expandTrailing());

      const barTitle = title ?? (collapsed ? largeTitle() : undefined);
      // One title heading at all times: the large title while it shows, else the bar title (the copy under a large title is aria-hidden).
      const barIsTitle = filled(barTitle) && !showLarge;
      const { clickable, dropdown } = topNavigationTitleControl({ onTitleClick: Boolean(props.onTitleClick), titleMenu: Boolean(props.titleMenu), titleDropdown: props.titleDropdown });
      // The Menu clones the title button as its trigger (its click kept) and opens a sheet on a phone.
      const withTitleMenu = (trigger: VNode): VNode => (props.titleMenu ? h(Menu, { items: props.titleMenu }, { trigger: () => [trigger] }) : trigger);
      const chevron = () => h(Icon, { name: "icon-chevron-down-line", size: "base", decorative: true, class: "zen-top-nav__chevron" });
      const searchButton: TopNavigationAction | null = props.searchAction
        ? { icon: props.searchAction.icon ?? topNavigationSearchIcon, label: props.searchAction.label ?? t.search, onClick: props.searchAction.onClick ?? openSearch }
        : null;
      const searchShown = searchPresence.mounted && searchButton;
      const shaped = (content: VNodeChild) => h(SearchShapeProvider, { value: "rounded" }, () => content);

      const titleBlock = (): VNodeChild => {
        if (identity) {
          // A heading cannot sit inside a button (its children are presentational), so a clickable identity is wrapped
          // by the heading; a static one makes its title line the heading.
          const content: VNodeArrayChildren = [
            filled(titleLeading) ? h("span", { class: "zen-top-nav__identity-leading" }, [titleLeading]) : null,
            h(clickable ? "span" : "div", { class: "zen-top-nav__identity-text" }, [
              h(!clickable && barIsTitle ? level : "span", { id: titleId, class: `zen-top-nav__identity-title ${typographyStyles["Body/Extra/Bold"]}` }, [barTitle]),
              filled(subtitle) ? h("span", { class: `zen-top-nav__identity-subtitle ${typographyStyles["Caption/Regular"]}` }, [subtitle]) : null,
            ]),
            dropdown ? chevron() : null,
          ];
          if (!clickable) return h("div", { class: "zen-top-nav__identity" }, content);
          const button = withTitleMenu(h("button", { type: "button", class: "zen-top-nav__identity", onClick: props.onTitleClick, "aria-label": props.titleLabel, "aria-haspopup": props.titleMenu ? "menu" : undefined }, content));
          // The heading is named by the title alone, not by the button's longer label.
          return barIsTitle ? h(level, { class: "zen-top-nav__identity-heading", "aria-labelledby": titleId }, [button]) : button;
        }
        // One element that stays mounted, so it can fade in as the large title folds away; it takes the heading role
        // only while it is the screen's title.
        return h("div", {
          class: `zen-top-nav__title ${typographyStyles["Body/Extra/Bold"]}`,
          "data-visible": barIsTitle ? "true" : "false",
          role: barIsTitle ? "heading" : undefined,
          "aria-level": barIsTitle ? Number(level.slice(1)) : undefined,
          "aria-hidden": barIsTitle ? undefined : true,
        }, [clickable
          // A button inside the heading (not around it); out of the tab order while the large title shows instead.
          ? withTitleMenu(h("button", { type: "button", class: "zen-top-nav__title-button", onClick: props.onTitleClick, "aria-label": props.titleLabel, tabindex: barIsTitle ? undefined : -1 }, [barTitle, dropdown ? chevron() : null]))
          : barTitle]);
      };

      const bar = noBar ? null : h("div", { ref: barNode, class: "zen-top-nav__bar", "data-identity": identity ? (filled(titleLeading) ? "start" : "center") : undefined }, [
        h("div", { class: "zen-top-nav__leading" }, [isTopNavigationAction(leading) ? h(TopNavigationActionButton, { action: leading as TopNavigationAction, variant }) : (leading as VNodeChild)]),
        titleBlock(),
        h("div", { class: "zen-top-nav__trailing" }, [
          searchShown ? h(TopNavigationActionButton, { action: searchShown, variant, class: "zen-top-nav__search", state: searchPresence.phase }) : null,
          // Keyed by position: a label that changes (a count clearing, Like → Unlike) must not remount the button and drop its focus.
          ...trailingPlaces(searchShown ? TOP_NAVIGATION_MAX_ACTIONS - 1 : TOP_NAVIGATION_MAX_ACTIONS).map(renderPlace),
        ]),
      ]);

      const below: VNodeArrayChildren = isLinked
        ? [
          // Scroll-linked: the fold stays mounted and slides under the bar; a covered part is inert (no focus on what
          // cannot be seen). The large title is the heading only while it shows.
          hasLargeTitle || foldsSearch ? h("div", { ref: foldNode, class: "zen-top-nav__fold" }, [
            hasLargeTitle ? h("div", { ref: expandNode, class: "zen-top-nav__expand", "data-lines": tall ? "true" : undefined, inert: collapsed || undefined }, [largeHeading(showLarge), besideLargeTitle()]) : null,
            foldsSearch ? h("div", { ref: controlNode, class: "zen-top-nav__control", inert: scroll.value.folded || undefined }, [shaped(controlBar)]) : null,
          ]) : null,
          // A Segmented or Tabs Control-Bar stays pinned under the bar; it moves up with the fold. So does a banner.
          filled(controlBar) && !foldsSearch ? h("div", { class: "zen-top-nav__control zen-top-nav__control--pinned" }, [shaped(controlBar)]) : null,
          filled(banner) ? h("div", { class: "zen-top-nav__banner zen-top-nav__banner--pinned" }, [banner]) : null,
        ]
        : [
          showLarge ? h("div", { class: "zen-top-nav__expand", "data-lines": tall ? "true" : undefined }, [largeHeading(true), besideLargeTitle()]) : null,
          filled(controlBar) && !(foldsSearch && collapsed) ? h("div", { class: "zen-top-nav__control" }, [shaped(controlBar)]) : null,
          filled(banner) ? h("div", { class: "zen-top-nav__banner" }, [banner]) : null,
        ];

      return h(layout.root, {
        ...dataAttrs(attrs),
        ref: root,
        class: ["zen-top-nav", attrs.class],
        "data-type": type,
        "data-margin": props.margin,
        "data-collapsed": collapsed ? "true" : undefined,
        "data-sticky": props.sticky ? "true" : undefined,
        "data-scroll-linked": isLinked ? "true" : undefined,
        "data-scrolled": isLinked && scroll.value.scrolled ? "true" : undefined,
        "data-scrolled-type": props.scrolledType && isLinked ? "true" : undefined,
        "data-bar": barOverlay ? "overlay" : undefined,
        "aria-label": layout.root === "header" ? attrs["aria-label"] : undefined,
      }, [
        progressive ? progressiveBlur("zen-top-nav__progressive", "top") : null,
        hiddenTitle ? h(VisuallyHidden, { as: level }, () => [title]) : null,
        bar,
        ...below,
      ]);
    };
  },
});
