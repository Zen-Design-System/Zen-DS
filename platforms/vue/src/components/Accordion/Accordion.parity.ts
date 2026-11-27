import type { ParitySpec } from "../../../parity";

export default {
  Accordion: {
    base: {
      title: "Where can I see a breakdown of my seats?",
      children: "You can manage your full seats, viewer seats and pending invites from Settings → Members.",
    },
    cases: [
      { expanded: true, $label: "controlled open" },
      { expanded: false, defaultExpanded: true, $label: "controlled closed wins over defaultExpanded" },
      { defaultExpanded: true, theme: "box", size: "xl" },
      { headingLevel: 2 },
      { headingLevel: 4, size: "sm", theme: "box" },
      { headingLevel: 6, contentWidth: "full", expanded: true },
      { title: { $: "strong", children: "Billing" }, children: [{ $: "p", children: "Seats are billed at the start of each cycle." }, { $: "p", children: "Seats added mid-cycle are prorated." }] },
      { size: "large", theme: "box", contentWidth: "full", defaultExpanded: true },
      { class: "faq", "data-testid": "seats", id: "dropped", "aria-label": "dropped", $label: "only class and data-* reach the root" },
    ],
  },
} satisfies ParitySpec;
