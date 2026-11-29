import type { ParitySpec } from "../../../parity";

const noop = () => {};
// The playground's trigger: an icon-only Duplicate button (its own icon tooltip stays off inside a Tooltip).
const duplicate = { $: "IconButton", "aria-label": "Duplicate", icon: "icon-copy-solid", size: "md" };

export default {
  Tooltip: {
    base: { content: "Duplicate layer", children: duplicate },
    cases: [
      // Open on the server: the surface renders inline in the anchor, and the trigger is described by it.
      { open: true, color: "accent", size: "small", placement: "bottom", $label: "open, accent, small, below" },
      { open: true, placement: "right", color: "white-overlay" },
      { open: true, placement: "left", color: "black-overlay", size: "sm" },
      { open: true, closable: true, $label: "open and closable: a note with the close X" },
      { defaultOpen: true, closable: true, placement: "bottom", $label: "shown from the start (a phone hint)" },
      { open: false, defaultOpen: true, $label: "controlled closed wins over the default" },
      { open: true, disabled: true, $label: "disabled: never shown" },
      { defaultOpen: true, disabled: true },
      { open: true, delay: 0 },
      { open: true, content: { $: "strong", children: "Archive (E)" }, $label: "content as a node" },
      { open: true, children: { $: "Button", "aria-describedby": "shortcut", children: "Archive" }, $label: "the trigger's own aria-describedby comes first" },
      { children: { $: "Button", "aria-describedby": "shortcut", children: "Archive" }, $label: "closed: the trigger keeps its own description" },
      { open: true, children: { $: "button", type: "button", children: "Help" }, $label: "a native button trigger" },
      { open: true, children: { $: "a", href: "#docs", children: "Docs" } },
      { open: true, closable: true, color: "accent", size: "sm", content: "New: scan receipts" },
      // Only data-* reach the anchor; className goes on it.
      { class: "tip", "data-testid": "tip", open: true },
    ],
  },
  TooltipSurface: {
    base: { children: "Duplicate layer" },
    cases: [
      { onClose: noop, $label: "closable: the X named Close" },
      { onClose: noop, closeLabel: "Hide the tip", color: "accent", size: "small" },
      { color: "white-overlay", size: "sm", children: { $: "strong", children: "Archive (E)" } },
      { children: [{ $: "span", children: "Saved" }, " just now"] },
      // Its own data-* win over the caller's; every other attribute reaches the span.
      { class: "tip", id: "tip", role: "tooltip", "data-testid": "surface", "data-color": "ignored", "aria-live": "polite" },
    ],
  },
} satisfies ParitySpec;
