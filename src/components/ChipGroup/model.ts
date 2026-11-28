/*
 * ChipGroup's framework-free part (the web core, src/core): its one Tab stop and the APG Radio Group keys. React's
 * ChipGroup and the Vue port both draw from it (tools/code-languages/vue-parity.mjs).
 */

type ChipGroupChoice = { value: string; disabled?: boolean };

/** The options that can be picked (none while the group is disabled). */
export const chipGroupEnabled = <Option extends ChipGroupChoice>(options: Option[], disabled: boolean): Option[] =>
  options.filter((option) => !disabled && !option.disabled);

/** The group is one Tab stop: the picked chip, else the first one that can be picked. */
export const chipGroupTabStop = (options: ChipGroupChoice[], value: string | null | undefined, disabled: boolean): string | undefined => {
  const enabled = chipGroupEnabled(options, disabled);
  return enabled.find((option) => option.value === value)?.value ?? enabled[0]?.value;
};

/**
 * A key on the chip `current` (APG Radio Group): Space picks it; ← / → / ↑ / ↓ move the choice and the focus to the next
 * chip that can be picked, wrapping (the horizontal arrows the other way in a right-to-left row). `pick` names the chip
 * to pick (`focus`: and to focus); null: the key is not the group's (its default stays). `rtl` reads the chip's direction.
 */
export function chipGroupKeyAction(key: string, { options, current, disabled, rtl }: { options: ChipGroupChoice[]; current: string; disabled: boolean; rtl: () => boolean }): { pick: string; focus: boolean } | null {
  const step = key === "ArrowRight" || key === "ArrowDown" ? 1 : key === "ArrowLeft" || key === "ArrowUp" ? -1 : 0;
  if (key === " ") return { pick: current, focus: false };
  const enabled = chipGroupEnabled(options, disabled);
  if (!step || !enabled.length) return null;
  // Right-to-left rows step the other way on the horizontal arrows (read only for an arrow the group takes).
  const reverse = rtl() && (key === "ArrowRight" || key === "ArrowLeft");
  const at = enabled.findIndex((option) => option.value === current);
  const next = enabled[(at + (reverse ? -step : step) + enabled.length) % enabled.length];
  return { pick: next.value, focus: true };
}
