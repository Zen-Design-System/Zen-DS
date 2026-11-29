import { modalIsOpen, openPopupTrigger } from "../Dialog/modal";

/*
 * SidePanel without a framework (web core, plan §12): its types and the Escape of a docked (Standard) panel. A Modal
 * panel runs the shared modal behaviour (Dialog/modal.ts). React's SidePanel.tsx and the Vue port import it.
 */

/** Figma Type: Standard (docked beside the page, non-modal) · Modal (floating over a scrim, traps focus). */
export type SidePanelType = "standard" | "modal";
/** Figma Size: Default 440 · Small 360. */
export type SidePanelSize = "default" | "small";

/**
 * A docked (Standard) panel that can close: Escape closes it from inside it and from the page beside it (the row that
 * opened it), unless an inner popup or a modal owns the key or the press was in a text field on the page. Returns the
 * cleanup, which returns focus to the opener when focus was in the panel (or fell to the body as it closed). Listeners
 * on window, as the modal's, so document-level popup handlers have their turn first.
 */
export function startDockedPanel(panelOf: () => HTMLElement | null, onOpenChange: (open: boolean) => void): () => void {
  const opener = document.activeElement;
  let popupEscape: Event | null = null;
  const onKeyCapture = (event: KeyboardEvent) => { popupEscape = event.key === "Escape" && event.target instanceof Element && event.target.matches(openPopupTrigger) ? event : null; };
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || event.defaultPrevented || event === popupEscape || modalIsOpen()) return;
    const target = event.target instanceof Element ? event.target : null;
    const inside = Boolean(target && panelOf()?.contains(target));
    // "The page beside it" is the app the panel docks in: docked in an AppShell, a press outside that shell (another
    // app on the same page, a docs page's other examples) is not its business.
    const shell = panelOf()?.closest(".zen-app-shell");
    if (!inside && shell && target && !shell.contains(target)) return;
    if (!inside && target?.closest("input, textarea, select, [contenteditable='true']")) return;
    event.preventDefault();
    onOpenChange(false);
  };
  window.addEventListener("keydown", onKeyCapture, true);
  window.addEventListener("keydown", onKey);
  const panel = panelOf();
  return () => {
    window.removeEventListener("keydown", onKeyCapture, true);
    window.removeEventListener("keydown", onKey);
    const active = document.activeElement;
    if (opener instanceof HTMLElement && opener.isConnected && (!active || active === document.body || panel?.contains(active))) opener.focus();
  };
}
