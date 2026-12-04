import {
  Comment, Fragment, cloneVNode, defineComponent, h, isVNode, onBeforeUnmount, onMounted, ref, shallowRef, Text, useId,
  type PropType, type SlotsType, type VNode, type VNodeArrayChildren, type VNodeChild,
} from "vue";
import {
  afterErrorsRender, focusFirstInvalidField, formActionsInsetVars, formActionsNarrow, formCleanId, formFieldHasLabel, formFieldModel,
  formFieldsetModel, typographyStyles, type FormActionsAlign, type FormControlProps, type FormFieldsetKind, type ZenGap, type ZenPadding,
} from "@zen-ds/core";
import { restAttrs } from "../../_shared/attrs";
import { useZen, useZenLabels } from "../../_shared/context";
import { slotContent } from "../../_shared/slots";
import { Button } from "../Button/Button";
import { InputHelpText, InputLabel } from "../Input/Input";
import { Stack } from "../Layout/Layout";
import { VisuallyHidden } from "../VisuallyHidden/VisuallyHidden";

import type { FormSubmitEvent } from "./useFormState";

export { countInvalidFields, focusFirstInvalidField, formActionsAlignments, formFieldsetKinds, invalidFields, type FormActionsAlign, type FormFieldsetKind } from "@zen-ds/core";
// React's useFormState as a composable, with the same options and rules (its field bindings follow the Vue fields' events).
export * from "./useFormState";

/** The part of `useFormState()` that Form uses; any object with this shape works. */
export interface FormSubmitSource {
  handleSubmit: (event?: FormSubmitEvent) => Promise<{ ok: boolean; errorCount: number }>;
  isSubmitting?: boolean;
}

/** A node prop as Vue takes it: text (or a number) as the prop, anything else in the slot of the same name. */
const nodeProp = { type: [String, Number] as PropType<string | number> };
const part = (slot: (() => VNodeChild) | undefined, value: unknown): VNodeChild | undefined => slotContent(slot) ?? (value as VNodeChild | undefined);

/* ───────────── Form ───────────── */

/**
 * A `<form novalidate>` laid out as a Stack (gap lg between groups), React: Form. On submit it prevents the page reload
 * and calls `form.handleSubmit` (from `useFormState`) or the `@submit` handler (awaited when it returns a promise). When
 * the submit fails it moves focus to the first invalid field (aria-invalid, a FormField / FormFieldset marked invalid) and
 * announces "N fields need attention" in a polite live region (`invalid-message` words it). Attributes go to the `<form>`.
 */
export const Form = defineComponent({
  name: "Form",
  inheritAttrs: false,
  props: {
    /** The state from `useFormState()`: Form submits through `form.handleSubmit`. Pass either `form` or `@submit`. */
    form: { type: Object as PropType<FormSubmitSource> },
    /** Your own submit handler, called after `preventDefault()`; return a promise and Form waits for it. */
    onSubmit: { type: Function as PropType<(event: SubmitEvent) => unknown> },
    /** Space between the form's direct children (Figma Spacing/Gap): the groups of a form. */
    gap: { type: String as PropType<ZenGap>, default: "lg" },
    /** Screen-reader message after a failed submit. Default: the locale's "N fields need attention". */
    invalidMessage: { type: Function as PropType<(count: number) => string> },
    /** Skip the browser's own validation bubbles; Zen shows errors under each field. */
    noValidate: { type: Boolean, default: true },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const t = useZenLabels();
    const announcement = ref("");
    let frame = 0;
    let cancelLook: (() => void) | undefined;
    onBeforeUnmount(() => { cancelAnimationFrame(frame); cancelLook?.(); });
    const invalidMessage = (count: number) => (props.invalidMessage ?? t.value.fieldsNeedAttention)(count);
    const announce = (message: string) => {
      // Clear first so the same message is read again after a second failed submit.
      announcement.value = "";
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => { announcement.value = message; }); });
    };
    const handleSubmit = async (event: SubmitEvent) => {
      event.preventDefault();
      const element = event.currentTarget as HTMLFormElement;
      // A new submit takes the last count back at once: the fields may be fixed now, and the check below can take frames.
      cancelAnimationFrame(frame);
      announcement.value = "";
      if (props.form) {
        // handleSubmit shows the errors and focuses the first invalid field itself; Form adds the announcement.
        const result = await props.form.handleSubmit(event);
        if (!result.ok && result.errorCount > 0) announce(invalidMessage(result.errorCount));
        else announcement.value = "";
        return;
      }
      await props.onSubmit?.(event);
      // After the handler's state updates have rendered, read the errors from the DOM.
      cancelLook = afterErrorsRender(element, (count) => {
        if (!count) { announcement.value = ""; return; }
        focusFirstInvalidField(element);
        announce(invalidMessage(count));
      });
    };
    return () => h(Stack, {
      ...restAttrs(attrs),
      novalidate: props.noValidate,
      as: "form",
      gap: props.gap,
      class: ["zen-form", attrs.class],
      style: attrs.style,
      "aria-busy": props.form?.isSubmitting || undefined,
      onSubmit: handleSubmit,
    }, () => [
      slots.default?.(),
      h(VisuallyHidden, { class: "zen-form__live", role: "status", "aria-live": "polite", "aria-atomic": "true" }, () => [announcement.value]),
    ]);
  },
});

/* ───────────── FormField ───────────── */

/** The one element (or component) a slot holds, skipping comments, blank text and fragments around it. */
function firstElement(nodes: VNodeChild): VNode | undefined {
  for (const node of ([] as VNodeChild[]).concat(nodes as VNodeChild)) {
    if (!isVNode(node)) continue;
    if (node.type === Comment || node.type === Text) continue;
    if (node.type === Fragment) {
      const inner = firstElement(node.children as VNodeChild);
      if (inner) return inner;
      continue;
    }
    return node;
  }
  return undefined;
}

/**
 * Label, help text and error for a control that has no built-in ones (Slider, ColorSelector, a custom picker), React:
 * FormField. The default slot holds exactly one control; it receives `id`, `aria-labelledby`, `aria-describedby`,
 * `aria-invalid` and `aria-required`, so it must put them on its focusable element. The wrapper is marked invalid while
 * `error` is set, so Form can focus it after a failed submit. `label`, `help-text`, `error`, `label-tooltip` and
 * `label-action` take text or slots of the same name. Attributes go to the root.
 */
export const FormField = defineComponent({
  name: "FormField",
  inheritAttrs: false,
  props: {
    /** The field label (Figma Input/Label, Body/Small/Regular). Omit it only when the control carries its own label. */
    label: nodeProp,
    /** One line of guidance under the control (Help-Text, Neutral). Replaced by `error` while there is one. */
    helpText: nodeProp,
    /** The error message (Help-Text, Negative). */
    error: nodeProp,
    /** Adds " *" to the label and aria-required to the control. */
    required: { type: Boolean, default: false },
    /** Figma Label `Optional`: appends "(Optional)". */
    optional: { type: Boolean, default: false },
    /** Figma Label `Tooltip-Icon`: `true` shows the info icon; text (or the slot) also shows it as a tooltip. */
    labelTooltip: { type: [Boolean, String] as PropType<boolean | string>, default: undefined },
    /** Figma Label `Action`: a right-aligned link or text button. */
    labelAction: nodeProp,
    /** id given to the control (default: the control's own, else generated). The label points at it. */
    controlId: { type: String },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild; label?: () => VNodeChild; helpText?: () => VNodeChild; error?: () => VNodeChild; labelTooltip?: () => VNodeChild; labelAction?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const generated = formCleanId(useId());
    return () => {
      const child = firstElement(slots.default?.());
      const childProps = (child?.props ?? {}) as FormControlProps;
      const label = part(slots.label, props.label);
      const error = part(slots.error, props.error);
      const helpText = part(slots.helpText, props.helpText);
      const hasLabel = formFieldHasLabel(label);
      const field = formFieldModel({ controlId: props.controlId, child: childProps, generated, hasLabel, error, helpText, required: props.required });
      const tooltipSlot = slotContent(slots.labelTooltip);
      const actionSlot = slotContent(slots.labelAction);
      const labelSlots: Record<string, () => VNodeChild> = { default: () => [label, props.required ? h("span", { "aria-hidden": "true" }, " *") : null] };
      if (tooltipSlot !== undefined) labelSlots.tooltip = () => tooltipSlot;
      if (actionSlot !== undefined) labelSlots.action = () => actionSlot;
      return h("div", { ...restAttrs(attrs), class: ["zen-form-field", attrs.class], style: attrs.style, ...field.root }, [
        hasLabel ? h(InputLabel, { id: field.id, labelId: field.labelId, optional: props.optional, tooltip: props.labelTooltip, action: props.labelAction }, labelSlots) : null,
        child ? cloneVNode(child, field.control) : null,
        field.hasMessage ? h(InputHelpText, { id: field.messageId, theme: error ? "negative" : "neutral" }, () => [error || helpText]) : null,
      ]);
    };
  },
});

/* ───────────── FormFieldset ───────────── */

/**
 * A `<fieldset>` + `<legend>` for a group of Checkbox, RadioButton or Toggle rows, with one help text and one error for
 * the whole group, React: FormFieldset. `kind="radio"` makes it a radiogroup (aria-required / aria-invalid); `toggle`
 * spaces rows md, the others sm. `legend`, `help-text` and `error` take text or slots. Attributes go to the `<fieldset>`.
 */
export const FormFieldset = defineComponent({
  name: "FormFieldset",
  inheritAttrs: false,
  props: {
    /** Names the group ("Delivery speed", "Email me about"); read before each option. */
    legend: nodeProp,
    /** Hide the legend visually (screen readers still read it) when a heading right above already names the group. */
    hideLegend: { type: Boolean, default: false },
    kind: { type: String as PropType<FormFieldsetKind>, default: "group" },
    /** Stack the options (column, default) or lay them in a wrapping row (2–3 short options). */
    direction: { type: String as PropType<"column" | "row">, default: "column" },
    /** Space between options (Figma Spacing/Gap). Default sm, or md for toggles. */
    gap: { type: String as PropType<ZenGap> },
    /** One line of guidance for the whole group, under the options. Replaced by `error` while there is one. */
    helpText: nodeProp,
    /** The group's error ("Choose a delivery speed"). */
    error: nodeProp,
    /** Adds " *" to the legend (and aria-required to a radio group). */
    required: { type: Boolean, default: false },
    /** Figma Label `Optional`: appends "(Optional)" to the legend. */
    optional: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild; legend?: () => VNodeChild; helpText?: () => VNodeChild; error?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const t = useZenLabels();
    const id = `zen-form-fieldset-${formCleanId(useId())}`;
    return () => {
      const error = part(slots.error, props.error);
      const helpText = part(slots.helpText, props.helpText);
      const fieldset = formFieldsetModel({
        id, kind: props.kind, gap: props.gap, error, helpText, required: props.required,
        role: attrs.role as string | undefined, describedBy: attrs["aria-describedby"] as string | undefined,
      });
      return h("fieldset", {
        ...restAttrs(attrs),
        class: ["zen-form-fieldset", attrs.class],
        style: [{ "--zen-form-fieldset-gap": fieldset.optionsGap }, attrs.style as never],
        ...fieldset.attributes,
      }, [
        h("legend", { class: `zen-form-fieldset__legend ${typographyStyles["Body/Small/Regular"]}`, "data-hidden": props.hideLegend ? "true" : undefined }, [
          part(slots.legend, props.legend),
          props.optional ? h("span", { class: "zen-form-fieldset__optional" }, ` ${t.value.optional}`) : null,
          props.required ? h("span", { "aria-hidden": "true" }, " *") : null,
        ]),
        h("div", { class: "zen-form-fieldset__options", "data-direction": props.direction }, [slots.default?.()]),
        fieldset.hasMessage ? h(InputHelpText, { id: fieldset.messageId, theme: error ? "negative" : "neutral" }, () => [error || helpText]) : null,
      ]);
    };
  },
});

/* ───────────── FormActions ───────────── */

/** Maps Buttons (inside fragments too) to Large for the stacked, full-width layout. */
function largeButtons(nodes: VNodeChild): VNodeArrayChildren {
  return ([] as VNodeChild[]).concat(nodes as VNodeChild).flatMap((node): VNodeArrayChildren => {
    if (!isVNode(node)) return [node as VNodeArrayChildren[number]];
    if (node.type === Fragment) return largeButtons(node.children as VNodeChild);
    return [node.type === Button ? cloneVNode(node, { size: "lg" }) : node];
  });
}

/**
 * The footer row of a form, React: FormActions. Desktop: Tertiary (cancel) then Primary (submit), on the right (`align`
 * `start` or `between` too). When the form is narrower than 480px, inside a `data-breakpoint="mobile"` frame or a phone
 * ZenProvider, the buttons stack full width at size lg with Primary on top. `sticky` pins the row to the bottom of the
 * scrolling area; `inset` pads its sides. Attributes go to the root.
 */
export const FormActions = defineComponent({
  name: "FormActions",
  inheritAttrs: false,
  props: {
    align: { type: String as PropType<FormActionsAlign>, default: "end" },
    /** Keep the bar pinned to the bottom of the scrolling area (Surface background, Pale top line, safe-area padding). */
    sticky: { type: Boolean, default: false },
    /** Sticky only: side padding of the bar. */
    inset: { type: String as PropType<ZenPadding> },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const zen = useZen();
    const row = shallowRef<HTMLDivElement | null>(null);
    const narrow = ref(false);
    let observer: ResizeObserver | undefined;
    onMounted(() => {
      // Measure the container (the form), not the row itself: a stacked row is narrower than a wide one.
      const element = row.value;
      const host = element?.parentElement;
      if (!element || !host) return;
      const update = () => { narrow.value = formActionsNarrow(element, host); };
      update();
      if (typeof ResizeObserver === "undefined") return;
      observer = new ResizeObserver(update);
      observer.observe(host);
    });
    onBeforeUnmount(() => observer?.disconnect());
    return () => {
      const stacked = narrow.value || zen?.breakpoint === "mobile";
      const children = slots.default?.();
      return h("div", {
        ...restAttrs(attrs),
        ref: row,
        class: ["zen-form-actions", attrs.class],
        "data-align": props.align,
        "data-stacked": stacked ? "true" : "false",
        "data-sticky": props.sticky ? "true" : undefined,
        style: props.inset !== undefined ? [formActionsInsetVars(props.inset), attrs.style as never] : attrs.style,
      }, stacked ? largeButtons(children) : [children]);
    };
  },
});
