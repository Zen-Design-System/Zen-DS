// Figma .Primitives/Timeline/Gantt-Label 16130:90 (docs/figma-contracts/timeline.json, read 2026-11-29): Level Group · Task, the
// 44px row of the Gantt's task column with its 1px Pale bottom rule. Group: the 20px chevron and the Body/Small/Bold name;
// Task: indented 2XLarge, the Body/Small/Regular name and the assignee's Avatar XSmall at the end.
import { at, textOf } from "./_chart-shared.mjs";

const group = (vp) => vp.Level === "Group";
export default {
  contract: "docs/figma-contracts/timeline.json",
  setId: "16130:90",
  kind: "timelineLabel",
  root: ".zen-timeline-label",
  cases: (vp, variant) => ({ level: vp.Level.toLowerCase(), name: textOf(at(variant.spec, "Name")), assignee: group(vp) ? undefined : { alt: "Bao Tran" }, width: variant.spec.w }),
  map: [
    { figma: "", dom: ":root", check: ["size"] },
    { figma: "", dom: ":root", check: ["stroke"], strokeSide: "bottom" },
    { figma: "Chevron", dom: ".zen-timeline-label__chevron", check: ["size", "x", "y"], when: group },
    { figma: "Name", dom: ".zen-timeline-label__name", check: ["text", "x", "y"] },
    { figma: "Assignee", dom: ".zen-timeline-label > :last-child", check: ["size", "right", "y"], when: (vp) => !group(vp) },
  ],
};
