// Figma Timeline/Item 16131:1090 (docs/figma-contracts/timeline.json, read 2026-11-29): Size Medium · Small. The 24px rail
// (Medium: an Icon Accent marker; Small: a Neutral dot) with its 2px Border/Neutral/Subtle connector, the body (padding
// 3XSmall top, Large / Small bottom; gap 2XSmall): the header (title FILL, actor Body/Small/Bold + Body/Small/Regular,
// Strongest; Time Caption/Regular Light), the Description (Body/Small/Regular Light) and, in a second case, the Attachment slot's
// Comment (Surface/Alt, Base radius, Small padding; hidden in both variants, so forceVisible).
import { at, textOf } from "./_chart-shared.mjs";

const attached = (vp, props) => Boolean(props.attachment);
const plain = (vp, props) => !attached(vp, props);
export default {
  contract: "docs/figma-contracts/timeline.json",
  setId: "16131:1090",
  kind: "timelineItem",
  root: ".zen-timeline-item",
  cases: (vp, variant) => {
    const props = { size: vp.Size.toLowerCase(), actor: "Maya Chen", title: "approved your leave request", time: textOf(at(variant.spec, "Body > Header > Time")), description: textOf(at(variant.spec, "Body > Description")), width: variant.spec.w };
    return [props, { ...props, attachment: textOf(at(variant.spec, "Body > Attachment-Slot > Comment > Text")) }];
  },
  map: [
    { figma: "", dom: ":root", check: ["w"] },
    { figma: "", dom: ":root", check: ["h"], when: plain },
    { figma: "Rail", dom: ".zen-timeline-item__rail", check: ["w", "x", "y"] },
    { figma: "Rail > Marker", dom: ".zen-timeline-item__rail > .zen-timeline-marker", check: ["size", "x", "y"] },
    { figma: "Rail > Connector", dom: ".zen-timeline-item__connector", check: ["w", "x", "y", "fill", "radius"] },
    { figma: "Rail > Connector", dom: ".zen-timeline-item__connector", check: ["h"], when: plain },
    { figma: "Body", dom: ".zen-timeline-item__body", check: ["w", "x", "y"] },
    { figma: "Body", dom: ".zen-timeline-item__body", check: ["h"], when: plain },
    { figma: "Body > Header", dom: ".zen-timeline-item__header", check: ["w", "h", "x", "y"] },
    { figma: "Body > Header > Title", dom: ".zen-timeline-item__title", check: ["x", "y", "fill"], fillVia: "color" },
    { figma: "Body > Header > Time", dom: ".zen-timeline-item__time", check: ["text", "right", "y"] },
    { figma: "Body > Description", dom: ".zen-timeline-item__description", check: ["text", "x", "y"] },
    { figma: "Body > Attachment-Slot > Comment", dom: ".zen-timeline-item__comment", check: ["w", "h", "x", "y", "fill", "radius"], forceVisible: true, when: attached },
    { figma: "Body > Attachment-Slot > Comment > Text", dom: ".zen-timeline-item__comment", check: ["text"], forceVisible: true, when: attached },
  ],
};
