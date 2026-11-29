import { useContext, useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode, type Ref, type RefObject } from "react";
import { createPortal } from "react-dom";
import { usePresence } from "../Motion";
import { ZenPortal, usePortalContainer } from "../Portal";
import { Button, IconButton, type ButtonLevel } from "../Button";
import { Icon, type IconName } from "../Icon";
import { renderIcon } from "../_shared/icon";
import { OverlayPreviewContext, useOverlayOpen, type OverlayOpenProps } from "../_shared/overlay";
import { useZenLabels } from "../_shared/zen-context";
import { afterErrorsRender, focusFirstInvalidField } from "../_shared/form-focus";
import { VisuallyHidden } from "../VisuallyHidden";
import { typographyStyles } from "../../tokens/typography.generated";
import "./dialog.css";
import "../Icon/core";
import { useNested, type NestedOverrides } from "../_shared/nested";
import { dialogRole, dialogThemeIcons, modalActionButton, modalFormHasSide, modalFormLabelling, type DialogTheme, type ModalActionDirection, type ModalFormLayout } from "./model";
import { modalFieldSelector, overlayHostOf, startModal } from "./modal";
import { useMergedRefs } from "../_shared/merge-refs";
import { dataAttributes } from "../_shared/data-attributes";

// The themes, directions, layouts and action rules live in the web core (./model, shared with the Vue port).
export { dialogThemes, modalActionDirections, modalFormLayouts, type DialogTheme, type ModalActionDirection, type ModalFormLayout } from "./model";
// The modal behaviour (./modal) too; SidePanel, BottomSheet, AppShell and Chat import these from "../Dialog/Dialog".
export { modalFieldSelector, modalIsOpen, openPopupTrigger } from "./modal";

export type DialogAction = {
  label: ReactNode;
  onClick?: () => void;
  level?: ButtonLevel;
  disabled?: boolean;
  autoFocus?: boolean;
  /** `submit` makes the button submit a form, as ActionBar actions can: the `form` it names (a SidePanel's body form sits
   *  outside the actions), so Enter in a field submits too. Without `onClick` a submit button only submits. */
  type?: "button" | "submit";
  /** id of the <form> a `submit` action submits (Button `form`). */
  form?: string;
};

/**
 * Shared modal behaviour: focus the first target, trap Tab, Escape closes, page scroll is locked (lockScroll), focus returns to the opener.
 * Internal to the design system (Dialog, ModalForm, SidePanel): imported from "../Dialog/Dialog", not re-exported publicly.
 * The behaviour itself is `startModal` (./modal, the web core: the Vue port runs the same), with who answers Escape.
 */
export function useModal(open: boolean, panelRef: RefObject<HTMLElement | null>, dismissible: boolean, onOpenChange: (open: boolean) => void, initialSelector: string, { isolate = false, container = null }: {
  /** Portalled modals: make everything outside the panel inert while it is open. Inline previews (docs, Studio) leave it off. */
  isolate?: boolean;
  /** The element the modal is portalled into (useOverlayHost's `container`), so isolation starts at the right level. */
  container?: Element | null;
} = {}) {
  // A static preview (OverlayPreviewContext) draws the panel only: no focus, keys, scroll lock or isolation.
  const preview = useContext(OverlayPreviewContext);
  useEffect(() => {
    if (!open || preview) return undefined;
    return startModal(panelRef.current, { dismissible, onOpenChange, initialSelector, isolate, container });
  }, [open, preview, dismissible, onOpenChange, panelRef, initialSelector, isolate, container]);
}

/**
 * Where a Dialog or ModalForm renders. Inside a device frame (`[data-zen-overlay-root]`: PlatformPhone and app device
 * previews) it renders in that frame, as Menu and the Chat hold layer do, so it covers that screen only and scales with
 * it; elsewhere it goes to the page's ZenPortal. A modal has no trigger to start the search from, so an empty
 * <template> rendered in place while the modal is mounted finds the frame; the modal itself renders once the frame is
 * known (a layout effect, so still before the first paint) and its focus trap starts only then.
 */
export function useOverlayHost(mounted: boolean) {
  const anchorRef = useRef<HTMLTemplateElement>(null);
  const [host, setHost] = useState<HTMLElement | null | undefined>(undefined);
  useLayoutEffect(() => {
    setHost(mounted ? overlayHostOf(anchorRef.current) : undefined);
  }, [mounted]);
  const anchor = mounted ? <template ref={anchorRef} data-zen-overlay-anchor="" /> : null;
  const portalContainer = usePortalContainer();
  const place = (overlay: ReactNode) => (host ? createPortal(overlay, host) : <ZenPortal>{overlay}</ZenPortal>);
  /** Where `place` renders: the device frame, else the ZenPortal container. */
  const container = host ?? portalContainer;
  return { contained: Boolean(host), ready: mounted && host !== undefined, anchor, place, container };
}

export interface ModalActionsProps {
  primaryAction?: DialogAction;
  secondaryAction?: DialogAction;
  tertiaryAction?: DialogAction;
  /** Figma `Direction`: Horizontal = [Tertiary] … [Secondary][Primary]; Vertical = full-width Primary, Secondary, Tertiary. */
  direction?: ModalActionDirection;
  /** Runs for an action without its own onClick (usually closes the modal). */
  onDefault?: () => void;
  /** Makes the primary button submit the surrounding <form>. */
  submitPrimary?: boolean;
  className?: string;
  /** Figma instance overrides: props of the Buttons it draws, by layer (`{ Primary: { level: "danger" } }`). Written by Zen Studio;
   *  app code sets the actions. */
  overrides?: NestedOverrides;
  /** Ref to the root `<div>` element (the actions row). */
  ref?: Ref<HTMLDivElement>;
}

/** Figma .Primitives/Modal/Actions (694:9383): Direction × Button (Single · Dual · Triple), Button/Main Medium, gap Small. */
export function ModalActions({ primaryAction, secondaryAction, tertiaryAction, direction = "horizontal", onDefault, submitPrimary = false, className, overrides, ref, ...rest }: ModalActionsProps) {
  const nest = useNested(overrides);
  const count = [primaryAction, secondaryAction, tertiaryAction].filter(Boolean).length;
  if (!count) return null;
  const render = (action: DialogAction | undefined, key: "primary" | "secondary" | "tertiary") => {
    if (!action) return null;
    const button = modalActionButton(action, key, submitPrimary);
    return nest(button.layer, (
      <Button key={key} appearance="main" level={button.level} size="md" disabled={action.disabled}
        type={button.submits ? "submit" : "button"} form={action.form}
        data-autofocus={action.autoFocus ? "" : undefined} data-action={key}
        onClick={button.clicks ? () => (action.onClick ? action.onClick() : onDefault?.()) : undefined}>{action.label}</Button>
    ));
  };
  return (
    <div {...dataAttributes(rest)} ref={ref} className={["zen-modal-actions", className].filter(Boolean).join(" ")} data-direction={direction} data-count={count}>
      {render(tertiaryAction, "tertiary")}
      <div className="zen-modal-actions__main">
        {render(secondaryAction, "secondary")}
        {render(primaryAction, "primary")}
      </div>
    </div>
  );
}

export interface DialogProps extends OverlayOpenProps {
  title: ReactNode;
  /** Heading level of the title: 2 (default, an h2), or 1 / 3 to fit the page outline. Only the tag changes, not the text style. */
  headingLevel?: 1 | 2 | 3;
  /** Figma Caption (Body/Base/Regular, Neutral/Base). */
  description?: ReactNode;
  theme?: DialogTheme;
  /** Figma Modal-Icon. Defaults to true (the theme's icon); `false` hides it; an icon name or a node replaces it. */
  icon?: boolean | IconName | ReactNode;
  /** Primary action (Level=Primary by default). */
  primaryAction?: DialogAction;
  /** Secondary action beside the primary (Level=Tertiary). */
  secondaryAction?: DialogAction;
  /** Third action, placed on the far left on desktop (Button=Triple). */
  tertiaryAction?: DialogAction;
  /** Figma .Primitives/Modal/Actions `Direction`. Mobile (≤ 480px) is always vertical. */
  actionsDirection?: ModalActionDirection;
  /** Figma Custom slot, rendered between the heading and the actions. */
  children?: ReactNode;
  /** Close when the overlay is clicked. Default true; set false for destructive confirmations in progress. */
  dismissible?: boolean;
  className?: string;
  /** Figma instance overrides: props of the icon and action Buttons it draws, by layer (`{ "Actions/Primary": { level: "danger" }, Icon: { name: "icon-trash-line" } }`). Written by Zen Studio;
   *  app code sets icon / the actions. */
  overrides?: NestedOverrides;
  /** Ref to the dialog panel `<div>` (role=dialog); set while the dialog is open. */
  ref?: Ref<HTMLDivElement>;
}

/** Figma Modal/Dialog (841:17177): Theme × Device. Desktop 440px, Heading/3; ≤ 480px viewport switches to the Mobile
 * layout (10153:7277: 350 of a 390 screen, so Padding/Large side margins; Heading/4, stacked full-width actions, at the
 * bottom clear of the safe area). Focus is trapped while open and restored to the opener on close.
 * Inside a device frame (`[data-zen-overlay-root]`, e.g. a phone preview) it opens in that frame, and the frame's width
 * picks the Device (an unsaved-changes guard on a phone screen). */
export function Dialog({ open: openProp, isOpen, onOpenChange: onOpenChangeProp, onClose, title, headingLevel = 2, description, theme = "default", icon = true, primaryAction, secondaryAction, tertiaryAction, actionsDirection = "horizontal", children, dismissible = true, className, overrides, ref, ...rest }: DialogProps) {
  const nest = useNested(overrides);
  const [open, onOpenChange] = useOverlayOpen({ open: openProp, isOpen, onOpenChange: onOpenChangeProp, onClose });
  const id = useId().replace(/:/g, "");
  const panelRef = useRef<HTMLDivElement>(null);
  const mergedPanelRef = useMergedRefs(panelRef, ref);
  // Stay mounted for the exit animation; useModal already restored focus/scroll when `open` went false.
  const { mounted, phase } = usePresence(open, 200);
  const host = useOverlayHost(mounted);
  useModal(open && host.ready, panelRef, dismissible, onOpenChange, `${modalFieldSelector}, .zen-modal-actions [data-action='primary']`, { isolate: true, container: host.container });
  if (!mounted || typeof document === "undefined") return null;
  const closing = phase === "closing";
  const iconNode = nest("Icon", icon === false ? null : icon === true ? <Icon name={dialogThemeIcons[theme]} decorative /> : renderIcon(icon));
  const Title = `h${headingLevel}` as const;
  const overlay = (
    <div className="zen-dialog-overlay" data-state={phase} data-modal="dialog" data-contained={host.contained ? "true" : undefined} onPointerDown={(event) => { if (!closing && dismissible && event.target === event.currentTarget) onOpenChange(false); }}>
      <div {...dataAttributes(rest)} ref={mergedPanelRef} data-state={phase} inert={closing} aria-hidden={closing || undefined} role={dialogRole(theme)} aria-modal="true" aria-labelledby={`${id}-title`} aria-describedby={description ? `${id}-desc` : undefined} tabIndex={-1} className={["zen-dialog", className].filter(Boolean).join(" ")} data-tone={theme}>
        <div className="zen-dialog__content">
          <div className="zen-dialog__heading">
            {iconNode ? <span className="zen-dialog__icon" aria-hidden="true">{iconNode}</span> : null}
            <Title id={`${id}-title`} className={`zen-dialog__title ${typographyStyles["Heading/3"]}`}>{title}</Title>
          </div>
          {description ? <p id={`${id}-desc`} className={`zen-dialog__description ${typographyStyles["Body/Base/Regular"]}`}>{description}</p> : null}
        </div>
        {children ? <div className="zen-dialog__custom">{nest.slot(children)}</div> : null}
        {nest("Actions", <ModalActions className="zen-dialog__actions" primaryAction={primaryAction} secondaryAction={secondaryAction} tertiaryAction={tertiaryAction} direction={actionsDirection} onDefault={() => onOpenChange(false)} />)}
      </div>
    </div>
  );
  return <>{host.anchor}{host.ready ? host.place(overlay) : null}</>;
}

export interface ModalFormProps extends OverlayOpenProps {
  title?: ReactNode;
  /** Heading level of the title: 2 (default, an h2), or 1 / 3 to fit the page outline. Only the tag changes, not the text style. */
  headingLevel?: 1 | 2 | 3;
  /** Figma Caption (Body/Base/Regular, Neutral/Base, max 720px). */
  description?: ReactNode;
  /** Figma `Layout`: Basic 440 · 1-3 876 (240px side) · Half-Half 876 · 3-4 767 · Big 960. */
  layout?: ModalFormLayout;
  /** Figma Side-Content slot (1-3, Half-Half, 3-4): an illustration, preview, steps or summary beside the form. */
  side?: ReactNode;
  /** Figma Top-Customize slot, rendered above the header (e.g. a Stepper or a banner). */
  top?: ReactNode;
  /**
   * Figma Default-Header. Off, the title still names the modal for screen readers (kept as a visually hidden heading) and
   * the description is not read; with no title, give `aria-label` or `aria-labelledby`.
   */
  header?: boolean;
  /** Names the modal when it has no `title` (or overrides it), e.g. with `header={false}` and a Stepper on `top`. */
  "aria-label"?: string;
  /** The id of a visible element that names the modal (a heading in `top`, say); wins over `title` and `aria-label`. */
  "aria-labelledby"?: string;
  /** Figma Close: the 32px Button/Icon-Flat in the top-right corner. */
  closeButton?: boolean;
  /** Accessible name of the close button. Default: the locale's “Close”. */
  closeLabel?: string;
  /** Figma Main-Contents slot: the form fields (gap Medium). */
  children?: ReactNode;
  primaryAction?: DialogAction;
  secondaryAction?: DialogAction;
  tertiaryAction?: DialogAction;
  actionsDirection?: ModalActionDirection;
  /**
   * Wraps the modal in a <form noValidate>: Enter or the primary button submits; the primary action becomes type=submit.
   * The handler may return a promise and ModalForm waits for it; then, if any field is invalid (aria-invalid, as Form
   * reads it), focus moves to the first one and "N fields need attention" is announced, so a blocked submit lands on what
   * needs fixing.
   */
  onSubmit?: (event: FormEvent<HTMLFormElement>) => unknown;
  /**
   * Skip the browser's own validation bubbles, as Form does: `required` fields don't block the submit, so `onSubmit`
   * always runs and shows the errors under each field. Default true; only applies with `onSubmit`.
   */
  noValidate?: boolean;
  /** Screen-reader message after a blocked submit. Default: the locale's "1 field needs attention" / "3 fields need attention". */
  invalidMessage?: (count: number) => string;
  dismissible?: boolean;
  className?: string;
  /** Figma instance overrides: props of the close button and action Buttons it draws, by layer (`{ "Actions/Primary": { level: "accent" }, Close: { level: "secondary" } }`). Written by Zen Studio;
   *  app code sets the actions. */
  overrides?: NestedOverrides;
  /** Ref to the modal panel `<div>` (role=dialog); set while the modal is open. */
  ref?: Ref<HTMLDivElement>;
}

/** Figma Modal/Forms (841:17182): a Container (radius Modal-Radius, Background/Container, 1px Container/Border,
 * Effect/Container) with Header (Heading/2 + caption), Body (Main-Contents) and Footer (Modal/Actions); the 1-3,
 * Half-Half and 3-4 layouts add a Side-Content column 4px apart. Below 720px the side column stacks above the form.
 * Inside a device frame (`[data-zen-overlay-root]`) it opens in that frame, like Dialog. With `onSubmit` it is a
 * `<form noValidate>` that behaves like Form: a blocked submit focuses the first invalid field and announces the count. */
export function ModalForm({ open: openProp, isOpen, onOpenChange: onOpenChangeProp, onClose, title, headingLevel = 2, description, layout = "basic", side, top, header = true, "aria-label": ariaLabel, "aria-labelledby": ariaLabelledBy, closeButton = true, closeLabel: closeLabelProp, children, primaryAction, secondaryAction, tertiaryAction, actionsDirection = "horizontal", onSubmit, noValidate = true, invalidMessage: invalidMessageProp, dismissible = true, className, overrides, ref, ...rest }: ModalFormProps) {
  const nest = useNested(overrides);
  const [open, onOpenChange] = useOverlayOpen({ open: openProp, isOpen, onOpenChange: onOpenChangeProp, onClose });
  const t = useZenLabels();
  const closeLabel = closeLabelProp ?? t.close;
  const invalidMessage = invalidMessageProp ?? t.fieldsNeedAttention;
  const id = useId().replace(/:/g, "");
  const panelRef = useRef<HTMLDivElement>(null);
  const mergedPanelRef = useMergedRefs(panelRef, ref);
  const { mounted, phase } = usePresence(open, 200);
  const host = useOverlayHost(mounted);
  useModal(open && host.ready, panelRef, dismissible, onOpenChange, `${modalFieldSelector}, .zen-modal-actions [data-action='primary']`, { isolate: true, container: host.container });
  // The blocked-submit announcement (Form's live region): cleared on close, so a reopened modal starts silent.
  const [announcement, setAnnouncement] = useState("");
  const frame = useRef(0);
  useEffect(() => { if (!open) { cancelAnimationFrame(frame.current); setAnnouncement(""); } }, [open]);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  if (!mounted || typeof document === "undefined") return null;
  const closing = phase === "closing";
  const hasSide = modalFormHasSide(side !== undefined && side !== null, layout);
  const Title = `h${headingLevel}` as const;
  const main = (
    <>
      {top ? <div className="zen-modal-form__top">{top}</div> : null}
      {header && (title || description) ? (
        <header className="zen-modal-form__header">
          {title ? <Title id={`${id}-title`} className={`zen-modal-form__title ${typographyStyles["Heading/2"]}`}>{title}</Title> : null}
          {description ? <p id={`${id}-desc`} className={`zen-modal-form__description ${typographyStyles["Body/Base/Regular"]}`}>{description}</p> : null}
        </header>
      ) : null}
      {/* No Default-Header: the title stays in the outline and names the modal, for screen readers only. */}
      {!header && title ? <VisuallyHidden><Title id={`${id}-title`}>{title}</Title></VisuallyHidden> : null}
      {children ? <div className="zen-modal-form__body">{nest.slot(children)}</div> : null}
      {nest("Actions", <ModalActions className="zen-modal-form__footer" primaryAction={primaryAction} secondaryAction={secondaryAction} tertiaryAction={tertiaryAction} direction={actionsDirection} onDefault={() => onOpenChange(false)} submitPrimary={Boolean(onSubmit)} />)}
      {closeButton ? nest("Close", <IconButton className="zen-modal-form__close" appearance="flat" level="primary" size="sm" aria-label={closeLabel} icon={<Icon name="icon-x-medium-line" />} onClick={() => onOpenChange(false)} />) : null}
    </>
  );
  const inner = (
    <>
      {hasSide ? <aside className="zen-modal-form__side">{side}</aside> : null}
      <div className="zen-modal-form__main">{main}</div>
    </>
  );
  const announce = (message: string) => {
    // Clear first so the same message is read again after a second blocked submit (as Form does).
    setAnnouncement("");
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => { frame.current = requestAnimationFrame(() => setAnnouncement(message)); });
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    // A blocked submit: once the handler's errors have rendered, focus the first invalid field and announce how many need
    // attention (Form's helpers, same rule as Form). A valid submit that closes the modal finds nothing invalid (or the
    // form is inert or gone) and leaves focus alone.
    void Promise.resolve(onSubmit?.(event)).then(() => {
      afterErrorsRender(form, (count) => {
        if (!count) { setAnnouncement(""); return; }
        focusFirstInvalidField(form);
        announce(invalidMessage(count));
      });
    });
  };
  const overlay = (
    <div className="zen-dialog-overlay" data-state={phase} data-contained={host.contained ? "true" : undefined} onPointerDown={(event) => { if (!closing && dismissible && event.target === event.currentTarget) onOpenChange(false); }}>
      <div {...dataAttributes(rest)} ref={mergedPanelRef} data-state={phase} inert={closing} aria-hidden={closing || undefined} role="dialog" aria-modal="true" {...modalFormLabelling({ ariaLabel, ariaLabelledBy, hasTitle: Boolean(title), titleId: `${id}-title` })} aria-describedby={header && description ? `${id}-desc` : undefined} tabIndex={-1}
        className={["zen-modal-form", className].filter(Boolean).join(" ")} data-layout={layout} data-side={hasSide ? "true" : "false"}>
        {onSubmit
          ? <form className="zen-modal-form__content" noValidate={noValidate} onSubmit={submit}>{inner}</form>
          : <div className="zen-modal-form__content">{inner}</div>}
        {onSubmit ? <VisuallyHidden className="zen-modal-form__live" role="status" aria-live="polite" aria-atomic="true">{announcement}</VisuallyHidden> : null}
      </div>
    </div>
  );
  return <>{host.anchor}{host.ready ? host.place(overlay) : null}</>;
}
