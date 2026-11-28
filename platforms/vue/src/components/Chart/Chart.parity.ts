import type { ParitySpec } from "../../../parity";

/* The chart playground's data (src/platform/PlatformMobilePlaygrounds.tsx ChartPlayground) and the docs' examples. */
const points = [{ label: "Q1", value: 9200 }, { label: "Q2", value: 14800 }, { label: "Q3", value: 12600 }, { label: "Q4", value: 23400 }];
const monthly = [{ label: "Jul", value: 4100 }, { label: "Aug", value: 5200 }, { label: "Sep", value: 3900 }, { label: "Oct", value: 6100 }, { label: "Nov", value: 7400 }, { label: "Dec", value: 9900 }];
const forecast = [...points.slice(0, 3), { label: "Q4", value: 23400, projected: true }];
const targets = [{ label: "Design", value: 18400, target: 24000 }, { label: "Engineering", value: 31200, target: 30000 }, { label: "Research", value: 7400, target: 12000, projected: true }];
const dense = Array.from({ length: 12 }, (_, i) => ({ label: `M${i + 1}`, value: 1000 + ((i * 7919) % 5000) }));
const series = [{ id: "dev", label: "Development" }, { id: "research", label: "Research" }, { id: "marketing", label: "Marketing" }];
const budget = [
  { label: "Q1", values: { dev: 8000, research: 3000, marketing: 4000 } },
  { label: "Q2", values: { dev: 9000, research: 4000, marketing: 5000 } },
  { label: "Q3", values: { dev: 7000, research: 3000, marketing: 4000 } },
  { label: "Q4", values: { dev: 10000, research: 0, marketing: 3000 } },
];
const slices = [{ id: "dev", label: "Development", value: 34000 }, { id: "research", label: "Research", value: 13000 }, { id: "marketing", label: "Marketing", value: 16000 }, { id: "finance", label: "Finance", value: 10000 }, { id: "hr", label: "HR", value: 2500 }];
const rings = [{ id: "dev", label: "Development", value: 72 }, { id: "research", label: "Research", value: 58 }, { id: "marketing", label: "Marketing", value: 81 }];
const heatRows = ["9 am", "11 am", "1 pm", "3 pm", "5 pm"];
const heatColumns = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const heatValues = [[38, 41, 40, 39, 35], [71, 74, 72, 70, 61], [52, 55, 53, 51, 44], [70, 75, 73, 71, 48], [42, 44, 43, 41, 22]];
const clients = [{ label: "Northwind", value: 96400 }, { label: "Globex", value: 71200 }, { label: "Initech", value: 48800 }, { label: "Umbrella", value: 22100 }];
const goals = [{ label: "Revenue", value: 798000, target: 900000 }, { label: "New clients", value: 24, target: 20 }, { label: "Utilisation", value: 76, target: 85, max: 100 }];
const stages = [{ label: "Leads", value: 1280 }, { label: "Qualified", value: 640 }, { label: "Proposal", value: 210 }, { label: "Signed", value: 84 }];
const hours = [
  { label: "Jun", values: { billable: 980, internal: 310, admin: 120 } },
  { label: "Jul", values: { billable: 1040, internal: 280, admin: 140 } },
  { label: "Aug", values: { billable: 860, internal: 330, admin: 110 } },
  { label: "Sep", values: { billable: 1120, internal: 260, admin: 150 } },
];
const hourSeries = [{ id: "billable", label: "Billable" }, { id: "internal", label: "Internal" }, { id: "admin", label: "Admin" }];
const invoiced = [
  { label: "Jul", values: { invoiced: 88200, collected: 71400 } },
  { label: "Aug", values: { invoiced: 94100, collected: 90300 } },
  { label: "Sep", values: { invoiced: 105700, collected: 88300 } },
];
const invoiceSeries = [{ id: "invoiced", label: "Invoiced" }, { id: "collected", label: "Collected" }];
const combo = [{ label: "Jul", bar: 88200, line: 62 }, { label: "Aug", bar: 94100, line: 71 }, { label: "Sep", bar: 105700, line: 68 }, { label: "Oct", bar: 99800, line: 74 }];
const money = (value: number) => (value === 0 ? "0" : `$${Math.round(value / 100) / 10}K`);
const ranges = [{ id: "Quarterly", label: "Quarterly" }, { id: "Monthly", label: "Monthly" }, { id: "Weekly", label: "Weekly" }];
const open = () => undefined;
const line = { $: "LineChart", "aria-label": "Expense trends, quarterly", data: points, format: "currency" };

export default {
  LineChart: {
    base: { "aria-label": "Expense trends, quarterly", data: points },
    cases: [
      { initialIndex: 2, $label: "an active point: its dot and Tooltip" },
      { initialIndex: 9, compare: { label: "Plan", values: [8000, 15000, 14000, 20000] }, $label: "an index past the end: the last point, both values in the Tooltip" },
      { format: "currency", label: "This year", compare: { label: "Last year", values: [7544, 12136, 10332, 19188] }, $label: "a comparison with its legend" },
      { compare: { label: "Plan", values: [8000, 15000] }, showLegend: false, $label: "a short comparison, no legend" },
      { compare: { label: "Plan", values: [8000, 15000, 14000, 20000] }, legendPosition: "top", curve: "linear", fill: "none" },
      { data: monthly, format: money, height: 200, class: "expenses", "data-testid": "line" },
      { data: dense, showAverage: true, format: "percent" },
      { currency: "EUR", showAverage: true },
      { format: "currency", currency: "CHF" },
      { data: [], $label: "no data" },
      { data: [{ label: "Only", value: 0 }], $label: "one point at zero" },
    ],
  },
  BarChart: {
    base: { "aria-label": "Expenses, quarterly", data: forecast, format: "currency" },
    cases: [
      { orientation: "horizontal", data: targets, $label: "horizontal bars with targets, the last closed active" },
      { orientation: "horizontal", data: targets, showAverage: true, palette: "secondary" },
      { orientation: "horizontal", data: points, initialIndex: 1, color: "#0090ff", activeColor: "#111", class: "budget" },
      { data: targets, showAverage: true, $label: "vertical targets and an average" },
      { initialIndex: 3, $label: "an active projected bar and its Tooltip" },
      { data: targets, initialIndex: 0, $label: "an active bar with a target" },
      { data: dense, color: "#30a46c", "data-testid": "bars" },
      { data: [], $label: "no data" },
      { orientation: "horizontal", data: [], $label: "horizontal, no data" },
    ],
  },
  StackBarChart: {
    base: { "aria-label": "Budget allocation by quarter", data: budget, series, format: "currency" },
    cases: [
      { series: [{ id: "dev", label: "Development", color: "#0090ff" }, ...series.slice(1)], showAverage: true, legendPosition: "top" },
      { initialIndex: 3, $label: "an active column and its total" },
      { data: [], $label: "no data" },
      { height: 300, class: "stack", "data-testid": "stack" },
    ],
  },
  DonutChart: {
    base: { "aria-label": "This year's budget by department", data: slices, format: "currency" },
    cases: [
      { size: "small" }, { size: "lg" }, { size: "xlarge" }, { size: 150 }, { size: 300 },
      { value: "$75.5K", label: "Budget in 2026", $label: "value and label as text" },
      { value: { $: "strong", children: "75%" }, label: { $: "em", children: "of the plan" }, $label: "value and label as nodes" },
      { totalPosition: "start", label: "Invoiced in Q3" },
      { totalPosition: "start", showLegend: false, size: "large" },
      { data: [{ id: "only", label: "Only", value: 10 }, { id: "zero", label: "Zero", value: 0 }], $label: "one slice drawn as a full ring" },
      { data: [{ id: "a", label: "A", value: 0 }], $label: "a zero total" },
      { data: [{ id: "a", label: "A", value: 5, color: "#0090ff" }, { id: "b", label: "B", value: 95 }], palette: "secondary" },
      { legendPosition: "end", class: "donut", "data-testid": "donut" },
    ],
  },
  RadialChart: {
    base: { "aria-label": "Budget spent by department", data: rings },
    cases: [
      { size: "small" }, { size: "xl" }, { size: 200 },
      { max: 200, format: "compact" },
      { currency: "VND" },
      { value: "72%", label: "Development", $label: "value and label as text" },
      { value: { $: "strong", children: "3 of 4" }, label: { $: "em", children: "on track" }, $label: "value and label as nodes" },
      { data: [], $label: "no data" },
      { data: [{ id: "a", label: "A", value: 0 }, { id: "b", label: "B", value: 140, color: "#0090ff" }], $label: "a zero ring and an overfull one" },
      { legendPosition: "end", class: "rings", "data-testid": "radial" },
    ],
  },
  HeatmapChart: {
    base: { "aria-label": "Studio activity by weekday and hour", rows: heatRows, columns: heatColumns, values: heatValues },
    cases: [
      { max: 100, format: (value: number) => `${value} h` },
      { values: [[1, 2], [3]], $label: "short rows read zero" },
      { rows: [], columns: [], values: [], $label: "no data" },
      { class: "heat", "data-testid": "heat" },
    ],
  },
  BarList: {
    base: { "aria-label": "Revenue by client, 2026 so far", data: clients, format: "currency" },
    cases: [
      { headers: { label: "Client", value: "Revenue" } },
      { initialIndex: 2 },
      { initialIndex: 9, $label: "an index past the end picks the last" },
      { data: [{ label: "A", value: 0 }, { label: "B", value: -4 }], $label: "no leader" },
      { data: [], $label: "no data" },
      { class: "ranking", "data-testid": "list" },
    ],
  },
  BulletChart: {
    base: { "aria-label": "Quarter goals, Q3 2026", data: goals },
    cases: [
      { initialIndex: 1, actualLabel: "Now", targetLabel: "Goal" },
      { format: (value: number, row: { label: string }) => (row.label === "Utilisation" ? `${value}%` : String(value)) },
      { format: "currency", currency: "USD" },
      { data: [{ label: "Empty", value: 0, target: 0 }], $label: "a zero goal" },
      { data: [], $label: "no data" },
      { class: "goals", "data-testid": "bullet" },
    ],
  },
  GaugeChart: {
    base: { "aria-label": "Billable share of logged hours, September 2026", value: 82 },
    cases: [
      { target: 85, actualLabel: "Billable" },
      { target: 85, caption: "On track", $label: "a text caption" },
      { target: 85, caption: { $: "em", children: "On track" }, $label: "a node caption" },
      { value: 1052, max: 1280, format: "compact", target: 1100, size: 320 },
      { value: 140, $label: "past max" },
      { value: 0, target: 120, $label: "zero, a target past max" },
      { value: Number.NaN, target: Number.NaN, $label: "not a number" },
      { showLegend: true, legendPosition: "end", currency: "EUR" },
      { target: 50, showLegend: false },
      { class: "gauge", "data-testid": "gauge" },
    ],
  },
  FunnelChart: {
    base: { "aria-label": "Leads to signed projects, Q3 2026", data: stages },
    cases: [
      { initialIndex: 2 },
      { initialIndex: 0, format: "percent" },
      { data: [{ label: "Only", value: 0 }], $label: "a single stage at zero" },
      { data: [], $label: "no data" },
      { class: "funnel", "data-testid": "funnel" },
    ],
  },
  AreaChart: {
    base: { "aria-label": "Logged hours, Jun – Sep 2026", data: hours, series: hourSeries },
    cases: [
      { initialIndex: 0, $label: "an active period: its dot, rule and Tooltip after the dot" },
      { type: "stacked", initialIndex: 3, $label: "stacked, the last period: the total in a Tooltip before the dot" },
      { type: "stacked", format: "compact" },
      { type: "stacked", series: [{ id: "billable", label: "Billable", color: "#0090ff" }, ...hourSeries.slice(1)], palette: "secondary" },
      { showLegend: true, legendPosition: "top" },
      { type: "stacked", showLegend: false },
      { data: [], $label: "no data" },
      { series: [], $label: "no series" },
      { height: 200, class: "hours", "data-testid": "area" },
    ],
  },
  GroupedBarChart: {
    base: { "aria-label": "Invoiced and collected, Q3 2026", data: invoiced, series: invoiceSeries, format: "currency" },
    cases: [
      { initialIndex: 1, $label: "an active group: every series' value in the Tooltip" },
      { series: [...invoiceSeries, { id: "written-off", label: "Written off", color: "#e5484d" }] },
      { data: [], $label: "no data" },
      { series: [], $label: "no series" },
      { height: 200, class: "grouped", "data-testid": "grouped" },
    ],
  },
  ComboChart: {
    base: { "aria-label": "Revenue and margin, Jul – Oct 2026", data: combo, barLabel: "Revenue", lineLabel: "Margin", format: "currency" },
    cases: [
      { initialIndex: 2, $label: "an active period: both values in the Tooltip" },
      { lineFormat: "percent", lineMax: 100 },
      { lineFormat: (value: number) => `${value} pts`, currency: "EUR" },
      { data: [], $label: "no data" },
      { data: [{ label: "A", bar: 0, line: 0 }], $label: "zeros" },
      { height: 200, class: "combo", "data-testid": "combo" },
    ],
  },
  ChartCard: {
    base: { title: "Expense Trends", children: line },
    cases: [
      { hint: "Invoiced work, from the billing export.", $label: "a hint in a Tooltip" },
      { hint: { $: "em", children: "From the billing export." }, onOpen: open, $label: "a hint node beside the chevron" },
      { onOpen: open, $label: "the open chevron" },
      { onOpen: open, openLabel: "Open the expense report" },
      { ranges, $label: "ranges, uncontrolled" },
      { ranges, range: "Monthly", rangesFullWidth: false, $label: "ranges, controlled, hugging" },
      { ranges: [], $label: "no ranges" },
      { metricLabel: "Invoiced so far in 2026", value: "$4,346.00" },
      { value: 0, $label: "a zero value shows" },
      { metricLabel: { $: "em", children: "Invoiced" }, value: { $: "strong", children: "$4,346.00" }, $label: "metric label and value as nodes" },
      { title: { $: "span", children: "Expense Trends" }, $label: "a title node" },
      { icon: { $: "Icon", name: "icon-plus-line" }, $label: "an icon node" },
      { headingLevel: 2 }, { headingLevel: 4 },
      { theme: "solid", color: "neutral" },
      { theme: "border", surface: "alt", spacing: "sm" },
      { span: 8, rowSpan: 2, id: "expenses", class: "hero", "data-testid": "chart-card" },
      { children: { $: "EmptyState", title: "No expenses yet", description: "Expenses show here once they are logged." }, $label: "an Empty State one level below the title" },
      { headingLevel: 2, children: { $: "EmptyState", title: "No expenses yet" }, $label: "an Empty State under an h2 card" },
      { children: { $: "DonutChart", "aria-label": "Budget", data: slices }, onOpen: open, ranges, range: "Weekly", metricLabel: "Spent", value: "$75.5K" },
    ],
  },
} satisfies ParitySpec;
