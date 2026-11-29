import type { ParitySpec } from "../../../parity";

/*
 * The Timeline playground (src/platform/PlatformCalendarPlayground.tsx, TimelinePlayground): an Activity feed, the
 * Milestones or the Gantt, all on 30 September 2026 with the playground's entries, milestones and plan. Every view case
 * passes `today`, so nothing reads the clock (one case per view leaves it out: its dates are far from now). The device a
 * view draws without `device` is read after mount (the nearest data-breakpoint), and the Milestones' and Gantt's widths
 * are measured after mount, so a server render is desktop at the default widths on both sides; the matrix turns
 * `device="mobile"` on. A Gantt bar's click and keys, a group's toggle, a milestone's click and an activity item's action
 * are compared in the browser (tests/vue-behaviour/scenarios/timeline.tsx).
 */
const noop = () => {};
const today = "2026-09-30";
const entries = [
  { id: "approve", at: "2026-09-30T10:42", actor: "Maya Chen", title: "approved your leave request", description: "Annual leave · Oct 12 – Oct 16", marker: { kind: "avatar", avatarName: "Maya Chen", tone: "positive" } },
  { id: "comment", at: "2026-09-30T09:15", actor: "Linh Tran", title: "commented on Q4 roadmap", attachment: "Can we move the review to Thursday?", marker: { kind: "icon", tone: "accent" } },
  { id: "shared", at: "2026-09-29T17:30", actor: "Zen Studio", title: "shared the design file", description: "Shared with 12 people", marker: { kind: "icon", tone: "neutral" } },
  { id: "rejected", at: "2026-09-29T11:00", actor: "Finance", title: "rejected the invoice draft", marker: { kind: "icon", tone: "negative" } },
];
const milestones = [
  { id: "kickoff", date: "2026-08-03", title: "Kickoff" },
  { id: "research", date: "2026-08-28", title: "Research wrap-up" },
  { id: "signoff", date: "2026-09-25", title: "Design sign-off" },
  { id: "beta", date: "2026-10-23", title: "Beta launch", description: "Invite 40 studio clients" },
  { id: "launch", date: "2026-11-16", title: "Public launch" },
];
const groups = [
  { id: "design", name: "Design", tasks: [
    { id: "wire", name: "Wireframes", start: "2026-09-14", end: "2026-09-26", assignee: { alt: "Alex Duong" } },
    { id: "ui", name: "UI design", start: "2026-09-21", end: "2026-10-10", assignee: { alt: "Chi Tran" } },
    { id: "signoff", name: "Design sign-off", start: "2026-10-09", kind: "milestone" },
  ] },
  { id: "build", name: "Build", tasks: [
    { id: "fe", name: "Frontend", start: "2026-09-28", end: "2026-10-17", color: "teal", assignee: { alt: "Linh Tran" } },
    { id: "qa", name: "QA & fixes", start: "2026-10-12", end: "2026-10-24", color: "orange", assignee: { alt: "Minh Vo", src: "data:image/png;base64,iVBORw0KGgo=" } },
  ] },
];

export default {
  TimelineMarker: {
    cases: [
      { type: "icon", tone: "accent" },
      { type: "icon", tone: "positive" },
      { type: "icon", tone: "warning" },
      { type: "icon", tone: "negative" },
      { type: "icon", tone: "warning", icon: "icon-calendar-line", $label: "icon: its own icon" },
      { type: "avatar", avatarName: "Maya Chen", $label: "avatar: the initial (teal)" },
      { type: "avatar", avatarName: "Maya Chen", avatarTheme: "violet" },
      { type: "avatar", avatarName: "Maya Chen", avatarSrc: "data:image/png;base64,iVBORw0KGgo=", $label: "avatar: a photo" },
      { type: "avatar", $label: "avatar: no name" },
      { type: "dot", tone: "positive" },
      { class: "marker", id: "marker", "data-testid": "marker", title: "Approved", $label: "attributes reach the root" },
    ],
  },
  TimelineItem: {
    base: { actor: "Maya Chen", title: "approved your leave request", time: "10:42" },
    cases: [
      { description: "Annual leave · Oct 12 – Oct 16" },
      { attachment: "Can we move the review to Thursday?", $label: "string attachment: the comment box" },
      { attachment: { $: "a", href: "/files/brief.pdf", children: "brief.pdf" }, $label: "node attachment" },
      { attachment: { $: "Badge", children: "Changed" }, description: "Status", $label: "a Zen component as the attachment" },
      { actor: undefined, $label: "no actor" },
      { actor: { $: "a", href: "/people/maya", children: "Maya Chen" }, $label: "node actor" },
      { title: { $: "span", children: ["moved ", { $: "em", children: "Wireframes" }] }, $label: "node title" },
      { time: undefined, $label: "no time" },
      { time: { $: "time", dateTime: "2026-09-30T10:42", children: "10:42" }, $label: "node time" },
      { description: { $: "span", children: "Shared with 12 people" }, $label: "node description" },
      { size: "sm", $label: "small: the default marker is a neutral dot" },
      { size: "small", connector: false },
      { marker: { kind: "avatar", avatarName: "Maya Chen", tone: "positive" } },
      { marker: { kind: "avatar", avatarName: "Linh Tran", avatarSrc: "data:image/png;base64,iVBORw0KGgo=", avatarTheme: "blue" } },
      { marker: { kind: "icon", tone: "negative", icon: "icon-alert-circle-line" } },
      { marker: { tone: "warning" }, $label: "marker without a kind: a dot" },
      { marker: { kind: "dot", tone: "accent" }, size: "sm" },
      { class: "entry", id: "entry", "data-testid": "item", $label: "attributes reach the root" },
    ],
  },
  TimelineMilestone: {
    base: { date: "Sep 25", title: "Design sign-off" },
    cases: [
      { status: "current", description: "Invite 40 studio clients", $label: "current with a description" },
      { status: "done", description: "Signed off", $label: "a description shows on any status" },
      { status: "current", orientation: "vertical", connector: false },
      { date: { $: "time", dateTime: "2026-09-25", children: "Sep 25" }, title: { $: "strong", children: "Design sign-off" }, $label: "node date and title" },
      { description: { $: "em", children: "Invite 40 studio clients" }, $label: "node description" },
      { class: "phase", id: "phase", "data-testid": "milestone", $label: "attributes reach the root" },
    ],
  },
  TimelineGanttBar: {
    base: { title: "Wireframes" },
    cases: [
      { onClick: noop, "aria-label": "Wireframes, Sep 14 – Sep 25", $label: "pressable: a button" },
      { onClick: noop, kind: "milestone", $label: "a pressable milestone" },
      { kind: "milestone", hideTitle: true, $label: "milestone without its title" },
      { kind: "summary", hideTitle: true },
      { kind: "milestone", color: "teal", onClick: noop, hideTitle: true, $label: "a pressable milestone without its title" },
      { title: { $: "span", children: ["UI ", { $: "em", children: "design" }] }, $label: "node title" },
      { color: "orange", class: "bar", style: { "--zen-timeline-from": 3, "--zen-timeline-span": 5 }, "data-testid": "bar", $label: "class, style and attributes" },
      { onClick: noop, class: "bar", id: "bar", disabled: true, $label: "button attributes" },
    ],
  },
  TimelineGanttLabel: {
    base: { name: "Wireframes" },
    cases: [
      { assignee: { alt: "Alex Duong" }, $label: "an assignee without a photo" },
      { assignee: { src: "data:image/png;base64,iVBORw0KGgo=", alt: "Chi Tran" }, $label: "an assignee with a photo" },
      { assignee: {}, $label: "an assignee without a name" },
      { level: "group", name: "Design", $label: "a static group" },
      { level: "group", name: "Design", expanded: false },
      { level: "group", name: "Design", onToggle: noop, $label: "a disclosure button" },
      { level: "group", name: "Design", onToggle: noop, expanded: false, $label: "a closed disclosure" },
      { level: "task", onToggle: noop, expanded: false, $label: "a task ignores the toggle" },
      { name: { $: "span", children: ["UI ", { $: "em", children: "design" }] }, $label: "node name" },
      { class: "label", id: "label", "data-testid": "label", $label: "attributes reach the root" },
    ],
  },
  TimelineActivity: {
    base: { entries, today },
    cases: [
      { size: "sm", $label: "a compact log" },
      { device: "mobile", size: "sm" },
      { today: new Date(2026, 9, 1), $label: "today as a Date: Yesterday and the date" },
      { today: "2026-10-15", $label: "today far after: dates only" },
      { today: undefined, $label: "no today: the clock (another year's dates)" },
      { entries: [], $label: "no entries" },
      { entries: [entries[3], entries[0], entries[2], entries[1]], $label: "any order: newest first" },
      { entries: [{ id: "solo", at: new Date(2026, 8, 30, 8, 5), title: "The build passed" }], $label: "one entry, no actor or marker" },
      { entries: entries.map((entry) => ({ ...entry, marker: { kind: "dot", tone: entry.marker.tone } })), size: "sm", $label: "the compact log's dots" },
      { class: "feed", id: "feed", "data-testid": "activity", $label: "attributes reach the root" },
    ],
  },
  TimelineMilestones: {
    base: { milestones, today },
    cases: [
      { currentId: "signoff", $label: "a late phase: the current by id" },
      { currentId: "nope", $label: "an unknown current id: all done" },
      { today: "2026-12-01", $label: "today after the last: all done" },
      { today: "2026-07-01", $label: "today before the first: the first is current" },
      { today: new Date(2026, 9, 23), $label: "today on a milestone: it is current" },
      { today: undefined, $label: "no today: the clock" },
      { milestones: [], $label: "no milestones" },
      { milestones: [{ id: "only", date: new Date(2026, 9, 2), title: "Ship", description: "Release 1.0" }], $label: "one milestone, no connector" },
      { class: "phases", id: "phases", "data-testid": "milestones", $label: "attributes reach the root" },
    ],
  },
  TimelineGantt: {
    base: { groups, start: "2026-08-31", today, "aria-label": "Lotus banking redesign" },
    cases: [
      { onTaskClick: noop, $label: "pressable bars" },
      { onTaskClick: noop, device: "mobile", $label: "a pressable phone plan: milestone titles in the column only" },
      { defaultCollapsed: ["design"], $label: "a group collapsed at first" },
      { defaultCollapsed: ["design", "build"] },
      { weeks: 4, $label: "four weeks" },
      { weeks: 0, $label: "at least one week" },
      { start: undefined, $label: "no start: the earliest task's Monday" },
      { start: "2026-09-02", $label: "start rounds to its Monday" },
      { today: "2026-12-25", $label: "today past the scale: no now line" },
      { today: new Date(2026, 9, 5), $label: "today as a Date" },
      { today: undefined, start: undefined, $label: "no today: the clock" },
      { groups: [], start: undefined, $label: "no groups" },
      { groups: [{ id: "empty", name: "Later", tasks: [] }, ...groups], $label: "a group without tasks" },
      { groups: [{ id: "solo", name: "Solo", tasks: [{ id: "one", name: "One day", start: new Date(2026, 8, 30) }] }], $label: "a task without an end: one day" },
      { "aria-label": undefined, $label: "no aria-label: the locale's Tasks" },
      { class: "plan", style: { maxWidth: "960px" }, id: "plan", "data-testid": "gantt", $label: "class and style merge with the scale" },
    ],
  },
} satisfies ParitySpec;
