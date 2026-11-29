// Figma .Primitives/Timeline/Milestone 16130:147 (docs/figma-contracts/timeline.json, read 2026-11-29): Orientation Horizontal ·
// Vertical × Status Done · Current · Upcoming. The axis (16px marker box, the 2px connector: Accent when Done, else
// Border/Neutral/Subtle), the marker (Done 12 Accent; Current a 16 Surface ring of 2px Accent with a 6 dot; Upcoming 12 Surface
// + 2px Neutral/Solid) and the content (Date Caption/Medium, Accent when Current; Title Body/Small/Medium, Bold when Current).
// The Description is hidden in every variant; a second case turns it on (forceVisible) for its style and place.
import { at, textOf } from "./_chart-shared.mjs";

const described = (vp, props) => Boolean(props.description);
const horizontal = (vp) => vp.Orientation === "Horizontal";
// Horizontal names the marker column Axis, Vertical names it Rail: each entry is written once per name.
const both = (route, entry) => [["Axis", horizontal], ["Rail", (vp) => !horizontal(vp)]].map(([name, is]) =>
  ({ ...entry, figma: route ? `${name} > ${route}` : name, when: (vp, props) => is(vp) && (entry.when ? entry.when(vp, props) : true) }));
export default {
  contract: "docs/figma-contracts/timeline.json",
  setId: "16130:147",
  kind: "timelineMilestone",
  root: ".zen-timeline-milestone",
  cases: (vp, variant) => {
    const props = { orientation: vp.Orientation.toLowerCase(), status: vp.Status.toLowerCase(), date: textOf(at(variant.spec, "Content > Date")), title: textOf(at(variant.spec, "Content > Title")), width: variant.spec.w };
    return [props, { ...props, description: textOf(at(variant.spec, "Content > Description")) }];
  },
  map: [
    { figma: "", dom: ":root", check: ["w"] },
    { figma: "", dom: ":root", check: ["h"], when: (vp, props) => !described(vp, props) },
    ...both("", { dom: ".zen-timeline-milestone__axis", check: ["x", "y"] }),
    ...both("Marker-Box", { dom: ".zen-timeline-milestone__marker-box", check: ["size", "x", "y"] }),
    ...both("Marker-Box > Marker", { dom: ".zen-timeline-milestone__marker", check: ["size", "x", "y", "fill", "stroke"] }),
    ...both("Connector", { dom: ".zen-timeline-milestone__connector", check: ["x", "y", "fill", "radius"] }),
    ...both("Connector", { dom: ".zen-timeline-milestone__connector", check: ["size"], when: (vp, props) => horizontal(vp) || !described(vp, props) }),
    { figma: "Content", dom: ".zen-timeline-milestone__content", check: ["x", "y", "w"] },
    { figma: "Content > Date", dom: ".zen-timeline-milestone__date", check: ["text", "x", "y"] },
    { figma: "Content > Title", dom: ".zen-timeline-milestone__title", check: ["text", "x", "y"] },
    { figma: "Content > Description", dom: ".zen-timeline-milestone__description", check: ["text", "x", "y"], forceVisible: true, when: described },
  ],
};
