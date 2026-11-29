import type { ParitySpec } from "../../../parity";

const items = [
  { term: "Subtotal", description: "$311.90" },
  { term: "Shipping", description: "$10.00" },
  { term: "Total", description: "$321.90", emphasis: true },
];
const edit = { $: "Button", level: "tertiary", size: "sm", children: "Edit" };

export default {
  DescriptionList: {
    base: { items },
    cases: [
      { stackBelow: 0, layout: "stacked", divider: true },
      { items: [{ id: "order", term: "Order number", description: "#1042" }, { term: "Placed", description: "2 Oct 2026" }, { term: "Placed", description: "3 Oct 2026" }], $label: "ids and repeated terms" },
      { items: undefined, children: [{ $: "DescriptionItem", term: "Card", description: "Visa •• 4242", action: edit }, { $: "DescriptionItem", term: "Total", description: "$321.90", emphasis: true }], $label: "DescriptionItem children" },
      { children: { $: "DescriptionItem", term: "Paid", description: "Yes" }, $label: "items, then children" },
      { items: [], $label: "no rows" },
      { class: "summary", id: "order-summary", "data-testid": "summary", "aria-label": "Order summary", $label: "attributes reach the dl" },
    ],
  },
  DescriptionItem: {
    slots: ["action"],
    base: { term: "Order number", description: "#1042" },
    cases: [
      { action: edit },
      { action: { $: "IconButton", icon: "icon-copy-solid", "aria-label": "Copy the order number", size: "sm" }, emphasis: true },
      { term: { $: "strong", children: "Paid" }, description: { $: "span", children: "$321.90" } },
      { class: "row", "data-testid": "row", id: "dropped", $label: "only class and data-* reach the row" },
    ],
  },
} satisfies ParitySpec;
