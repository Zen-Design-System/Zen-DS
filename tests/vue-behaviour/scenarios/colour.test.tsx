/**
 * Wave 4, group 4: ColorPicker on its own (ColorSwatch and CurvePreview are pictures, with nothing to play). ColorField,
 * which opens the picker under a field, gets its scenarios with its own port.
 *
 * - Inline, the app keeps the value: a click on the Saturation area sets saturation and brightness under the pointer;
 *   the arrow keys (Shift for 10 steps), Home and Page Down move them.
 * - The Format select switches to RGB; an edited channel applies on Enter; Escape drops an edit; Tab leaves the field.
 * - A saved grey keeps the hue the picker shows; the arrow keys move through the saved colours.
 * - As a popover under an anchor: Tab moves into it, a key moves the area, Escape closes it and focus returns to the
 *   anchor's button; a pointer-down outside closes it again.
 */
import { createRef } from "react";
import { h } from "vue";
import * as R from "../../../src/index";
import * as V from "../../../platforms/vue/src/index";
import { reactState, vueState, type Scenario } from "../harness";
import { describeBehaviour } from "../suite";

const saved = ["#1F6FEB", "#808080", "#E07B12"];

export const scenarios: Scenario[] = [
  {
    name: "ColorPicker: a click on the area and the arrow keys move saturation and brightness",
    react: (record) => reactState("#1F6FEB", (value, set) => (
      <R.ColorPicker value={value} onValueChange={(next) => { record("valueChange", next); set(next); }} />
    )),
    vue: (record) => vueState("#1F6FEB", (value, set) => h(V.ColorPicker, {
      value,
      onValueChange: (next: string) => { record("valueChange", next); set(next); },
    })),
    steps: [
      { click: ".zen-color-picker__area" },
      { press: "{ArrowUp}" },
      { press: "{Shift>}{ArrowLeft}{/Shift}" },
      { press: "{Home}" },
      { press: "{PageDown}" },
    ],
  },
  {
    name: "ColorPicker: the Format switches to RGB, an edited channel applies on Enter, Escape drops an edit",
    react: (record) => (
      <R.ColorPicker defaultValue="#1F6FEB" onValueChange={(next) => record("valueChange", next)} onFormatChange={(format) => record("formatChange", format)} />
    ),
    vue: (record) => h(V.ColorPicker, {
      defaultValue: "#1F6FEB",
      onValueChange: (next: string) => record("valueChange", next),
      onFormatChange: (format: string) => record("formatChange", format),
    }),
    // RGB is the Format list's second option; the Red channel is the first field.
    steps: [
      { click: ".zen-select__trigger" },
      { click: ".zen-popover__item", nth: 1 },
      { click: ".zen-color-picker__channels input" },
      { press: "{End}{Backspace}{Backspace}255{Enter}" },
      { press: "9" },
      { press: "{Escape}" },
      { press: "{Tab}" },
    ],
  },
  {
    name: "ColorPicker: a saved grey keeps the hue, the arrow keys move through the saved colours",
    react: (record) => reactState("#1F6FEB", (value, set) => (
      <R.ColorPicker value={value} savedColors={saved} onValueChange={(next) => { record("valueChange", next); set(next); }} />
    )),
    vue: (record) => vueState("#1F6FEB", (value, set) => h(V.ColorPicker, {
      value,
      savedColors: saved,
      onValueChange: (next: string) => { record("valueChange", next); set(next); },
    })),
    steps: [{ click: ".zen-color-picker__saved .zen-color-swatch", nth: 1 }, { press: "{ArrowRight}" }, { press: "{ArrowLeft}" }],
  },
  {
    name: "ColorPicker as a popover: Escape closes it and focus returns to the anchor, a click outside closes it",
    react: (record) => {
      const anchor = createRef<HTMLDivElement>();
      return reactState(false, (open, set) => (
        <div>
          <div className="colour-anchor" ref={anchor}>
            <button type="button" className="colour-trigger" onClick={() => set(!open)}>Brand colour</button>
            <R.ColorPicker open={open} anchorRef={anchor} defaultValue="#1F6FEB" aria-label="Brand colour"
              onValueChange={(next) => record("valueChange", next)}
              onClose={() => { record("close"); set(false); }} />
          </div>
          <p className="colour-outside">Outside the picker</p>
        </div>
      ));
    },
    vue: (record) => {
      const anchor: { current: HTMLElement | null } = { current: null };
      return vueState(false, (open, set) => h("div", null, [
        h("div", { class: "colour-anchor", ref: (element: unknown) => { anchor.current = element as HTMLElement | null; } }, [
          h("button", { type: "button", class: "colour-trigger", onClick: () => set(!open) }, "Brand colour"),
          h(V.ColorPicker, {
            open, anchorRef: anchor, defaultValue: "#1F6FEB", "aria-label": "Brand colour",
            onValueChange: (next: string) => record("valueChange", next),
            onClose: () => { record("close"); set(false); },
          }),
        ]),
        h("p", { class: "colour-outside" }, "Outside the picker"),
      ]));
    },
    steps: [
      { click: ".colour-trigger" },
      { press: "{Tab}" },
      { press: "{ArrowRight}" },
      { press: "{Escape}" },
      { click: ".colour-trigger" },
      { click: ".colour-outside" },
    ],
  },
];

describeBehaviour("colour", scenarios);
