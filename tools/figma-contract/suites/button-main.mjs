import { buttonSuite } from "./_button-shared.mjs";
// Figma Button/Main 1026:8312. Figma-side inconsistencies (reported; code keeps one consistent rule instead of copying them).
export default buttonSuite({
  setId: "1026:8312",
  contract: "button-text.json",
  appearance: "main",
  iconOnly: false,
  figmaExceptions: [
    // Open (QUESTIONS.md, Button Surface blur): a node takes one effect style, and Default/Hover/Focused need both
    // Shadow/Action/Basic and the Effect/Overlay blur, which no style combines (a new style is the designer's call).
    ...["Default", "Hover", "Focused"].map((State) => ({
      vp: { Level: "Surface", State },
      layer: "Container",
      prop: "blur",
      note: "Main Surface binds Effect/Overlay (blur) only on Pressed/Disabled: Default/Hover/Focused carry Shadow/Action/Basic, and no effect style has both; code keeps the Effect/Overlay blur on every Surface state.",
    })),
  ],
});
