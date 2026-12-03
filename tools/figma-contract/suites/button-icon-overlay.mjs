import { buttonSuite } from "./_button-shared.mjs";
// Figma Button/Icon-Overlay 291:41855. Inverse/White carry Shadow/Action/Basic (no blur) except when Disabled. Every
// White/Black Overlay state has the 1px gradient ring and the Focus-Ring binds Corner-Radius/Rounded (2026-12-03), as code.
export default buttonSuite({
  setId: "291:41855",
  contract: "button-icon.json",
  appearance: "overlay",
  iconOnly: true,
});
