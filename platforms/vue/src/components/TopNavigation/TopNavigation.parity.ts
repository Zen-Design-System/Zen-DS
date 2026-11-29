import type { ParitySpec } from "../../../parity";

const press = () => undefined;
const bell = { icon: "icon-calendar-line", label: "Calendar", dot: true, onClick: press };
const more = { icon: "icon-dots-horizontal-line", label: "More", onClick: press };
const back = { icon: "icon-chevron-left-line-medium", label: "Back", onClick: press };
const create = { icon: "icon-plus-line", label: "New project", onClick: press };
const call = { icon: "icon-phone-line", label: "Call", group: "call", onClick: press };
const video = { icon: "icon-video-recorder-line", label: "Video call", group: "call", onClick: press };
const moreMenu = { icon: "icon-dots-horizontal-line", label: "More", menu: [{ id: "rename", label: "Rename" }, { type: "separator" }, { id: "delete", label: "Delete" }] };
const avatar = { $: "Avatar", theme: "blue", alt: "", children: "MA" };
const badge = { $: "Badge", theme: "orange", size: "md", children: "3" };
const search = { $: "div", role: "search", class: "field", children: "Search projects" };
const noLarge = { largeTitle: undefined, largeTitleAction: undefined };
const mailboxes = [{ id: "inbox", label: "Inbox", icon: "icon-message-chat-circle-line" }, { id: "archive", label: "Archive", icon: "icon-file-doc-line" }];

// A trailing list that mixes actions and visuals is a prop (actions) next to a slot (visuals) in Vue, so the fixture
// covers each kind on its own: the harness turns a list of nodes into the slot.
export default {
  TopNavigation: {
    slots: ["titleLeading", "largeTitleBadges", "controlBar", "banner"],
    // Its type names IconName (the Search action's icon), so the matrix would pass an icon name as the whole object.
    skip: ["searchAction"],
    base: { title: "Projects", largeTitle: "Projects", trailing: [bell], largeTitleAction: create },
    cases: [
      { leading: back, $label: "a pushed screen: Back, the bar row above the large title" },
      { leading: back, topBar: false, $label: "Back with topBar false: the bar folds into the large-title row" },
      { collapsed: false, $label: "expanded by hand" },
      { scrollRef: "window", $label: "scroll-linked root" },
      { scrollRef: "window", leading: back, $label: "scroll-linked pushed screen" },
      { scrollRef: "window", type: "default-overlay", scrolledType: "default", $label: "scroll-linked hero" },
      { scrollRef: "window", controlBar: search, searchAction: { label: "Search projects", onClick: press }, $label: "scroll-linked Search control bar" },
      { scrollRef: "window", controlBar: { $: "div", role: "tablist", children: "Tabs" }, banner: { $: "AlertBanner", size: "sm", theme: "negative", children: "You're offline." }, $label: "scroll-linked pinned control bar and banner" },
      { collapsed: true, controlBar: search, searchAction: { onClick: press }, $label: "folded Search: the Search action takes a place" },
      { collapsed: true, controlBar: search, searchAction: { label: "Find", icon: "icon-star-01-solid" }, trailing: [bell, more, more], $label: "folded Search with three trailing actions" },
      { controlBar: search, searchAction: { label: "Search projects" }, $label: "Search control bar, expanded" },
      { controlBar: { $: "div", role: "tablist", children: "Tabs" } },
      { banner: { $: "AlertBanner", size: "sm", theme: "negative", children: "You're offline." } },
      { trailing: [bell, more] },
      { trailing: [call, video, more], $label: "a grouped pair and a single action" },
      { trailing: [call, video], type: "liquid-glass", $label: "grouped pair on glass" },
      { trailing: [call, video], type: "compact", $label: "compact actions never pair" },
      { trailing: [bell, more, create, back], $label: "four actions: three places" },
      { trailing: [{ ...bell, disabled: true, dot: false }], $label: "a disabled action" },
      { trailing: [badge, avatar], $label: "visuals in the trailing slot" },
      { trailing: [badge, avatar], scrollRef: "window", $label: "visuals, scroll-linked (the room keeps their copies)" },
      { largeTitleAction: [create, more], $label: "two large-title actions" },
      { largeTitleAction: [call, video], leading: back, $label: "a grouped pair beside the large title" },
      { largeTitleAction: badge, leading: back, $label: "a visual beside the large title" },
      { largeTitleAction: [badge, avatar], $label: "visuals on a root fold into the bar's trailing slot" },
      { leading: avatar, $label: "a visual in the leading slot" },
      { ...noLarge, subtitle: "Personal account", title: "Hi, Maya", leading: avatar, $label: "Sub title with a subtitle" },
      { ...noLarge, title: "Ava Chen", subtitle: "Active now", titleLeading: avatar, leading: back, $label: "conversation identity" },
      { ...noLarge, title: "Ava Chen", subtitle: "Active now", titleLeading: avatar, leading: back, onTitleClick: press, titleLabel: "Ava Chen, active now. Open details", $label: "clickable identity" },
      { ...noLarge, title: "Order #10428", subtitle: "Placed Sep 30", onTitleClick: press, titleDropdown: true, $label: "clickable identity with the chevron" },
      { ...noLarge, onTitleClick: press, titleDropdown: true, titleLabel: "Switch mailbox", $label: "title button with the chevron" },
      { ...noLarge, titleMenu: mailboxes, $label: "titleMenu: the title opens a Menu (closed on the server)" },
      { ...noLarge, titleMenu: mailboxes, onTitleClick: press, titleLabel: "Switch mailbox", $label: "titleMenu with its own click and name" },
      { titleMenu: mailboxes, $label: "titleMenu under a large title" },
      { trailing: [bell, moreMenu], $label: "an action that opens a Menu (closed on the server)" },
      { leading: back, trailing: [moreMenu], type: "default-overlay", $label: "a menu action on the overlay bar" },
      { ...noLarge, title: "Inbox", subtitle: "12 unread", titleMenu: mailboxes, $label: "titleMenu on an identity with a subtitle" },
      { onTitleClick: press, $label: "title button under a large title (out of the tab order)" },
      { onTitleClick: press, collapsed: true, $label: "title button, collapsed" },
      { largeTitleCapline: "Welcome home", largeTitleSubheading: "6 devices · 4 on" },
      { largeTitleCapline: "Welcome home", headingLevel: "h3" },
      { largeTitleBadges: [badge, { $: "Badge", theme: "green", size: "md", children: "Pro" }] },
      { largeTitleCapline: "GOOD MORNING", largeTitleBadges: badge, scrollRef: "window", $label: "capline and badges, scroll-linked" },
      { ...noLarge, topBar: false, title: "Welcome", trailing: [], $label: "no bar row: the title for screen readers" },
      { ...noLarge, topBar: false, title: undefined, trailing: [], $label: "no bar row and no title: a plain div" },
      { ...noLarge, topBar: false, title: undefined, controlBar: search, $label: "no bar row, a control bar" },
      { headingLevel: "h2", collapsed: true },
      { title: undefined, collapsed: true, $label: "collapsed without a bar title: the large title moves up" },
      { title: { $: "strong", children: "Projects" }, largeTitle: { $: "em", children: "Projects" }, $label: "titles as nodes" },
      { ...noLarge, title: "Projects", subtitle: { $: "em", children: "12 open" }, $label: "subtitle as a node" },
      { "aria-label": "Projects", class: "screen-header", "data-testid": "nav", id: "dropped" },
    ],
  },
  TopNavigationActionButton: {
    base: { action: bell, variant: "default" },
    cases: [
      { variant: "glass" },
      { variant: "flat" },
      { action: { ...more, disabled: true } },
      { action: back, variant: "glass-dark", class: "zen-top-nav__search", "data-testid": "back", id: "dropped" },
    ],
  },
} satisfies ParitySpec;
