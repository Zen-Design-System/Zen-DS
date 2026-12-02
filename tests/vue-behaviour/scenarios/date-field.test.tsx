/**
 * Wave 3: DateField with its calendar (Input's DateField opens group 6's DatePicker). The calendar gets `today` (30
 * September 2026), so the month it opens on never depends on the clock.
 *
 * - ArrowDown in the field opens the calendar and moves focus to the selected day; ArrowRight moves to the next day and
 *   Enter picks it: the field shows the day, reports the text and the date, and focus returns to the field.
 * - A typed date reports the day once it is complete; Escape closes a calendar opened by a click.
 */
import { h } from "vue";
import * as R from "../../../src/index";
import * as V from "../../../platforms/vue/src/index";
import { reactState, vueState, type Scenario } from "../harness";
import { describeBehaviour } from "../suite";

const today = new Date(2026, 8, 30);
/** Longer than the tooltip warm window (600 ms) a previous scenario may have opened. */
const COLD = 700;

export const scenarios: Scenario[] = [
  {
    name: "DateField: ArrowDown opens the calendar, ArrowRight and Enter pick the next day",
    react: (record) => reactState("09/15/2026", (text, set) => (
      <R.DateField label="Start date" today={today} value={text}
        onValueChange={(next) => { record("valueChange", next); set(next); }}
        onDateChange={(date) => record("dateChange", date?.toDateString() ?? null)} />
    )),
    vue: (record) => vueState("09/15/2026", (text, set) => h(V.DateField, {
      label: "Start date", today, value: text,
      onValueChange: (next: string) => { record("valueChange", next); set(next); },
      onDateChange: (date: Date | null) => record("dateChange", date?.toDateString() ?? null),
    })),
    steps: [{ wait: COLD }, { click: "input" }, { press: "{Escape}" }, { press: "{ArrowDown}" }, { press: "{ArrowRight}" }, { press: "{Enter}" }],
  },
  {
    name: "DateField: a typed date reports its day once complete",
    react: (record) => (
      <R.DateField label="Due" today={today} datePicker={false}
        onValueChange={(next) => record("valueChange", next)}
        onDateChange={(date) => record("dateChange", date?.toDateString() ?? null)} />
    ),
    vue: (record) => h(V.DateField, {
      label: "Due", today, datePicker: false,
      onValueChange: (next: string) => record("valueChange", next),
      onDateChange: (date: Date | null) => record("dateChange", date?.toDateString() ?? null),
    }),
    steps: [{ click: "input" }, { press: "10/02/202" }, { press: "6" }, { press: "{Backspace}" }],
  },
];

describeBehaviour("date-field", scenarios);
