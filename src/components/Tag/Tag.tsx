import type { HTMLAttributes, KeyboardEvent, MouseEvent, ReactNode, Ref } from "react";
import { Avatar } from "../Avatar";
import { Icon, type IconName } from "../Icon";
import { useIconTooltip } from "../Tooltip";
import { renderIcon } from "../_shared/icon";
import { useZenLabels } from "../_shared/zen-context";
import "./tag.css";
import "../Icon/core";
import { useNested, type NestedOverrides } from "../_shared/nested";
import { tagActivationKey, tagAvatar, tagLabelClass, tagModel, tagRemoveName, type TagState } from "./model";

export { tagStates, type TagState, type TagTheme } from "./model";

export interface TagProps extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  children: ReactNode;
  /** Leading icon (Theme=Leading-Icon): an icon name (`"icon-tag-line"`) or a node. */
  leading?: IconName | ReactNode;
  /** Leading photo (Theme=Leading-Photo) rendered as Avatar 2XSmall. */
  photoSrc?: string;
  /** Deterministic Figma State for matrices; hover and keyboard focus also apply natively. */
  state?: TagState;
  error?: boolean;
  disabled?: boolean;
  /** Figma Remove=Yes: trailing icon-x-circle-solid button. */
  remove?: boolean;
  onRemove?: () => void;
  /** Name of the remove button (default "Remove" and the tag text, from the locale's labels). */
  removeLabel?: string;
  /** Forwarded to the root `<span>`. */
  ref?: Ref<HTMLSpanElement>;
  /** Figma instance overrides: props of the photo and icon it draws, by layer (`{ Avatar: { theme: "accent" } }`). Written by Zen Studio;
   *  app code sets photoSrc / leading. */
  overrides?: NestedOverrides;
}

/**
 * Figma Tag (288:32046): Medium only — Theme × State × Remove. With `onClick` the tag is a button; a tag that toggles
 * (a filter) also passes `aria-pressed`, and `aria-pressed={true}` draws it selected (code-only: Figma Tag has no Selected
 * state, so it uses the default Chip's selected tokens — Surface fill, Border/Active 2px, Content Strongest).
 */
export function Tag({ children, leading, photoSrc, state, error = false, disabled = false, remove = false, onRemove, removeLabel, className, onClick, onKeyDown, overrides, ref, ...props }: TagProps) {
  const nest = useNested(overrides);
  // onClick makes the tag itself an action (filter by it, open it): focusable, Enter / Space activate it.
  const { theme, state: resolvedState, interactive } = tagModel({ photo: Boolean(photoSrc), leading: Boolean(leading), state, error, disabled, clickable: Boolean(onClick) });
  const t = useZenLabels();
  const removeName = tagRemoveName(t, typeof children === "string" ? children : undefined, removeLabel);
  const removeTip = useIconTooltip(remove ? removeName : false);
  return (
    <span {...props} ref={ref} className={["zen-tag", className].filter(Boolean).join(" ")} data-tone={theme} data-state={resolvedState} aria-disabled={disabled || undefined}
      data-interactive={interactive || undefined} role={interactive ? "button" : props.role} tabIndex={interactive ? 0 : props.tabIndex}
      onClick={interactive ? onClick : undefined}
      onKeyDown={(event: KeyboardEvent<HTMLSpanElement>) => {
        onKeyDown?.(event);
        if (interactive && event.target === event.currentTarget && tagActivationKey(event.key)) { event.preventDefault(); event.currentTarget.click(); }
      }}>
      {photoSrc ? <span className="zen-tag__photo">{nest("Avatar", <Avatar {...tagAvatar} src={photoSrc} />)}</span> : null}
      {!photoSrc && leading ? <span className="zen-tag__leading" aria-hidden="true">{nest("Leading", renderIcon(leading))}</span> : null}
      <span className={tagLabelClass}>{nest.slot(children)}</span>
      {remove ? (
        <button className="zen-tag__remove" type="button" disabled={disabled} aria-label={removeName} {...removeTip.bind({ onClick: (event: MouseEvent<HTMLButtonElement>) => { event.stopPropagation(); onRemove?.(); } })}>
          <Icon name="icon-x-circle-solid" decorative />{removeTip.tooltip}
        </button>
      ) : null}
    </span>
  );
}
