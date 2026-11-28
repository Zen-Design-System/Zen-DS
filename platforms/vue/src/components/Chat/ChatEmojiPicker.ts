import { defineComponent, h, onMounted, ref, shallowRef } from "vue";
import { chatEmojiGridTarget, filterChatEmoji, typographyStyles } from "@zen-ds/core";
import "../../_shared/core-icons";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { IconButton } from "../Button/Button";
import { Icon } from "../Icon/Icon";

export { chatEmojiSet } from "@zen-ds/core";

/**
 * The Reaction-Bar "+" panel (React: ChatEmojiPicker; no Figma frame, built from the bar's own tokens): a back chevron,
 * a search field and an 8-column grid of 36px emoji buttons. Its first emoji takes focus when it opens; arrow keys move
 * through the grid, Home / End jump, ↓ in the search moves into the grid, Enter in the search picks the first match.
 * Emits `pick` with the emoji and `back`. Only `data-*` attributes reach the root, as in React.
 */
export const ChatEmojiPicker = defineComponent({
  name: "ChatEmojiPicker",
  inheritAttrs: false,
  props: {
    /** The emoji already chosen (pressed). */
    value: { type: String },
    /** Accessible name of the panel (the locale's "Choose a reaction" by default). */
    label: { type: String },
  },
  emits: {
    pick: (emoji: string) => typeof emoji === "string",
    back: () => true,
  },
  setup(props, { attrs, emit }) {
    const labels = useZenLabels();
    const query = ref("");
    const grid = shallowRef<HTMLElement | null>(null);
    const firstEmoji = () => grid.value?.querySelector<HTMLButtonElement>("button") ?? null;
    onMounted(() => firstEmoji()?.focus({ preventScroll: true }));
    const onGridKey = (event: KeyboardEvent) => {
      const buttons = [...(grid.value?.querySelectorAll<HTMLButtonElement>("button") ?? [])];
      const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
      if (index < 0) return;
      const next = chatEmojiGridTarget(event.key, index, buttons.length);
      if (next === undefined) return;
      event.preventDefault();
      buttons[next]?.focus();
    };
    return () => {
      const t = labels.value;
      const shown = filterChatEmoji(query.value);
      return h("div", { ...dataAttrs(attrs), class: "zen-chat-emoji", role: "dialog", "aria-label": props.label ?? t.chooseReaction }, [
        h("div", { class: "zen-chat-emoji__head" }, [
          h(IconButton, { appearance: "flat", level: "primary", size: "sm", "aria-label": t.backToQuickReactions, onClick: () => emit("back") }, { icon: () => h(Icon, { name: "icon-chevron-left-line-medium" }) }),
          h("label", { class: "zen-chat-emoji__search" }, [
            h(Icon, { name: "icon-search-medium-line", decorative: true }),
            h("input", {
              class: typographyStyles["Body/Base/Regular"],
              value: query.value,
              placeholder: t.searchEmoji,
              "aria-label": t.searchEmoji,
              onInput: (event: Event) => { query.value = (event.target as HTMLInputElement).value; },
              onKeydown: (event: KeyboardEvent) => {
                if (event.key === "ArrowDown") { event.preventDefault(); firstEmoji()?.focus(); }
                if (event.key === "Enter" && shown[0]) { event.preventDefault(); emit("pick", shown[0].emoji); }
              },
            }),
          ]),
        ]),
        h("div", { ref: grid, class: "zen-chat-emoji__grid", role: "group", "aria-label": t.emoji, onKeydown: onGridKey }, [
          ...shown.map((item) => h("button", { key: item.emoji, type: "button", class: "zen-chat-emoji__cell", "aria-label": item.name, "aria-pressed": props.value === item.emoji, onClick: () => emit("pick", item.emoji) }, item.emoji)),
          shown.length === 0 ? h("p", { class: `zen-chat-emoji__empty ${typographyStyles["Body/Small/Regular"]}` }, t.noEmojiMatches(query.value)) : null,
        ]),
      ]);
    };
  },
});
