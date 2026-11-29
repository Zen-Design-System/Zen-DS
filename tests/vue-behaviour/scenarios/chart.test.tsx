/**
 * Wave 3, group 4: the chart family (tests/vue-behaviour/harness.ts). A chart picks its active item under the pointer
 * and with the keys (←/→ or ↑/↓, Home/End) once the plot has focus; a cartesian chart's Tooltip shows at once (no delay)
 * and is shifted inside the chart at its edges (measure.ts placeTip, shared by both libraries). The line, bar, stack,
 * area, grouped and combo charts show their active item only under the pointer or the keyboard: a click on a sector
 * moves the pointer away after it (the harness parks it), which hands the active item back. A ChartCard's range switch
 * changes the series its chart draws. GaugeChart has nothing to pick, so it has no scenario.
 *
 * Steps hover HTML columns and rows, never an SVG slice or ring: a hover aims at an element's centre, which for an arc
 * can lie in the hole. The plot is focused with {Tab} (the first stop in the screen), so it matches :focus-visible.
 */
import { h } from "vue";
import * as R from "../../../src/index";
import * as V from "../../../platforms/vue/src/index";
import { reactState, vueState, type Scenario } from "../harness";
import { describeBehaviour } from "../suite";

const expenses: Record<string, { label: string; value: number }[]> = {
  Quarterly: [{ label: "Q1", value: 9200 }, { label: "Q2", value: 14800 }, { label: "Q3", value: 12600 }, { label: "Q4", value: 23400 }],
  Monthly: [{ label: "Jul", value: 4100 }, { label: "Aug", value: 5200 }, { label: "Sep", value: 3900 }, { label: "Oct", value: 6100 }, { label: "Nov", value: 7400 }, { label: "Dec", value: 9900 }],
  Weekly: [{ label: "W1", value: 1200 }, { label: "W2", value: 1900 }, { label: "W3", value: 1500 }, { label: "W4", value: 2300 }],
};
const ranges = Object.keys(expenses).map((id) => ({ id, label: id }));
const forecast = [...expenses.Quarterly.slice(0, 3), { label: "Q4", value: 23400, projected: true }];
const targets = [{ label: "Design", value: 18400, target: 24000 }, { label: "Engineering", value: 31200, target: 30000 }, { label: "Research", value: 7400, target: 12000 }];
const series = [{ id: "dev", label: "Development" }, { id: "research", label: "Research" }, { id: "marketing", label: "Marketing" }];
const budget = [
  { label: "Q1", values: { dev: 8000, research: 3000, marketing: 4000 } },
  { label: "Q2", values: { dev: 9000, research: 4000, marketing: 5000 } },
  { label: "Q3", values: { dev: 7000, research: 3000, marketing: 4000 } },
  { label: "Q4", values: { dev: 10000, research: 2000, marketing: 3000 } },
];
const slices = [{ id: "dev", label: "Development", value: 34000 }, { id: "research", label: "Research", value: 13000 }, { id: "marketing", label: "Marketing", value: 16000 }];
const rings = [{ id: "dev", label: "Development", value: 72 }, { id: "research", label: "Research", value: 58 }, { id: "marketing", label: "Marketing", value: 81 }];
const heatRows = ["9 am", "1 pm", "5 pm"];
const heatColumns = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const heatValues = [[38, 41, 40, 39, 35], [71, 74, 72, 70, 61], [42, 44, 43, 41, 22]];
const clients = [{ label: "Northwind", value: 96400 }, { label: "Globex", value: 71200 }, { label: "Initech", value: 48800 }, { label: "Umbrella", value: 22100 }];
const goals = [{ label: "Revenue", value: 798000, target: 900000 }, { label: "New clients", value: 24, target: 20 }, { label: "Utilisation", value: 76, target: 85, max: 100 }];
const stages = [{ label: "Leads", value: 1280 }, { label: "Qualified", value: 640 }, { label: "Proposal", value: 210 }, { label: "Signed", value: 84 }];
const hours = [
  { label: "Jun", values: { billable: 980, internal: 310 } },
  { label: "Jul", values: { billable: 1040, internal: 280 } },
  { label: "Aug", values: { billable: 860, internal: 330 } },
  { label: "Sep", values: { billable: 1120, internal: 260 } },
];
const hourSeries = [{ id: "billable", label: "Billable" }, { id: "internal", label: "Internal" }];
const invoiced = [
  { label: "Jul", values: { invoiced: 88200, collected: 71400 } },
  { label: "Aug", values: { invoiced: 94100, collected: 90300 } },
  { label: "Sep", values: { invoiced: 105700, collected: 88300 } },
];
const invoiceSeries = [{ id: "invoiced", label: "Invoiced" }, { id: "collected", label: "Collected" }];
const combo = [{ label: "Jul", bar: 88200, line: 62 }, { label: "Aug", bar: 94100, line: 71 }, { label: "Sep", bar: 105700, line: 68 }, { label: "Oct", bar: 99800, line: 74 }];

const sector = ".zen-chart__sector";

export const scenarios: Scenario[] = [
  {
    name: "ChartCard: the range switch changes the series its chart draws; the chevron opens the report",
    react: (record) => reactState("Quarterly", (range, set) => (
      <R.ChartCard title="Expenses" ranges={ranges} range={range} onRangeChange={(id) => { record("rangeChange", id); set(id); }} onOpen={() => record("open")} metricLabel="Spent this year" value="$60.0K">
        <R.LineChart aria-label={`Expenses, ${range.toLowerCase()}`} data={expenses[range]} format="currency" />
      </R.ChartCard>
    )),
    vue: (record) => vueState("Quarterly", (range, set) => h(V.ChartCard, {
      title: "Expenses", ranges, range, onRangeChange: (id: string) => { record("rangeChange", id); set(id); }, onOpen: () => record("open"), metricLabel: "Spent this year", value: "$60.0K",
    }, () => h(V.LineChart, { "aria-label": `Expenses, ${range.toLowerCase()}`, data: expenses[range], format: "currency" }))),
    steps: [{ click: ".zen-segmented__item", nth: 1 }, { click: ".zen-segmented__item", nth: 2 }, { click: "[aria-label='Open report']" }],
  },
  {
    name: "LineChart: a point under the pointer shows its dot and Tooltip; the keys move it once the plot has focus",
    react: () => <R.LineChart aria-label="Expenses" data={expenses.Quarterly} format="currency" label="This year" compare={{ label: "Last year", values: [7544, 12136, 10332, 19188] }} />,
    vue: () => h(V.LineChart, { "aria-label": "Expenses", data: expenses.Quarterly, format: "currency", label: "This year", compare: { label: "Last year", values: [7544, 12136, 10332, 19188] } }),
    steps: [{ hover: sector, nth: 2 }, { hover: sector, nth: 0 }, { press: "{Tab}" }, { press: "{ArrowRight}" }, { press: "{End}" }],
  },
  {
    name: "BarChart: a bar under the pointer shows its Tooltip; a click moves the pointer away and hands it back",
    react: () => <R.BarChart aria-label="Expenses" data={forecast} format="currency" showAverage />,
    vue: () => h(V.BarChart, { "aria-label": "Expenses", data: forecast, format: "currency", showAverage: true }),
    steps: [{ hover: sector, nth: 3 }, { hover: sector, nth: 1 }, { click: sector, nth: 0 }],
  },
  {
    name: "BarChart horizontal: a row under the pointer turns active; ↑/↓ move it",
    react: () => <R.BarChart orientation="horizontal" aria-label="Budget by team" data={targets} format="currency" />,
    vue: () => h(V.BarChart, { orientation: "horizontal", "aria-label": "Budget by team", data: targets, format: "currency" }),
    steps: [{ hover: ".zen-chart__htrack", nth: 0 }, { press: "{Tab}" }, { press: "{ArrowDown}" }, { press: "{Home}" }],
  },
  {
    name: "StackBarChart: a column under the pointer shows its total, shifted inside the chart at the edge",
    react: () => <R.StackBarChart aria-label="Budget by quarter" data={budget} series={series} format="currency" />,
    vue: () => h(V.StackBarChart, { "aria-label": "Budget by quarter", data: budget, series, format: "currency" }),
    steps: [{ hover: sector, nth: 0 }, { hover: sector, nth: 3 }],
  },
  {
    name: "DonutChart: ←/→ and End pick a slice, the centre follows and the others dim",
    react: () => <R.DonutChart aria-label="Budget by department" data={slices} format="currency" />,
    vue: () => h(V.DonutChart, { "aria-label": "Budget by department", data: slices, format: "currency" }),
    steps: [{ press: "{Tab}" }, { press: "{ArrowRight}" }, { press: "{ArrowRight}" }, { press: "{End}" }],
  },
  {
    name: "RadialChart: ← from none picks the inner ring, Home the outer",
    react: () => <R.RadialChart aria-label="Budget spent" data={rings} />,
    vue: () => h(V.RadialChart, { "aria-label": "Budget spent", data: rings }),
    steps: [{ press: "{Tab}" }, { press: "{ArrowLeft}" }, { press: "{Home}" }],
  },
  {
    name: "HeatmapChart: a cell under the pointer shows its Tooltip; the arrows move in 2D",
    react: () => <R.HeatmapChart aria-label="Studio activity" rows={heatRows} columns={heatColumns} values={heatValues} format={(value) => `${value} h`} />,
    vue: () => h(V.HeatmapChart, { "aria-label": "Studio activity", rows: heatRows, columns: heatColumns, values: heatValues, format: (value: number) => `${value} h` }),
    steps: [{ hover: ".zen-chart__cell", nth: 9 }, { press: "{Tab}" }, { press: "{ArrowDown}" }, { press: "{Home}" }],
  },
  {
    name: "BarList: a row under the pointer turns active; ↓ and Home move it",
    react: () => <R.BarList aria-label="Revenue by client" data={clients} format="currency" headers={{ label: "Client", value: "Revenue" }} />,
    vue: () => h(V.BarList, { "aria-label": "Revenue by client", data: clients, format: "currency", headers: { label: "Client", value: "Revenue" } }),
    steps: [{ hover: ".zen-chart__list-row", nth: 2 }, { press: "{Tab}" }, { press: "{ArrowDown}" }, { press: "{Home}" }],
  },
  {
    name: "BulletChart: a goal under the pointer is picked (the others dim); a click keeps it with focus in the chart",
    react: () => <R.BulletChart aria-label="Quarter goals" data={goals} />,
    vue: () => h(V.BulletChart, { "aria-label": "Quarter goals", data: goals }),
    steps: [{ hover: ".zen-chart__bullet", nth: 1 }, { click: ".zen-chart__bullet", nth: 2 }, { press: "{ArrowUp}" }],
  },
  {
    name: "FunnelChart: a stage under the pointer is picked (the others dim); ↑ moves it once the funnel has focus",
    react: () => <R.FunnelChart aria-label="Leads to signed projects" data={stages} />,
    vue: () => h(V.FunnelChart, { "aria-label": "Leads to signed projects", data: stages }),
    steps: [{ hover: ".zen-chart__stage", nth: 1 }, { hover: ".zen-chart__stage", nth: 3 }, { press: "{Tab}" }, { press: "{ArrowUp}" }],
  },
  {
    name: "AreaChart: the period under the pointer shows its dots, rule and Tooltip on the dot's far side",
    react: () => <R.AreaChart aria-label="Logged hours" type="stacked" data={hours} series={hourSeries} />,
    vue: () => h(V.AreaChart, { "aria-label": "Logged hours", type: "stacked", data: hours, series: hourSeries }),
    steps: [{ hover: sector, nth: 3 }, { hover: sector, nth: 0 }, { click: sector, nth: 1 }],
  },
  {
    name: "GroupedBarChart: a group under the pointer reads every series in its Tooltip",
    react: () => <R.GroupedBarChart aria-label="Invoiced and collected" data={invoiced} series={invoiceSeries} format="currency" />,
    vue: () => h(V.GroupedBarChart, { "aria-label": "Invoiced and collected", data: invoiced, series: invoiceSeries, format: "currency" }),
    steps: [{ hover: sector, nth: 1 }, { press: "{Tab}" }, { press: "{ArrowRight}" }],
  },
  {
    name: "ComboChart: a period under the pointer reads both measures; its dot grows",
    react: () => <R.ComboChart aria-label="Revenue and margin" data={combo} barLabel="Revenue" lineLabel="Margin" format="currency" lineFormat="percent" lineMax={100} />,
    vue: () => h(V.ComboChart, { "aria-label": "Revenue and margin", data: combo, barLabel: "Revenue", lineLabel: "Margin", format: "currency", lineFormat: "percent", lineMax: 100 }),
    steps: [{ hover: sector, nth: 2 }, { hover: sector, nth: 3 }],
  },
];

describeBehaviour("chart", scenarios);
