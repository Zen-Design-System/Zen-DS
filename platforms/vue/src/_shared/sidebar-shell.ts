import { defineComponent, inject, provide, type InjectionKey, type PropType, type SlotsType, type VNodeChild } from "vue";
import type { SidebarShellState } from "@zen-ds/core";

/*
 * What an AppShell tells the Sidebar inside it, however deep (React: _shared/sidebar-shell.ts SidebarShellContext): the
 * rail state the shell owns, `expand` for the rail's Search button, `register` for the Sidebar beside the page, and
 * `drawer` while it renders in the navigation drawer. The types are the core's (Sidebar/model.ts). AppShell provides it
 * around its `sidebar` slot (beside the page, and again in the drawer); Sidebar reads it at render time.
 */
export type { SidebarRegistration, SidebarShellState } from "@zen-ds/core";

export const sidebarShellKey: InjectionKey<() => SidebarShellState | null> = Symbol("zen-sidebar-shell");

/** The nearest AppShell's word to its Sidebar, read at render time; null outside one. */
export const useSidebarShell = (): (() => SidebarShellState | null) => inject(sidebarShellKey, () => null);

/** Gives the Sidebar in its default slot the shell's state (React: `<SidebarShellContext value=…>`). Renders no element. */
export const SidebarShellProvider = defineComponent({
  name: "SidebarShellProvider",
  props: {
    value: { type: Object as PropType<SidebarShellState | null>, default: null },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { slots }) {
    provide(sidebarShellKey, () => props.value);
    return () => slots.default?.();
  },
});
