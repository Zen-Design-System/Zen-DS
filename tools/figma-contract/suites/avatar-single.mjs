// Figma Avatar/Single (223:9050): Shape × Size × Theme × Background, 656 variants (Photo exists only with Subtle), from
// docs/figma-contracts/avatar-single.json. Checks the root (size, Surface fill for Subtle/Photo, the OUTSIDE Border/Inverse
// ring, radius per size), the initials' Text frame (theme fill, Effect/Overlay blur) and Label (text style per size,
// colour, centred), the photo's Image frame (INSIDE Border/Neutral/Subtle stroke) and, in a second case per variant with
// the Focus and Status booleans on, the Focus-Ring (OUTSIDE 3px, radius one step above the square's) and the Status dot.
// Figma's Label is one letter ("A") at every size, which XSmall/2XSmall keep in code too (one initial, user 2026-10-13).
// Since 2026-12-03 every variant has its Focus-Ring and Status, every square's Status is a Rounded dot in the corner
// (8px on Medium) and Large Square Solid roots bind Base, as code draws them: no exceptions left.
import { at, textOf } from "./_chart-shared.mjs";

const plain = (vp, props) => !props.focus;
const on = (vp, props) => Boolean(props.focus);
const photo = (vp) => vp.Theme === "Photo";

export default {
  contract: "docs/figma-contracts/avatar-single.json",
  setId: "223:9050",
  kind: "avatarBadgeAvatar",
  cases: (vp, variant) => {
    const props = {
      size: vp.Size.toLowerCase(),
      shape: vp.Shape.toLowerCase(),
      theme: vp.Theme.toLowerCase(),
      background: vp.Background.toLowerCase(),
      label: textOf(at(variant.spec, "Text > Label")),
    };
    return [props, { ...props, focus: true, status: true }];
  },
  map: [
    { figma: "", dom: ":root", check: ["size", "fill", "radius"], when: plain },
    { figma: "", dom: ":root", check: ["stroke"], strokeVia: "shadow", when: plain },
    // Initials: Text frame + Label; the photo's Image layer is hidden.
    { figma: "Text", dom: ".zen-avatar__inner", check: ["size", "x", "y", "fill", "radius", "fx"], fxBackdrop: true, when: (vp, p) => plain(vp, p) && !photo(vp) },
    { figma: "Text/Label", dom: ".zen-avatar__initials", check: ["h", "cx", "cy", "text"], when: (vp, p) => plain(vp, p) && !photo(vp) },
    { figma: "Image", dom: ".zen-avatar__inner img", check: ["size"], when: (vp, p) => plain(vp, p) && !photo(vp) },
    // Photo: the Image frame (picture + INSIDE stroke drawn by ::after); the initials' Text layer is hidden.
    { figma: "Text", dom: ".zen-avatar__initials", check: ["size"], when: (vp, p) => plain(vp, p) && photo(vp) },
    { figma: "Image", dom: ".zen-avatar__inner", check: ["size", "x", "y", "radius", "fx"], fxBackdrop: true, when: (vp, p) => plain(vp, p) && photo(vp) },
    { figma: "Image", dom: ".zen-avatar__inner img", check: ["size", "radius"], when: (vp, p) => plain(vp, p) && photo(vp) },
    // The photo: Figma's IMAGE fill is the <img>.
    { figma: "Image", dom: ".zen-avatar__inner", check: ["image"], when: (vp, p) => plain(vp, p) && photo(vp) },
    { figma: "Image", dom: ".zen-avatar__inner::after", check: ["size", "stroke", "radius"], when: (vp, p) => plain(vp, p) && photo(vp) },
    // Focus and Status default to off: hidden in Figma, not drawn in code.
    { figma: "Focus-Ring", dom: ".zen-avatar::before", check: ["size"], when: plain },
    { figma: "Status", dom: ".zen-avatar__status", check: ["size"], when: plain },
    // Focus and Status on (focus, status props).
    { figma: "Focus-Ring", dom: ".zen-avatar::before", check: ["size", "x", "y", "stroke", "radius"], strokeVia: "outline", forceVisible: true, when: on },
    { figma: "Status", dom: ".zen-avatar__status", check: ["size", "x", "y", "fill", "stroke", "radius"], strokeVia: "shadow", forceVisible: true, when: on },
  ],
};
