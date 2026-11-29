import type { ParitySpec } from "../../../parity";

// The playground (ChipGroup.stories, the guideline visual): Repeat, Weekly picked.
const options = [{ value: "daily", label: "Daily" }, { value: "weekly", label: "Weekly" }, { value: "monthly", label: "Monthly" }];
const orderTypes = [
  { value: "pickup", label: "Pick up", leading: "icon-list-line" },
  { value: "delivery", label: "Delivery", leading: "icon-table-line" },
  { value: "dine-in", label: "Dine in", disabled: true },
];

export default {
  ChipGroup: {
    base: { "aria-label": "Repeat", size: "sm", defaultValue: "weekly", options },
    cases: [
      { value: "monthly", $label: "controlled" },
      { value: null, $label: "controlled, nothing picked: the first chip is the Tab stop" },
      { defaultValue: null, $label: "uncontrolled, nothing picked" },
      { defaultValue: undefined, $label: "no default" },
      { value: "yearly", $label: "a value no option has" },
      { options: orderTypes, value: "pickup", level: "secondary", size: "md", $label: "icons and a disabled option" },
      { options: orderTypes, value: "dine-in", $label: "the picked option is disabled: the first enabled one is the Tab stop" },
      { options: [{ value: "a", label: "A", disabled: true }, { value: "b", label: "B", disabled: true }], $label: "every option disabled: no Tab stop" },
      { options: [], $label: "no options" },
      { disabled: true, value: "daily", $label: "disabled group" },
      { options: [{ value: "one", label: 1 }, { value: "two", label: 2 }], $label: "number labels" },
      { "aria-label": undefined, "aria-labelledby": "repeat-heading", $label: "named by aria-labelledby" },
      { class: "period", "data-testid": "repeat", id: "repeat", style: { gap: "4px" }, $label: "attributes go to the root" },
    ],
  },
} satisfies ParitySpec;
