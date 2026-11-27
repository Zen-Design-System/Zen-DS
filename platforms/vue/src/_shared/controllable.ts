import { computed, ref, type ComputedRef, type Ref } from "vue";

/*
 * One controlled/uncontrolled value for every value control (React: components/_shared/use-controllable-state.ts).
 * The prop wins whenever it is not undefined (`null` is a controlled "nothing chosen"); otherwise the component keeps the
 * value in its own ref, seeded from the default. `set` stores the value while uncontrolled and calls `onChange` only on a
 * real change, as React's does. A component emits `update:<prop>` and `<prop>Change` from `onChange`, so `v-model:value`
 * and `@value-change` both work.
 */
export function useControllableState<T>(value: () => T | undefined, defaultValue: T, onChange?: (next: T) => void): {
  current: ComputedRef<T>;
  controlled: () => boolean;
  set: (next: T) => void;
} {
  const own = ref(defaultValue) as Ref<T>;
  const controlled = () => value() !== undefined;
  const current = computed(() => (controlled() ? (value() as T) : own.value));
  const set = (next: T) => {
    if (Object.is(next, current.value)) return;
    if (!controlled()) own.value = next;
    onChange?.(next);
  };
  return { current, controlled, set };
}
