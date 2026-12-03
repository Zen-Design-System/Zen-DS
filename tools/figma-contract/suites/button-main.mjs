import { buttonSuite } from "./_button-shared.mjs";
// Figma Button/Main 1026:8312. Surface Default/Hover/Focused bind Shadow/Action/Surface (Shadow/Action/Basic + the
// Effect/Overlay blur) since 2026-12-03, so the blur check needs no exception.
export default buttonSuite({
  setId: "1026:8312",
  contract: "button-text.json",
  appearance: "main",
  iconOnly: false,
});
