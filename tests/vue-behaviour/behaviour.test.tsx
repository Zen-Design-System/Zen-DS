/**
 * The Vue port behaves as React (Code view P4, user 2026-11-28): every interactive component ported so far gets one
 * short scenario, played with both libraries (tests/vue-behaviour/harness.ts). After each step the DOM (with live
 * values, checked states and focus) and the events the screen received must match.
 */
import { useState, type ReactElement } from "react";
import { defineComponent, h, shallowRef, type PropType, type VNode } from "vue";
import { describe, expect, it } from "vitest";
import * as R from "../../src/index";
import * as V from "../../platforms/vue/src/index";
import { describeStep, play, type Scenario } from "./harness";

/** State a scenario's screen keeps (a controlled component's parent), the same in both libraries. */
function ReactState<T>({ initial, render }: { initial: T; render: (value: T, set: (next: T) => void) => ReactElement }) {
  const [value, setValue] = useState(initial);
  return render(value, setValue);
}
const reactState = <T,>(initial: T, render: (value: T, set: (next: T) => void) => ReactElement) => <ReactState initial={initial} render={render} />;

const VueState = defineComponent({
  props: {
    initial: { type: null as unknown as PropType<unknown> },
    render: { type: Function as PropType<(value: unknown, set: (next: unknown) => void) => VNode>, required: true },
  },
  setup(props) {
    const value = shallowRef(props.initial);
    return () => props.render(value.value, (next) => { value.value = next; });
  },
});
const vueState = <T,>(initial: T, render: (value: T, set: (next: T) => void) => VNode) => h(VueState, { initial, render: render as (value: unknown, set: (next: unknown) => void) => VNode });

const plans = [{ value: "free", label: "Free" }, { value: "team", label: "Team" }, { value: "business", label: "Business" }];
const sections = [{ id: "overview", label: "Overview" }, { id: "billing", label: "Billing" }, { id: "team", label: "Team" }];
const views = [{ id: "day", label: "Day" }, { id: "week", label: "Week" }, { id: "month", label: "Month" }];
const swatches = [{ value: "#e5484d", label: "Red" }, { value: "#0090ff", label: "Blue" }, { value: "#30a46c", label: "Green" }];
const trail = [
  { id: "home", label: "Home", href: "#home" },
  { id: "projects", label: "Projects", href: "#projects" },
  { id: "zen", label: "Zen", href: "#zen" },
  { id: "tokens", label: "Tokens", href: "#tokens" },
  { id: "colour", label: "Colour" },
];
const checkout = [{ id: "cart", title: "Cart" }, { id: "address", title: "Address" }, { id: "pay", title: "Pay" }];
const destinations = [
  { id: "home", label: "Home", icon: "icon-home-03-line" as const },
  { id: "search", label: "Search", icon: "icon-search-line" as const },
  { id: "profile", label: "Profile", icon: "icon-user-line" as const },
];
const back = (record: (event: string) => void) => ({ icon: "icon-chevron-left-line-medium" as const, label: "Back", onClick: () => record("back") });
const share = (record: (event: string) => void) => ({ icon: "icon-share-01-line" as const, label: "Share", onClick: () => record("share") });
type Upload = { id: string; name: string; size?: string; state?: "uploaded" };
const uploaded = (files: File[]): Upload[] => files.map((file) => ({ id: file.name, name: file.name, size: `${file.size} B`, state: "uploaded" }));

const scenarios: Scenario[] = [
  {
    name: "Button: a click and Enter press it",
    react: (record) => <R.Button onClick={() => record("click")}>Save</R.Button>,
    vue: (record) => h(V.Button, { onClick: () => record("click") }, () => "Save"),
    steps: [{ click: "button" }, { press: "{Enter}" }],
  },
  {
    name: "Card: a clickable card takes a click, Enter and Space",
    react: (record) => <R.Card onClick={(event) => record("click", event)} aria-label="Open the report">Weekly report</R.Card>,
    vue: (record) => h(V.Card, { onClick: (event: Event) => record("click", event), "aria-label": "Open the report" }, () => "Weekly report"),
    steps: [{ click: ".zen-card" }, { press: "{Enter}" }, { press: " " }],
  },
  {
    name: "Accordion: the header opens and closes the panel",
    react: (record) => <R.Accordion title="Shipping" onExpandedChange={(expanded) => record("expandedChange", expanded)}>Arrives in two days.</R.Accordion>,
    vue: (record) => h(V.Accordion, { title: "Shipping", onExpandedChange: (expanded: boolean) => record("expandedChange", expanded) }, () => "Arrives in two days."),
    steps: [{ click: ".zen-accordion__trigger" }, { press: "{Enter}" }, { press: " " }],
  },
  {
    name: "Checkbox: a click and Space flip it",
    react: (record) => <R.Checkbox label="Remember me" onCheckedChange={(checked) => record("checkedChange", checked)} />,
    vue: (record) => h(V.Checkbox, { label: "Remember me", onCheckedChange: (checked: boolean) => record("checkedChange", checked) }),
    steps: [{ click: ".zen-checkbox" }, { press: " " }],
  },
  {
    name: "Checkbox: an indeterminate box checks on a click",
    react: (record) => reactState(false, (checked, set) => <R.Checkbox label="All files" checked={checked} indeterminate={!checked} onCheckedChange={(next) => { record("checkedChange", next); set(next); }} />),
    vue: (record) => vueState(false, (checked, set) => h(V.Checkbox, { label: "All files", checked, indeterminate: !checked, onCheckedChange: (next: boolean) => { record("checkedChange", next); set(next); } })),
    steps: [{ click: ".zen-checkbox" }, { click: ".zen-checkbox" }],
  },
  {
    name: "RadioButton: a native group follows a click and arrow keys",
    react: (record) => (
      <div>{plans.map((plan, index) => <R.RadioButton key={plan.value} name="plan" value={plan.value} label={plan.label} defaultChecked={index === 0} onCheckedChange={(checked) => record(`checkedChange ${plan.value}`, checked)} />)}</div>
    ),
    vue: (record) => h("div", plans.map((plan, index) => h(V.RadioButton, { key: plan.value, name: "plan", value: plan.value, label: plan.label, defaultChecked: index === 0, onCheckedChange: (checked: boolean) => record(`checkedChange ${plan.value}`, checked) }))),
    steps: [{ click: ".zen-radio-button", nth: 1 }, { press: "{ArrowDown}" }, { press: "{ArrowUp}" }],
  },
  {
    name: "RadioButton: a controlled group keeps its choice when the parent refuses one",
    react: (record) => reactState("free", (chosen, set) => (
      <div>{plans.map((plan) => <R.RadioButton key={plan.value} name="billing" value={plan.value} label={plan.label} checked={chosen === plan.value} onCheckedChange={() => { record("choose", plan.value); if (plan.value !== "team") set(plan.value); }} />)}</div>
    )),
    vue: (record) => vueState("free", (chosen, set) => h("div", plans.map((plan) => h(V.RadioButton, { key: plan.value, name: "billing", value: plan.value, label: plan.label, checked: chosen === plan.value, onCheckedChange: () => { record("choose", plan.value); if (plan.value !== "team") set(plan.value); } })))),
    steps: [{ click: ".zen-radio-button", nth: 1 }, { click: ".zen-radio-button", nth: 2 }],
  },
  {
    name: "Toggle: a click and Space flip the switch",
    react: (record) => <R.Toggle label="Wi-Fi" onCheckedChange={(checked) => record("checkedChange", checked)} />,
    vue: (record) => h(V.Toggle, { label: "Wi-Fi", onCheckedChange: (checked: boolean) => record("checkedChange", checked) }),
    steps: [{ click: ".zen-toggle-button" }, { press: " " }, { click: ".zen-toggle__label" }],
  },
  {
    name: "ToggleListItem: the row and its switch flip it",
    react: (record) => <R.List><R.ToggleListItem title="Bluetooth" onCheckedChange={(checked) => record("checkedChange", checked)} /></R.List>,
    vue: (record) => h(V.List, null, () => h(V.ToggleListItem, { title: "Bluetooth", onCheckedChange: (checked: boolean) => record("checkedChange", checked) })),
    steps: [{ click: ".zen-list-item__wrapper" }, { click: ".zen-toggle-button" }, { press: " " }],
  },
  {
    name: "Rating: a star takes a click, arrow keys move the rating",
    react: (record) => <R.Rating aria-label="Rate the course" defaultValue={2} onValueChange={(value) => record("valueChange", value)} />,
    vue: (record) => h(V.Rating, { "aria-label": "Rate the course", defaultValue: 2, onValueChange: (value: number) => record("valueChange", value) }),
    steps: [{ click: ".zen-rating__star", nth: 3 }, { press: "{ArrowLeft}" }, { press: "{ArrowLeft}" }],
  },
  {
    name: "OpinionScale: a face takes a click, arrow keys move the choice",
    react: (record) => <R.OpinionScale scale={3} aria-label="How was your stay?" onValueChange={(value) => record("valueChange", value)} />,
    vue: (record) => h(V.OpinionScale, { scale: 3, "aria-label": "How was your stay?", onValueChange: (value: string) => record("valueChange", value) }),
    steps: [{ click: ".zen-opinion-item", nth: 0 }, { press: "{ArrowRight}" }],
  },
  {
    name: "ColorSelector: a swatch takes a click, arrow keys move the choice",
    react: (record) => reactState("#e5484d", (value, set) => <R.ColorSelector aria-label="Label colour" colors={swatches} value={value} onValueChange={(next) => { record("valueChange", next); set(next); }} />),
    vue: (record) => vueState("#e5484d", (value, set) => h(V.ColorSelector, { "aria-label": "Label colour", colors: swatches, value, onValueChange: (next: string) => { record("valueChange", next); set(next); } })),
    steps: [{ click: ".zen-color-swatch", nth: 1 }, { press: "{ArrowRight}" }, { press: "{ArrowLeft}" }],
  },
  {
    name: "Segmented: a click picks a segment, Enter picks the focused one",
    react: (record) => <R.Segmented aria-label="Range" options={views} defaultValue="day" onValueChange={(value) => record("valueChange", value)} />,
    vue: (record) => h(V.Segmented, { "aria-label": "Range", options: views, defaultValue: "day", onValueChange: (value: string) => record("valueChange", value) }),
    steps: [{ click: ".zen-segmented__item", nth: 2 }, { press: "{Shift>}{Tab}{/Shift}" }, { press: "{Enter}" }],
  },
  {
    name: "Tabs: a click and the arrow, Home and End keys move the selection",
    react: (record) => <R.Tabs aria-label="Account" items={sections} defaultValue="overview" onValueChange={(value) => record("valueChange", value)} />,
    vue: (record) => h(V.Tabs, { "aria-label": "Account", items: sections, defaultValue: "overview", onValueChange: (value: string) => record("valueChange", value) }),
    steps: [{ click: "[role=tab]", nth: 1 }, { press: "{ArrowRight}" }, { press: "{ArrowRight}" }, { press: "{Home}" }, { press: "{End}" }],
  },
  {
    name: "Slider: Tab focuses the thumb, arrow keys and End move it",
    react: (record) => <R.Slider aria-label="Volume" defaultValue={50} step={10} showLimits onValueChange={(value) => record("valueChange", value)} />,
    vue: (record) => h(V.Slider, { "aria-label": "Volume", defaultValue: 50, step: 10, showLimits: true, onValueChange: (value: number) => record("valueChange", value) }),
    steps: [{ press: "{Tab}" }, { press: "{ArrowRight}" }, { press: "{ArrowRight}" }, { press: "{End}" }, { press: "{Home}" }],
  },
  {
    name: "Tag: Remove takes the tag out",
    react: (record) => reactState(["Design", "Research"], (tags, set) => (
      <div>{tags.map((tag) => <R.Tag key={tag} remove onRemove={() => { record("remove", tag); set(tags.filter((other) => other !== tag)); }}>{tag}</R.Tag>)}</div>
    )),
    vue: (record) => vueState(["Design", "Research"], (tags, set) => h("div", tags.map((tag) => h(V.Tag, { key: tag, remove: true, onRemove: () => { record("remove", tag); set(tags.filter((other) => other !== tag)); } }, () => tag)))),
    steps: [{ click: ".zen-tag__remove", nth: 0 }, { click: ".zen-tag__remove", nth: 0 }],
  },
  {
    name: "Badge: Remove takes the badge out",
    react: (record) => reactState(true, (shown, set) => (shown ? <R.Badge remove onRemove={() => { record("remove"); set(false); }}>Beta</R.Badge> : <span>Removed</span>)),
    vue: (record) => vueState(true, (shown, set) => (shown ? h(V.Badge, { remove: true, onRemove: () => { record("remove"); set(false); } }, () => "Beta") : h("span", "Removed"))),
    steps: [{ click: "button" }],
  },
  {
    name: "Breadcrumbs: … shows the hidden crumbs, a crumb navigates",
    react: (record) => <R.Breadcrumbs items={trail} maxItems={3} onNavigate={(item, event) => { event.preventDefault(); record("navigate", item.id); }} />,
    vue: (record) => h(V.Breadcrumbs, { items: trail, maxItems: 3, onNavigate: (item: { id: string }, event: Event) => { event.preventDefault(); record("navigate", item.id); } }),
    steps: [{ click: "button.zen-breadcrumb" }, { click: "a.zen-breadcrumb", nth: 2 }],
  },
  {
    name: "Stepper: a reached step goes back",
    react: (record) => <R.Stepper steps={checkout} defaultCurrent={2} onStepClick={(step, index) => record("stepClick", step.id, index)} />,
    vue: (record) => h(V.Stepper, { steps: checkout, defaultCurrent: 2, onStepClick: (step: { id: string }, index: number) => record("stepClick", step.id, index) }),
    steps: [{ click: ".zen-stepper__hit", nth: 1 }, { click: ".zen-stepper__hit", nth: 0 }],
  },
  {
    name: "AlertBanner: the action runs, Dismiss closes it",
    react: (record) => reactState(true, (open, set) => (open
      ? <R.AlertBanner theme="warning" action={{ label: "Upgrade", onClick: () => record("upgrade") }} onClose={() => { record("close"); set(false); }}>Your trial ends in 3 days.</R.AlertBanner>
      : <p>Dismissed</p>)),
    vue: (record) => vueState(true, (open, set) => (open
      ? h(V.AlertBanner, { theme: "warning", action: { label: "Upgrade", onClick: () => record("upgrade") }, onClose: () => { record("close"); set(false); } }, () => "Your trial ends in 3 days.")
      : h("p", "Dismissed"))),
    steps: [{ click: ".zen-alert-banner__action" }, { click: ".zen-alert-banner__close" }],
  },
  {
    name: "InlineMessage: the action runs, Dismiss closes it",
    react: (record) => reactState(true, (open, set) => (open
      ? <R.InlineMessage theme="info" title="New version" action={{ label: "Reload", onClick: () => record("reload") }} onClose={() => { record("close"); set(false); }}>Reload to get the latest changes.</R.InlineMessage>
      : <p>Dismissed</p>)),
    vue: (record) => vueState(true, (open, set) => (open
      ? h(V.InlineMessage, { theme: "info", title: "New version", action: { label: "Reload", onClick: () => record("reload") }, onClose: () => { record("close"); set(false); } }, () => "Reload to get the latest changes.")
      : h("p", "Dismissed"))),
    steps: [{ click: "button", nth: 0 }, { click: "button", nth: 1 }],
  },
  {
    name: "BottomNavigation: a tab takes a press, the current one too",
    react: (record) => reactState("home", (value, set) => <R.BottomNavigation items={destinations} value={value} onValueChange={(id) => { record("valueChange", id); set(id); }} />),
    vue: (record) => vueState("home", (value, set) => h(V.BottomNavigation, { items: destinations, value, onValueChange: (id: string) => { record("valueChange", id); set(id); } })),
    steps: [{ click: ".zen-bottom-nav__item", nth: 1 }, { click: ".zen-bottom-nav__item", nth: 1 }, { press: "{Tab}" }, { press: "{Enter}" }],
  },
  {
    name: "TopNavigation: back and a trailing action run",
    react: (record) => <R.TopNavigation title="Settings" leading={back(record)} trailing={[share(record)]} />,
    vue: (record) => h(V.TopNavigation, { title: "Settings", leading: back(record), trailing: [share(record)] }),
    steps: [{ click: "button", nth: 0 }, { click: "button", nth: 1 }],
  },
  {
    name: "AiChatField: typing enables Send, Shift+Enter adds a line, Enter sends",
    react: (record) => <R.AiChatField placeholder="Ask anything" onSubmit={(text) => record("submit", text)} />,
    vue: (record) => h(V.AiChatField, { placeholder: "Ask anything", onSubmit: (text: string) => record("submit", text) }),
    steps: [{ click: "textarea" }, { press: "Hello" }, { press: "{Shift>}{Enter}{/Shift}" }, { press: "Zen" }, { press: "{Enter}" }],
  },
  {
    name: "FileUpload: a picked file is listed, Remove takes it out",
    react: (record) => reactState<Upload[]>([], (files, set) => (
      <R.FileUpload label="Attachments" multiple files={files} onFilesAdd={(added) => { record("filesAdd", added); set([...files, ...uploaded(added)]); }} onRemove={(file) => { record("remove", file.id); set(files.filter((other) => other.id !== file.id)); }} />
    )),
    vue: (record) => vueState<Upload[]>([], (files, set) => h(V.FileUpload, {
      label: "Attachments", multiple: true, files,
      onFilesAdd: (added: File[]) => { record("filesAdd", added); set([...files, ...uploaded(added)]); },
      onRemove: (file: { id: string }) => { record("remove", file.id); set(files.filter((other) => other.id !== file.id)); },
    })),
    steps: [{ upload: "input[type=file]", files: ["notes.txt", "plan.txt"] }, { click: ".zen-upload-file__remove", nth: 0 }],
  },
];

describe("the Vue port behaves as React", () => {
  for (const scenario of scenarios) {
    it(scenario.name, async () => {
      const react = await play(scenario, "react");
      const vue = await play(scenario, "vue");
      // A scenario that changes nothing would compare nothing.
      expect(new Set(react).size, "React's screen never changed: the steps do not reach the component").toBeGreaterThan(1);
      react.forEach((expected, index) => {
        const moment = index === 0 ? "first render" : `after step ${index}, ${describeStep(scenario.steps[index - 1])}`;
        expect(vue[index], `${scenario.name}: ${moment}`).toBe(expected);
      });
    });
  }
});
