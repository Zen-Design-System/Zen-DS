// Figma .Primitives/Timeline/Gantt-Bar 16130:77 (docs/figma-contracts/timeline.json, read 2026-11-29): Kind Task (7 colours) ·
// Summary · Milestone. Task: the 28px bar (Support/<Hue>/Subtle, XSmall radius, padding 2XSmall/XSmall) with its 2px leading
// Support/<Hue>/Solid rule (a left border in code: it takes layout space, as Figma's) and the Caption/Bold title. Summary: the 8px Neutral/Solid bar.
// Milestone: the 16px diamond box, the rotated Accent square and the title beside it.
import { at, textOf } from "./_chart-shared.mjs";

const task = (vp) => vp.Kind === "Task";
export default {
  contract: "docs/figma-contracts/timeline.json",
  setId: "16130:77",
  kind: "timelineBar",
  root: ".zen-timeline-bar",
  cases: (vp, variant) => ({ kind: vp.Kind.toLowerCase(), color: vp.Color.toLowerCase(), title: textOf(at(variant.spec, "Title")), width: vp.Kind === "Milestone" ? undefined : variant.spec.w }),
  map: [
    { figma: "", dom: ":root", check: ["h"] },
    { figma: "", dom: ":root", check: ["w", "fill", "radius"], when: task },
    { figma: "", dom: ":root", check: ["stroke"], strokeSide: "left", when: task },
    { figma: "Title", dom: ".zen-timeline-bar__title", check: ["text", "x", "y"], when: (vp) => vp.Kind !== "Summary" },
    { figma: "Bar", dom: ".zen-timeline-bar__summary", check: ["size", "x", "y", "fill", "radius"], when: (vp) => vp.Kind === "Summary" },
    { figma: "Diamond", dom: ".zen-timeline-bar__diamond", check: ["size", "x", "y"], when: (vp) => vp.Kind === "Milestone" },
    { figma: "Diamond > Shape", dom: ".zen-timeline-bar__diamond > i", check: ["fill"], when: (vp) => vp.Kind === "Milestone" },
  ],
};
