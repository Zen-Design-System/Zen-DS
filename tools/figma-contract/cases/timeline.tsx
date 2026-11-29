// Harness case kinds for the Timeline suites (tools/figma-contract/suites/timeline-*.mjs). cases.tsx merges every group's kinds.
// Each primitive renders in a box of its Figma variant's width (`width`), as the doc frame lays it out.
import type { ReactNode } from "react";
import { TimelineGanttBar, TimelineGanttLabel, TimelineItem, TimelineMarker, TimelineMilestone } from "../../../src/components/Timeline";

type Props = Record<string, any>;
const box = (width: number | undefined, node: ReactNode) => (width ? <div style={{ width }}>{node}</div> : node);

export const cases: Record<string, (props: Props) => ReactNode> = {
  timelineMarker: (p) => <TimelineMarker {...p} />,
  timelineBar: ({ width, ...p }) => box(width, <TimelineGanttBar {...p} />),
  timelineLabel: ({ width, ...p }) => box(width, <TimelineGanttLabel {...p} />),
  timelineMilestone: ({ width, ...p }) => box(width, <TimelineMilestone {...p} />),
  timelineItem: ({ width, ...p }) => box(width, <TimelineItem {...p} />),
};
