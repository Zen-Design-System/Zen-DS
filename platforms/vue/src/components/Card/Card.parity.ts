import type { ParitySpec } from "../../../parity";

const press = () => undefined;
const content = { $: "p", children: "Monthly revenue grew 9% vs. August." };
const trend = { $: "MetricTrend", trend: "positive", subLabel: "vs. August", children: "9%" };

export default {
  Card: {
    base: { children: content },
    cases: [
      { subAction: { label: "More actions" }, $label: "a Sub-Action from its config (default ⋮)" },
      { subAction: { label: "Card settings", icon: "icon-settings-03-line" }, spacing: "sm" },
      { subAction: { $: "IconButton", icon: "icon-dots-vertical-line", "aria-label": "Open menu", size: "sm" }, $label: "a Sub-Action node" },
      { onClick: press, $label: "a clickable card" },
      { onClick: press, selected: true, "aria-label": "Starter plan", $label: "a clickable card, selected" },
      { onClick: press, role: "link", $label: "a clickable card is a button whatever its role" },
      { role: "group", "aria-label": "Plan", $label: "role and aria-label on a static card" },
      { theme: "solid", color: "accent" },
      { theme: "solid", color: "violet", $label: "Solid violet falls back to Neutral" },
      { theme: "solid", color: "yellow", selected: true },
      { theme: "pale", color: "accent", $label: "Pale accent falls back to Neutral" },
      { theme: "pale", color: "cyan" },
      { theme: "subtle", color: "green" },
      { theme: "semi-pale", color: "orange" },
      { theme: "shadow", color: "brand", $label: "Shadow ignores color" },
      { theme: "border", surface: "alt" },
      { width: "fill", minWidth: 200, maxWidth: 480, alignSelf: "center" },
      { width: 320, style: { marginTop: "4px" } },
      { span: 6, rowSpan: 2, $label: "span outside a Grid" },
      { children: { $: "Grid", columns: 12, children: [{ $: "Card", span: 4, children: "A third" }, { $: "Card", span: "full", rowSpan: 2, children: "The row" }] }, $label: "cards spanning their Grid" },
      { as: "article", id: "plan", class: "plan-card", "data-testid": "card", "data-tone": "mine" },
      { as: "li", spacing: "xsmall" },
      { theme: "solid", color: "neutral", children: trend, $label: "Solid Neutral: its MetricTrend reads Inverse" },
      { theme: "solid", color: "yellow", children: trend, $label: "Solid Yellow: On-Bright" },
      { theme: "solid", color: "brand", children: trend, $label: "Solid Brand: On-Color" },
      { theme: "solid", color: "accent", selected: true, children: trend, $label: "a selected Solid card asks nothing" },
      { theme: "solid", color: "neutral", children: { $: "Card", children: trend }, $label: "a Shadow card inside a Solid one resets it" },
    ],
  },
} satisfies ParitySpec;
