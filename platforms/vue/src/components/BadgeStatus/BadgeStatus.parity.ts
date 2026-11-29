import type { ParitySpec } from "../../../parity";

/*
 * The BadgeStatus playground (PlatformExamples "badge"): In Progress, Medium, no exact progress. The matrix adds every
 * step and both size spellings; the cases cover an exact ring (rounded, clamped, read after the label), the arcs below
 * and above half, Blocked and Cancelled ignoring `progress`, and a label of text or a node.
 */
export default {
  BadgeStatus: {
    base: { status: "in-progress", size: "medium" },
    cases: [
      { progress: 60, $label: "exact progress: a larger arc, read after the label" },
      { progress: 10, $label: "exact progress below half" },
      { progress: 0, $label: "exact 0: the ring only, read as 0%" },
      { progress: 100, $label: "exact 100: a full pie" },
      { progress: 140, $label: "progress clamps to 100" },
      { progress: -20, $label: "progress clamps to 0" },
      { progress: 33.6, $label: "progress rounds" },
      { status: "done", $label: "done: a full pie" },
      { status: "to-do", $label: "to-do: the ring only" },
      { status: "in-review", progress: 75 },
      { status: "blocked", progress: 50, $label: "blocked ignores progress" },
      { status: "cancelled", size: "sm", progress: 50, $label: "cancelled ignores progress" },
      { children: "Building" },
      { children: "Building", progress: 60, $label: "own label with exact progress" },
      { status: "done", children: { $: "strong", children: "Shipped" }, $label: "a node label" },
      { size: "sm", status: "in-review", children: 3 },
      { class: "row-status", id: "status-1", title: "Status", "data-testid": "status", "data-status": "ignored", "data-size": "ignored", style: { marginInlineStart: "8px" }, $label: "attributes go to the root; its own data-* win" },
    ],
  },
} satisfies ParitySpec;
