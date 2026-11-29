import { useEffect, useId, useRef, useState, type ReactElement, type ReactNode, type Ref, type RefObject } from "react";
import { Icon, type IconName } from "../Icon";
import { Menu, type MenuEntry } from "../Menu";
import { usePresence } from "../Motion";
import { useIconTooltip } from "../Tooltip";
import { renderIcon } from "../_shared/icon";
import { NotificationDot } from "../_shared/notification-dot";
import { SearchShapeContext } from "../_shared/search-shape";
import { useLiquidGlass } from "../_shared/liquid-glass";
import { ProgressiveBlur } from "../_shared/progressive-blur";
import { useZenLabels } from "../_shared/zen-context";
import { VisuallyHidden } from "../VisuallyHidden";
import { typographyStyles } from "../../tokens/typography.generated";
import "./top-navigation.css";
import "../Icon/core";
import { useMergedRefs } from "../_shared/merge-refs";
import { dataAttributes } from "../_shared/data-attributes";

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
  TOP_NAVIGATION_MAX_ACTIONS,
  type TopNavigationHeading,
  type TopNavigationMargin,
  type TopNavigationPlace,
  type TopNavigationScrollState,
  type TopNavigationType,
} from "./model";

export { topNavigationTypes, type TopNavigationHeading, type TopNavigationMargin, type TopNavigationType } from "./model";

export interface TopNavigationAction {
  /** An icon name (drawn at 24px) or an element. */
  icon: IconName | ReactElement;
  /** Accessible name (the action is icon-only). */
  label: string;
  onClick?: () => void;
  /** Figma Noti-Dot: an 8px Negative dot with a 2px Border/Inverse ring. */
  dot?: boolean;
  disabled?: boolean;
  /**
   * The action opens a Menu of these entries (on a phone an action Bottom Sheet, as every Menu): the ⋯ More action that
   * holds what does not fit the bar, or the account's menu. Each entry runs its own `onSelect`; `onClick` still runs
   * first when given.
   */
  menu?: MenuEntry[];
  /**
   * In `trailing` and `largeTitleAction`: actions next to each other with the same `group` share one pill, Figma's Nav-Action with a trailing
   * icon (iOS's paired bar buttons), e.g. audio + video call with `group: "call"`. The pill takes the bar's action style:
   * Tertiary (Icon-Main), Liquid Glass, or Liquid Glass Black Overlay on the overlay types; each half keeps its own label
   * and tooltip. Figma's pill holds two. A pill counts as one of the bar's three places. The compact types keep their Flat
   * actions apart (Figma's Nav-Action/Icon-Flat has no trailing icon). Ignored elsewhere (`leading`).
   */
  group?: string;
}

export interface TopNavigationProps {
  type?: TopNavigationType;
  margin?: TopNavigationMargin;
  /**
   * Figma Heading-Text Type=Sub with Subheading (Top-Heading-Text 12014:44793, `.Primitives/Heading-Text/Basic`
   * 4060:17984): a second line under the bar title, the title in Body/Extra/Bold over the subtitle in Caption/Regular
   * (Content/Neutral/Light), Spacing/Gap/3XSmall (2) apart. As the Type=Sub variant draws it (Contents and Heading
   * centred, Subheading text-align centre), the block stays centred in the bar — "Hi, Maya / Personal account" after an
   * Avatar (◇ Master-Layout · Example C2 15921:8204), "Order #10428 / Placed Sep 30 · Online store" between Back and
   * More (C5 15923:8404). With `titleLeading` the title becomes the conversation identity instead (see there). The title
   * is the screen's heading like any bar title; with `onTitleClick` the heading wraps the title button.
   */
  subtitle?: ReactNode;
  /**
   * Figma Heading-Text Leading on (◆ Social conversation header 6353:69678): a 48px visual (Avatar / ChatAvatarGroup)
   * before the title, Spacing/Gap/Small (12) apart, and the title and `subtitle` left-aligned after it, filling the bar
   * between the leading and trailing slots (the Social header aligns Heading and Subheading to the start).
   */
  titleLeading?: ReactNode;
  /** Makes the bar title a button (open the profile / group info, a picker of your own). */
  onTitleClick?: () => void;
  /**
   * Figma Heading-Text Type=Sub Dropdown (`.Primitives/Heading-Text/Basic` 4060:17984): the bar title is a button with a
   * chevron-down (icon-chevron-down-line, 20) Spacing/Gap/2XSmall after it that opens this Menu, e.g. a list of mailboxes
   * under "Inbox" or of projects under the current one. Leave out `onTitleClick`.
   */
  titleMenu?: MenuEntry[];
  /** The Dropdown chevron on an `onTitleClick` title that opens the app's own picker (a Bottom Sheet, a dialog). */
  titleDropdown?: boolean;
  titleLabel?: string;
  /**
   * The first two trailing actions share one pill (see `TopNavigationAction.group`), when no action names a group.
   * @deprecated Give the actions that share a pill the same `group` (e.g. `group: "call"` on both).
   */
  trailingGroup?: boolean;
  /**
   * Figma Top-Heading-Text (Type=Sub, Body/Extra/Bold), centred in the navigator bar. Shown when collapsed or when there
   * is no large title, and then it is the screen's heading (`headingLevel`, h1 by default) in its bar style — a compact
   * or pushed screen's h1 is its bar title, so content headings start at h2. While the large title shows, the bar copy
   * is aria-hidden.
   */
  title?: ReactNode;
  /**
   * Figma Expand-Heading (Heading/1–3) under the navigator bar: a tab root's large title. While expanded it is the
   * screen's heading (h1 · Heading/1 by default); once `collapsed` it leaves and the bar title (`title`, else this text)
   * becomes the heading, so the screen keeps exactly one h1 before and after scrolling.
   */
  largeTitle?: ReactNode;
  /**
   * Figma Expand-Heading › Main-Heading-Text Capline (`.Primitives/Heading-Text/Basic` 4060:17984, Capline on): a line
   * above the large title — "Welcome home" over "Hi, Mai Anh" (◇ Master-Layout · Example F1 15991:10116), a brand over a
   * device name (F3–F10), "GOOD MORNING" (D5 15952:9644). Body/Base/Regular in Content/Neutral/Light (On-Black-Overlay/Base
   * on the overlay and on-colour types), Spacing/Gap/2XSmall (4) above the title, 3XSmall (2) at h3. It is not part of the
   * heading's name: the title stays the h1, the capline and `largeTitleSubheading` sit beside it in an `<hgroup>`. It
   * folds away with the large title. Ignored without `largeTitle`.
   */
  largeTitleCapline?: ReactNode;
  /**
   * Figma Expand-Heading › Main-Heading-Text Subheading (Subheading on): a line under the large title — "6 devices · 4 on"
   * under "Living room" (F2), "Living room" under "HomePod mini" (F3), "One tap for many devices" under
   * "Scenes" (F12). Same style, tone and gap as `largeTitleCapline`; it folds away with the large title.
   */
  largeTitleSubheading?: ReactNode;
  /**
   * Figma Main-Heading-Text Badges (Badges on): a row of Badges under the large title (Badge Medium, Spacing/Gap/XSmall
   * below the heading and Spacing/Gap/2XSmall apart), e.g. a plan or a status. It folds away with the large title. A Badge beside the title
   * goes in `largeTitleAction` instead.
   */
  largeTitleBadges?: ReactNode;
  /**
   * Level of the screen title — the large title while it shows, else the bar title. Default h1: the title names the
   * screen (match `document.title` to it). Use h2 / h3 only for a navigation stack nested inside another screen that
   * already has its h1. The large title's style follows the level (h1 Heading/1 · h2 Heading/2 · h3 Heading/3); the
   * bar title stays Body/Extra/Bold at every level.
   */
  headingLevel?: TopNavigationHeading;
  /** Figma Top-Leading: an action (usually Back) or a visual (e.g. an Avatar). */
  leading?: TopNavigationAction | ReactNode;
  /**
   * Figma Top-Trailing: up to three places (its Trailing-Slot takes 3); more are not drawn. A place is an action (a 44px
   * Nav-Action), a pair of actions with the same `group` (one pill), or a visual drawn as it is — a Badge or an Avatar,
   * as Figma puts them straight in the Trailing-Slot: an Orange "3" Badge (Medium, icon-zap-line) and a 48 Avatar
   * (Medium) on D3 15950:9324, a 56 square Avatar (Large) on D4 15950:9696. The places stay
   * Navigation-Mobile/Top/Action-Button-Gap (8) apart in the fixed Navigation-Mobile/Top/Bar-Size (64) row, so a 56
   * Avatar overhangs the 8px padding instead of growing the bar. A visual is not a button: when it opens something (the
   * account), pass an action, or make the node itself a labelled button. `null` / `false` items take no place.
   */
  trailing?: (TopNavigationAction | ReactNode)[];
  /**
   * Figma Expand-Trailing (Header-Trailing): one place, or a list of up to three, beside the large title — actions or
   * visuals, as `trailing` (D3 and D5 15952:9644 put their Badge and Avatar here). When the bar row folds into the
   * large-title row (a root, see `topBar`) they sit first in the trailing slot, so they stay in place and in reach once
   * the title folds; the bar still draws three places in all.
   */
  largeTitleAction?: TopNavigationAction | ReactNode | (TopNavigationAction | ReactNode)[];
  /**
   * Figma Top-bar: the navigator-bar row. By default a root (a large title and no `leading`) hides it while the large title
   * shows, as Figma's root screens do (Top-bar=false): the trailing actions sit at the right of the large-title row, and
   * once the title folds the bar title shows in that same row, so the header keeps its height. `true` keeps the row
   * above the large title (the iOS layout); `false` hides it on any screen with a large title.
   *
   * `false` without a large title (Figma Top-bar=false with Expand-Heading off, ◇ Master-Layout · Example D2 15948:9920:
   * a welcome screen under a brand band) draws no bar row at all: only the status-bar inset, then `controlBar` and
   * `banner` if any; `leading`, `trailing` and `subtitle` are not drawn. A `title` stays the screen's heading
   * (`headingLevel`) for screen readers only, so the screen keeps its one title; leave `title` out when the content
   * draws the screen's h1. With nothing left to hold, the root is a plain `<div>`, not an empty `<header>` landmark.
   */
  topBar?: boolean;
  /**
   * Figma Control-Bar slot (12014:44764): a Search, Segmented, Tabs or a Progress under the heading. The row hugs its
   * control: the bar's side margin and Spacing/Padding/XSmall (8) above and below it (a 24px Progress makes a 40px row),
   * none above and below a Tabs (its row is the bar). Several controls stack Spacing/Gap/XSmall apart.
   */
  controlBar?: ReactNode;
  /**
   * A status that must stay in view while the screen scrolls (offline, syncing, read-only): a Small AlertBanner pinned
   * under the bar and the control bar, edge to edge. It never scrolls away; with `scrollRef` it moves up with the fold,
   * like a pinned control bar. One banner at a time; the screen's content starts below it.
   */
  banner?: ReactNode;
  /**
   * For a Search control bar: while `collapsed`, the bar folds away and this Search action appears at the start of the
   * trailing slot (top-right); it leaves again when the bar expands. Its `onClick` usually scrolls back up and focuses
   * the field. Counts toward the three trailing actions, so keep at most two others. `label` defaults to the locale's
   * “Search”, `icon` to icon-search-medium-line (an icon name or an element). Without `onClick` (with `scrollRef`) it
   * does that itself: it scrolls the content back to the top and focuses the Search once it is back.
   */
  searchAction?: { onClick?: () => void; label?: string; icon?: IconName | ReactElement };
  /**
   * Scroll-linked collapse (the iOS large-title behaviour): the element whose scroll moves the screen's content, or
   * "window". The large title (and a Search Control-Bar with `searchAction`) slide up under the bar with the content,
   * 1:1, never jumping; the bar title fades in once the large title is covered; a scroll that stops half-way settles
   * open or closed; once content runs under the bar, the opaque types (default · alt · compact · compact-alt) get a
   * Border/Neutral/Pale rule under the bar. The header must overlay the scrolled content: `sticky` as the scroller's
   * first child, or positioned over it. A `collapsed` value overrides it.
   */
  scrollRef?: RefObject<HTMLElement | null> | "window";
  /**
   * With `scrollRef`: the type the bar takes once content scrolls under it (iOS's standard appearance), `type` being its
   * look at the top (the scroll-edge appearance). A hero header: type="default-overlay" over the hero photo (its dark
   * gradient keeps the white title readable), and scrolledType="default" for the opaque bar once the page scrolls; the
   * change is a colour fade, also with reduced motion.
   */
  scrolledType?: TopNavigationType;
  /** Collapsed by hand: hides the large title and shows `title` (or the large title) in the navigator bar. Prefer
   *  `scrollRef`, which follows the scroll; with `collapsed` set, the scroll does not change it. */
  collapsed?: boolean;
  /** Stick to the top of the scroll container. */
  sticky?: boolean;
  "aria-label"?: string;
  className?: string;
  /** Ref to the root `<header>`. */
  ref?: Ref<HTMLElement>;
}

const isAction = (value: unknown): value is TopNavigationAction => isTopNavigationAction(value);

/** Figma Trailing-Slot maxChildren (Top-Trailing and Header-Trailing, `.Primitives/Mobile/Top-Navigation/Trailling` 12013:39571). */
const MAX_ACTIONS = TOP_NAVIGATION_MAX_ACTIONS;

/** An item of `trailing` / `largeTitleAction`: an action, or a visual drawn as it is (Badge, Avatar). */
type TrailingItem = TopNavigationAction | ReactNode;
/** One Trailing-Slot place: an action, a run of grouped actions (the dual Nav-Action pill), or a visual. */
type TrailingPlace = TopNavigationPlace<TopNavigationAction, ReactNode>;
/** `null`, `false`, `undefined` and "" items (`cond && <Badge …/>`) take no place. */
const isDrawn = (item: TrailingItem) => isTopNavigationDrawn(item);

/** The trailing slot's places (model: topNavigationTrailingPlaces). */
const trailingItems = (lead: TrailingItem[], trailing: TrailingItem[], pairs: boolean, firstTwo: boolean, slots: number): TrailingPlace[] => topNavigationTrailingPlaces<TopNavigationAction, ReactNode>(lead, trailing, pairs, firstTwo, slots);

/** One list's places (model: topNavigationPlaces). */
const groupedPlaces = (list: TrailingItem[], pairs: boolean, firstTwo: boolean): TrailingPlace[] => topNavigationPlaces<TopNavigationAction, ReactNode>(list, pairs, firstTwo);

/** Figma D3 / D4: a visual in a Trailing-Slot place, as it is (a Badge, an Avatar), centred in the 64px row. */
const TrailingVisual = ({ node }: { node: ReactNode }) => <span className="zen-top-nav__visual">{node}</span>;

/** Figma Nav-Action (Icon-Main Tertiary · Flat · Liquid-Glass): a 44px circle with a 24px icon. */
export function TopNavigationActionButton({ action, variant, className, state, ref, ...rest }: {
  action: TopNavigationAction;
  variant: string;
  className?: string;
  state?: "open" | "closing";
  /** Ref to the action's `<button>`. */
  ref?: Ref<HTMLButtonElement>;
}) {
  // Icon-only: the label shows as a tooltip after 1s hover (Zen rule); below the bar so it never covers the status bar.
  const tip = useIconTooltip(state === "closing" ? false : action.label, { placement: "bottom" });
  // Figma Nav-Action/Liquid-Glass (12015:46174): its Container has Liquid-Glass/Normal's GLASS effect.
  const glass = useLiquidGlass("liquid-glass-normal", variant === "glass" || variant === "glass-dark");
  const buttonRef = useMergedRefs<HTMLButtonElement>(ref, glass);
  const button = (
    <button {...dataAttributes(rest)} ref={buttonRef} type="button" className={["zen-top-nav__action", className].filter(Boolean).join(" ")} data-style={variant} data-state={state} aria-label={action.label} disabled={action.disabled} {...tip.bind({ onClick: action.onClick })}>
      {renderIcon(action.icon)}
      {action.dot ? <NotificationDot className="zen-top-nav__dot" /> : null}
      {tip.tooltip}
    </button>
  );
  // The Menu clones the button as its trigger (its ref and click kept) and opens a sheet on a phone.
  return action.menu?.length ? <Menu trigger={button} items={action.menu} align="end" /> : button;
}

/**
 * Figma Top-Navigation/Mobile (12014:45167, page ❖ Top-Navigations): a 64px navigator bar (Top-Leading 44px action ·
 * centred Sub heading · Top-Trailing) over an optional 64px Expand-Heading (H1–H3 + one action) and a Control-Bar slot.
 * The OS status bar is not part of the component; leave room for it with `env(safe-area-inset-top)`.
 * Outline: the screen always exposes exactly one title heading (`headingLevel`, h1 by default) — the large title
 * (Heading/1) while it shows, otherwise the bar title in its own Body/Extra/Bold style; never both.
 */
/** Keeps the large-title row clear of the bar's trailing places that sit over it on a root (Top-bar=false): an invisible
 *  copy of the trailing slot with one placeholder per action (a pair keeps its pill) and an inert, hidden copy of each
 *  visual (its own size), so the title ellipsizes before it runs under them. */
function ActionsRoom({ items, variant }: { items: TrailingPlace[]; variant: string }) {
  if (!items.length) return null;
  return (
    <span className="zen-top-nav__trailing zen-top-nav__trailing--room" aria-hidden="true" inert>
      {items.map((item, index) => "node" in item
        ? <TrailingVisual key={index} node={item.node} />
        : item.actions.length > 1
          ? <span key={index} className="zen-top-nav__group" data-style={variant}>{item.actions.map((_, half) => <span key={half} className="zen-top-nav__action" data-style="flat-group" />)}</span>
          : <span key={index} className="zen-top-nav__action" data-style={variant} />)}
    </span>
  );
}

/**
 * Follows `scrollRef` for TopNavigation (model: followTopNavigationScroll): the fold offset on the header every scroll
 * event (no re-render per frame) and three thresholds as state — the large title covered, the fold fully under the bar,
 * content running under the bar. `foldNode` is the fold element itself (not a ref), so the effect measures and observes
 * it again whenever it mounts again: a screen without a large title unmounts it, and the next root screen brings a new
 * node.
 */
function useScrollFold(scrollRef: TopNavigationProps["scrollRef"], linked: boolean, rootRef: RefObject<HTMLElement | null>, foldNode: HTMLDivElement | null, expandRef: RefObject<HTMLDivElement | null>, overlayBarRef: RefObject<HTMLDivElement | null> | null) {
  const [state, setState] = useState<TopNavigationScrollState>(topNavigationScrollStart);
  // A passive effect: the scroller usually renders after the header (a sibling below it), so its ref is only attached
  // once the whole commit is done.
  useEffect(() => {
    const root = rootRef.current;
    const scroller = scrollRef === "window" ? null : scrollRef?.current;
    if (!linked || !root || (scrollRef !== "window" && !scroller)) return undefined;
    return followTopNavigationScroll({
      root,
      scroller: scroller ?? null,
      fold: foldNode,
      expand: () => expandRef.current,
      overlayBar: () => overlayBarRef?.current ?? null,
      onChange: (next) => setState((current) => (current.covered === next.covered && current.folded === next.folded && current.scrolled === next.scrolled ? current : next)),
    });
  }, [linked, scrollRef, rootRef, foldNode, expandRef, overlayBarRef]);
  return state;
}

export function TopNavigation({ type: restingType = "default", margin = "comfortable", subtitle, titleLeading, onTitleClick, titleMenu, titleDropdown = false, titleLabel, trailingGroup = false, title, largeTitle, largeTitleCapline, largeTitleSubheading, largeTitleBadges, headingLevel = "h1", leading, trailing = [], largeTitleAction, topBar, controlBar, banner, searchAction, scrollRef, scrolledType, collapsed: collapsedProp, sticky = false, "aria-label": ariaLabel, className, ref, ...rest }: TopNavigationProps) {
  const t = useZenLabels();
  const titleId = useId();
  const rootRef = useRef<HTMLElement>(null);
  const headerRef = useMergedRefs(ref, rootRef);
  // The fold is kept as state (a callback ref), so a fold that unmounts and mounts again (root → child → root) is
  // measured again and the bar keeps folding.
  const [foldNode, setFoldNode] = useState<HTMLDivElement | null>(null);
  const expandRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const controlRef = useRef<HTMLDivElement>(null);
  const identity = Boolean(subtitle || titleLeading);
  const layout = topNavigationLayout({
    collapsed: collapsedProp,
    scrollRef: scrollRef !== undefined,
    topBar,
    title: Boolean(title),
    largeTitle: Boolean(largeTitle),
    identity,
    leading: Boolean(leading),
    controlBar: Boolean(controlBar),
    banner: Boolean(banner),
    searchAction: Boolean(searchAction),
    lines: Boolean(largeTitleCapline || largeTitleSubheading),
    largeTitleBadges: Boolean(largeTitleBadges),
  });
  const { linked, barFolds, noBar, hiddenTitle, lines, tall, foldsSearch } = layout;
  const scroll = useScrollFold(scrollRef, linked, rootRef, foldNode, expandRef, barFolds && linked ? barRef : null);
  const { type, variant, glass, collapsed, showLarge, barOverlay, pairs, progressive, searchFolded } = topNavigationState({ type: restingType, scrolledType, collapsed: collapsedProp, largeTitle: Boolean(largeTitle), layout, scroll });
  // The dual Nav-Action pill of the glass types is Liquid-Glass/Normal glass, as a single action.
  const groupGlass = useLiquidGlass("liquid-glass-normal", glass);
  const titleActions: TrailingItem[] = (largeTitleAction === undefined ? [] : Array.isArray(largeTitleAction) ? largeTitleAction : [largeTitleAction]).filter(isDrawn);
  const lead = barFolds ? titleActions : [];
  // Each action object is passed on as it is (the Studio ties a rendered button to its item by identity).
  const Root = layout.root;
  const largeHeading = (asHeading: boolean) => {
    const heading = asHeading
      ? <Heading className={`zen-top-nav__heading ${typographyStyles[headingStyle]}`} data-level={headingLevel}>{largeTitle}</Heading>
      : <div className={`zen-top-nav__heading ${typographyStyles[headingStyle]}`} data-level={headingLevel} aria-hidden="true">{largeTitle}</div>;
    const Group = asHeading ? "hgroup" : "div";
    const titled = !lines ? heading : (
      <Group className="zen-top-nav__heading-group" data-level={headingLevel} aria-hidden={asHeading ? undefined : true}>
        {largeTitleCapline ? <p className={`zen-top-nav__capline ${typographyStyles["Body/Base/Regular"]}`}>{largeTitleCapline}</p> : null}
        {heading}
        {largeTitleSubheading ? <p className={`zen-top-nav__subheading ${typographyStyles["Body/Base/Regular"]}`}>{largeTitleSubheading}</p> : null}
      </Group>
    );
    // Figma Main-Heading-Text Contents: the heading, then the Badges row Spacing/Gap/XSmall below it.
    if (!largeTitleBadges) return titled;
    return (
      <div className="zen-top-nav__heading-stack" data-level={headingLevel} aria-hidden={asHeading ? undefined : true}>
        {titled}
        <div className="zen-top-nav__badges">{largeTitleBadges}</div>
      </div>
    );
  };
  const renderPlace = (place: TrailingPlace, index: number) => "node" in place
    ? <TrailingVisual key={index} node={place.node} />
    : place.actions.length > 1
      // The dual Nav-Action: one pill in the bar's action style, two halves that each keep their target and name.
      ? <span key={index} ref={groupGlass} className="zen-top-nav__group" data-style={variant} role="group">{place.actions.map((action, half) => <TopNavigationActionButton key={half} action={action} variant="flat-group" />)}</span>
      : <TopNavigationActionButton key={index} action={place.actions[0]} variant={variant} />;
  // Figma Expand-Trailing (Header-Trailing): the same places as the bar's, up to three, a `group` pair as one pill.
  const expandTrailing = titleActions.length ? <div className="zen-top-nav__expand-trailing">{groupedPlaces(titleActions, pairs, false).slice(0, MAX_ACTIONS).map(renderPlace)}</div> : null;
  const barTitle = title ?? (collapsed ? largeTitle : undefined);
  // One title heading at all times: the large title while it shows, else the bar title (the copy under a large title is aria-hidden).
  const barIsTitle = Boolean(barTitle) && !showLarge;
  // Figma Heading-Text Type=Sub Dropdown: the bar title as a button with a chevron-down that opens `titleMenu` (or the
  // app's own picker, through onTitleClick + titleDropdown).
  const { clickable: clickableTitle, dropdown } = topNavigationTitleControl({ onTitleClick: Boolean(onTitleClick), titleMenu: Boolean(titleMenu), titleDropdown });
  const chevron = <Icon name="icon-chevron-down-line" size="base" decorative className="zen-top-nav__chevron" />;
  const withTitleMenu = (trigger: ReactElement) => (titleMenu ? <Menu trigger={trigger} items={titleMenu} /> : trigger);
  const Heading = headingLevel;
  const headingStyle = topNavigationHeadingStyle(headingLevel);
  // Search control bar ⇄ trailing Search action: the bar shows while expanded, the action while collapsed (scroll-linked:
  // once the Search has slid fully under the bar).
  const search = usePresence(searchFolded, 120);
  // Without its own onClick the Search action scrolls back up and focuses the field once it is no longer inert under the bar.
  const openSearch = () => scrollToTopNavigationSearch(scrollRef === "window" ? window : scrollRef?.current, () => controlRef.current);
  const searchButton: TopNavigationAction | null = searchAction ? { icon: searchAction.icon ?? topNavigationSearchIcon, label: searchAction.label ?? t.search, onClick: searchAction.onClick ?? openSearch } : null;
  return (
    <Root {...dataAttributes(rest)} ref={headerRef} className={["zen-top-nav", className].filter(Boolean).join(" ")} data-type={type} data-margin={margin} data-collapsed={collapsed ? "true" : undefined} data-sticky={sticky ? "true" : undefined} data-scroll-linked={linked ? "true" : undefined} data-scrolled={linked && scroll.scrolled ? "true" : undefined} data-scrolled-type={scrolledType && linked ? "true" : undefined} data-bar={barOverlay ? "overlay" : undefined} aria-label={Root === "header" ? ariaLabel : undefined}>
      {progressive ? <ProgressiveBlur className="zen-top-nav__progressive" strong="top" /> : null}
      {hiddenTitle ? <VisuallyHidden as={headingLevel}>{title}</VisuallyHidden> : null}
      {/* data-identity: the Heading-Text Type=Sub title block — centred as the variant draws it, or start-aligned after a
          titleLeading visual (the Social conversation header). */}
      {noBar ? null : <div ref={barRef} className="zen-top-nav__bar" data-identity={identity ? (titleLeading ? "start" : "center") : undefined}>
        <div className="zen-top-nav__leading">
          {isAction(leading) ? <TopNavigationActionButton action={leading} variant={variant} /> : leading}
        </div>
        {identity ? (() => {
          // A heading cannot sit inside a button (its children are presentational), so a clickable identity is wrapped
          // by the heading; a static one makes its title line the heading.
          const IdentityText = clickableTitle ? "span" : "div";
          const IdentityTitle = !clickableTitle && barIsTitle ? Heading : "span";
          const content = (
            <>
              {titleLeading ? <span className="zen-top-nav__identity-leading">{titleLeading}</span> : null}
              <IdentityText className="zen-top-nav__identity-text">
                <IdentityTitle id={titleId} className={`zen-top-nav__identity-title ${typographyStyles["Body/Extra/Bold"]}`}>{barTitle}</IdentityTitle>
                {subtitle ? <span className={`zen-top-nav__identity-subtitle ${typographyStyles["Caption/Regular"]}`}>{subtitle}</span> : null}
              </IdentityText>
              {dropdown ? chevron : null}
            </>
          );
          if (!clickableTitle) return <div className="zen-top-nav__identity">{content}</div>;
          const button = withTitleMenu(<button type="button" className="zen-top-nav__identity" onClick={onTitleClick} aria-label={titleLabel} aria-haspopup={titleMenu ? "menu" : undefined}>{content}</button>);
          // The heading is named by the title alone, not by the button's longer label ("Ava Chen, active now. Open details").
          return barIsTitle ? <Heading className="zen-top-nav__identity-heading" aria-labelledby={titleId}>{button}</Heading> : button;
        })() : (
          // One element that stays mounted, so it can fade in as the large title folds away; it takes the heading role
          // (role=heading + aria-level, as React Navigation does) only while it is the screen's title.
          <div className={`zen-top-nav__title ${typographyStyles["Body/Extra/Bold"]}`} data-visible={barIsTitle ? "true" : "false"} role={barIsTitle ? "heading" : undefined} aria-level={barIsTitle ? Number(headingLevel.slice(1)) : undefined} aria-hidden={barIsTitle ? undefined : true}>
            {clickableTitle
              // A button inside the heading (not around it); out of the tab order while the large title shows instead.
              ? withTitleMenu(<button type="button" className="zen-top-nav__title-button" onClick={onTitleClick} aria-label={titleLabel} tabIndex={barIsTitle ? undefined : -1}>{barTitle}{dropdown ? chevron : null}</button>)
              : barTitle}
          </div>
        )}
        <div className="zen-top-nav__trailing">
          {search.mounted && searchButton ? <TopNavigationActionButton action={searchButton} variant={variant} className="zen-top-nav__search" state={search.phase} /> : null}
          {/* Keyed by position: a label that changes (a count clearing, Like → Unlike) must not remount the button and drop its focus. */}
          {trailingItems(lead, trailing, pairs, trailingGroup, search.mounted && searchButton ? MAX_ACTIONS - 1 : MAX_ACTIONS).map(renderPlace)}
        </div>
      </div>}
      {linked ? (
        <>
          {/* Scroll-linked: the fold stays mounted and slides under the bar; a covered part is inert (no focus on what
              cannot be seen). The large title is the heading only while it shows. */}
          {largeTitle || foldsSearch ? (
            <div ref={setFoldNode} className="zen-top-nav__fold">
              {largeTitle ? (
                <div ref={expandRef} className="zen-top-nav__expand" data-lines={tall ? "true" : undefined} inert={collapsed || undefined}>
                  {largeHeading(showLarge)}
                  {barFolds ? <ActionsRoom items={trailingItems(lead, trailing, pairs, trailingGroup, MAX_ACTIONS)} variant={variant} /> : expandTrailing}
                </div>
              ) : null}
              {foldsSearch ? <div ref={controlRef} className="zen-top-nav__control" inert={scroll.folded || undefined}><SearchShapeContext.Provider value="rounded">{controlBar}</SearchShapeContext.Provider></div> : null}
            </div>
          ) : null}
          {/* A Segmented or Tabs Control-Bar stays pinned under the bar; it moves up with the fold. So does a banner. */}
          {controlBar && !foldsSearch ? <div className="zen-top-nav__control zen-top-nav__control--pinned"><SearchShapeContext.Provider value="rounded">{controlBar}</SearchShapeContext.Provider></div> : null}
          {banner ? <div className="zen-top-nav__banner zen-top-nav__banner--pinned">{banner}</div> : null}
        </>
      ) : (
        <>
          {showLarge ? (
            <div className="zen-top-nav__expand" data-lines={tall ? "true" : undefined}>
              {largeHeading(true)}
              {barFolds ? <ActionsRoom items={trailingItems(lead, trailing, pairs, trailingGroup, MAX_ACTIONS)} variant={variant} /> : expandTrailing}
            </div>
          ) : null}
          {controlBar && !(foldsSearch && collapsed) ? <div className="zen-top-nav__control"><SearchShapeContext.Provider value="rounded">{controlBar}</SearchShapeContext.Provider></div> : null}
          {banner ? <div className="zen-top-nav__banner">{banner}</div> : null}
        </>
      )}
    </Root>
  );
}
