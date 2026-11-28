import type { ParitySpec } from "../../../parity";

const noop = () => {};

/*
 * A Standard panel renders in place, on the server too. A Modal one renders nothing on the server (React waits for
 * `document` and the overlay host; Vue for its mount): its open panel is compared in the browser
 * (tests/vue-behaviour/scenarios/dialog.tsx).
 */
export default {
  SidePanel: {
    slots: ["headerContent", "top"],
    // The playground: a Standard panel with a caption, contents and two actions.
    base: {
      title: "Filters",
      description: "Narrow the list down.",
      children: { $: "p", children: "Panel contents" },
      primaryAction: { label: "Apply" },
      secondaryAction: { label: "Reset" },
    },
    cases: [
      { open: false },
      { $label: "closable (a handler is given)", onOpenChange: noop },
      { $label: "closable through onClose", onClose: noop },
      { $label: "back button", onBack: noop, backLabel: "All filters", closeLabel: "Hide" },
      { headingLevel: 3, size: "small", description: undefined, primaryAction: undefined, secondaryAction: undefined },
      { headingLevel: 1, top: { $: "p", children: "Cover" }, headerContent: { $: "p", children: "Status" } },
      { $label: "no contents", children: undefined, primaryAction: { label: "Apply", type: "submit", form: "filters" }, secondaryAction: undefined },
      { type: "modal", onOpenChange: noop },
      { class: "filters", "data-testid": "filters", id: "dropped", "data-type": "ignored" },
    ],
  },
} satisfies ParitySpec;
