import { useSyncExternalStore } from "react";
import type { PlatformPage } from "../PlatformExamples";
import { effectiveRole } from "./collab/collabModel";
import { HISTORY_LIMIT } from "./history";
import type { StudioFrameOverride, StudioState, StudioViewport } from "./types";

/*
 * Zen Studio state: one small external store (no library). UI state that should survive the full reloads HMR does
 * after a source edit lives in sessionStorage; personal preferences (role, chrome theme, preview modes) in localStorage.
 */

const SESSION_KEY = "zen-studio:session";
const PREFS_KEY = "zen-studio:prefs";

const defaults: StudioState = {
  page: "overviews",
  localPage: null,
  space: "document",
  collection: null,
  tool: "select",
  role: "admin",
  chosenRole: "admin",
  roleCeiling: "admin",
  pageLock: null,
  chromeTheme: "dark",
  chromeThemePicked: false,
  preview: { theme: "light", density: "compact", componentTheme: "neutral-s1", typography: "dashboard", radius: "rounded", emphasis: "medium", contrast: "standard" },
  viewports: {},
  selection: null,
  leftTab: "pages",
  inspectorTab: "design",
  presenting: null,
  frameOverrides: {},
  undo: [],
  redo: [],
  drawer: null,
  // shell/layout.ts PANEL_LIMITS initial (not imported: layout.ts reads this store).
  panels: { left: 240, right: 320, ui: true },
};

/**
 * Saved pane widths. Every browser saved Pages | Layers' old default (272) before 2026-11-12 whether or not it was
 * resized, so that reads as the new default (polish note N11); a width someone dragged to stays theirs.
 */
function savedPanels(saved: Partial<StudioState["panels"]> | undefined): Partial<StudioState["panels"]> {
  if (!saved) return {};
  const { left, ...rest } = saved;
  return { ...rest, ...(left === undefined || left === 272 ? {} : { left }) };
}

type SessionPart = Pick<StudioState, "page" | "localPage" | "space" | "collection" | "tool" | "selection" | "leftTab" | "inspectorTab" | "frameOverrides" | "undo" | "redo">;
/** The viewport of each page lives with the preferences (localStorage) since 2026-10-27: a page reopens where it was
 *  left after a reload, in a new tab and after a restart, as Figma reopens a file at its last viewport (UX review §2.3). */
type PrefsPart = Pick<StudioState, "role" | "chromeTheme" | "chromeThemePicked" | "preview" | "panels" | "viewports">;

function read<T>(storage: () => Storage, key: string): Partial<T> {
  try {
    const raw = storage().getItem(key);
    return raw ? (JSON.parse(raw) as Partial<T>) : {};
  } catch {
    return {};
  }
}

function write(storage: () => Storage, key: string, value: unknown) {
  try {
    storage().setItem(key, JSON.stringify(value));
  } catch {
    // Private mode or a full quota: the Studio still works, it only forgets its view on reload.
  }
}

function initialState(): StudioState {
  const session = read<SessionPart>(() => window.sessionStorage, SESSION_KEY);
  const prefs = read<PrefsPart>(() => window.localStorage, PREFS_KEY);
  return {
    ...defaults,
    ...session,
    ...prefs,
    // The canvas opens in the default modes; only light/dark is remembered. Since 2026-10-09 the other modes change only
    // in Present and Play, which keep their own, so modes saved before that (Contrast High, Neutral-S7…) would stick on
    // the canvas with nothing to change them back (user, 2026-10-10: "mode mặc định của studio đang để là sai"). The
    // chrome's light/dark (chromeTheme) is its own since 2026-10-27 (UX review §2.9): the frames' Mode no longer follows it.
    preview: { ...defaults.preview, theme: prefs.preview?.theme ?? defaults.preview.theme },
    // The chrome opens Dark (user 2026-12-16: "mặc định studio UI luôn là dark nha"). Every browser saved the chrome's
    // mode before then whether or not it was picked (Light, the old default): only a mode picked since is the person's.
    chromeTheme: prefs.chromeThemePicked && prefs.chromeTheme ? prefs.chromeTheme : defaults.chromeTheme,
    chromeThemePicked: Boolean(prefs.chromeThemePicked && prefs.chromeTheme),
    // Panel widths are remembered; Show/Hide UI is not (Figma shows the panels again when the file opens).
    panels: { ...defaults.panels, ...savedPanels(prefs.panels), ui: true },
    // Undo history (context hunks, see history.ts) keeps at most HISTORY_LIMIT edits each way.
    undo: (session.undo ?? []).slice(-HISTORY_LIMIT),
    redo: (session.redo ?? []).slice(-HISTORY_LIMIT),
    presenting: null,
    drawer: null,
    // The saved role is the one the person picked; the open project's ceiling comes from its membership once read.
    chosenRole: prefs.role ?? defaults.role,
    roleCeiling: defaults.roleCeiling,
    pageLock: null,
  };
}

let state: StudioState = typeof window === "undefined" ? defaults : initialState();
const listeners = new Set<() => void>();
let persistTimer: number | undefined;

/**
 * A patch that picks a role (`role` or `chosenRole`) or moves the ceiling (`roleCeiling`) also sets the role the Studio
 * works in (collab/collabModel.ts effectiveRole): a Can view member's "Switch to Can edit" stays Can view, and the pick
 * comes back once they open a project that allows editing.
 */
function withRole(current: StudioState, patch: Partial<StudioState>): Partial<StudioState> {
  if (!("role" in patch) && !("chosenRole" in patch) && !("roleCeiling" in patch)) return patch;
  const chosenRole = patch.chosenRole ?? patch.role ?? current.chosenRole;
  const roleCeiling = patch.roleCeiling ?? current.roleCeiling;
  return { ...patch, chosenRole, roleCeiling, role: effectiveRole(chosenRole, roleCeiling) };
}

/** Write the persisted parts now. */
export function flushStudioStore() {
  window.clearTimeout(persistTimer);
  const { page, localPage, space, collection, tool, viewports, selection, leftTab, inspectorTab, frameOverrides, undo, redo, chromeTheme, chromeThemePicked, preview, panels } = state;
  write(() => window.sessionStorage, SESSION_KEY, { page, localPage, space, collection, tool, selection, leftTab, inspectorTab, frameOverrides, undo, redo } satisfies SessionPart);
  // The role saved is the one picked, never one a project's ceiling forced (leaving it brings the pick back).
  write(() => window.localStorage, PREFS_KEY, { role: state.chosenRole, chromeTheme, chromeThemePicked, preview, panels, viewports } satisfies PrefsPart);
}

function persist() {
  window.clearTimeout(persistTimer);
  persistTimer = window.setTimeout(flushStudioStore, 150);
}

// A source edit can make Vite reload the page before the debounce fires: keep the view, selection and history.
if (typeof window !== "undefined") {
  window.addEventListener("pagehide", flushStudioStore);
  import.meta.hot?.on("vite:beforeFullReload", flushStudioStore);
}

export const studioStore = {
  getState: () => state,
  setState(update: Partial<StudioState> | ((current: StudioState) => Partial<StudioState>)) {
    const patch = withRole(state, typeof update === "function" ? update(state) : update);
    let changed = false;
    for (const key of Object.keys(patch) as Array<keyof StudioState>) if (patch[key] !== state[key]) { changed = true; break; }
    if (!changed) return;
    state = { ...state, ...patch };
    persist();
    listeners.forEach((listener) => listener());
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
};

/** Subscribe to a slice. The selector must return a primitive or a reference that already lives in the state. */
export function useStudio<T>(selector: (state: StudioState) => T): T {
  return useSyncExternalStore(studioStore.subscribe, () => selector(state), () => selector(defaults));
}

/** The key viewports and frame overrides are stored under: the page, or the token collection inside Design Tokens. */
/** The key of what the canvas shows (viewports, frame overrides): a builder page's "local:<id>", else the docs page's. */
export function pageKey(page: PlatformPage, collection: string | null, localPage?: string | null) {
  if (localPage) return `local:${localPage}`;
  return page === "design-tokens" && collection ? `design-tokens/${collection}` : page;
}

/** Pages whose viewport is remembered (the newest; older ones are forgotten, so the preferences never grow without end). */
const VIEWPORTS_KEPT = 200;

export function setViewport(key: string, viewport: StudioViewport) {
  studioStore.setState((current) => {
    const { [key]: _previous, ...others } = current.viewports;
    const kept = Object.entries(others).slice(-(VIEWPORTS_KEPT - 1));
    return { viewports: { ...Object.fromEntries(kept), [key]: viewport } };
  });
}

export function setFrameOverride(key: string, frameId: string, override: StudioFrameOverride) {
  studioStore.setState((current) => {
    const page = current.frameOverrides[key] ?? {};
    return { frameOverrides: { ...current.frameOverrides, [key]: { ...page, [frameId]: { ...page[frameId], ...override } } } };
  });
}

/** The current user may change source code (admin, and a dev server that accepts writes). */
/** Admin, and a dev server to write the source, or a builder page (kept in this browser, any build). */
export function canEdit(current: StudioState = state) {
  return current.role === "admin" && (import.meta.env.DEV || Boolean(current.localPage));
}
