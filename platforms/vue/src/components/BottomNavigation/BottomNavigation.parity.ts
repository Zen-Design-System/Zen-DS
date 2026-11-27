import type { ParitySpec } from "../../../parity";

const press = () => undefined;
const items = [
  { id: "home", label: "Home", icon: "icon-home-03-line", selectedIcon: "icon-home-02-solid" },
  { id: "search", label: "Search", icon: "icon-search-medium-line" },
  { id: "inbox", label: "Inbox", icon: "icon-message-chat-circle-line", dot: true },
  { id: "profile", label: "Profile", icon: "icon-user-circle-line" },
];
const action = { icon: "icon-plus-line", label: "New post", onClick: press };

export default {
  BottomNavigation: {
    base: { items, value: "home", onValueChange: press },
    cases: [
      { value: "inbox" },
      { value: "nowhere", $label: "nothing selected" },
      { action, $label: "the Default bar's action item" },
      { action: { ...action, theme: "accent" }, theme: "accent" },
      { type: "floating", action, $label: "Floating with its action button" },
      { type: "floating-glass", action, $label: "Floating-Glass: the Glass action" },
      { type: "floating-glass", action: { ...action, theme: "primary" } },
      { type: "floating", selection: "solid", theme: "accent", showLabels: true },
      { type: "floating", showLabels: true, value: "search" },
      { type: "floating", backdrop: "none" },
      { type: "default", backdrop: "none", $label: "backdrop none on the Default bar" },
      { showLabels: true, value: "profile" },
      {
        items: undefined,
        value: "b",
        children: [
          { $: "BottomNavigationItem", id: "a", label: "Home", icon: "icon-home-03-line" },
          { $: "BottomNavigationItem", id: "b", label: "Inbox", icon: "icon-message-chat-circle-line", dot: true },
          { $: "BottomNavigationItem", id: "c", label: "Profile", icon: "icon-user-circle-line" },
        ],
        $label: "BottomNavigationItem children",
      },
      { "aria-label": "Sections", class: "app-tabs", "data-testid": "tabs", id: "dropped" },
    ],
  },
  BottomNavigationItem: {
    base: { id: "home", label: "Home", icon: "icon-home-03-line" },
    cases: [{ selectedIcon: "icon-home-02-solid", dot: true }],
  },
} satisfies ParitySpec;
