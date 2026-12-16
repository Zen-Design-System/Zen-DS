// Figma .Primitives/Date-Picker/Item 455:33517 (docs/figma-contracts/datepicker-sidebar.json): Size Medium 32 · Small 24 ×
// 16 States. The root paints the In-Range strip (square, or rounded on a range end's outer side), its Container the day
// (Date-Picker-Item tokens, Corner-Radius/Action/Small · XSmall, the Today ring), the Label Body/Small/Medium. Each
// variant renders twice: as drawn, and with its Event boolean on (the 4px Event dot, 4px under the day, outside its
// Container: option C, 2026-12-16).
// The "-Hover" states have no `state` value (pointer :hover only, which the checker cannot apply): they render at rest
// and compare what hover leaves alone (geometry, strip, ring, selected label); their hover fills are not checked.
import { child, itemState, stripStates, textOf } from "./_date-picker-shared.mjs";

const atRest = (vp) => itemState(vp.State).atRest;
export default {
  contract: "docs/figma-contracts/datepicker-sidebar.json",
  setId: "455:33517",
  kind: "dpItem",
  root: ".zen-date-picker__day",
  cases: (vp, { spec }) => {
    const label = textOf(child(child(spec, "Container"), "Label"));
    const props = { day: label ?? "", state: itemState(vp.State).state, size: vp.Size.toLowerCase() };
    return vp.State === "Blank" ? props : [props, { ...props, event: true }];
  },
  map: [
    { figma: "", dom: ":root", check: ["size", "fill"] },
    // Range-Selected-End's corners are mixed with no binding (0 · 1000 · 1000 · 0): compared corner by corner.
    { figma: "", dom: ":root", check: ["radius"], when: (vp) => stripStates.includes(vp.State) },
    { figma: "Container", dom: ".zen-date-picker__day > span", check: ["size", "x", "y", "radius", "stroke"], strokeVia: "shadow" },
    { figma: "Container", dom: ".zen-date-picker__day > span", check: ["fill"], when: (vp) => !atRest(vp) },
    // Weekend-Hover darkens the label to Strongest on hover only.
    { figma: "Container > Label", dom: ".zen-date-picker__day > span", check: ["text"], when: (vp) => vp.State !== "Blank" && vp.State !== "Weekend-Hover" },
    { figma: "Event", dom: ".zen-date-picker__day .zen-date-picker__events > i", check: [], when: (vp, props) => vp.State !== "Blank" && !props.event },
    { figma: "Event", dom: ".zen-date-picker__day .zen-date-picker__events > i", check: ["size", "x", "y"], forceVisible: true, when: (vp, props) => Boolean(props.event) },
    { figma: "Event > Dot", dom: ".zen-date-picker__day .zen-date-picker__events > i", check: ["fill", "radius"], when: (vp, props) => Boolean(props.event) },
  ],
};
