/**
 * Wave 3, group 6: DatePicker and Form (tests/vue-behaviour/harness.ts). Every calendar gets `today` (30 September 2026,
 * a Wednesday), so the Today ring and the month it opens on never depend on the clock.
 *
 * - The header's Back / Next change the month (a new month redraws its panel, so focus falls to the page); a day takes a
 *   click, the arrow keys, End and Page Up / Down (with Shift a year) move the one day in the tab order, turning the month
 *   when it leaves it, and Enter picks it. In Select-Month-Year the arrow keys move the month and year wheels, Submit sets
 *   the month and Escape steps back.
 * - A range takes two clicks (the second completes it), a third starts a new one.
 * - With actions a pick is a draft: Cancel drops it and Submit applies it; both then turn disabled and focus moves to the
 *   calendar (the selected day, else the first day).
 * - DatePickerSheet (the phone picker, a modal Bottom Sheet): opened from the keyboard, a day is a draft, OK applies it
 *   and closes the sheet.
 * - DatePickerTimePicker: a typed time commits on Enter ("930" → 09:30 AM, "17" → 05:00 PM), All day makes the fields
 *   read-only and empty.
 * - Form: a submit with an empty required field focuses it and the live region counts it; typed and submitted again
 *   (Enter in the field), the parent records the value and the count clears.
 * - useFormState (React's hook, Vue's composable) on a plain <form>: leaving an empty field shows its error, a blocked
 *   submit focuses it, typing fixes it and Enter submits the values.
 *
 * Timing rules the steps follow:
 * - The icon buttons (Back / Next) have hover tooltips whose warm window the core shares between the libraries: the
 *   month scenario first waits that window out (as the Tooltip scenarios do), and every step that reaches them is a
 *   click, which never opens a tooltip (the pointer leaves before the delay; a click shows no focus ring).
 * - A view switch (days ↔ month and year) plays the view's enter fade (120 ms with reduced motion) with
 *   `data-switching` on the viewport until it ends: a `wait` step follows each switch that a later step depends on.
 * - The live region speaks two frames after the errors are found, and a passing submit clears it after up to six frames
 *   of looking: a `wait` step follows each submit.
 */
import { defineComponent, h, type PropType } from "vue";
import * as R from "../../../src/index";
import * as V from "../../../platforms/vue/src/index";
import { reactState, vueState, type Record as Recorder, type Scenario } from "../harness";
import { describeBehaviour } from "../suite";

const today = new Date(2026, 8, 30);
/** Longer than the tooltip warm window (600 ms). */
const COLD = 700;
/** Longer than a view switch's enter fade (120 ms with reduced motion). */
const SWITCHED = 200;
/** Longer than the live region's frames (two to speak, up to six to clear). */
const SPOKEN = 200;
const named = (label: string) => `button[aria-label="${label}"]`;

type Time = { from: string | null; to: string | null; fromAllDay?: boolean; toAllDay?: boolean };
type Invite = { email: string; error: string };

/** useFormState's options, the same on both sides: one email field, validated on every change. */
type SignUp = { email: string };
const signUp = (record: Recorder) => ({
  initialValues: { email: "" },
  validate: (values: SignUp) => ({ email: !values.email.trim() ? "Enter a work email" : values.email.includes("@") ? undefined : "Enter a valid email address" }),
  onSubmit: (values: SignUp) => { record("submit", values); },
});

/** A plain <form> submitted through useFormState's handleSubmit (no live region: the focus move is what counts). */
function ReactSignUp({ record }: { record: Recorder }) {
  const form = R.useFormState<SignUp>(signUp(record));
  return (
    <form aria-label="Create an account" noValidate onSubmit={form.handleSubmit}>
      <R.InputField id="email" label="Work email" {...form.field("email")} />
      <R.Button level="primary" type="submit">Create account</R.Button>
    </form>
  );
}

const VueSignUp = defineComponent({
  props: { record: { type: Function as PropType<Recorder>, required: true } },
  setup(props) {
    const form = V.useFormState<SignUp>(signUp(props.record));
    return () => h("form", { "aria-label": "Create an account", novalidate: true, onSubmit: form.handleSubmit }, [
      h(V.InputField, { id: "email", label: "Work email", ...form.field("email") }),
      h(V.Button, { level: "primary", type: "submit" }, () => "Create account"),
    ]);
  },
});

export const scenarios: Scenario[] = [
  {
    name: "DatePicker: Back and Next change the month, a day takes a click, the arrow keys move it across months and Enter picks it",
    react: (record) => (
      <R.DatePicker today={today} aria-label="Start date" onValueChange={(date) => record("valueChange", date)} onMonthChange={(month) => record("monthChange", month)} />
    ),
    vue: (record) => h(V.DatePicker, {
      today, "aria-label": "Start date",
      onValueChange: (date: Date | null) => record("valueChange", date),
      onMonthChange: (month: Date) => record("monthChange", month),
    }),
    steps: [
      { wait: COLD },
      { click: named("Next month") },
      { click: named("Previous month") },
      { click: named("Tuesday, September 15, 2026") },
      { press: "{ArrowRight}" },
      { press: "{ArrowDown}" },
      { press: "{End}" },
      { press: "{ArrowRight}" },
      { press: "{PageDown}" },
      { press: "{Shift>}{PageUp}{/Shift}" },
      { press: "{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}" },
      { press: "{Enter}" },
    ],
  },
  {
    name: "DatePicker: the month and year wheels move with the arrow keys, Submit sets the month and Escape steps back",
    react: (record) => <R.DatePicker today={today} onMonthChange={(month) => record("monthChange", month)} />,
    vue: (record) => h(V.DatePicker, { today, onMonthChange: (month: Date) => record("monthChange", month) }),
    steps: [
      { click: "button.zen-date-picker__month" },
      { wait: SWITCHED },
      { press: "{ArrowDown}" },
      { press: "{ArrowDown}" },
      { press: "{Tab}" },
      { press: "{ArrowUp}" },
      { press: "{Tab}" },
      { press: "{Tab}" },
      { press: "{Enter}" },
      { wait: SWITCHED },
      { press: "{Enter}" },
      { wait: SWITCHED },
      { press: "{Escape}" },
      { wait: SWITCHED },
    ],
  },
  {
    name: "DatePicker: a range takes two clicks, a third starts a new one",
    react: (record) => (
      <R.DatePicker today={today} selectionMode="range" onRangeChange={(range) => record("rangeChange", range)} />
    ),
    vue: (record) => h(V.DatePicker, { today, selectionMode: "range", onRangeChange: (range: { start: Date; end: Date | null }) => record("rangeChange", range) }),
    steps: [
      { click: named("Saturday, September 12, 2026") },
      { click: named("Tuesday, September 8, 2026") },
      { click: named("Monday, September 21, 2026") },
    ],
  },
  {
    name: "DatePicker: with actions Cancel drops a pick and Submit applies one, focus returns to the calendar",
    react: (record) => (
      <R.DatePicker today={today} showActions onValueChange={(date) => record("valueChange", date)} onApply={(date) => record("apply", date)} onCancel={() => record("cancel")} />
    ),
    vue: (record) => h(V.DatePicker, {
      today, showActions: true,
      onValueChange: (date: Date | null) => record("valueChange", date),
      onApply: (date: Date | null) => record("apply", date),
      onCancel: () => record("cancel"),
    }),
    steps: [
      { click: named("Thursday, September 10, 2026") },
      { click: ".zen-date-picker__actions .zen-button", nth: 0 },
      { click: named("Monday, September 14, 2026") },
      { click: ".zen-date-picker__actions .zen-button", nth: 1 },
    ],
  },
  {
    name: "DatePickerSheet: opened from a button, a day is a draft until OK applies it and closes the sheet",
    react: (record) => reactState(false, (open, set) => (
      <div>
        <R.Button onClick={() => set(true)}>Pick a date</R.Button>
        <R.DatePickerSheet open={open} onOpenChange={(next) => { record("openChange", next); set(next); }} title="Start date" today={today}
          onValueChange={(date) => record("valueChange", date)} onApply={(date) => record("apply", date)} />
      </div>
    )),
    vue: (record) => vueState(false, (open, set) => h("div", [
      h(V.Button, { onClick: () => set(true) }, () => "Pick a date"),
      h(V.DatePickerSheet, {
        open, onOpenChange: (next: boolean) => { record("openChange", next); set(next); }, title: "Start date", today,
        onValueChange: (date: Date | null) => record("valueChange", date),
        onApply: (date: Date | null) => record("apply", date),
      }),
    ])),
    // A modal's scrim covers the parking spot, so the sheet opens from the keyboard; inside it a click picks a day and
    // OK (the second footer button, after Cancel) applies it.
    steps: [
      { press: "{Tab}" },
      { press: "{Enter}" },
      { click: named("Tuesday, September 15, 2026") },
      { click: ".zen-bottom-sheet__actions .zen-button", nth: 1 },
    ],
  },
  {
    name: "DatePickerTimePicker: typed times commit on Enter, All day makes them read-only",
    react: (record) => reactState<Time>({ from: null, to: null }, (time, set) => (
      <R.DatePickerTimePicker value={time} onValueChange={(next) => { record("valueChange", next); set(next); }} />
    )),
    vue: (record) => vueState<Time>({ from: null, to: null }, (time, set) => h(V.DatePickerTimePicker, {
      value: time,
      onValueChange: (next: Time) => { record("valueChange", next); set(next); },
    })),
    steps: [
      { click: "input", nth: 0 },
      { press: "930" },
      { press: "{Enter}" },
      { click: "input", nth: 1 },
      { press: "17" },
      { press: "{Enter}" },
      { click: ".zen-checkbox" },
      { click: ".zen-checkbox" },
    ],
  },
  {
    name: "Form: an empty required field blocks the submit and takes focus; filled, the parent records the value",
    react: (record) => reactState<Invite>({ email: "", error: "" }, (invite, set) => (
      <R.Form aria-label="Invite a teammate" onSubmit={() => {
        if (!invite.email.trim()) { record("blocked"); set({ ...invite, error: "Enter a work email" }); return; }
        record("submit", { email: invite.email });
      }}>
        <R.InputField id="email" label="Work email" required value={invite.email} error={invite.error || undefined} onValueChange={(email) => set({ email, error: "" })} />
        <R.FormActions><R.Button level="primary" type="submit">Send invite</R.Button></R.FormActions>
      </R.Form>
    )),
    vue: (record) => vueState<Invite>({ email: "", error: "" }, (invite, set) => h(V.Form, {
      "aria-label": "Invite a teammate",
      onSubmit: () => {
        if (!invite.email.trim()) { record("blocked"); set({ ...invite, error: "Enter a work email" }); return; }
        record("submit", { email: invite.email });
      },
    }, () => [
      h(V.InputField, { id: "email", label: "Work email", required: true, value: invite.email, error: invite.error || undefined, onValueChange: (email: string) => set({ email, error: "" }) }),
      h(V.FormActions, null, () => [h(V.Button, { level: "primary", type: "submit" }, () => "Send invite")]),
    ])),
    // Tab to the field, Tab to Send invite, Enter submits; then type into the focused field and submit with Enter there.
    steps: [
      { press: "{Tab}" },
      { press: "{Tab}" },
      { press: "{Enter}" },
      { wait: SPOKEN },
      { press: "ava@zen.dev" },
      { press: "{Enter}" },
      { wait: SPOKEN },
    ],
  },
  {
    name: "useFormState: leaving an empty field shows its error, a blocked submit focuses it, a fixed value submits",
    react: (record) => <ReactSignUp record={record} />,
    vue: (record) => h(VueSignUp, { record }),
    // Tab in and out (the error shows on leaving), Enter on Create account (focus back on the field), type: a partial
    // address keeps an error, a full one clears it; Enter in the field submits the values.
    steps: [
      { press: "{Tab}" },
      { press: "{Tab}" },
      { press: "{Enter}" },
      { press: "ava" },
      { press: "@zen.dev" },
      { press: "{Enter}" },
    ],
  },
];

describeBehaviour("date-form", scenarios);
