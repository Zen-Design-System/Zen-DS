import type { ParitySpec } from "../../../parity";

/*
 * The Form page's sign-up example (Form.stories, PlatformExamples "form"): fields in a Stack, a consent Checkbox in a
 * FormField, a RadioButton group in a FormFieldset, FormActions with Cancel and the submit button. A blocked submit (the
 * first invalid field focused, the live region's count) happens after a click: tests/vue-behaviour/scenarios/date-form.tsx
 * compares it. FormActions measures its form after mount; on the server it stacks only inside a phone ZenProvider.
 */
const noop = () => {};
const source = { handleSubmit: async () => ({ ok: true, errorCount: 0 }) };
const actions = { $: "FormActions", children: [{ $: "Button", level: "tertiary", children: "Cancel" }, { $: "Button", level: "primary", type: "submit", children: "Create account" }] };
const fields = { $: "Stack", gap: "md", children: [{ $: "InputField", label: "Full name", id: "name" }, { $: "InputField", label: "Work email", id: "email", error: "Enter your work email" }] };
const radios = [{ $: "RadioButton", label: "Standard", name: "speed", value: "standard" }, { $: "RadioButton", label: "Express", name: "speed", value: "express" }];
const control = { $: "input", type: "range", min: 0, max: 100 };

export default {
  Form: {
    base: { "aria-label": "Create an account", children: [fields, actions] },
    cases: [
      { gap: "md" },
      { gap: "none", children: { $: "p", children: "Only text" } },
      { form: source, $label: "with a form source" },
      { form: { ...source, isSubmitting: true }, $label: "submitting: aria-busy" },
      { onSubmit: noop, invalidMessage: (count: number) => `${count} to fix`, $label: "onSubmit and a message" },
      { action: "/signup", method: "post", id: "signup", autoComplete: "off", $label: "form attributes pass through" },
      { class: "signup", style: { maxWidth: "440px" }, "data-testid": "form" },
      { children: undefined, $label: "empty: only the live region" },
      {
        children: {
          $: "ZenProvider",
          breakpoint: "mobile",
          children: {
            $: "FormActions",
            children: [
              { $: "Button", level: "tertiary", size: "sm", children: "Cancel" },
              { $: "Link", href: "#help", children: "Help" },
              { $: "Button", level: "primary", type: "submit", children: "Save" },
            ],
          },
        },
        $label: "a phone provider stacks the actions: Buttons become Large",
      },
    ],
  },
  FormField: {
    base: { label: "Budget", children: control },
    cases: [
      { helpText: "Per month, in USD" },
      { helpText: "Per month, in USD", error: "Set a budget above 0", $label: "the error replaces the help text" },
      { error: { $: "strong", children: "Too low" }, $label: "node error" },
      { required: true, optional: true },
      { labelTooltip: true },
      { labelTooltip: "Shown to your team", $label: "text tooltip" },
      { labelAction: { $: "a", href: "#reset", children: "Reset to default" } },
      { controlId: "budget" },
      { children: { ...control, id: "own-id" }, $label: "the child's id" },
      { controlId: "budget", children: { ...control, id: "own-id" }, $label: "controlId wins over the child's id" },
      { children: { ...control, "aria-label": "Monthly budget" }, $label: "a named control keeps its name" },
      { children: { ...control, "aria-labelledby": "outside" }, helpText: "Help", $label: "aria-labelledby stays" },
      { children: { ...control, "aria-describedby": "hint" }, error: "Required", $label: "describedby joins the message" },
      { label: undefined, children: { $: "Checkbox", label: "I agree to the Terms" }, error: "Accept the Terms", $label: "no label: a Checkbox" },
      { label: { $: "span", children: "Rich label" }, required: true, $label: "node label" },
      { class: "field", style: { width: "200px" }, id: "wrapper", title: "Budget", "data-testid": "field", $label: "attributes on the root" },
    ],
  },
  FormFieldset: {
    base: { legend: "Delivery speed", children: radios },
    cases: [
      { kind: "radio", required: true, error: "Choose a delivery speed" },
      { kind: "radio", helpText: "Express ships tomorrow" },
      { kind: "toggle", gap: "lg" },
      { kind: "checkbox", direction: "row", gap: "xs", children: [{ $: "Checkbox", label: "Email" }, { $: "Checkbox", label: "SMS" }] },
      { legend: { $: "strong", children: "Rich legend" }, optional: true, required: true },
      { "aria-describedby": "intro", error: "Pick one", $label: "describedby joins the message" },
      { role: "group", kind: "group", $label: "own role on a group" },
      { role: "group", kind: "radio", $label: "radio wins over role" },
      { class: "speed", style: { padding: "4px" }, id: "speed", name: "speed", disabled: true, "data-testid": "fieldset", $label: "attributes on the fieldset" },
      { children: undefined, $label: "no options" },
    ],
  },
  FormActions: {
    base: { children: actions.children },
    cases: [
      { inset: "lg", sticky: true },
      { inset: "none", style: { marginTop: "8px" }, $label: "inset with a style" },
      { style: { marginTop: "8px" }, $label: "style alone" },
      { align: "between", children: [{ $: "Button", level: "tertiary", theme: "negative", children: "Delete draft" }, ...actions.children] },
      { class: "footer", id: "actions", "data-testid": "actions", onClick: noop, $label: "attributes on the root" },
      { children: undefined, $label: "empty" },
    ],
  },
} satisfies ParitySpec;
