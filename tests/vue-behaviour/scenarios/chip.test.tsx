/**
 * Wave 3, group 7: Chip, ChipGroup, Pagination, NpsScale and Segmented's phone chips (tests/vue-behaviour/harness.ts).
 * A Normal chip toggles itself; an Advanced chip opens its Popover in place, keeps the picked value as its label and
 * clears it with its close affordance (or Delete / Backspace), and from the keyboard opens on ↓, moves with the arrows
 * and closes on Escape with focus back on the chip; ChipGroup is one Tab stop whose arrows move the choice; Pagination's
 * arrows and page items move the page; NpsScale's scores are buttons; a Segmented under a phone breakpoint whose labels
 * are cut shows as a ChipGroup. Icons are from the core set, so no lazy icon bucket loads while the steps run.
 */
import { h } from "vue";
import * as R from "../../../src/index";
import * as V from "../../../platforms/vue/src/index";
import { reactState, vueState, type Scenario } from "../harness";
import { describeBehaviour } from "../suite";

const status = [{ id: "active", label: "Active" }, { id: "paused", label: "Paused" }, { id: "archived", label: "Archived" }];
const marked = (chosen: string | null) => status.map((item) => ({ ...item, selected: item.id === chosen }));
const labelOf = (chosen: string | null) => status.find((item) => item.id === chosen)?.label ?? "Status";
const repeat = [{ value: "daily", label: "Daily" }, { value: "weekly", label: "Weekly" }, { value: "monthly", label: "Monthly" }];
const periods = [{ id: "day", label: "Today" }, { id: "week", label: "This week" }, { id: "month", label: "This month" }, { id: "year", label: "This year" }];

export const scenarios: Scenario[] = [
  {
    name: "Chip (Normal): uncontrolled, a click and Enter toggle it",
    react: (record) => <R.Chip variant="normal" leading="icon-list-line" defaultSelected={false} onClick={() => record("click")}>Unread</R.Chip>,
    vue: (record) => h(V.Chip, { variant: "normal", leading: "icon-list-line", defaultSelected: false, onClick: () => record("click") }, () => "Unread"),
    steps: [{ click: "button.zen-chip" }, { press: "{Enter}" }, { press: "{Enter}" }],
  },
  {
    name: "Chip (Advanced): it keeps the choice, a pick becomes its label, the close affordance clears it",
    react: (record) => (
      <R.Chip popoverItems={status} popoverLabel="Status" onClearSelection={() => record("clear")} onPopoverOpenChange={(open) => record("openChange", open)}>Status</R.Chip>
    ),
    vue: (record) => h(V.Chip, {
      popoverItems: status, popoverLabel: "Status", onClearSelection: () => record("clear"), onPopoverOpenChange: (open: boolean) => record("openChange", open),
    }, () => "Status"),
    // The list opens in place (a mouse opening leaves focus on the chip); Paused is the second option.
    steps: [{ click: "button.zen-chip" }, { click: ".zen-popover__item", nth: 1 }, { click: ".zen-chip__remove" }, { click: "button.zen-chip" }],
  },
  {
    name: "Chip (Advanced, the app keeps the choice): ↓ opens it, ↓ moves, Escape closes on the chip, Enter picks, Backspace clears",
    react: (record) => reactState<string | null>(null, (chosen, set) => (
      <R.Chip selectionMode="single" selected={chosen !== null} popoverLabel="Status" popoverItems={marked(chosen)}
        onPopoverSelect={(item) => { record("select", item.id); set(chosen === item.id ? null : item.id); }}
        onClearSelection={chosen ? () => { record("clear"); set(null); } : undefined}
        onPopoverOpenChange={(open) => record("openChange", open)}>{labelOf(chosen)}</R.Chip>
    )),
    vue: (record) => vueState<string | null>(null, (chosen, set) => h(V.Chip, {
      selectionMode: "single", selected: chosen !== null, popoverLabel: "Status", popoverItems: marked(chosen),
      onPopoverSelect: (item: { id: string }) => { record("select", item.id); set(chosen === item.id ? null : item.id); },
      onClearSelection: chosen ? () => { record("clear"); set(null); } : undefined,
      onPopoverOpenChange: (open: boolean) => record("openChange", open),
    }, () => labelOf(chosen))),
    steps: [{ press: "{Tab}" }, { press: "{ArrowDown}" }, { press: "{ArrowDown}" }, { press: "{Escape}" }, { press: "{ArrowDown}" }, { press: "{Enter}" }, { press: "{Backspace}" }],
  },
  {
    name: "ChipGroup: one Tab stop on the picked chip, the arrows move the choice (wrapping), a click picks",
    react: (record) => <R.ChipGroup aria-label="Repeat" defaultValue="weekly" options={repeat} onValueChange={(value) => record("valueChange", value)} />,
    vue: (record) => h(V.ChipGroup, { "aria-label": "Repeat", defaultValue: "weekly", options: repeat, onValueChange: (value: string) => record("valueChange", value) }),
    steps: [{ press: "{Tab}" }, { press: "{ArrowRight}" }, { press: "{ArrowRight}" }, { press: "{ArrowLeft}" }, { click: "button.zen-chip", nth: 0 }],
  },
  {
    name: "Pagination: next, previous and a page number move the page; page 4 shows both ellipses",
    react: (record) => <R.Pagination aria-label="Results" pageCount={10} onValueChange={(page) => record("valueChange", page)} onPageChange={(page) => record("pageChange", page)} />,
    vue: (record) => h(V.Pagination, {
      "aria-label": "Results", pageCount: 10,
      onValueChange: (page: number) => record("valueChange", page), onPageChange: (page: number) => record("pageChange", page),
    }),
    // The items read 1 2 3 … 8 9 10, so the third is page 3.
    steps: [{ click: "[data-arrow=next]" }, { click: "[data-arrow=previous]" }, { click: ".zen-pagination__item", nth: 2 }, { click: "[data-arrow=next]" }],
  },
  {
    name: "NpsScale: Tab moves through the scores, Enter and Space pick one",
    react: (record) => <R.NpsScale aria-label="How likely are you to recommend Zen?" onValueChange={(value) => record("valueChange", value)} />,
    vue: (record) => h(V.NpsScale, { "aria-label": "How likely are you to recommend Zen?", onValueChange: (value: number) => record("valueChange", value) }),
    steps: [{ press: "{Tab}" }, { press: "{Tab}" }, { press: "{Tab}" }, { press: "{Enter}" }, { press: "{Tab}" }, { press: " " }],
  },
  {
    name: "Segmented on a phone: labels cut in a narrow frame show as chips; the arrows pick",
    react: (record) => (
      <div data-breakpoint="mobile" style={{ width: 200 }}>
        <R.Segmented fullWidth aria-label="Period" options={periods} defaultValue="week" onValueChange={(value) => record("valueChange", value)} />
      </div>
    ),
    vue: (record) => h("div", { "data-breakpoint": "mobile", style: { width: "200px" } }, [
      h(V.Segmented, { fullWidth: true, "aria-label": "Period", options: periods, defaultValue: "week", onValueChange: (value: string) => record("valueChange", value) }),
    ]),
    steps: [{ press: "{Tab}" }, { press: "{ArrowRight}" }],
  },
];

describeBehaviour("chip", scenarios);
