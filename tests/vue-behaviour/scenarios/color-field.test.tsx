/**
 * Wave 4: ColorField (Input) with its ColorSwatch and the ColorPicker it opens under the field.
 *
 * - A hex field (no picker), kept by the app: six typed digits apply at once, a short hex applies on Enter, other text
 *   goes back to the colour when the field loses focus.
 * - A click in the field opens the picker and Escape closes it; ArrowDown opens it and focuses the Saturation area, the
 *   arrow keys move it (the field follows), Escape closes it and focus returns to the field; a click on the swatch opens
 *   it again and a click outside closes it.
 * - A saved colour in the picker sets the value; a partial hex typed in the field shows in the swatch, Escape closes the
 *   picker and leaving the field applies it.
 */
import { h } from "vue";
import * as R from "../../../src/index";
import * as V from "../../../platforms/vue/src/index";
import { reactState, vueState, type Scenario } from "../harness";
import { describeBehaviour } from "../suite";

const saved = ["#1F6FEB", "#808080", "#E07B12"];
/** Longer than the tooltip warm window (600 ms) a previous scenario may have opened. */
const COLD = 700;
/** Clears "#1F6FEB" from the end of the field. */
const clear = "{End}{Backspace}{Backspace}{Backspace}{Backspace}{Backspace}{Backspace}{Backspace}";

export const scenarios: Scenario[] = [
  {
    name: "ColorField: six typed digits apply at once, a short hex on Enter, other text goes back on blur",
    react: (record) => reactState("#1F6FEB", (value, set) => (
      <R.ColorField label="Accent" colorPicker={false} value={value} onValueChange={(next) => { record("valueChange", next); set(next); }} />
    )),
    vue: (record) => vueState("#1F6FEB", (value, set) => h(V.ColorField, {
      label: "Accent", colorPicker: false, value,
      onValueChange: (next: string) => { record("valueChange", next); set(next); },
    })),
    steps: [
      { wait: COLD },
      { click: "input" },
      { press: clear },
      { press: "00aa55" },
      { press: "{Backspace}{Backspace}{Backspace}" },
      { press: "{Enter}" },
      { press: "zz" },
      { press: "{Tab}" },
    ],
  },
  {
    name: "ColorField: ArrowDown opens the picker on its area, the arrow keys move it, Escape returns focus to the field",
    react: (record) => reactState("#1F6FEB", (value, set) => (
      // The outside target sits above the field: the open picker drops below it and would cover a target there.
      <div>
        <p className="colour-field-outside">Outside the field</p>
        <R.ColorField label="Brand colour" value={value} onValueChange={(next) => { record("valueChange", next); set(next); }} />
      </div>
    )),
    vue: (record) => vueState("#1F6FEB", (value, set) => h("div", null, [
      h("p", { class: "colour-field-outside" }, "Outside the field"),
      h(V.ColorField, {
        label: "Brand colour", value,
        onValueChange: (next: string) => { record("valueChange", next); set(next); },
      }),
    ])),
    steps: [
      { click: "input" },
      { press: "{Escape}" },
      { press: "{ArrowDown}" },
      { press: "{ArrowRight}" },
      { press: "{Shift>}{ArrowUp}{/Shift}" },
      { press: "{Escape}" },
      { click: ".zen-color-field .zen-swatch" },
      { click: ".colour-field-outside" },
    ],
  },
  {
    name: "ColorField: a saved colour sets the value, a typed short hex applies when the field loses focus",
    react: (record) => (
      <R.ColorField label="Accent" defaultValue="#1F6FEB" savedColors={saved} onValueChange={(next) => record("valueChange", next)} />
    ),
    vue: (record) => h(V.ColorField, {
      label: "Accent", defaultValue: "#1F6FEB", savedColors: saved,
      onValueChange: (next: string) => record("valueChange", next),
    }),
    steps: [
      { click: "input" },
      { click: ".zen-color-picker__saved .zen-color-swatch", nth: 1 },
      { click: "input" },
      { press: "{End}{Backspace}{Backspace}{Backspace}" },
      { press: "{Escape}" },
      { press: "{Tab}" },
    ],
  },
];

describeBehaviour("color-field", scenarios);
