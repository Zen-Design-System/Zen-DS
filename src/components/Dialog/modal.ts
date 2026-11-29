import { inertOutside, lockScroll, modalRoot } from "../_shared/modal-isolation";

/*
 * The shared modal behaviour without a framework (web core, plan §12): Dialog, ModalForm, a modal SidePanel and
 * BottomSheet (and the AppShell drawer, Chat's layers) in React and in the Vue port run `startModal` while they are open
 * and its cleanup when they close, so focus moves, Tab, Escape, scroll lock and `inert` change the page the same way in
 * both. DOM only, read at call time: nothing here runs on import.
 */

const focusableSelector = 'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [contenteditable="true"], [tabindex]:not([tabindex="-1"])';

/**
 * The fields a modal focuses first, in DOM order: text inputs (a Search too), checkboxes and radios, native selects, text
 * areas, rich text, and a SelectField's trigger button (its native <select> is hidden with tabIndex -1, so it never
 * matches and the trigger is the field). Shared with BottomSheet.
 */
export const modalFieldSelector = ":is(input:not([type='hidden']), select, textarea, [contenteditable='true'], .zen-select__trigger):not(:disabled):not([tabindex='-1'])";

/** The native radios grouped with `node` (same name and form) inside `root`, or null when `node` is not a named radio. */
function radioGroupOf(node: Element | null, root: ParentNode): HTMLInputElement[] | null {
  if (!(node instanceof HTMLInputElement) || node.type !== "radio" || !node.name) return null;
  return Array.from(root.querySelectorAll<HTMLInputElement>('input[type="radio"]')).filter((radio) => radio.name === node.name && radio.form === node.form);
}

/** Where Tab lands for `node`: in a native radio group that is its checked radio (the group's one tab stop), else `node`. */
function tabStopOf(node: HTMLElement, root: ParentNode): HTMLElement {
  return radioGroupOf(node, root)?.find((radio) => radio.checked && !radio.disabled) ?? node;
}

/** `active` is the tab stop `node` stands for: the node itself, or another radio of its group. */
function isSameTabStop(active: Element | null, node: HTMLElement, root: ParentNode): boolean {
  return active === node || Boolean(radioGroupOf(node, root)?.includes(active as HTMLInputElement));
}

/** A control whose popup is open (a Select trigger, a combobox, a Menu or picker button): an Escape on it is the popup's. */
export const openPopupTrigger = '[aria-expanded="true"]:is([aria-haspopup]:not([aria-haspopup="false"]), [role="combobox"])';

/** Open modals, oldest first. Only the last (topmost) one answers Escape and traps Tab: a Dialog opened over a ModalForm
 * closes alone, and the form underneath does not pull focus back into itself. A modal in an inert part of the page (one
 * drawn open on a Studio canvas while Present covers it) cannot be used, so it is never the topmost, even if it opened
 * last. */
const modalStack: Array<{ panel: HTMLElement | null }> = [];
/** True while a Dialog, ModalForm, modal SidePanel or BottomSheet is open (a docked SidePanel leaves Escape to it). */
export const modalIsOpen = () => modalStack.length > 0;
const topModal = () => [...modalStack].reverse().find((entry) => !entry.panel?.parentElement?.closest("[inert]"));

export interface ModalOptions {
  /** Escape closes the modal. */
  dismissible: boolean;
  /** Called with false when the modal asks to close (Escape). */
  onOpenChange: (open: boolean) => void;
  /** What takes focus first (`data-autofocus` always wins); with no match the panel itself. */
  initialSelector: string;
  /** Portalled modals: make everything outside the panel inert while it is open. Inline previews (docs, Studio) leave it off. */
  isolate?: boolean;
  /** The element the modal is portalled into (the overlay host's `container`), so isolation starts at the right level. */
  container?: Element | null;
}

/**
 * Starts the modal behaviour on an open, placed panel: focus the first target, trap Tab, Escape closes, page scroll is
 * locked (lockScroll), everything outside is inert (with `isolate`). Returns the cleanup, which undoes all of it and
 * returns focus to the opener. React's useModal runs it in an effect, the Vue port's in a watcher.
 *
 * Escape belongs to the innermost thing that is open. The modal ignores it when an inner popup already handled it
 * (`event.defaultPrevented`: Select lists, date pickers, Menus, Popovers call preventDefault on their own Escape), when it
 * was pressed on a control whose popup was open at that moment (`aria-expanded="true"` with `aria-haspopup` or
 * role=combobox, read before any handler runs), and when another modal is open on top of it. The key listeners sit on
 * `window`, after every document-level popup listener, so those have had their turn first.
 */
export function startModal(panel: HTMLElement | null, { dismissible, onOpenChange, initialSelector, isolate = false, container = null }: ModalOptions): () => void {
  const entry = { panel };
  modalStack.push(entry);
  const openerElement = document.activeElement;
  // The first enabled, tabbable match wins; a disabled target (Send before the form is valid) falls through to the
  // next one, then to the first control that can take focus. With no preferred target at all (BottomSheet) the panel
  // itself takes focus, so a pointer-opened sheet shows no stray ring on Close. A radio match lands where Tab would:
  // the group's checked radio (a ColorSelector or RadioButton group), not its first one; `data-autofocus` is taken as is.
  const pick = (selector: string) => Array.from(panel?.querySelectorAll<HTMLElement>(selector) ?? []).find((node) => !node.matches(":disabled") && node.tabIndex >= 0);
  const hasPreferred = Boolean(panel?.querySelector("[data-autofocus]") ?? panel?.querySelector(initialSelector));
  const field = pick(initialSelector) ?? (hasPreferred ? pick(focusableSelector) : undefined);
  const initial = pick("[data-autofocus]") ?? (field && panel ? tabStopOf(field, panel) : field) ?? panel;
  initial?.focus();
  // A portalled modal also holds still every box that scrolls around the place it renders in (a device frame in
  // Studio's Play stage); an inline one, the page.
  const unlockScroll = lockScroll(isolate && panel ? modalRoot(panel, container).parentElement : null);
  const restoreOutside = isolate && panel ? inertOutside(panel, container) : null;
  // Captured before React or any popup handles the key: a Select trigger closes its list on Escape (aria-expanded turns
  // false) before the bubbling listener below runs, so the open state is read here.
  let popupEscape: Event | null = null;
  const onKeyCapture = (event: KeyboardEvent) => {
    popupEscape = event.key === "Escape" && event.target instanceof Element && event.target.matches(openPopupTrigger) ? event : null;
  };
  const onKey = (event: KeyboardEvent) => {
    if (topModal() !== entry) return;
    if (event.key === "Escape") {
      if (!dismissible || event.defaultPrevented || event === popupEscape) return;
      event.preventDefault();
      onOpenChange(false);
      return;
    }
    if (event.key !== "Tab" || !panel) return;
    // Only real Tab stops: roving-tabindex items (inactive tabs, radios, grid cells) and hidden or inert nodes are skipped,
    // or the "last" stop would be one Tab never reaches and focus would leave the modal.
    const nodes = Array.from(panel.querySelectorAll<HTMLElement>(focusableSelector)).filter((node) => node.tabIndex >= 0 && !node.closest("[inert], [hidden]") && node.getClientRects().length > 0);
    if (!nodes.length) { event.preventDefault(); return; }
    // A native radio group is one stop (its checked radio), so the ends compare by group: Shift+Tab from the checked
    // radio of a group that opens the modal wraps to the end instead of leaving it.
    const first = nodes[0], last = nodes[nodes.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (isSameTabStop(active, first, panel) || active === panel || !panel.contains(active))) { event.preventDefault(); tabStopOf(last, panel).focus(); }
    else if (!event.shiftKey && (isSameTabStop(active, last, panel) || !panel.contains(active))) { event.preventDefault(); tabStopOf(first, panel).focus(); }
  };
  window.addEventListener("keydown", onKeyCapture, true);
  window.addEventListener("keydown", onKey);
  return () => {
    window.removeEventListener("keydown", onKeyCapture, true);
    window.removeEventListener("keydown", onKey);
    const index = modalStack.lastIndexOf(entry);
    if (index >= 0) modalStack.splice(index, 1);
    restoreOutside?.();
    unlockScroll();
    // The opener may be gone (a row deleted from the dialog it opened): focus then stays where the browser puts it.
    const opener = openerElement as HTMLElement | null;
    if (opener?.isConnected) opener.focus?.({ preventScroll: true });
  };
}

/** A device frame (PlatformPhone, an app's device preview, a Studio frame): a modal opened inside one renders in it. */
export const overlayRootSelector = "[data-zen-overlay-root]";

/**
 * Where a modal renders: the device frame around `anchor` (an empty <template> the modal renders in place to start the
 * search from), or null for the page's portal.
 */
export const overlayHostOf = (anchor: Element | null | undefined): HTMLElement | null => anchor?.closest<HTMLElement>(overlayRootSelector) ?? null;
