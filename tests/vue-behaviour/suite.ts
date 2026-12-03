import { describe, expect, it } from "vitest";
import { describeStep, play, type Scenario } from "./harness";

/*
 * One behaviour suite per test file: behaviour.test.tsx holds wave 2's scenarios, and each scenarios/<group>.test.tsx
 * its own group's. Vitest runs every test file in a fresh iframe, so what a group's renders leave in memory goes with it
 * instead of piling up across a few hundred React and Vue mounts in one page (the CI browser closed mid-run, 2026-11-29).
 */

// One scenario plays twice (React, then Vue) with its waits: on a slow CI runner it outgrew the default test timeout,
// and Playwright's next action got only what was left of it (Stepper, "Timeout 114ms exceeded", main 863d2643).
const SCENARIO_TIMEOUT = 60_000;

/**
 * Where two snapshots part: the first differing line of each, and both focus lines. It goes into the assertion's message,
 * the one line a failure report keeps (the gate's report drops Vitest's diff below it).
 */
function difference(react: string, vue: string) {
  const a = react.split("\n"), b = vue.split("\n");
  const index = a.findIndex((line, at) => line !== b[at]);
  const at = index === -1 ? a.length : index;
  const clip = (line: string | undefined) => JSON.stringify(line === undefined ? "(no line)" : line.trim().slice(0, 140));
  const focus = (lines: string[]) => lines.find((line) => line.startsWith("— focus:"))?.slice(9) ?? "?";
  return `line ${at + 1}: React ${clip(a[at])} · Vue ${clip(b[at])} — focus: React ${focus(a)} · Vue ${focus(b)}`;
}

/** Plays each scenario with React and with Vue and expects the same screen and events after every step. */
export function describeBehaviour(title: string, scenarios: Scenario[]) {
  describe(`the Vue port behaves as React: ${title}`, () => {
    for (const scenario of scenarios) {
      it(scenario.name, { timeout: SCENARIO_TIMEOUT }, async () => {
        const react = await play(scenario, "react");
        const vue = await play(scenario, "vue");
        // A scenario that changes nothing would compare nothing.
        expect(new Set(react).size, "React's screen never changed: the steps do not reach the component").toBeGreaterThan(1);
        react.forEach((expected, index) => {
          const moment = index === 0 ? "first render" : `after step ${index}, ${describeStep(scenario.steps[index - 1])}`;
          const where = vue[index] === expected ? "" : ` — ${difference(expected, vue[index])}`;
          expect(vue[index], `${scenario.name}: ${moment}${where}`).toBe(expected);
        });
      });
    }
  });
}
