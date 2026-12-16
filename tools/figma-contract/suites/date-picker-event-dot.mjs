// Figma .Primitives/Date-Picker/Item/Event-Dot 17766:2491 (docs/figma-contracts/datepicker-sidebar.json, option C
// 2026-12-16): one event dot in its calendar's colour, 4px on Corner-Radius/Rounded. Color = the Calendar event hues:
// Brand is Color/Content/Accent/Light, the others Color/Background/Support/<Hue>/Solid. Code: `<DatePickerItem
// event={["blue"]}>` draws `.zen-date-picker__events > i[data-color="blue"]`.
export default {
  contract: "docs/figma-contracts/datepicker-sidebar.json",
  setId: "17766:2491",
  kind: "dpItem",
  root: ".zen-date-picker__day .zen-date-picker__events > i",
  cases: (vp) => ({ day: "1", event: [vp.Color.toLowerCase()] }),
  map: [{ figma: "", dom: ":root", check: ["size", "fill", "radius"] }],
};
