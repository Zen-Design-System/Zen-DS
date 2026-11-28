import { gapValue, paddingValue, type ZenGap, type ZenPadding } from "../_shared/scale";

/*
 * The Form family's framework-free part (React: Form.tsx, useFormState.ts; Vue: platforms/vue Form): the fieldset kinds
 * and action alignments, the ids and aria wiring FormField gives its control, FormFieldset's attributes, when FormActions
 * stacks, and useFormState's value rules (empty messages, array equality, the thrown message, DateField's text). The
 * invalid-field focus helpers are `_shared/form-focus.ts`.
 */

export const formFieldsetKinds = ["group", "checkbox", "radio", "toggle"] as const;
export type FormFieldsetKind = (typeof formFieldsetKinds)[number];

export const formActionsAlignments = ["end", "start", "between"] as const;
export type FormActionsAlign = (typeof formActionsAlignments)[number];

/** A generated id without React's colons (`:r1:` → `r1`), safe in CSS selectors and `aria-*` lists. */
export const formCleanId = (id: string) => id.replace(/:/g, "");

/** The aria props FormField hands its one control. */
export type FormControlProps = { id?: string; "aria-label"?: string; "aria-labelledby"?: string; "aria-describedby"?: string };

/**
 * FormField's wiring: the control's id (`controlId`, else the child's own, else generated), the label and message ids,
 * and the props the control receives (the label names it unless it is named already; the message describes it; error
 * and required mark it).
 */
export function formFieldModel({ controlId, child, generated, hasLabel, error, helpText, required }: {
  controlId?: string;
  child: FormControlProps;
  /** The generated id, colons removed. */
  generated: string;
  hasLabel: boolean;
  error: unknown;
  helpText: unknown;
  required: boolean;
}) {
  const id = controlId ?? child.id ?? `zen-form-field-${generated}`;
  const labelId = `${id}-label`;
  const messageId = `${id}-message`;
  const message = error || helpText;
  const describedBy = [child["aria-describedby"], message ? messageId : undefined].filter(Boolean).join(" ") || undefined;
  const named = Boolean(child["aria-label"] || child["aria-labelledby"]);
  return {
    id,
    labelId,
    messageId,
    hasMessage: Boolean(message),
    control: {
      id,
      "aria-labelledby": hasLabel && !named ? labelId : child["aria-labelledby"],
      "aria-describedby": describedBy,
      "aria-invalid": error ? true : undefined,
      "aria-required": required || undefined,
    },
    root: { "data-zen-invalid": error ? ("true" as const) : undefined },
  };
}

/** Whether a FormField label is drawn: anything but undefined, null and false. */
export const formFieldHasLabel = (label: unknown) => label !== undefined && label !== null && label !== false;

/**
 * FormFieldset's attributes: the options' gap (sm, md for toggles), a radio group's role and its aria-required /
 * aria-invalid, the message in aria-describedby, and the invalid mark Form focuses after a failed submit.
 */
export function formFieldsetModel({ id, kind, gap, error, helpText, required, role, describedBy: ownDescribedBy }: {
  id: string;
  kind: FormFieldsetKind;
  gap?: ZenGap;
  error: unknown;
  helpText: unknown;
  required: boolean;
  role?: string;
  describedBy?: string;
}) {
  const messageId = `${id}-message`;
  const message = error || helpText;
  const radio = kind === "radio";
  return {
    messageId,
    hasMessage: Boolean(message),
    optionsGap: gapValue(gap ?? (kind === "toggle" ? "md" : "sm")),
    attributes: {
      role: radio ? "radiogroup" : role,
      "aria-describedby": [ownDescribedBy, message ? messageId : undefined].filter(Boolean).join(" ") || undefined,
      "aria-invalid": radio && error ? true : undefined,
      "aria-required": radio && required ? true : undefined,
      "data-kind": kind,
      "data-zen-invalid": error ? ("true" as const) : undefined,
    },
  };
}

/** Width below which FormActions stacks (Primary on top, full-width Large buttons), as on phones. */
export const FORM_ACTIONS_STACK_BELOW = 480;

/**
 * Whether FormActions stacks: inside a `data-breakpoint="mobile"` frame, or when its container (the form, not the row: a
 * stacked row is narrower than a wide one) is narrower than 480px inside its padding. DOM only (measures).
 */
export function formActionsNarrow(row: HTMLElement, host: HTMLElement) {
  const styles = getComputedStyle(host);
  const width = host.clientWidth - parseFloat(styles.paddingLeft || "0") - parseFloat(styles.paddingRight || "0");
  const mobile = row.closest("[data-breakpoint]")?.getAttribute("data-breakpoint") === "mobile";
  return mobile || (width > 0 && width < FORM_ACTIONS_STACK_BELOW);
}

/** The side padding of a sticky FormActions bar, as a CSS variable (none when `inset` is unset). */
export const formActionsInsetVars = (inset: ZenPadding | undefined) => (inset !== undefined ? { "--zen-form-actions-inset": paddingValue(inset) } : undefined);

/* ───────────── useFormState's value rules ───────────── */

/** Drops empty messages, so `{ email: undefined }` or `{ email: "" }` counts as valid. */
export function formCleanErrors<E extends Record<string, string | undefined>>(errors: E | undefined | null): E {
  const out = {} as Record<string, string>;
  if (!errors) return out as E;
  for (const [name, message] of Object.entries(errors)) if (message) out[name] = message;
  return out as E;
}
export const formErrorCount = (errors: object) => Object.keys(errors).length;
/** Same value: `Object.is`, or arrays item by item. */
export const formSameValue = (a: unknown, b: unknown) => Object.is(a, b) || (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((item, index) => Object.is(item, b[index])));
/** The thrown error's message, or `fallback` (the locale's "Something went wrong. Try again.") when it has none. */
export const formThrownMessage = (error: unknown, fallback: string) => (error instanceof Error ? error.message : typeof error === "string" ? error : "") || fallback;
/** DateField's own text format (MM/DD/YYYY), so a picked date reads the same as a typed one. */
export const formDateText = (date: Date) => `${String(date.getMonth() + 1).padStart(2, "0")}/${String(date.getDate()).padStart(2, "0")}/${date.getFullYear()}`;
/** The form element a submit came from: the event's form, or the form around the clicked button. */
export function formOfSubmit(event: { currentTarget?: EventTarget | null } | undefined): HTMLElement | null {
  const target = event?.currentTarget;
  if (typeof Element === "undefined" || !(target instanceof Element)) return null;
  return target instanceof HTMLFormElement ? target : target.closest("form");
}
/** Focus moving into an open calendar is not leaving a DateField. */
export const formBlurIntoCalendar = (relatedTarget: EventTarget | null) => relatedTarget instanceof Element && Boolean(relatedTarget.closest(".zen-date-picker"));
