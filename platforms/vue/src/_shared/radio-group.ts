import { shallowRef, watch, type ShallowRef } from "vue";

/*
 * Controlled radios as React keeps them (React: its controlled `checked`). After a choice the browser has checked the
 * clicked radio whatever the app decides; React then puts every controlled radio of the group back to its own `checked`,
 * so a choice the parent refuses leaves the radio it had checked, not the clicked one or none. RadioButton and
 * ScheduleSlot share this.
 */

/** Each controlled radio's `checked`, by its input. */
const controlled = new WeakMap<HTMLInputElement, () => boolean | undefined>();

/** The radio's input ref, registered with the `checked` it should show (undefined: the browser keeps it). */
export function useControlledRadio(checked: () => boolean | undefined): ShallowRef<HTMLInputElement | null> {
  const input = shallowRef<HTMLInputElement | null>(null);
  watch(input, (element, previous) => {
    if (previous) controlled.delete(previous);
    if (element) controlled.set(element, checked);
  });
  return input;
}

/** After a choice: every controlled radio of the group (same `name`, in the same form or page) shows its own `checked`. */
export function restoreRadioGroup(changed: HTMLInputElement) {
  const scope = changed.form ?? changed.ownerDocument;
  const group = changed.name ? scope.querySelectorAll<HTMLInputElement>(`input[type="radio"][name="${CSS.escape(changed.name)}"]`) : [changed];
  for (const input of group) {
    const checked = controlled.get(input)?.();
    if (checked !== undefined) input.checked = checked;
  }
}
