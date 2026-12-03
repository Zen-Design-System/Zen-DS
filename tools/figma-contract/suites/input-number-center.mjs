// Figma Input/Number-Align-Center 450:7900 (docs/figma-contracts/input-search.json): Size Small–XLarge × 9 States. The
// Text-Field layout (suites/_input-shared.mjs) with a 24px Button/Icon-Main 2XSmall Tertiary stepper on each side (− value +)
// and the number centred between them (its centre compares; the copy decides its width). Read-Only draws no steppers.
import { fieldMap, fieldProps, helpMap, placeholderLineHeight } from "./_input-shared.mjs";

const slots = [["Field > Container > Leading", ".zen-input__affordance--leading > .zen-button"], ["Field > Container > Trailing", ".zen-input__affordance--trailing > .zen-button"]];
export default {
  contract: "docs/figma-contracts/input-search.json",
  setId: "450:7900",
  kind: "inputFieldsNumber",
  root: ".zen-input-field",
  cases: (vp, { spec }) => {
    const { defaultValue, ...props } = fieldProps(vp, spec);
    return { ...props, align: "center", defaultValue: defaultValue === undefined ? null : Number(defaultValue) };
  },
  figmaExceptions: [
    ...placeholderLineHeight("Field > Container > Content > Text"),
    // Figma centres the typed number and its 1.5px Cursor together (0.75px left); the browser centres the text alone.
    { vp: { State: "Typing" }, layer: "Field > Container > Content > Text", prop: "cx", code: 157, note: "Figma centres text + Cursor together; the browser centres the text and draws the caret after it." },
  ],
  map: [
    ...fieldMap({ textBox: ["h", "y", "cx"], cursorBox: ["cy"] }),
    ...helpMap(),
    ...slots.flatMap(([layer, dom]) => [
      { figma: layer, dom, check: ["size", "x", "y"] },
      // Read-Only hides the whole slot (its hidden instance still lists visible children).
      { figma: `${layer} > Container`, dom, check: ["fill", "radius"], when: (vp) => vp.State !== "Read-Only" },
      { figma: `${layer} > Container > Leading-Icon`, dom: `${dom} .zen-icon`, check: ["size", "x", "y"], when: (vp) => vp.State !== "Read-Only" },
      { figma: `${layer} > Container > Leading-Icon > Vector`, dom: `${dom} .zen-icon`, check: ["fill"], fillVia: "color", when: (vp) => vp.State !== "Read-Only" },
    ]),
  ],
};
