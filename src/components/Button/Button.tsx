import { useRef, type ButtonHTMLAttributes, type ReactNode, type Ref } from "react";
import type { IconName } from "../Icon";
import { useIconTooltip } from "../Tooltip";
import { renderIcon } from "../_shared/icon";
import { useNested, type NestedOverrides } from "../_shared/nested";
import { buttonModel, iconButtonModel, type ButtonAppearance, type ButtonLevel, type ButtonSize, type ButtonState, type ButtonVariant } from "./model";
import "./button.css";

export {
  buttonAppearances,
  buttonFlatLevels,
  buttonIconFlatLevels,
  buttonIconMainLevels,
  buttonLevels,
  buttonMainLevels,
  buttonOverlayLevels,
  buttonSizes,
  buttonStates,
  buttonVariants,
  type ButtonAppearance,
  type ButtonLevel,
  type ButtonSize,
  type ButtonState,
  type ButtonVariant,
} from "./model";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Canonical Figma prop. `variant` remains as a compatibility alias. */
  level?: ButtonLevel;
  /** @deprecated Use level. */
  variant?: ButtonVariant;
  /** Short (sm, md…) or Figma (small, medium…) spelling. */
  size?: ButtonSize;
  /** Figma component set: Button/Main, Button/Flat or Button/Overlay. */
  appearance?: ButtonAppearance;
  /** Optional deterministic state for component matrices; native interaction states still work. */
  state?: ButtonState;
  /** Leading icon: an icon name (`"icon-plus-line"`) or a node; the slot sizes it to the button. */
  startIcon?: IconName | ReactNode;
  /** Trailing icon: an icon name (`"icon-chevron-right-line-small"`) or a node; the slot sizes it to the button. */
  endIcon?: IconName | ReactNode;
  /** @deprecated Use startIcon (same values). */
  leftIcon?: IconName | ReactNode;
  /** @deprecated Use endIcon (same values). */
  rightIcon?: IconName | ReactNode;
  children: ReactNode;
  /** Figma instance overrides: props of the icon the button draws, by layer (`{ "Leading-Icon": { name: "icon-plus-line" } }`).
   *  Written by Zen Studio; app code sets the icon props. */
  overrides?: NestedOverrides;
  /** Ref to the rendered `<button>` element. */
  ref?: Ref<HTMLButtonElement>;
}

export function Button({
  level,
  variant,
  size: sizeProp = "md",
  state,
  appearance = "main",
  startIcon: startIconProp,
  endIcon: endIconProp,
  leftIcon,
  rightIcon,
  children,
  className,
  type = "button",
  overrides,
  ref,
  ...buttonProps
}: ButtonProps) {
  const nest = useNested(overrides);
  const startIcon = startIconProp ?? leftIcon;
  const endIcon = endIconProp ?? rightIcon;
  const button = buttonModel({ level, variant, size: sizeProp, state, disabled: buttonProps.disabled });
  return (
    <button
      {...buttonProps}
      ref={ref}
      type={type}
      disabled={button.disabled}
      className={["zen-button", className].filter(Boolean).join(" ")}
      data-size={button.size}
      data-appearance={appearance}
      data-level={button.level}
      data-variant={button.level}
      data-state={button.state}
    >
      {startIcon ? (
        <span className="zen-button__icon" aria-hidden="true">
          {nest("Leading-Icon", renderIcon(startIcon))}
        </span>
      ) : null}
      <span className={button.labelClass}>
        {nest.slot(children)}
      </span>
      {endIcon ? (
        <span className="zen-button__icon" aria-hidden="true">
          {nest("Trailing-Icon", renderIcon(endIcon))}
        </span>
      ) : null}
    </button>
  );
}

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  /** Figma Button/Icon-Main glyph: an icon name (`"icon-plus-line"`) or a node. The icon-only primitive is intentionally separate from Button/Main. */
  icon: IconName | ReactNode;
  /**
   * Default `tertiary` for Icon-Main (toolbar and row actions) and `primary` for Icon-Flat (close/dismiss in headers).
   * Accent is only for a promoted action (docs/guidelines/button.md).
   */
  level?: ButtonLevel;
  /**
   * Compatibility alias of `level`.
   * @deprecated Use level.
   */
  variant?: ButtonVariant;
  /** Short (sm, md…) or Figma (small, medium…) spelling. */
  size?: ButtonSize;
  /** Figma component set: Button/Icon-Main, Button/Icon-Flat or Button/Icon-Overlay. */
  appearance?: ButtonAppearance;
  state?: ButtonState;
  /**
   * Zen rule: an icon-only button shows its name as a tooltip after 1s of hover (at once on keyboard focus).
   * Defaults to `aria-label`; pass text for a longer hint, or `false` only when a visible label already sits beside it.
   */
  tooltip?: ReactNode | false;
  /** Figma instance overrides: props of the icon the button draws, by layer (`{ "Leading-Icon": { name: "icon-plus-line" } }`).
   *  Written by Zen Studio; app code sets the icon props. */
  overrides?: NestedOverrides;
  /** Ref to the rendered `<button>` element. */
  ref?: Ref<HTMLButtonElement>;
}

/**
 * Figma Button/Icon-Main: a square, icon-only action that reuses the Button
 * level/state tokens and the shared Icon primitive. Shows its name as a tooltip (see `tooltip`).
 */
export function IconButton({
  icon,
  level,
  variant,
  size: sizeProp = "md",
  state,
  appearance = "main",
  className,
  type = "button",
  disabled,
  tooltip,
  overrides,
  ref,
  ...buttonProps
}: IconButtonProps) {
  const nest = useNested(overrides);
  // Guideline defaults (iconButtonModel): Tertiary for everyday icon actions, Flat Primary for close/dismiss.
  const button = iconButtonModel({ level, variant, size: sizeProp, state, appearance, disabled });
  const tip = useIconTooltip(tooltip === undefined ? buttonProps["aria-label"] : tooltip);
  // Micro-interaction (batch D): once a named icon changes (copy → check, play → pause), the new one fades in (button.css).
  const shownIcon = useRef({ icon: typeof icon === "string" ? icon : undefined, changed: false });
  if (typeof icon === "string" && shownIcon.current.icon !== icon) shownIcon.current = { icon, changed: true };
  const iconChanged = shownIcon.current.changed && typeof icon === "string";
  return (
    <>
      <button
        {...tip.bind(buttonProps)}
        ref={ref}
        type={type}
        disabled={button.disabled}
        className={["zen-button", "zen-button--icon-only", className].filter(Boolean).join(" ")}
        data-size={button.size}
        data-appearance={appearance}
        data-level={button.level}
        data-variant={button.level}
        data-state={button.state}
        aria-label={buttonProps["aria-label"]}
      >
        <span key={iconChanged ? icon : undefined} className="zen-button__icon" aria-hidden="true" data-changed={iconChanged ? "true" : undefined}>{nest("Leading-Icon", renderIcon(icon))}</span>
      </button>
      {tip.tooltip}
    </>
  );
}
