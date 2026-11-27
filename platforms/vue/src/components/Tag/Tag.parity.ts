import type { ParitySpec } from "../../../parity";

const noop = () => {};
const photo = "https://example.com/ava.jpg";

export default {
  Tag: {
    base: { children: "design-system" },
    cases: [
      { leading: { $: "Icon", name: "icon-check-line", decorative: true } },
      { leading: "icon-plus-circle-line" },
      { photoSrc: photo, children: "Ava Chen" },
      { photoSrc: photo, leading: "icon-plus-circle-line", $label: "photo wins over leading" },
      { remove: true },
      { remove: true, removeLabel: "Remove filter" },
      { remove: true, children: { $: "strong", children: "Bold" }, $label: "remove: a node label says Remove" },
      { remove: true, disabled: true },
      { error: true, state: "hover", $label: "error wins over state" },
      { disabled: true, error: true, $label: "disabled wins over error" },
      { onClick: noop, $label: "onClick: a button" },
      { onClick: noop, "aria-pressed": true, $label: "onClick + aria-pressed: selected" },
      { onClick: noop, disabled: true, $label: "onClick + disabled: not interactive" },
      { onClick: noop, role: "listitem", tabIndex: -1, $label: "onClick: role and tabIndex are the button's" },
      { role: "listitem", tabIndex: -1, $label: "role and tabIndex pass through" },
      { class: "chip", style: { maxWidth: "120px" }, "data-testid": "tag", id: "tag-1", title: "A tag" },
    ],
  },
} satisfies ParitySpec;
