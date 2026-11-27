import { defineComponent, inject, provide, type InjectionKey, type PropType, type SlotsType, type VNodeChild } from "vue";

/*
 * The shape a container gives the Searches inside it that set none (React: _shared/search-shape.ts SearchShapeContext).
 * TopNavigation's control bar provides `rounded` (a phone's built-in search); the Vue Search (wave 3) reads it at render
 * time, and a Search can still say `shape="default"`.
 */
export type SearchShape = "default" | "rounded";

export const searchShapeKey: InjectionKey<() => SearchShape | undefined> = Symbol("zen-search-shape");

/** The nearest container's Search shape, read at render time; undefined outside one. */
export const useSearchShape = (): (() => SearchShape | undefined) => inject(searchShapeKey, () => undefined);

/** Gives the Searches in its default slot a shape (React: `<SearchShapeContext.Provider value=…>`). Renders no element. */
export const SearchShapeProvider = defineComponent({
  name: "SearchShapeProvider",
  props: {
    value: { type: String as PropType<SearchShape>, required: true },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { slots }) {
    provide(searchShapeKey, () => props.value);
    return () => slots.default?.();
  },
});
