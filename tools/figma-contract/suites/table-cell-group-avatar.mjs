// Figma Primitives/Table/Cell/Group-Avatar-Cell 1603:14300 (docs/figma-contracts/table-cells.json, no variants): a column's
// `cell` drawing AvatarStack Small · Subtle (three avatars and the "+2" More chip; the Table has no stack content). The
// Avatar/Stack (HUG, Spacing/Gap/2XSmall overlap, −4) is centred in a FIXED 182×28 frame, the row's Content slot
// (Table/Cell/Size 52 − 2 × Spacing/Padding/Small; 60 until 2026-12-03), so the 32px stack overhangs it by 2px top and
// bottom as in code, where the row stays at Table/Cell/Size: each 32px avatar (Image-Size/
// Small, Rounded) on its Surface fill with the 1px OUTSIDE Border/Inverse ring, 28px after the one before; the initials'
// frame takes the avatar's theme (Accent · Blue · Brown Subtle, More Neutral Subtle) and the initials Body/Base/Medium in
// the theme's Strongest. The stack's insides are measured from the stack (figmaRoot).
import { cellCase } from "./_table-shared.mjs";

const STACK = "Avatar/Stack";
const inStack = { figmaRoot: STACK, root: ".zen-avatar-stack" };
const avatar = (figma, nth) => [
  { figma: `${STACK} > ${figma}`, dom: `.zen-avatar-stack > .zen-avatar:nth-child(${nth})`, check: ["size", "x", "y", "fill", "radius"], ...inStack },
  { figma: `${STACK} > ${figma}`, dom: `.zen-avatar-stack > .zen-avatar:nth-child(${nth})`, check: ["stroke"], strokeVia: "shadow", ...inStack },
  { figma: `${STACK} > ${figma} > Text`, dom: `.zen-avatar-stack > .zen-avatar:nth-child(${nth}) .zen-avatar__inner`, check: ["size", "fill", "radius"], ...inStack },
  { figma: `${STACK} > ${figma} > Text > Label`, dom: `.zen-avatar-stack > .zen-avatar:nth-child(${nth}) .zen-avatar__initials`, check: ["text"], ...inStack },
];
export default {
  contract: "docs/figma-contracts/table-cells.json",
  setId: "1603:14300",
  kind: "tableCell",
  root: ".zen-table__content",
  cases: (vp, { spec }) => cellCase(spec, {}, {}, { cell: "avatarStack" }),
  map: [
    { figma: "", dom: ":root", check: ["size"] },
    { figma: STACK, dom: ".zen-avatar-stack", check: ["size", "x", "y"] },
    ...avatar("Avatar/Single#0", 1),
    ...avatar("Avatar/Single#1", 2),
    ...avatar("Avatar/Single#2", 3),
    ...avatar("More", 4),
  ],
};
