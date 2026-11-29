import { createContext, useContext } from "react";
import type { SidebarShellState } from "../Sidebar/model";

/*
 * What a Sidebar tells the AppShell around it (`SidebarRegistration`) and what the shell tells the Sidebar inside it
 * (`SidebarShellState`): the types live in the web core (Sidebar/model.ts), which the Vue port reads too. Internal:
 * AppShell provides the context, Sidebar reads it.
 */
export type { SidebarRegistration, SidebarShellState } from "../Sidebar/model";

export const SidebarShellContext = createContext<SidebarShellState | null>(null);

export const useSidebarShell = () => useContext(SidebarShellContext);
