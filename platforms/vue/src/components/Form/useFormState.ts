import { computed, shallowRef } from "vue";
import {
  focusFirstInvalidField, formBlurIntoCalendar, formCleanErrors, formDateText, formErrorCount, formOfSubmit, formSameValue, formThrownMessage,
} from "@zen-ds/core";
import { useZenLabels } from "../../_shared/context";

/** A form's values: one entry per field name (any object type: a `type` alias or an `interface`). */
export type FormValues = Record<string, unknown>;
/** The field names of a values object (string keys only). */
export type FormFieldName<V> = Extract<keyof V, string>;
/** One message per invalid field ("Enter your work email"). A missing or empty entry means the field is valid. */
export type FormErrors<V> = Partial<Record<FormFieldName<V>, string>>;
/** Fields the user has left (blurred) or committed (picked, checked, toggled). */
export type FormTouched<V> = Partial<Record<FormFieldName<V>, boolean>>;
/** Names of the fields whose value type fits `T`, e.g. the string fields for `field()`. */
export type FormFieldsOfType<V, T> = { [K in FormFieldName<V>]-?: Exclude<V[K], undefined> extends T ? K : never }[FormFieldName<V>];
/** Anything with `preventDefault` and a `currentTarget`: the submit event of a `<form>`, or a button click. */
export type FormSubmitEvent = { preventDefault?: () => void; currentTarget?: EventTarget | null };

/** What `handleSubmit` resolves to. */
export interface FormSubmitResult<V> {
  /** True when validation passed, `onSubmit` finished without throwing and set no field error. */
  ok: boolean;
  /** The field errors that stopped the submit (validation, or `setError` called from `onSubmit`). */
  errors: FormErrors<V>;
  /** Number of fields in `errors`; Form announces it ("2 fields need attention"). */
  errorCount: number;
}

/** Passed to `onSubmit` as its second argument. */
export interface FormSubmitHelpers<V> {
  /** Show a server-side error under a field. It clears when the value changes. */
  setError: (name: FormFieldName<V>, message: string | undefined) => void;
  /** Start over: back to `initialValues`, or to `values`, which also become the new baseline. */
  reset: (values?: V) => void;
}

export interface UseFormStateOptions<V extends object> {
  /** Starting values, one per field. Read once; `reset(values)` starts over with new ones. */
  initialValues: V;
  /** Returns a message for each invalid field; leave valid fields out. It runs on every change. */
  validate?: (values: V) => FormErrors<V>;
  /** Runs after a submit passes `validate`; an async handler keeps `isSubmitting` true until it settles. Throw an Error
   *  with a user-facing message to fill `submitError`; call `helpers.setError` for field errors the server returns. */
  onSubmit: (values: V, helpers: FormSubmitHelpers<V>) => void | Promise<void>;
  /** After a failed submit, move focus to the first invalid field of the submitted form. Default true. */
  focusOnError?: boolean;
}

/*
 * The field bindings are what each Vue field takes with `v-bind` (`<InputField label="Work email" v-bind="form.field('email')" />`).
 * They follow the Vue fields' events: a text field and SelectField report `valueChange` (React: `onChange(event)`), and
 * DateField's typing is its `input` event (React: `onChange`); the others match React's bindings.
 */
/** InputField and TextAreaField: every keystroke sets the value; leaving the field shows its error. */
export interface FormTextFieldBinding { name: string; value: string; onValueChange: (value: string) => void; onBlur: () => void; error: string | undefined }
/** SelectField: picking an option commits the field, so its error shows at once. */
export interface FormSelectFieldBinding { name: string; value: string; onValueChange: (value: string) => void; onBlur: () => void; error: string | undefined }
/** DateField: typing (`input`) and picking a day (`dateChange`) both set the value, as MM/DD/YYYY. */
export interface FormDateFieldBinding { name: string; value: string; onInput: (event: Event) => void; onDateChange: (date: Date | null) => void; onBlur: (event: FocusEvent) => void; error: string | undefined }
/** NumberField (`value: number | null`). */
export interface FormNumberFieldBinding { name: string; value: number | null; onValueChange: (value: number | null) => void; onBlur: () => void; error: string | undefined }
/** Checkbox. Checkbox has no error slot: show the error with a FormField or FormFieldset around it. */
export interface FormCheckboxBinding { name: string; checked: boolean; onCheckedChange: (checked: boolean) => void }
/** Toggle. */
export interface FormToggleBinding { name: string; checked: boolean; onCheckedChange: (checked: boolean) => void }
/** One RadioButton of a group; the group's error goes on its `<FormFieldset kind="radio">`. */
export interface FormRadioBinding { name: string; value: string; checked: boolean; onCheckedChange: (checked: boolean) => void }
/** AutocompleteField (`value: string[]`). */
export interface FormAutocompleteBinding { value: string[]; onValueChange: (value: string[]) => void; error: string | undefined }
/** RichTextField (the value is the editor HTML). */
export interface FormRichTextBinding { value: string; onValueChange: (html: string, text: string) => void; onBlur: () => void; error: string | undefined }

/** The form state. Its fields are live getters: read them in a render (or a computed), never destructure them. */
export interface FormState<V extends object> {
  readonly values: V;
  readonly errors: FormErrors<V>;
  readonly touched: FormTouched<V>;
  readonly isSubmitting: boolean;
  readonly isValid: boolean;
  readonly isDirty: boolean;
  readonly submitCount: number;
  readonly submitError: string | null;
  setValue: <K extends FormFieldName<V>>(name: K, value: V[K], options?: { touch?: boolean }) => void;
  setError: (name: FormFieldName<V>, message: string | undefined) => void;
  setTouched: (name: FormFieldName<V>, touched?: boolean) => void;
  reset: (values?: V) => void;
  handleSubmit: (event?: FormSubmitEvent) => Promise<FormSubmitResult<V>>;
  fieldError: (name: FormFieldName<V>) => string | undefined;
  field: <K extends FormFieldsOfType<V, string>>(name: K) => FormTextFieldBinding;
  selectField: <K extends FormFieldsOfType<V, string>>(name: K) => FormSelectFieldBinding;
  dateField: <K extends FormFieldsOfType<V, string>>(name: K) => FormDateFieldBinding;
  numberField: <K extends FormFieldsOfType<V, number | null>>(name: K) => FormNumberFieldBinding;
  checkboxField: <K extends FormFieldsOfType<V, boolean>>(name: K) => FormCheckboxBinding;
  toggleField: <K extends FormFieldsOfType<V, boolean>>(name: K) => FormToggleBinding;
  radioField: <K extends FormFieldsOfType<V, string>>(name: K, value: Exclude<V[K], undefined>) => FormRadioBinding;
  autocompleteField: <K extends FormFieldsOfType<V, string[]>>(name: K) => FormAutocompleteBinding;
  richTextField: <K extends FormFieldsOfType<V, string>>(name: K) => FormRichTextBinding;
}

type Flags<V> = Partial<Record<FormFieldName<V>, boolean>>;

/**
 * Tiny, dependency-free form state for Zen fields (React: useFormState, with the same options and rules). The field
 * helpers return what each Vue field takes:
 *
 *   const form = useFormState({ initialValues: { email: "" }, validate, onSubmit });
 *   <Form :form="form"><InputField label="Work email" v-bind="form.field('email')" /></Form>
 *
 * Errors show when the user leaves a field with a bad value (or commits a picker, checkbox or radio) and on submit; they
 * clear as soon as the value is fixed. Typing never brings an error up early.
 */
export function useFormState<V extends object>(options: UseFormStateOptions<V>): FormState<V> {
  const labels = useZenLabels();
  const clean = (errors: FormErrors<V> | undefined | null) => formCleanErrors(errors as Record<string, string | undefined> | null | undefined) as FormErrors<V>;
  const baseline = shallowRef<V>(options.initialValues);
  const values = shallowRef<V>(options.initialValues);
  const touched = shallowRef<FormTouched<V>>({});
  // Fields whose error is on screen. Leaving a field with a bad value, committing it or submitting shows it; fixing the value hides it.
  const shown = shallowRef<Flags<V>>({});
  const serverErrors = shallowRef<FormErrors<V>>({});
  const submitCount = shallowRef(0);
  const isSubmitting = shallowRef(false);
  const submitError = shallowRef<string | null>(null);
  let submitting = false;

  const errors = computed<FormErrors<V>>(() => ({ ...clean(options.validate?.(values.value)), ...serverErrors.value }));
  const errorsFor = (next: V): FormErrors<V> => ({ ...clean(options.validate?.(next)), ...serverErrors.value });
  const show = (name: FormFieldName<V>, visible: boolean) => {
    if (Boolean(shown.value[name]) !== visible) shown.value = { ...shown.value, [name]: visible };
  };
  const touch = (name: FormFieldName<V>, next: boolean) => {
    if (Boolean(touched.value[name]) !== next) touched.value = { ...touched.value, [name]: next };
  };

  /** A value changed. `commit` (a pick, a check) shows or hides the field's error at once; typing only ever hides it. */
  const change = <K extends FormFieldName<V>>(name: K, value: V[K], commit: boolean) => {
    const next = { ...values.value, [name]: value } as V;
    values.value = next;
    if (serverErrors.value[name] !== undefined) {
      const rest = { ...serverErrors.value };
      delete rest[name];
      serverErrors.value = rest;
    }
    const invalid = Boolean(errorsFor(next)[name]);
    if (commit) {
      show(name, invalid);
      touch(name, true);
    } else if (!invalid) show(name, false);
  };
  const setTouched = (name: FormFieldName<V>, next = true) => {
    touch(name, next);
    // Leaving a valid field shows nothing, so editing it later stays quiet until the next blur.
    show(name, next && Boolean(errorsFor(values.value)[name]));
  };
  const setValue = <K extends FormFieldName<V>>(name: K, value: V[K], opts?: { touch?: boolean }) => change(name, value, Boolean(opts?.touch));
  const setError = (name: FormFieldName<V>, message: string | undefined) => {
    const next = { ...serverErrors.value };
    if (message) next[name] = message;
    else delete next[name];
    serverErrors.value = next;
    if (message) show(name, true);
  };
  const reset = (next?: V) => {
    if (next) baseline.value = next;
    values.value = baseline.value;
    touched.value = {};
    shown.value = {};
    serverErrors.value = {};
    submitCount.value = 0;
    submitError.value = null;
  };
  const handleSubmit = async (event?: FormSubmitEvent): Promise<FormSubmitResult<V>> => {
    event?.preventDefault?.();
    // Read the form before any await.
    const root = formOfSubmit(event);
    const focusErrors = () => { if (root && options.focusOnError !== false) requestAnimationFrame(() => focusFirstInvalidField(root)); };
    if (submitting) return { ok: false, errors: {}, errorCount: 0 };
    submitCount.value += 1;
    submitError.value = null;
    // Server errors belong to the previous attempt: the server checks again.
    serverErrors.value = {};
    const current = values.value;
    const validation = clean(options.validate?.(current));
    if (formErrorCount(validation)) {
      shown.value = { ...shown.value, ...Object.fromEntries(Object.keys(validation).map((name) => [name, true])) };
      focusErrors();
      return { ok: false, errors: validation, errorCount: formErrorCount(validation) };
    }
    submitting = true;
    isSubmitting.value = true;
    let threw = false;
    try {
      await options.onSubmit(current, { setError, reset });
    } catch (error) {
      threw = true;
      submitError.value = formThrownMessage(error, labels.value.somethingWentWrong);
    } finally {
      submitting = false;
      isSubmitting.value = false;
    }
    const server = { ...serverErrors.value };
    if (formErrorCount(server)) focusErrors();
    return { ok: !threw && !formErrorCount(server), errors: server, errorCount: formErrorCount(server) };
  };
  const fieldError = (name: FormFieldName<V>) => (shown.value[name] ? errors.value[name] : undefined);
  const read = <T>(name: FormFieldName<V>, fallback: T): T => ((values.value as Record<string, unknown>)[name] ?? fallback) as T;

  return {
    get values() { return values.value; },
    get errors() { return errors.value; },
    get touched() { return touched.value; },
    get isSubmitting() { return isSubmitting.value; },
    get isValid() { return formErrorCount(errors.value) === 0; },
    get isDirty() { return (Object.keys(values.value) as FormFieldName<V>[]).some((name) => !formSameValue(values.value[name], baseline.value[name])); },
    get submitCount() { return submitCount.value; },
    get submitError() { return submitError.value; },
    setValue,
    setError,
    setTouched,
    reset,
    handleSubmit,
    fieldError,
    field: (name) => ({ name, value: read(name, ""), onValueChange: (value) => change(name, value as V[typeof name], false), onBlur: () => setTouched(name), error: fieldError(name) }),
    selectField: (name) => ({ name, value: read(name, ""), onValueChange: (value) => change(name, value as V[typeof name], true), onBlur: () => setTouched(name), error: fieldError(name) }),
    dateField: (name) => ({
      name,
      value: read(name, ""),
      onInput: (event) => change(name, (event.target as HTMLInputElement).value as V[typeof name], false),
      onDateChange: (date) => change(name, (date ? formDateText(date) : "") as V[typeof name], true),
      // Focus moving into the open calendar is not leaving the field.
      onBlur: (event) => { if (!formBlurIntoCalendar(event.relatedTarget)) setTouched(name); },
      error: fieldError(name),
    }),
    numberField: (name) => ({ name, value: read<number | null>(name, null), onValueChange: (next) => change(name, next as V[typeof name], false), onBlur: () => setTouched(name), error: fieldError(name) }),
    checkboxField: (name) => ({ name, checked: Boolean(values.value[name]), onCheckedChange: (checked) => change(name, checked as V[typeof name], true) }),
    toggleField: (name) => ({ name, checked: Boolean(values.value[name]), onCheckedChange: (checked) => change(name, checked as V[typeof name], true) }),
    radioField: (name, value) => ({
      name,
      value: String(value),
      checked: values.value[name] === value,
      onCheckedChange: (checked) => { if (checked) change(name, value as V[typeof name], true); },
    }),
    autocompleteField: (name) => ({ value: read<string[]>(name, []), onValueChange: (next) => change(name, next as V[typeof name], true), error: fieldError(name) }),
    richTextField: (name) => ({ value: read(name, ""), onValueChange: (html) => change(name, html as V[typeof name], false), onBlur: () => setTouched(name), error: fieldError(name) }),
  };
}
