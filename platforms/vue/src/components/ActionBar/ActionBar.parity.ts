import type { ParitySpec } from "../../../parity";

const press = () => undefined;
const share = { $: "Button", level: "tertiary", size: "lg", children: "Share" };

export default {
  ActionBar: {
    base: { position: "static", primaryAction: { label: "Add to cart", onClick: press }, secondaryAction: { label: "Save for later", onClick: press } },
    cases: [
      { direction: "horizontal", $label: "horizontal: Tertiary then Primary, Medium" },
      { summary: "2 prints · $96.00", secondaryAction: undefined },
      { summary: { $: "span", class: "note", children: "2 prints · $96.00" }, direction: "horizontal" },
      { primaryAction: { label: "Delete project", level: "danger", disabled: true, startIcon: "icon-trash-solid", type: "submit", form: "edit-project" }, $label: "a full primary action" },
      { secondaryAction: { label: "Back", level: "secondary", startIcon: "icon-chevron-left-line-medium" } },
      { children: share, $label: "custom actions after the built-in ones" },
      { children: share, direction: "horizontal", $label: "custom actions first when horizontal" },
      { primaryAction: undefined, secondaryAction: undefined, children: [share, { $: "Button", level: "primary", size: "lg", children: "Buy now" }], $label: "custom actions only" },
      { position: "fixed", $label: "fixed: the spacer before the bar" },
      { surface: "glass", position: "sticky" },
      { "aria-label": "Checkout", id: "checkout-bar", class: "wide", style: { marginTop: "8px" }, "data-testid": "bar" },
      { "aria-labelledby": "summary-title", role: "toolbar", $label: "a named bar with its own role" },
    ],
  },
} satisfies ParitySpec;
