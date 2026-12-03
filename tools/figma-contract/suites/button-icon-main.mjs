import { buttonSuite } from "./_button-shared.mjs";
// Figma Button/Icon-Main 205:21062. Unlike Button/Main, Icon-Main keeps Shadow/Action/Basic on Pressed for the solid levels.
// Surface Default/Hover/Focused bind Shadow/Action/Surface (Shadow/Action/Basic + the Effect/Overlay blur) since 2026-12-03.
export default buttonSuite({
  setId: "205:21062",
  contract: "button-icon.json",
  appearance: "main",
  iconOnly: true,
});
