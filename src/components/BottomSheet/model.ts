import { modalFieldSelector } from "../Dialog/modal";

/*
 * BottomSheet without a framework (web core, plan §12): its types, where focus starts, the footer's order and the
 * drag-to-dismiss rule. The modal behaviour is Dialog/modal.ts. React's BottomSheet.tsx and the Vue port import it.
 */

/** Figma Type: Modal (contents + Actions footer) · Action (a list of Sheet-Actions items). */
export type BottomSheetType = "modal" | "action";
/** Figma Size: Flex (hugs its content) · Max-Fixed (full height, minus the top gap). */
export type BottomSheetSize = "flex" | "max";

/**
 * Where focus starts: `data-autofocus` inside the sheet wins. A form sheet (Modal + onSubmit) or a sheet with a Search
 * slot starts on its first field, the Search first when there is one (as ModalForm starts on its first field), so typing
 * can begin at once. Any other sheet focuses itself (announced by its title), not Close: a pointer-opened sheet shows
 * no stray focus ring and Tab still reaches Close first.
 */
export const bottomSheetInitialSelector = ({ type, form, search }: { type: BottomSheetType; form: boolean; search: boolean }) =>
  (type === "modal" && form) || search ? modalFieldSelector : "[data-autofocus]";

/** The footer's actions in drawing order: Vertical stacks Primary on top, Horizontal puts Secondary first. */
export const bottomSheetActionOrder = <A>(primary: A | undefined, secondary: A | undefined, direction: "horizontal" | "vertical"): [A | undefined, A | undefined] =>
  direction === "vertical" ? [primary, secondary] : [secondary, primary];

/** A drag on the grabber or header dismisses the sheet past 96px or a quarter of its height. */
export const sheetDragDismisses = (offset: number, height: number) => offset > Math.min(96, height / 4);
