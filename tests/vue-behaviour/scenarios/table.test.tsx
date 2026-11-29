/**
 * Wave 3, group 10: Table (tests/vue-behaviour/harness.ts). Sorting, the selection and its bulk-action bar, a row's own
 * Menu and the in-place editors only act in the browser; the SSR harness compares the first render. The parent keeps
 * the sort, the selection and the rows (reactState / vueState), as an app does.
 *
 * The host is 480px wide, so the tables keep two columns and the bar two actions (it measures what fits and moves the
 * rest into a More menu; both libraries measure the same DOM). Icons are from the core set, so no lazy icon bucket loads
 * while the steps run; the IconButtons a step clicks have no tooltip, or are gone after the click.
 */
import { h } from "vue";
import * as R from "../../../src/index";
import * as V from "../../../platforms/vue/src/index";
import type { TableSort } from "../../../src/index";
import { reactState, vueState, type Scenario } from "../harness";
import { describeBehaviour } from "../suite";

type Project = { id: string; name: string; owner: string; budget: number };
const projects: Project[] = [
  { id: "zen-web", name: "Zen website", owner: "Ava Chen", budget: 1200 },
  { id: "tokens", name: "Token pipeline", owner: "Bao Nguyen", budget: 800 },
  { id: "mobile", name: "Mobile kit", owner: "Chi Tran", budget: 450 },
];
const sorted = (sort: TableSort | null) => (sort ? [...projects].sort((a, b) => a.name.localeCompare(b.name) * (sort.direction === "asc" ? 1 : -1)) : projects);
const nameColumns = [{ id: "name", header: "Project", sortable: true }, { id: "owner", header: "Owner" }];

/** The bulk actions for the selected ids: Archive clears the selection (the bar leaves with the focus in it). */
const bulkActions = (ids: string[], record: (event: string, ...args: unknown[]) => void, set: (next: string[]) => void) => [
  { id: "archive", icon: "icon-file-doc-line" as const, label: `Archive ${ids.length} projects`, onClick: () => { record("archive", ids); set([]); } },
  { id: "share", group: "Share", icon: "icon-share-01-line" as const, label: `Share ${ids.length} projects`, onClick: () => record("share", ids) },
];

const rowMenu = [
  { id: "rename", label: "Rename", icon: "icon-edit-02-line" as const },
  { id: "delete", label: "Delete", icon: "icon-trash-solid" as const, danger: true },
];

const editColumns = [{ id: "name", header: "Project", edit: true as const }, { id: "budget", header: "Budget", align: "right" as const, edit: "number" as const }];
const edited = (rows: Project[], row: Project, columnId: string, value: string | string[]) =>
  rows.map((item) => (item.id === row.id ? { ...item, [columnId]: columnId === "budget" ? Number(value) : value } : item));

export const scenarios: Scenario[] = [
  {
    name: "Table: a sortable header sorts ascending, then descending, then not at all; the parent sorts the rows",
    react: (record) => reactState<TableSort | null>(null, (sort, set) => (
      <R.Table aria-label="Projects" rows={sorted(sort)} getRowId={(row) => row.id} columns={nameColumns} sort={sort}
        onSortChange={(next) => { record("sortChange", next); set(next); }} />
    )),
    vue: (record) => vueState<TableSort | null>(null, (sort, set) => h(V.Table, {
      "aria-label": "Projects", rows: sorted(sort), getRowId: (row: Project) => row.id, columns: nameColumns, sort,
      onSortChange: (next: TableSort | null) => { record("sortChange", next); set(next); },
    })),
    steps: [{ click: "button.zen-table__sort" }, { click: "button.zen-table__sort" }, { click: "button.zen-table__sort" }],
  },
  {
    name: "Table: two rows checked, then Select all, bring up the bulk bar; its action clears the selection and Select all takes the focus",
    react: (record) => reactState<string[]>([], (ids, set) => (
      <R.Table aria-label="Projects" rows={projects} columns={nameColumns} selectable selectedIds={ids}
        onSelectionChange={(next) => { record("selectionChange", next); set(next); }} bulkActions={(selected) => bulkActions(selected, record, set)} />
    )),
    vue: (record) => vueState<string[]>([], (ids, set) => h(V.Table, {
      "aria-label": "Projects", rows: projects, columns: nameColumns, selectable: true, selectedIds: ids,
      onSelectionChange: (next: string[]) => { record("selectionChange", next); set(next); },
      bulkActions: (selected: string[]) => bulkActions(selected, record, set),
    })),
    steps: [{ click: "tbody .zen-checkbox" }, { click: "tbody .zen-checkbox", nth: 1 }, { click: "thead .zen-checkbox" }, { click: "[data-bulk-action]" }],
  },
  {
    name: "Table: a row's Menu opens from its button and an item is chosen without opening the row; a press on the row opens it",
    react: (record) => (
      <R.Table aria-label="Projects" rows={projects} onRowClick={(row) => record("rowClick", row.id)} columns={[
        { id: "name", header: "Project" },
        { id: "actions", header: <R.VisuallyHidden>Actions</R.VisuallyHidden>, align: "right", cell: (row) => (
          <R.Menu align="end" items={rowMenu} onSelect={(item) => record("select", row.id, item.id)}
            trigger={<R.IconButton appearance="flat" level="primary" icon="icon-dots-horizontal-line" aria-label={`Actions for ${row.name}`} tooltip={false} />} />
        ) },
      ]} />
    ),
    vue: (record) => h(V.Table, {
      "aria-label": "Projects", rows: projects, onRowClick: (row: Project) => record("rowClick", row.id),
      columns: [
        { id: "name", header: "Project" },
        { id: "actions", header: h(V.VisuallyHidden, null, () => "Actions"), align: "right", cell: (row: Project) => h(V.Menu, {
          align: "end", items: rowMenu, onSelect: (item: { id: string }) => record("select", row.id, item.id),
        }, { trigger: () => h(V.IconButton, { appearance: "flat", level: "primary", icon: "icon-dots-horizontal-line", "aria-label": `Actions for ${row.name}`, tooltip: false }) }) },
      ],
    }),
    steps: [{ click: "button[aria-label='Actions for Token pipeline']" }, { click: "[role=menuitem]", nth: 1 }, { click: ".zen-table-text__label" }],
  },
  {
    name: "Table: a press edits a text cell and Enter saves it; → moves on, typing edits a number and Escape drops what is not a number",
    react: (record) => reactState(projects, (rows, set) => (
      <R.Table aria-label="Project budgets" rows={rows} getRowId={(row) => row.id} columns={editColumns}
        onCellCommit={(row, columnId, value) => { record("cellCommit", row.id, columnId, value); set(edited(rows, row, columnId, value)); }} />
    )),
    vue: (record) => vueState(projects, (rows, set) => h(V.Table, {
      "aria-label": "Project budgets", rows, getRowId: (row: Project) => row.id, columns: editColumns,
      onCellCommit: (row: Project, columnId: string, value: string | string[]) => { record("cellCommit", row.id, columnId, value); set(edited(rows, row, columnId, value)); },
    })),
    // The press starts the edit with the caret after the name; Escape on "x" fails the number check, so the cell keeps 800.
    steps: [{ click: "td[data-cell='zen-web::name']" }, { press: " v2" }, { press: "{Enter}" }, { press: "{ArrowRight}" }, { press: "x" }, { press: "{Escape}" }],
  },
];

describeBehaviour("table", scenarios);
