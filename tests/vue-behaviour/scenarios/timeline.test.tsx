/**
 * Wave 4, group 7: the Timeline (tests/vue-behaviour/harness.ts). Every view gets `today` (30 September 2026, a Wednesday)
 * and `device="desktop"`, and the Gantt a fixed `start`, so nothing depends on the clock or the breakpoint. Markers and
 * avatars draw initials and core icons only (no photo or icon bucket loads).
 *
 * - Gantt: a task bar's click opens it (the parent shows which), Tab reaches the next bar and Enter opens it, Tab and
 *   Space open the milestone; a group's disclosure hides its tasks on a click (Tab then skips them to the next group),
 *   shows them again on a click and hides them on Enter.
 * - Gantt-Label and Gantt-Bar on their own: the parent keeps the group's `expanded`, a click and Space toggle it; a
 *   pressable milestone bar takes a click and Enter.
 * - Milestones: a click on a milestone (the list's own listener reaches the `<ol>`) makes it Current; its description
 *   shows and `aria-current` moves.
 * - Activity: an entry's own action (an Undo button as its attachment) removes it; the day's connectors and kickers
 *   follow. Focus falls to the page when the button goes, Tab reaches the next Undo and Enter presses it.
 */
import { h } from "vue";
import * as R from "../../../src/index";
import * as V from "../../../platforms/vue/src/index";
import { reactState, vueState, type Scenario } from "../harness";
import { describeBehaviour } from "../suite";

const today = "2026-09-30";
const groups: R.TimelineGroupData[] = [
  { id: "design", name: "Design", tasks: [
    { id: "wire", name: "Wireframes", start: "2026-09-14", end: "2026-09-26", assignee: { alt: "Alex Duong" } },
    { id: "ui", name: "UI design", start: "2026-09-21", end: "2026-10-10", assignee: { alt: "Chi Tran" } },
    { id: "signoff", name: "Design sign-off", start: "2026-10-09", kind: "milestone" },
  ] },
  { id: "build", name: "Build", tasks: [
    { id: "fe", name: "Frontend", start: "2026-09-28", end: "2026-10-17", color: "teal", assignee: { alt: "Linh Tran" } },
    { id: "qa", name: "QA & fixes", start: "2026-10-12", end: "2026-10-24", color: "orange", assignee: { alt: "Minh Vo" } },
  ] },
];
const milestones: R.TimelineMilestoneData[] = [
  { id: "kickoff", date: "2026-08-03", title: "Kickoff", description: "Brief signed" },
  { id: "signoff", date: "2026-09-25", title: "Design sign-off", description: "Lan Vu approves" },
  { id: "beta", date: "2026-10-23", title: "Beta launch", description: "Invite 40 studio clients" },
  { id: "launch", date: "2026-11-16", title: "Public launch", description: "Press day" },
];
/** The milestone whose `<li>` holds the click's target. */
const milestoneOf = (target: EventTarget | null) => {
  const item = (target as HTMLElement | null)?.closest("li");
  return item?.parentElement ? milestones[[...item.parentElement.children].indexOf(item)]?.id : undefined;
};
type Entry = { id: string; at: string; actor: string; title: string; description?: string; comment?: string; undo?: boolean; marker?: R.TimelineMarkerData };
const entries: Entry[] = [
  { id: "approve", at: "2026-09-30T10:42", actor: "Maya Chen", title: "approved your leave request", undo: true, marker: { kind: "avatar", avatarName: "Maya Chen", tone: "positive" } },
  { id: "comment", at: "2026-09-30T09:15", actor: "Linh Tran", title: "commented on Q4 roadmap", comment: "Can we move the review to Thursday?", marker: { kind: "icon", tone: "accent" } },
  { id: "shared", at: "2026-09-29T17:30", actor: "Zen Studio", title: "shared the design file", description: "Shared with 12 people", undo: true, marker: { kind: "icon", tone: "neutral" } },
  { id: "rejected", at: "2026-09-29T11:00", actor: "Finance", title: "rejected the invoice draft", marker: { kind: "icon", tone: "negative" } },
];

export const scenarios: Scenario[] = [
  {
    name: "TimelineGantt: a bar's click opens its task, Tab and Enter (or Space) open the next, a group's disclosure hides and shows its tasks",
    react: (record) => reactState<string>("none", (open, set) => (
      <div>
        <R.TimelineGantt device="desktop" groups={groups} start="2026-08-31" today={today} aria-label="Lotus banking redesign"
          onTaskClick={(task, target) => { record("taskClick", task.id, target.tagName); set(task.id); }} />
        <p>Open: {open}</p>
      </div>
    )),
    vue: (record) => vueState<string>("none", (open, set) => h("div", [
      h(V.TimelineGantt, {
        device: "desktop", groups, start: "2026-08-31", today, "aria-label": "Lotus banking redesign",
        onTaskClick: (task: V.TimelineTaskData, target: HTMLElement) => { record("taskClick", task.id, target.tagName); set(task.id); },
      }),
      h("p", `Open: ${open}`),
    ])),
    steps: [
      { click: 'button.zen-timeline-bar[aria-label^="Wireframes"]' },
      { press: "{Tab}" },
      { press: "{Enter}" },
      { press: "{Tab}" },
      { press: " " },
      { click: ".zen-timeline-label__toggle" },
      { press: "{Tab}" },
      { click: ".zen-timeline-label__toggle", nth: 1 },
      { click: ".zen-timeline-label__toggle" },
      { press: "{Enter}" },
    ],
  },
  {
    name: "TimelineGanttLabel and TimelineGanttBar: the parent keeps a group's expanded (click, Space), a pressable milestone takes a click and Enter",
    react: (record) => reactState<boolean>(true, (expanded, set) => (
      <div>
        <R.TimelineGanttLabel level="group" name="Design" expanded={expanded} onToggle={() => { record("toggle"); set(!expanded); }} />
        <R.TimelineGanttBar kind="milestone" color="teal" title="Design sign-off" aria-label="Design sign-off, Oct 9" onClick={() => record("barClick")} />
        <R.TimelineGanttBar kind="summary" title="Design" aria-hidden="true" />
      </div>
    )),
    vue: (record) => vueState<boolean>(true, (expanded, set) => h("div", [
      h(V.TimelineGanttLabel, { level: "group", name: "Design", expanded, onToggle: () => { record("toggle"); set(!expanded); } }),
      h(V.TimelineGanttBar, { kind: "milestone", color: "teal", title: "Design sign-off", "aria-label": "Design sign-off, Oct 9", onClick: () => record("barClick") }),
      h(V.TimelineGanttBar, { kind: "summary", title: "Design", "aria-hidden": "true" }),
    ])),
    steps: [
      { click: ".zen-timeline-label__toggle" },
      { press: " " },
      { press: "{Tab}" },
      { press: "{Enter}" },
      { click: "button.zen-timeline-bar" },
      { press: "{Shift>}{Tab}{/Shift}" },
      { press: "{Enter}" },
    ],
  },
  {
    name: "TimelineMilestones: a click on a milestone makes it Current (its description shows, aria-current moves)",
    react: (record) => reactState<string | undefined>(undefined, (current, set) => (
      <R.TimelineMilestones device="desktop" milestones={milestones} today={today} currentId={current}
        onClick={(event) => { const id = milestoneOf(event.target); record("milestoneClick", id); set(id); }} />
    )),
    vue: (record) => vueState<string | undefined>(undefined, (current, set) => h(V.TimelineMilestones, {
      device: "desktop", milestones, today, currentId: current,
      onClick: (event: MouseEvent) => { const id = milestoneOf(event.target); record("milestoneClick", id); set(id); },
    })),
    steps: [
      { click: ".zen-timeline-milestone__title" },
      { click: ".zen-timeline-milestone__title", nth: 3 },
      { click: ".zen-timeline-milestone__date", nth: 1 },
    ],
  },
  {
    name: "TimelineActivity: an entry's Undo (its attachment) removes it, Tab reaches the next Undo and Enter presses it",
    react: (record) => reactState<string[]>([], (removed, set) => {
      const undo = (id: string) => () => { record("undo", id); set([...removed, id]); };
      const list: R.TimelineEntryData[] = entries.filter((entry) => !removed.includes(entry.id)).map(({ comment, undo: hasUndo, ...entry }) => ({
        ...entry,
        attachment: hasUndo ? <button type="button" className="undo" onClick={undo(entry.id)}>Undo</button> : comment,
      }));
      return <R.TimelineActivity device="desktop" entries={list} today={today} />;
    }),
    vue: (record) => vueState<string[]>([], (removed, set) => {
      const undo = (id: string) => () => { record("undo", id); set([...removed, id]); };
      const list: V.TimelineEntryData[] = entries.filter((entry) => !removed.includes(entry.id)).map(({ comment, undo: hasUndo, ...entry }) => ({
        ...entry,
        attachment: hasUndo ? h("button", { type: "button", class: "undo", onClick: undo(entry.id) }, "Undo") : comment,
      }));
      return h(V.TimelineActivity, { device: "desktop", entries: list, today });
    }),
    steps: [
      { click: "button.undo" },
      { press: "{Tab}" },
      { press: "{Enter}" },
    ],
  },
];

describeBehaviour("timeline", scenarios);
