import type { ParitySpec } from "../../../parity";

export default {
  Rating: {
    base: { "aria-label": "Rate this template" },
    cases: [
      { value: 3, $label: "controlled value" },
      { value: 0, $label: "controlled none" },
      { defaultValue: 4, $label: "uncontrolled defaultValue" },
      { max: 10, value: 7 },
      { disabled: true, value: 2 },
      { name: "stars", value: 5 },
      { "aria-label": undefined, $label: "default label" },
      { class: "big", "data-testid": "rating", id: "dropped" },
    ],
  },
  RatingDisplay: {
    base: { value: 4.5 },
    cases: [
      { value: 3 },
      { value: 0 },
      { value: 7, $label: "above max clamps" },
      { value: -1, $label: "below zero clamps" },
      { value: 2.345, $label: "one decimal" },
      { value: 3.25, max: 4 },
      { label: "Rated 4.5 by 120 people" },
      { class: "compact", "data-testid": "stars", id: "dropped" },
    ],
  },
  OpinionScale: {
    base: { scale: 5, "aria-label": "How was the onboarding?" },
    cases: [
      { value: "happy", $label: "controlled value" },
      { value: null, $label: "controlled none" },
      { scale: 2 },
      { scale: 3, value: "neutral" },
      { scale: 2, value: "very-happy", $label: "value outside the scale" },
      { labels: { happy: "Great", "very-disappointed": "Awful" }, value: "happy" },
      { "aria-label": undefined, $label: "default label" },
      { class: "wide", "data-testid": "mood", id: "dropped" },
    ],
  },
  NpsScale: {
    // The playground (PlatformExamples, Rating type "nps").
    base: { scale: 10, "aria-label": "How likely are you to recommend Zen?" },
    cases: [
      { value: 8, $label: "controlled value" },
      { value: 0, $label: "controlled zero" },
      { value: null, $label: "controlled none" },
      { scale: 5, value: 3 },
      { lowLabel: "Not likely", highLabel: "Very likely", $label: "own end labels" },
      { lowLabel: { $: "strong", children: "Never" }, highLabel: "", $label: "a node label and an empty one" },
      { lowLabel: null, $label: "no low label" },
      { "aria-label": undefined, $label: "default label" },
      { class: "survey", "data-testid": "nps", id: "dropped" },
    ],
  },
} satisfies ParitySpec;
