import type { ParitySpec } from "../../../parity";

const noop = () => {};

/*
 * Dialog and ModalForm render nothing on the server (React waits for `document` and the overlay host; Vue for its
 * mount), so their cases prove that the closed and the server-rendered open states stay empty on both sides. The open
 * panel is compared in the browser (tests/vue-behaviour/scenarios/dialog.tsx). ModalActions renders in place.
 */
export default {
  Dialog: {
    // The playground: a default dialog with a caption and two actions.
    base: { title: "Publish changes?", description: "Review the summary below before you continue.", primaryAction: { label: "Continue" }, secondaryAction: { label: "Cancel" } },
    cases: [
      { open: false },
      { open: true, theme: "negative", title: "Delete project?", primaryAction: { label: "Delete", level: "danger" } },
      { icon: false, children: { $: "p", children: "Custom slot" } },
      { icon: { $: "Icon", name: "icon-trash-line" }, headingLevel: 3 },
      { tertiaryAction: { label: "Learn more", onClick: noop }, actionsDirection: "vertical", onOpenChange: noop },
      { class: "confirm", "data-testid": "confirm", id: "dropped" },
    ],
  },
  ModalActions: {
    base: { primaryAction: { label: "Continue" }, secondaryAction: { label: "Cancel" } },
    cases: [
      { $label: "single", secondaryAction: undefined },
      { $label: "none renders nothing", primaryAction: undefined, secondaryAction: undefined },
      { $label: "triple", tertiaryAction: { label: "Learn more", onClick: noop } },
      { $label: "triple vertical", tertiaryAction: { label: "Save draft" }, direction: "vertical" },
      { $label: "levels, disabled, autofocus", primaryAction: { label: "Delete", level: "danger", autoFocus: true }, secondaryAction: { label: "Cancel", level: "secondary", disabled: true } },
      { $label: "submitPrimary", submitPrimary: true, onDefault: noop },
      { $label: "submitPrimary with an onClick", submitPrimary: true, primaryAction: { label: "Save", onClick: noop } },
      { $label: "a submit action names its form", primaryAction: { label: "Apply", type: "submit", form: "filters" }, secondaryAction: { label: "Reset", type: "button" } },
      { $label: "tertiary only", primaryAction: undefined, secondaryAction: undefined, tertiaryAction: { label: "Skip" } },
      { class: "panel-actions", "data-testid": "actions", id: "dropped", "data-direction": "ignored" },
    ],
  },
  ModalForm: {
    slots: ["side", "top"],
    // The playground: Basic layout, a title and caption, the close button, onSubmit and two actions.
    base: { title: "Create a project", description: "Projects group files, tokens and tasks for one team.", primaryAction: { label: "Create project" }, secondaryAction: { label: "Cancel" }, onSubmit: noop, children: { $: "p", children: "Fields" } },
    cases: [
      { open: false },
      { layout: "half-half", side: { $: "p", children: "Side" }, top: { $: "p", children: "Top" } },
      { header: false, "aria-label": "New project", closeButton: false, onSubmit: undefined },
      { "aria-labelledby": "elsewhere", invalidMessage: (count: number) => `${count} to fix`, closeLabel: "Dismiss" },
      { class: "new-project", "data-testid": "new-project" },
    ],
  },
} satisfies ParitySpec;
