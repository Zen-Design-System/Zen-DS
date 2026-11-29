/**
 * Wave 4, group 5: DashboardHeader and SliderField (tests/vue-behaviour/harness.ts); Shape draws and does nothing, so it
 * has no scenario. The control bar's Search takes typing, its actions report clicks and Submit moves the count; the
 * navigation row's crumb navigates and its action clears its count. SliderField steps with the arrows (Shift: ten
 * steps), Home and End; a click without a drag types an exact number (Enter applies it, Escape drops it) and focus goes
 * back to the slider; an uncontrolled one reads a comma as the decimal point, snaps to its step and pages by ten steps.
 */
import { h } from "vue";
import * as R from "../../../src/index";
import * as V from "../../../platforms/vue/src/index";
import { reactState, vueState, type Scenario } from "../harness";
import { describeBehaviour } from "../suite";

const trail = [{ id: "home", label: "Home", href: "#home" }, { id: "leave", label: "Leave requests" }];

export const scenarios: Scenario[] = [
  {
    name: "DashboardHeader control bar: the Search takes typing, Export reports a click, Submit (click, then Enter) moves the count",
    react: (record) => reactState(96, (count, set) => (
      <R.DashboardHeader
        search={<R.Search size="md" placeholder="Search leaves" onValueChange={(next) => record("search", next)} />}
        subheading={`${count} results`}
        actions={<>
          <R.Button level="tertiary" onClick={() => record("export")}>Export</R.Button>
          <R.Button level="primary" onClick={() => { record("submit"); set(count + 1); }}>Submit leave</R.Button>
        </>}
      />
    )),
    vue: (record) => vueState(96, (count, set) => h(V.DashboardHeader, { subheading: `${count} results` }, {
      search: () => h(V.Search, { size: "md", placeholder: "Search leaves", onValueChange: (next: string) => record("search", next) }),
      actions: () => [
        h(V.Button, { level: "tertiary", onClick: () => record("export") }, () => "Export"),
        h(V.Button, { level: "primary", onClick: () => { record("submit"); set(count + 1); } }, () => "Submit leave"),
      ],
    })),
    steps: [
      { click: ".zen-dashboard-header__search input" },
      { press: "annual" },
      { click: ".zen-dashboard-header__actions button", nth: 0 },
      { click: ".zen-dashboard-header__actions button", nth: 1 },
      { press: "{Enter}" },
    ],
  },
  {
    name: "DashboardHeader navigation: a crumb navigates, the action clears its count",
    react: (record) => reactState(3, (count, set) => (
      <R.DashboardHeader type="navigation"
        leading={<R.Breadcrumbs items={trail} onNavigate={(item, event) => { event.preventDefault(); record("navigate", item.id); }} />}
        trailing={<R.AppShellAction icon="icon-calendar-line" aria-label="Upcoming leave" count={count} onClick={() => { record("read"); set(0); }} />}
      />
    )),
    vue: (record) => vueState(3, (count, set) => h(V.DashboardHeader, { type: "navigation" }, {
      leading: () => h(V.Breadcrumbs, { items: trail, onNavigate: (item: { id: string }, event: Event) => { event.preventDefault(); record("navigate", item.id); } }),
      trailing: () => h(V.AppShellAction, { icon: "icon-calendar-line", "aria-label": "Upcoming leave", count, onClick: () => { record("read"); set(0); } }),
    })),
    steps: [{ click: ".zen-dashboard-header__leading a" }, { click: ".zen-app-shell-action button" }],
  },
  {
    name: "SliderField: a click types an exact number (Enter applies), arrows step (Shift ten), End and Home, Enter types and Escape drops it",
    react: (record) => reactState(0.4, (value, set) => (
      <R.SliderField label="Overlay Opacity" value={value} min={0} max={1} step={0.01} onValueChange={(next) => { record("valueChange", next); set(next); }} />
    )),
    vue: (record) => vueState(0.4, (value, set) => h(V.SliderField, {
      label: "Overlay Opacity", value, min: 0, max: 1, step: 0.01,
      onValueChange: (next: number) => { record("valueChange", next); set(next); },
    })),
    steps: [
      { click: ".zen-slider-field__control" },
      { press: "0.75{Enter}" },
      { press: "{ArrowRight}" },
      { press: "{Shift>}{ArrowUp}{/Shift}" },
      { press: "{End}" },
      { press: "{Home}" },
      { press: "{Enter}" },
      { press: "0.3" },
      { press: "{Escape}" },
    ],
  },
  {
    name: "SliderField uncontrolled: a typed number with a comma snaps to the step, Page Up and Page Down move ten steps",
    react: (record) => (
      <R.SliderField label="Duration" defaultValue={240} min={0} max={1000} step={10} formatValue={(next) => `${next} ms`} theme="accent" size="sm" onValueChange={(next) => record("valueChange", next)} />
    ),
    vue: (record) => h(V.SliderField, {
      label: "Duration", defaultValue: 240, min: 0, max: 1000, step: 10, formatValue: (next: number) => `${next} ms`, theme: "accent", size: "sm",
      onValueChange: (next: number) => record("valueChange", next),
    }),
    steps: [
      { click: ".zen-slider-field__control" },
      { press: "312,5{Enter}" },
      { press: "{PageUp}" },
      { press: "{PageDown}" },
      { press: "{PageDown}" },
      { press: "{ArrowLeft}" },
    ],
  },
];

describeBehaviour("dashboard-shape-slider", scenarios);
