import type { ParitySpec } from "../../../parity";

// A server render never loads the picture: every case shows the Skeleton beside the <img> (or alone without `src`).
const photo = "/media/mountain-road.webp";
const alt = "A road winding over green mountain passes";

export default {
  Image: {
    // The playground: the mountain road at 4:3, cover, md radius, loaded eagerly, no caption.
    base: { src: photo, alt, ratio: "4:3", loading: "eager" },
    cases: [
      { $label: "no src (still fetching)", src: undefined },
      { $label: "own ratio", ratio: undefined },
      { ratio: "1:1" },
      { ratio: "3:2" },
      { ratio: "16:9" },
      { ratio: "3:4" },
      { ratio: 2.35 },
      { $label: "decorative", alt: "" },
      { caption: "Transfăgărășan road, Romania · photo by the travel team" },
      { caption: { $: "strong", children: "Old town, January" } },
      { radius: "none" },
      { radius: "full" },
      { radius: "xlarge" },
      { radius: "lg", fit: "contain" },
      { $label: "card top corners", radius: "none", radiusTopLeft: "2xl", radiusTopRight: "2xl" },
      { radiusBottomLeft: "sm" },
      { frame: false, src: undefined, ratio: "1:1" },
      // Native img attributes go to the <img>; class and style to the root (figure or div). (No srcSet: React's server
      // render writes `srcSet`, Vue's `srcset`; the same attribute in HTML, but the harness compares names as written.)
      { sizes: "(max-width: 600px) 100vw, 50vw", id: "hero", title: "Road", "data-testid": "hero-img", "aria-describedby": "credit" },
      { class: "hero", style: { maxWidth: "480px" }, caption: "Old town" },
      { $label: "own attributes win", decoding: "sync", "data-fit": "x", class: "zen-image__img-extra" },
    ],
  },
  Thumbnail: {
    // The playground's Thumbnail: the mountain road, alt "" (the row names it), md, rounded, loaded eagerly.
    base: { src: photo, alt: "", loading: "eager" },
    cases: [
      { $label: "no src (still fetching)", src: undefined },
      { size: "3xs" },
      { size: "2xs" },
      { size: "xs" },
      { size: "sm" },
      { size: "lg" },
      { size: "xl" },
      { size: "2xl" },
      { size: "3xl" },
      { size: "small" },
      { size: "2xlarge", shape: "circle" },
      { $label: "unknown size", size: "4xl" },
      { $label: "unknown size, square", size: "huge", shape: "square" },
      { alt: "Pour-over kettle", fit: "contain", shape: "square" },
      { class: "row-thumb", style: { marginInlineEnd: "8px" }, id: "thumb", "data-testid": "thumb", "data-size": "ignored" },
    ],
  },
} satisfies ParitySpec;
