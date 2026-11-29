import type { ParitySpec } from "../../../parity";

// The playground's Table (PlatformExamples, page "table"): "Projects", a sortable first column, a status, a progress and a
// trend column. Columns are data, so their headers and `cell` results are text here (both libraries draw text the same);
// the cell primitives (TableMedia, TableText…) are compared on their own below. An open editor, the Popover of a select or
// tags editor and the More menu of the bulk bar only appear after a press: tests/vue-behaviour/scenarios/table.tsx.
const photo = "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2032%2032%22%2F%3E";
const rows = [
  { id: "zen-web", name: "Zen website", owner: "Ava Chen", photo, status: "Live", tags: ["web", "brand"], progress: 100, delta: "+12%", budget: 1200, due: "2024-03-05", done: true, icon: "icon-home-03-line" },
  { id: "tokens", name: "Token pipeline", owner: "Bao Nguyen", photo: "", status: "In review", tags: ["tooling"], progress: 72, delta: "0%", budget: 800, due: "2024-11-20", done: false, icon: "icon-image-line" },
  { id: "mobile", name: "Mobile kit", owner: "Chi Tran", photo, status: "Blocked", tags: [], progress: 38, delta: "-8%", budget: 450, due: "", done: false, icon: "" },
];
const columns = [
  { id: "name", header: "Project", sortable: true, width: "34%", content: "avatar", captionField: "owner", bold: true },
  { id: "status", header: "Status", content: "badge" },
  { id: "progress", header: "Progress", content: "progress", width: "120px" },
  { id: "delta", header: "Traffic", content: "trend", align: "right" },
];
const noop = () => undefined;
const bulkActions = [
  { id: "export", group: "Share", icon: "icon-upload-cloud-line", label: "Export 1 project", onClick: noop },
  { id: "links", group: "Share", icon: "icon-link-01-line", label: "Copy links to 1 project", onClick: noop },
  { id: "archive", group: "Manage", icon: "icon-file-doc-line", label: "Archive 1 project", onClick: noop, disabled: true },
  { id: "delete", icon: "icon-trash-solid", label: "Delete 1 project", onClick: noop },
];
// Every content a column draws from its rows (Figma Table/Cell/Default › Content).
const contentColumns = [
  { id: "icon", header: "Icon", content: "dock-icon", mediaField: "icon", field: "name" },
  { id: "owner", header: "Owner", content: "avatar", mediaField: "photo", captionField: "status" },
  { id: "photo", header: "Photo", content: "photo", mediaField: "photo", field: "name" },
  { id: "glyph", header: "Glyph", content: "icon", field: "owner", captionField: "status", bold: true },
  { id: "plain", header: "Plain icon", content: "icon", field: "owner", mediaField: "icon" },
  { id: "dock", header: "Dock", content: "dock-icon", field: "owner", captionField: "status" },
  { id: "tags", header: "Tags", content: "tag" },
  { id: "labels", header: "Labels", content: "badge", field: "tags" },
  { id: "delta", header: "Trend", content: "trend" },
  { id: "done", header: "Done", content: "checkbox" },
  { id: "live", header: "Live", content: "toggle", field: "done" },
  { id: "progress", header: "Progress", content: "progress" },
  { id: "row-actions", header: "Actions", content: "actions", align: "right", actions: [
    { id: "edit", icon: "icon-edit-02-line", label: "Edit", onClick: noop },
    { id: "delete", icon: "icon-trash-solid", label: "Delete", level: "secondary", size: "sm" },
  ] },
];

export default {
  Table: {
    base: { "aria-label": "Projects", rows, columns, getRowId: (row: { id: string }) => row.id },
    cases: [
      { caption: "Projects", $label: "a visible caption replaces aria-label" },
      { caption: { $: "strong", children: "Projects" }, $label: "node caption" },
      { "aria-labelledby": "projects-heading", "aria-describedby": "projects-help", $label: "the table's own aria attributes" },
      { id: "projects", class: "wide", style: { marginTop: "4px" }, "data-testid": "table", title: "Projects", $label: "attributes reach the scroll box" },
      { sort: { columnId: "name", direction: "asc" }, $label: "sorted ascending" },
      { sort: { columnId: "name", direction: "desc" }, $label: "sorted descending" },
      { sort: { columnId: "status", direction: "asc" }, $label: "sorted by a column that is not sortable" },
      { sort: null, onSortChange: noop, $label: "no sort" },
      { selectable: true, selectedIds: ["tokens"], $label: "selectable, one row selected" },
      { selectable: true, selectedIds: ["zen-web", "tokens", "mobile"], $label: "selectable, every row selected" },
      { selectable: true, defaultSelectedIds: ["mobile"], $label: "uncontrolled selection" },
      { selectable: true, selectedIds: ["tokens"], bulkActions, $label: "bulk bar: groups, a divider, a disabled action" },
      { selectable: true, defaultSelectedIds: ["tokens", "mobile"], bulkActions: (ids: string[]) => [{ id: "archive", icon: "icon-file-doc-line", label: `Archive ${ids.length} projects`, onClick: noop }], $label: "bulk actions from the selected ids" },
      { selectable: true, selectedIds: [], bulkActions, $label: "bulk actions, nothing selected: no bar" },
      { selectable: false, selectedIds: ["tokens"], bulkActions, $label: "bulk actions without selectable: no scope" },
      { rows: [], empty: "No projects yet", $label: "empty: text" },
      { rows: [], empty: { $: "EmptyState", title: "No projects yet", size: "sm", children: "Projects you create show up here." }, $label: "empty: an EmptyState" },
      { rows: [], selectable: true, $label: "no rows, no empty content" },
      { onRowClick: noop, currentRowId: "tokens", $label: "rows that open, the current one" },
      { currentRowId: "mobile", selectable: true, selectedIds: ["zen-web"], $label: "current row beside the selection" },
      { getRowId: undefined, rows: rows.map(({ id: _id, ...row }) => row), selectable: true, defaultSelectedIds: ["row-1"], $label: "rows without ids: positions" },
      { getRowId: undefined, rows: rows.map(({ id, ...row }) => ({ ...row, key: id })), selectable: true, selectedIds: ["mobile"], $label: "rows with a key field" },
      { columns: contentColumns, $label: "every cell content" },
      { columns: contentColumns, rows: rows.slice(0, 1).map((row) => ({ ...row, photo: "", icon: "" })), $label: "media cells without pictures" },
      { columns: [{ id: "name", header: "Project", icon: "icon-table-line" }, { id: "owner", header: "Owner", icon: "icon-user-circle-line", sortable: true }, { id: "budget", header: "Budget", align: "right", width: "auto" }], $label: "header icons, auto width" },
      { columns: [{ id: "name", header: "Project", width: "180px" }, { id: "owner", header: "Owner" }, { id: "status", header: "Status", width: "20%" }], $label: "fixed and filling columns" },
      { columns: [{ id: "name", header: "Project", cell: (row: { name: string }) => row.name.toUpperCase() }, { id: "status", header: "Status", cells: { Live: "● Live", Blocked: "■ Blocked" } }], $label: "cell functions and a layer per value" },
      { columns: [{ id: "name", header: "Project", onOpen: noop }, { id: "owner", header: "Owner", onOpen: noop, openLabel: "View" }], $label: "Open buttons" },
      { editable: true, onCellCommit: noop, $label: "editable, commits to the parent" },
      { editable: true, columns: contentColumns, $label: "editable: each content's editor type" },
      { editable: true, columns: [{ id: "due", header: "Due" }, { id: "budget", header: "Budget", align: "right" }, { id: "tags", header: "Tags", content: "tag" }, { id: "name", header: "Project", cell: (row: { name: string }) => row.name }, { id: "status", header: "Status", cells: { Live: "● Live" } }], $label: "editable: dates, numbers, tags, a cell function, a layer set" },
      { columns: [
        { id: "name", header: "Project", edit: true },
        { id: "status", header: "Status", edit: "select" },
        { id: "tags", header: "Tags", content: "tag", edit: "tags" },
        { id: "due", header: "Due", edit: "date" },
        { id: "budget", header: "Budget", align: "right", edit: "number" },
      ], $label: "shorthand editors" },
      { columns: [
        { id: "name", header: "Project", edit: { value: (row: { name: string }) => row.name, onCommit: noop, disabled: (row: { id: string }) => row.id === "mobile", "aria-label": "Project name" }, onOpen: noop },
        { id: "owner", header: "Owner", content: "avatar", mediaField: "photo", edit: { type: "select", value: (row: { owner: string }) => row.owner, options: [{ value: "Ava Chen", label: "Ava Chen" }], onCommit: noop } },
      ], $label: "full editors, a locked row, an Open button" },
      { editable: true, selectable: true, selectedIds: ["tokens"], bulkActions, onRowClick: noop, sort: { columnId: "name", direction: "asc" }, caption: "Projects", $label: "everything at once" },
    ],
  },
  TableText: {
    base: { children: "Zen website" },
    cases: [
      { caption: "Ava Chen" },
      { caption: { $: "em", children: "Ava Chen" }, $label: "node caption" },
      { bold: true, caption: "Ava Chen", $label: "bold with a caption" },
      { caption: "", $label: "empty caption: none" },
      { children: [{ $: "strong", children: "Zen" }, " website"], $label: "node label" },
      { id: "dropped", class: "dropped", "data-testid": "text", $label: "only data-* reach the root" },
    ],
  },
  TableMedia: {
    base: { media: { $: "Avatar", size: "xs", alt: "", children: "AC" }, children: "Ava Chen" },
    slots: ["media"],
    cases: [
      { caption: "Product Designer" },
      { caption: { $: "em", children: "Product Designer" }, bold: true, $label: "node caption, bold" },
      { media: { $: "DockIcon", icon: "icon-home-03-line", size: "sm", theme: "blue", background: "subtle" }, caption: "Website", $label: "a Dock Icon" },
      { media: { $: "Icon", name: "icon-face-smile-line", size: "base", decorative: true }, $label: "an Icon" },
      { "data-testid": "media", title: "dropped", $label: "only data-* reach the root" },
    ],
  },
  TableTrend: {
    base: { trend: "up", children: "+12%" },
    cases: [
      { trend: "down", children: "-8%" },
      { trend: "neutral", children: { $: "strong", children: "0%" }, $label: "node text" },
      { "data-testid": "trend", id: "dropped", $label: "only data-* reach the Badge" },
    ],
  },
  TableBadges: {
    base: { children: [{ $: "Badge", size: "medium", theme: "green", background: "subtle", children: "Live" }, { $: "Badge", size: "medium", children: "Beta" }] },
    cases: [{ "data-testid": "badges", class: "dropped", $label: "only data-* reach the root" }],
  },
  TableTags: {
    base: { children: [{ $: "Tag", children: "web" }, { $: "Tag", children: "brand" }] },
    cases: [{ "data-testid": "tags", $label: "data-* reach the root" }],
  },
  TableActions: {
    base: { children: { $: "IconButton", appearance: "flat", level: "primary", size: "md", icon: "icon-dots-horizontal-line", "aria-label": "Open Zen website", tooltip: false } },
    cases: [{ "data-testid": "actions", $label: "data-* reach the root" }],
  },
} satisfies ParitySpec;
