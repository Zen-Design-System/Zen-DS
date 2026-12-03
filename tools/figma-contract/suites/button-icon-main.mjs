import { buttonSuite } from "./_button-shared.mjs";
// Figma Button/Icon-Main 205:21062. Unlike Button/Main, Icon-Main keeps Shadow/Action/Basic on Pressed for the solid levels.
// Figma-side inconsistencies (reported; code keeps one consistent rule instead of copying them).
export default buttonSuite({
  setId: "205:21062",
  contract: "button-icon.json",
  appearance: "main",
  iconOnly: true,
  figmaExceptions: [
    // Open (QUESTIONS.md, Button Surface blur): Pressed/Disabled bind Effect/Overlay like Button/Main; Default/Hover/Focused
    // carry Shadow/Action/Basic, and no effect style has both.
    ...["Default", "Hover", "Focused"].map((State) => ({
      vp: { Level: "Surface", State },
      layer: "Container",
      prop: "blur",
      note: "Icon-Main Surface Default/Hover/Focused carry Shadow/Action/Basic and no effect style also has the Effect/Overlay blur; code keeps the blur on every Surface button.",
    })),
  ],
});
