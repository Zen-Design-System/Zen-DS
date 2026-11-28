import type { ParitySpec } from "../../../parity";

const noop = () => {};
const undo = { label: "Undo", onClick: noop };
const queue = [
  { id: 1, title: "Changes saved", children: "Your draft was saved a moment ago." },
  { id: "link", type: "subtle", title: "Link copied", action: undo },
  { id: 3, type: "negative", title: "Upload failed", children: "The file is larger than 25 MB.", closeLabel: "Hide", duration: null },
];

export default {
  Toast: {
    // The playground: Neutral, title and caption.
    base: { title: "Changes saved", children: "Your draft was saved a moment ago." },
    cases: [
      { action: undo, $label: "an action" },
      { onClose: noop, $label: "the close control named Dismiss" },
      { action: undo, onClose: noop, type: "subtle" },
      { action: { label: "View", keepOpen: true }, onClose: noop, type: "positive" },
      { onClose: noop, closeLabel: "Hide the message", type: "warning" },
      { icon: false, type: "info" },
      { icon: "icon-star-01-solid", type: "negative" },
      { icon: { $: "Icon", name: "icon-check-line", size: "sm" }, $label: "an icon node" },
      { icon: true, type: "subtle" },
      { title: { $: "strong", children: "Saved" }, children: { $: "em", children: "Just now" } },
      { children: undefined, $label: "title only" },
      { title: undefined, $label: "caption only" },
      { title: "", children: "", $label: "empty title and caption" },
      // Only data-* reach the root, as in React; its own data-type and role win.
      { class: "toast", "data-testid": "toast", "data-type": "ignored", id: "dropped", role: "log" },
    ],
  },
  ToastStack: {
    // Fixed stacks portal into a layer made on mount: on the server only an inline stack renders.
    base: { toasts: queue, onDismiss: noop },
    cases: [
      { inline: true, $label: "inline: the rows" },
      { inline: true, closeLabel: "Close the message", $label: "the stack's close label, a toast's own wins" },
      { inline: true, toasts: [], $label: "inline and empty" },
      { inline: true, max: 1, duration: 3000, placement: "top-right" },
      { inline: true, toasts: [{ id: "a", type: "positive", title: "Project published", icon: false }, { id: "b", type: "warning", children: "Storage almost full", icon: "icon-star-01-solid" }], $label: "toasts without caption or title, own icons" },
      { inline: true, class: "demo-stack", "data-testid": "stack", id: "dropped", "data-placement": "ignored" },
      { placement: "top-center", $label: "fixed: nothing on the server" },
    ],
  },
  ToastProvider: {
    base: { children: { $: "p", children: "Workspace" } },
    cases: [
      { placement: "top-right", duration: 3000, max: 2, $label: "renders only its content until the first toast" },
      { children: [{ $: "p", children: "One" }, { $: "Button", children: "Save" }] },
    ],
  },
} satisfies ParitySpec;
