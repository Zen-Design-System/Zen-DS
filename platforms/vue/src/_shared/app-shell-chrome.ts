import { inject, type InjectionKey } from "vue";

/*
 * What the AppShell tells the chrome inside it (React: AppShell/context.ts AppShellChromeContext): its AppShellHeader's
 * toggle and the page header's phone trail. The Vue AppShell provides it; outside one, parts read null and follow the
 * provider's breakpoint.
 */
export interface AppShellChrome {
  /** The drawer layout on a phone (the shell narrower than 744): a page header's trail gives way to Back (§17). */
  phone: boolean;
  /** What the header's top row starts with: the collapse toggle, the drawer's menu button, or nothing. */
  toggle?: "collapse" | "menu" | null;
  sidebarCollapsed?: boolean;
  toggleSidebar?: () => void;
  /** The id of the box around the Sidebar beside the page (the collapse toggle's aria-controls). */
  sidebarId?: string;
  navOpen?: boolean;
  openNav?: () => void;
  /** The shell measures its header (the panes and the Sidebar stick under it). */
  registerHeader?: (element: HTMLElement | null) => void;
  /** The header's Theme and Density when the AppShellHeader sets none (`pattern="grid"`: Border & Divider, Small). */
  headerTheme?: "border-divider";
  headerDensity?: "small";
}

export const appShellChromeKey: InjectionKey<() => AppShellChrome | null> = Symbol("zen-app-shell-chrome");

/** The nearest AppShell's chrome, read at render time; null outside one. */
export function useAppShellChrome(): () => AppShellChrome | null {
  return inject(appShellChromeKey, () => null);
}
