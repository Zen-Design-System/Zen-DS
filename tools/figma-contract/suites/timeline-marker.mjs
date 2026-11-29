// Figma .Primitives/Timeline/Marker 16130:55 (docs/figma-contracts/timeline.json, read 2026-11-29): Type Dot · Icon · Avatar ×
// Tone (Avatar is Neutral only). The 24px box; the 10px Dot (Neutral hollow: Surface + a 2px inside Border/Neutral/Solid ring,
// drawn as a border); the Icon's Dock-Icon XSmall and the Avatar XSmall fill the box (their own suites check their insides).
const dot = (vp) => vp.Type === "Dot";
export default {
  contract: "docs/figma-contracts/timeline.json",
  setId: "16130:55",
  kind: "timelineMarker",
  root: ".zen-timeline-marker",
  cases: (vp) => ({ type: vp.Type.toLowerCase(), tone: vp.Tone.toLowerCase(), avatarName: "Maya Chen" }),
  map: [
    { figma: "", dom: ":root", check: ["size"] },
    { figma: "Dot", dom: ".zen-timeline-marker__dot", check: ["size", "x", "y", "fill", "stroke"], when: dot },
    { figma: "Icon", dom: ".zen-timeline-marker > .zen-dock-icon", check: ["size", "x", "y"], when: (vp) => vp.Type === "Icon" },
    { figma: "Avatar", dom: ".zen-timeline-marker > *", check: ["size", "x", "y"], when: (vp) => vp.Type === "Avatar" },
  ],
};
