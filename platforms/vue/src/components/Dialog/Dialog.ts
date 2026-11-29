import { defineComponent, h, onBeforeUnmount, ref, shallowRef, useId, watch, type PropType, type SlotsType, type VNode, type VNodeChild } from "vue";
import {
  afterErrorsRender,
  dialogRole,
  dialogThemeIcons,
  focusFirstInvalidField,
  modalActionButton,
  modalFieldSelector,
  modalFormHasSide,
  modalFormLabelling,
  typographyStyles,
  type ButtonLevel,
  type DialogTheme,
  type IconName,
  type ModalActionDirection,
  type ModalActionKey,
  type ModalFormLayout,
} from "@zen-ds/core";
import "../../_shared/core-icons";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { iconPart } from "../../_shared/icon";
import { useModal, useOverlayHost } from "../../_shared/modal";
import { hasContent, slotContent } from "../../_shared/slots";
import { Button, IconButton } from "../Button/Button";
import { Icon } from "../Icon/Icon";
import { usePresence } from "../Motion/usePresence";
import { VisuallyHidden } from "../VisuallyHidden/VisuallyHidden";

export { dialogThemes, modalActionDirections, modalFormLayouts, type DialogTheme, type ModalActionDirection, type ModalFormLayout } from "@zen-ds/core";

/**
 * One modal action (React: DialogAction). An app keeps these in a ref, so the label is text or a VNode (README: never
 * VNodeChild).
 */
export type DialogAction = {
  label: string | number | VNode;
  onClick?: () => void;
  level?: ButtonLevel;
  disabled?: boolean;
  autoFocus?: boolean;
  /** `submit` makes the button submit a form: the `form` it names (a SidePanel's body form sits outside the actions), so
   *  Enter in a field submits too. Without `onClick` a submit button only submits. */
  type?: "button" | "submit";
  /** id of the <form> a `submit` action submits (Button `form`). */
  form?: string;
};

/** The open state every overlay shares (React: _shared/overlay.ts OverlayOpenProps): `open`, `update:open`, `openChange`, `close`. */
const openProp = {
  /** Whether it is shown (`v-model:open`); left out, it shows while mounted (`v-if`). */
  open: { type: Boolean, default: undefined },
};
const openEmits = {
  openChange: (open: boolean) => typeof open === "boolean",
  "update:open": (open: boolean) => typeof open === "boolean",
  close: () => true,
};
type OpenEmit = ((event: "openChange", open: boolean) => void) & ((event: "update:open", open: boolean) => void) & ((event: "close") => void);
/** Asks to open or close: `openChange` and `update:open`, then `close` when it closes (React: useOverlayOpen). */
const openSetter = (emit: OpenEmit) => (next: boolean) => {
  emit("openChange", next);
  emit("update:open", next);
  if (!next) emit("close");
};

const actionProp = { type: Object as PropType<DialogAction> };

/**
 * Figma .Primitives/Modal/Actions (694:9383), React: ModalActions. Direction × Button (Single · Dual · Triple),
 * Button/Main Medium, gap Small: [Tertiary] … [Secondary][Primary] in a row, or full-width Primary, Secondary, Tertiary
 * stacked. An action without its own `onClick` emits `default` (a modal closes); `submit-primary` makes the primary
 * submit the surrounding <form>. Renders nothing without actions. Only `class` and `data-*` reach the root.
 */
export const ModalActions = defineComponent({
  name: "ModalActions",
  inheritAttrs: false,
  props: {
    primaryAction: actionProp,
    secondaryAction: actionProp,
    tertiaryAction: actionProp,
    /** Figma `Direction`. */
    direction: { type: String as PropType<ModalActionDirection>, default: "horizontal" },
    /** Makes the primary button submit the surrounding <form>. */
    submitPrimary: { type: Boolean, default: false },
  },
  emits: { default: () => true },
  setup(props, { attrs, emit }) {
    return () => {
      const count = [props.primaryAction, props.secondaryAction, props.tertiaryAction].filter(Boolean).length;
      if (!count) return null;
      const render = (action: DialogAction | undefined, key: ModalActionKey) => {
        if (!action) return null;
        const button = modalActionButton(action, key, props.submitPrimary);
        return h(Button, {
          key,
          appearance: "main",
          level: button.level,
          size: "md",
          disabled: action.disabled,
          type: button.submits ? "submit" : "button",
          form: action.form,
          "data-autofocus": action.autoFocus ? "" : undefined,
          "data-action": key,
          onClick: button.clicks ? () => (action.onClick ? action.onClick() : emit("default")) : undefined,
        }, () => [action.label]);
      };
      return h("div", { ...dataAttrs(attrs), class: ["zen-modal-actions", attrs.class], "data-direction": props.direction, "data-count": count }, [
        render(props.tertiaryAction, "tertiary"),
        h("div", { class: "zen-modal-actions__main" }, [render(props.secondaryAction, "secondary"), render(props.primaryAction, "primary")]),
      ]);
    };
  },
});

/** The first thing a Dialog or ModalForm focuses: its first field, else its primary action. */
const modalInitialFocus = `${modalFieldSelector}, .zen-modal-actions [data-action='primary']`;
type HeadingTag = "h1" | "h2" | "h3";

/**
 * Figma Modal/Dialog (841:17177), React: Dialog. Theme × Device: Desktop 440px, Heading/3; a ≤ 480px viewport (or a
 * device frame that narrow) switches to the Mobile layout. `open` (`v-model:open`) shows it; Escape, the scrim and an
 * action without its own `onClick` emit `openChange` / `update:open` false and `close`. Focus moves in (the primary
 * action), Tab stays inside, the page is inert and still, and focus returns to the opener on close. Inside a device frame
 * (`[data-zen-overlay-root]`) it opens in that frame, else in the Zen portal. `title`, `description` and `icon` take text
 * (an icon name) or a slot of the same name; the default slot is Figma's Custom slot. Only `class` and `data-*` reach the
 * panel.
 */
export const Dialog = defineComponent({
  name: "Dialog",
  inheritAttrs: false,
  props: {
    ...openProp,
    /** The heading; the `title` slot takes any content. */
    title: { type: [String, Number] },
    /** Heading level of the title: 2 (default), or 1 / 3 to fit the page outline. Only the tag changes. */
    headingLevel: { type: Number as PropType<1 | 2 | 3>, default: 2 },
    /** Figma Caption (Body/Base/Regular); the `description` slot takes any content. */
    description: { type: [String, Number] },
    theme: { type: String as PropType<DialogTheme>, default: "default" },
    /** Figma Modal-Icon: true (the theme's icon), false (none) or an icon name; the `icon` slot takes any content. */
    icon: { type: [Boolean, String] as PropType<boolean | IconName>, default: true },
    /** Primary action (Level=Primary by default). */
    primaryAction: actionProp,
    /** Secondary action beside the primary (Level=Tertiary). */
    secondaryAction: actionProp,
    /** Third action, on the far left on desktop (Button=Triple). */
    tertiaryAction: actionProp,
    /** Figma .Primitives/Modal/Actions `Direction`. Mobile (≤ 480px) is always vertical. */
    actionsDirection: { type: String as PropType<ModalActionDirection>, default: "horizontal" },
    /** Escape and a scrim click close it (default true); false for a destructive confirmation in progress. */
    dismissible: { type: Boolean, default: true },
  },
  emits: openEmits,
  slots: Object as SlotsType<{ default?: () => VNodeChild; title?: () => VNodeChild; description?: () => VNodeChild; icon?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const id = useId();
    const panel = shallowRef<HTMLElement | null>(null);
    const setOpen = openSetter(emit as OpenEmit);
    const shown = () => props.open ?? true;
    // Stays mounted for the exit animation; the modal already restored focus and scroll when `open` went false.
    const presence = usePresence(shown, 200);
    const host = useOverlayHost(() => presence.value.mounted);
    useModal(() => shown() && host.ready.value, panel, () => props.dismissible, setOpen, modalInitialFocus, () => ({ isolate: true, container: host.container.value }));
    return () => {
      const { mounted, phase } = presence.value;
      if (!mounted) return null;
      const closing = phase === "closing";
      const iconSlot = slotContent(slots.icon);
      const iconNode = iconSlot ?? (props.icon === false ? null : props.icon === true ? h(Icon, { name: dialogThemeIcons[props.theme], decorative: true }) : iconPart(undefined, props.icon));
      const description = slotContent(slots.description) ?? props.description;
      const describe = hasContent(description as VNodeChild) && description !== 0;
      const custom = slotContent(slots.default);
      const overlay = () => h("div", {
        class: "zen-dialog-overlay",
        "data-state": phase,
        "data-modal": "dialog",
        "data-contained": host.contained.value ? "true" : undefined,
        onPointerdown: (event: PointerEvent) => { if (!closing && props.dismissible && event.target === event.currentTarget) setOpen(false); },
      }, [
        h("div", {
          ...dataAttrs(attrs),
          ref: panel,
          "data-state": phase,
          inert: closing,
          "aria-hidden": closing || undefined,
          role: dialogRole(props.theme),
          "aria-modal": "true",
          "aria-labelledby": `${id}-title`,
          "aria-describedby": describe ? `${id}-desc` : undefined,
          tabindex: -1,
          class: ["zen-dialog", attrs.class],
          "data-tone": props.theme,
        }, [
          h("div", { class: "zen-dialog__content" }, [
            h("div", { class: "zen-dialog__heading" }, [
              hasContent(iconNode) ? h("span", { class: "zen-dialog__icon", "aria-hidden": "true" }, [iconNode]) : null,
              h(`h${props.headingLevel}` as HeadingTag, { id: `${id}-title`, class: `zen-dialog__title ${typographyStyles["Heading/3"]}` }, [slotContent(slots.title) ?? props.title]),
            ]),
            describe ? h("p", { id: `${id}-desc`, class: `zen-dialog__description ${typographyStyles["Body/Base/Regular"]}` }, [description]) : null,
          ]),
          custom ? h("div", { class: "zen-dialog__custom" }, [custom]) : null,
          h(ModalActions, { class: "zen-dialog__actions", primaryAction: props.primaryAction, secondaryAction: props.secondaryAction, tertiaryAction: props.tertiaryAction, direction: props.actionsDirection, onDefault: () => setOpen(false) }),
        ]),
      ]);
      return [host.anchor(), host.ready.value ? host.place(overlay()) : null];
    };
  },
});

/**
 * Figma Modal/Forms (841:17182), React: ModalForm. A Container with Header (Heading/2 + caption), Body (the default
 * slot: the form fields) and Footer (Modal/Actions); the 1-3, Half-Half and 3-4 layouts add the `side` slot's column.
 * `top` is Figma's Top-Customize slot. Opens, traps focus and closes as Dialog does, starting on its first field. With
 * `on-submit` it is a `<form novalidate>` that behaves like Form: Enter or the primary action submits; once the handler
 * (awaited) is done, a blocked submit focuses the first invalid field (aria-invalid) and announces how many need
 * attention. `aria-label` / `aria-labelledby` name it when there is no title. Only `class` and `data-*` reach the panel.
 */
export const ModalForm = defineComponent({
  name: "ModalForm",
  inheritAttrs: false,
  props: {
    ...openProp,
    /** The heading; the `title` slot takes any content. */
    title: { type: [String, Number] },
    /** Heading level of the title: 2 (default), or 1 / 3 to fit the page outline. Only the tag changes. */
    headingLevel: { type: Number as PropType<1 | 2 | 3>, default: 2 },
    /** Figma Caption (Body/Base/Regular, max 720px); the `description` slot takes any content. */
    description: { type: [String, Number] },
    /** Figma `Layout`: Basic 440 · 1-3 876 (240px side) · Half-Half 876 · 3-4 767 · Big 960. */
    layout: { type: String as PropType<ModalFormLayout>, default: "basic" },
    /** Figma Default-Header. Off, the title still names the modal (a visually hidden heading). */
    header: { type: Boolean, default: true },
    /** Figma Close: the 32px Button/Icon-Flat in the top-right corner. */
    closeButton: { type: Boolean, default: true },
    /** Accessible name of the close button. Default: the locale's “Close”. */
    closeLabel: { type: String },
    primaryAction: actionProp,
    secondaryAction: actionProp,
    tertiaryAction: actionProp,
    actionsDirection: { type: String as PropType<ModalActionDirection>, default: "horizontal" },
    /** Makes the modal a `<form>`; may return a promise, which ModalForm waits for before looking for errors. */
    onSubmit: { type: Function as PropType<(event: SubmitEvent) => unknown> },
    /** Skip the browser's own validation bubbles, as Form does (default true; only with `on-submit`). */
    noValidate: { type: Boolean, default: true },
    /** Screen-reader message after a blocked submit. Default: the locale's "1 field needs attention" / "3 fields need attention". */
    invalidMessage: { type: Function as PropType<(count: number) => string> },
    dismissible: { type: Boolean, default: true },
  },
  emits: openEmits,
  slots: Object as SlotsType<{ default?: () => VNodeChild; title?: () => VNodeChild; description?: () => VNodeChild; side?: () => VNodeChild; top?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const t = useZenLabels();
    const id = useId();
    const panel = shallowRef<HTMLElement | null>(null);
    const setOpen = openSetter(emit as OpenEmit);
    const shown = () => props.open ?? true;
    const presence = usePresence(shown, 200);
    const host = useOverlayHost(() => presence.value.mounted);
    useModal(() => shown() && host.ready.value, panel, () => props.dismissible, setOpen, modalInitialFocus, () => ({ isolate: true, container: host.container.value }));
    // The blocked-submit announcement (Form's live region): cleared on close, so a reopened modal starts silent.
    const announcement = ref("");
    let frame = 0;
    watch(shown, (isOpen) => { if (!isOpen) { cancelAnimationFrame(frame); announcement.value = ""; } });
    onBeforeUnmount(() => cancelAnimationFrame(frame));
    const announce = (message: string) => {
      // Clear first so the same message is read again after a second blocked submit (as Form does).
      announcement.value = "";
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => { announcement.value = message; }); });
    };
    const submit = (event: Event) => {
      event.preventDefault();
      const form = event.currentTarget as HTMLFormElement;
      // A blocked submit: once the handler's errors have rendered, focus the first invalid field and announce how many
      // need attention (Form's rule). A valid submit that closes the modal finds nothing invalid and leaves focus alone.
      void Promise.resolve(props.onSubmit?.(event as SubmitEvent)).then(() => {
        afterErrorsRender(form, (count) => {
          if (!count) { announcement.value = ""; return; }
          focusFirstInvalidField(form);
          announce((props.invalidMessage ?? t.value.fieldsNeedAttention)(count));
        });
      });
    };
    return () => {
      const { mounted, phase } = presence.value;
      if (!mounted) return null;
      const closing = phase === "closing";
      const Title = `h${props.headingLevel}` as HeadingTag;
      const title = slotContent(slots.title) ?? props.title;
      const hasTitle = hasContent(title as VNodeChild) && title !== 0;
      const description = slotContent(slots.description) ?? props.description;
      const hasDescription = hasContent(description as VNodeChild) && description !== 0;
      const side = slotContent(slots.side);
      const top = slotContent(slots.top);
      const children = slotContent(slots.default);
      const withSide = modalFormHasSide(side !== undefined, props.layout);
      const main = [
        top ? h("div", { class: "zen-modal-form__top" }, [top]) : null,
        props.header && (hasTitle || hasDescription)
          ? h("header", { class: "zen-modal-form__header" }, [
            hasTitle ? h(Title, { id: `${id}-title`, class: `zen-modal-form__title ${typographyStyles["Heading/2"]}` }, [title]) : null,
            hasDescription ? h("p", { id: `${id}-desc`, class: `zen-modal-form__description ${typographyStyles["Body/Base/Regular"]}` }, [description]) : null,
          ])
          : null,
        // No Default-Header: the title stays in the outline and names the modal, for screen readers only.
        !props.header && hasTitle ? h(VisuallyHidden, null, () => [h(Title, { id: `${id}-title` }, [title])]) : null,
        children ? h("div", { class: "zen-modal-form__body" }, [children]) : null,
        h(ModalActions, { class: "zen-modal-form__footer", primaryAction: props.primaryAction, secondaryAction: props.secondaryAction, tertiaryAction: props.tertiaryAction, direction: props.actionsDirection, onDefault: () => setOpen(false), submitPrimary: Boolean(props.onSubmit) }),
        props.closeButton
          ? h(IconButton, { class: "zen-modal-form__close", appearance: "flat", level: "primary", size: "sm", "aria-label": props.closeLabel ?? t.value.close, onClick: () => setOpen(false) }, { icon: () => h(Icon, { name: "icon-x-medium-line" }) })
          : null,
      ];
      const inner = [
        withSide ? h("aside", { class: "zen-modal-form__side" }, [side]) : null,
        h("div", { class: "zen-modal-form__main" }, main),
      ];
      const naming = modalFormLabelling({ ariaLabel: attrs["aria-label"] as string | undefined, ariaLabelledBy: attrs["aria-labelledby"] as string | undefined, hasTitle, titleId: `${id}-title` });
      const overlay = () => h("div", {
        class: "zen-dialog-overlay",
        "data-state": phase,
        "data-contained": host.contained.value ? "true" : undefined,
        onPointerdown: (event: PointerEvent) => { if (!closing && props.dismissible && event.target === event.currentTarget) setOpen(false); },
      }, [
        h("div", {
          ...dataAttrs(attrs),
          ref: panel,
          "data-state": phase,
          inert: closing,
          "aria-hidden": closing || undefined,
          role: "dialog",
          "aria-modal": "true",
          ...naming,
          "aria-describedby": props.header && hasDescription ? `${id}-desc` : undefined,
          tabindex: -1,
          class: ["zen-modal-form", attrs.class],
          "data-layout": props.layout,
          "data-side": withSide ? "true" : "false",
        }, [
          props.onSubmit
            ? h("form", { class: "zen-modal-form__content", novalidate: props.noValidate, onSubmit: submit }, inner)
            : h("div", { class: "zen-modal-form__content" }, inner),
          props.onSubmit ? h(VisuallyHidden, { class: "zen-modal-form__live", role: "status", "aria-live": "polite", "aria-atomic": "true" }, () => [announcement.value]) : null,
        ]),
      ]);
      return [host.anchor(), host.ready.value ? host.place(overlay()) : null];
    };
  },
});
