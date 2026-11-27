import { defineComponent, h, type PropType, type SlotsType, type VNodeChild } from "vue";
import { tagActivationKey, tagAvatar, tagLabelClass, tagModel, tagRemoveName, type IconName, type TagState } from "@zen-ds/core";
import "../../_shared/core-icons";
import { restAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { iconPart } from "../../_shared/icon";
import { slotText } from "../../_shared/slots";
import { useIconTooltip } from "../../_shared/tooltip";
import { Avatar } from "../Avatar/Avatar";
import { Icon } from "../Icon/Icon";

export { tagStates, type TagState, type TagTheme } from "@zen-ds/core";

/** Calls a listener attribute: one function, or several when Vue merged them. */
function callListener(listener: unknown, event: Event) {
  for (const fn of ([] as unknown[]).concat(listener ?? [])) if (typeof fn === "function") fn(event);
}

/**
 * Figma Tag (288:32046), React: components/Tag. Medium only — Theme × State × Remove. With a `@click` listener the tag is
 * a button (focusable, Enter / Space activate it); a tag that toggles (a filter) also passes `aria-pressed`, and
 * `aria-pressed="true"` draws it selected. Every other attribute (`id`, `title`, `role`, `data-*`…) goes to the root.
 *
 *   <Tag leading="icon-hash-02-line" remove @remove="drop(tag)">{{ tag }}</Tag>
 */
export const Tag = defineComponent({
  name: "Tag",
  inheritAttrs: false,
  props: {
    /** Leading icon (Theme=Leading-Icon) by name; the `leading` slot takes any content. */
    leading: { type: String as PropType<IconName> },
    /** Leading photo (Theme=Leading-Photo) rendered as Avatar 2XSmall. */
    photoSrc: { type: String },
    /** Deterministic Figma State for matrices; hover and keyboard focus also apply natively. */
    state: { type: String as PropType<TagState> },
    error: { type: Boolean, default: false },
    disabled: { type: Boolean, default: false },
    /** Figma Remove=Yes: the trailing icon-x-circle-solid button. Emits `remove`. */
    remove: { type: Boolean, default: false },
    /** Name of the remove button (default "Remove" and the tag text, from the locale's labels). */
    removeLabel: { type: String },
  },
  emits: { remove: () => true },
  slots: Object as SlotsType<{ default?: () => VNodeChild; leading?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const labels = useZenLabels();
    let removeName = "";
    const removeTip = useIconTooltip(() => (props.remove ? removeName : false));
    return () => {
      const children = slots.default?.();
      const leading = iconPart(slots.leading, props.leading);
      const { onClick, onKeydown, role, tabindex, tabIndex, ...rest } = restAttrs(attrs);
      const tag = tagModel({ photo: Boolean(props.photoSrc), leading: Boolean(leading), state: props.state, error: props.error, disabled: props.disabled, clickable: Boolean(onClick) });
      removeName = tagRemoveName(labels.value, slotText(children), props.removeLabel);
      return h("span", {
        ...rest,
        class: ["zen-tag", attrs.class],
        style: attrs.style,
        "data-tone": tag.theme,
        "data-state": tag.state,
        "aria-disabled": props.disabled || undefined,
        "data-interactive": tag.interactive || undefined,
        role: tag.interactive ? "button" : role,
        tabindex: tag.interactive ? 0 : tabindex ?? tabIndex,
        onClick: tag.interactive ? onClick : undefined,
        onKeydown: (event: KeyboardEvent) => {
          callListener(onKeydown, event);
          if (tag.interactive && event.target === event.currentTarget && tagActivationKey(event.key)) { event.preventDefault(); (event.currentTarget as HTMLElement).click(); }
        },
      }, [
        props.photoSrc ? h("span", { class: "zen-tag__photo" }, [h(Avatar, { ...tagAvatar, src: props.photoSrc })]) : null,
        !props.photoSrc && leading ? h("span", { class: "zen-tag__leading", "aria-hidden": "true" }, [leading]) : null,
        h("span", { class: tagLabelClass }, [children]),
        props.remove
          ? h("button", removeTip.bind({
            class: "zen-tag__remove",
            type: "button",
            disabled: props.disabled,
            "aria-label": removeName,
            onClick: (event: MouseEvent) => { event.stopPropagation(); emit("remove"); },
          }), [h(Icon, { name: "icon-x-circle-solid", decorative: true }), removeTip.tooltip()])
          : null,
      ]);
    };
  },
});
