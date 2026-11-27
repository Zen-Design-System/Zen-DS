import { defineComponent, h, useId, type PropType, type SlotsType, type VNodeChild } from "vue";
import { accordionModel, type AccordionContentWidth, type AccordionHeadingLevel, type AccordionSize, type AccordionTheme } from "@zen-ds/core";
import "../../_shared/core-icons";
import { dataAttrs } from "../../_shared/attrs";
import { useControllableState } from "../../_shared/controllable";
import { slotContent } from "../../_shared/slots";
import { Icon } from "../Icon/Icon";

export { accordionContentWidths, accordionSizes, accordionThemes, type AccordionContentWidth, type AccordionSize, type AccordionTheme } from "@zen-ds/core";

/**
 * Figma Accordion/Text (239:16847), React: Accordion. Size XLarge/Large/Medium/Small × Theme Divider/Box × Expanded. The
 * whole header row is the toggle button, inside an `h{heading-level}` (WAI-ARIA APG Accordion: Enter and Space on the
 * button toggle it); the panel is a region labelled by the button and inert while closed. `expanded`
 * (`v-model:expanded`) or `default-expanded`; emits `expandedChange` and `update:expanded`. `title` takes text or the
 * `title` slot; the default slot is the content. Only `class` and `data-*` reach the root.
 */
export const Accordion = defineComponent({
  name: "Accordion",
  inheritAttrs: false,
  props: {
    /** The header's text; the `title` slot takes any content. */
    title: { type: [String, Number] },
    /** Heading level around the header button: one below the nearest heading above (default 3). */
    headingLevel: { type: Number as PropType<AccordionHeadingLevel>, default: 3 },
    /** Short (sm, md…) or Figma (small, medium…) spelling. */
    size: { type: String as PropType<AccordionSize>, default: "md" },
    /** Divider (a bottom rule) or Box (a Support/Neutral/Pale surface). */
    theme: { type: String as PropType<AccordionTheme>, default: "divider" },
    /** Where the content column ends: at the title (default) or under the chevron too. */
    contentWidth: { type: String as PropType<AccordionContentWidth>, default: "title" },
    /** Controlled open state (Figma Expanded); leave it out for an uncontrolled accordion. */
    expanded: { type: Boolean, default: undefined },
    /** Initial open state when uncontrolled. */
    defaultExpanded: { type: Boolean, default: false },
  },
  emits: {
    expandedChange: (expanded: boolean) => typeof expanded === "boolean",
    "update:expanded": (expanded: boolean) => typeof expanded === "boolean",
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild; title?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const id = useId();
    const open = useControllableState(() => props.expanded, props.defaultExpanded, (next) => {
      emit("expandedChange", next);
      emit("update:expanded", next);
    });
    return () => {
      const expanded = open.current.value;
      const accordion = accordionModel({ size: props.size, theme: props.theme, contentWidth: props.contentWidth, headingLevel: props.headingLevel, expanded, id });
      return h("div", { ...dataAttrs(attrs), class: ["zen-accordion", attrs.class], ...accordion.attributes }, [
        h(accordion.heading, { class: "zen-accordion__heading" }, [
          h("button", { id: accordion.triggerId, type: "button", class: "zen-accordion__trigger", "aria-expanded": expanded ? "true" : "false", "aria-controls": accordion.panelId, onClick: () => open.set(!expanded) }, [
            h("span", { class: accordion.titleClass }, [slotContent(slots.title) ?? props.title]),
            h("span", { class: "zen-accordion__icon", "aria-hidden": "true" }, [h(Icon, { name: "icon-chevron-down-line", decorative: true })]),
          ]),
        ]),
        h("div", { id: accordion.panelId, class: "zen-accordion__panel", role: "region", "aria-labelledby": accordion.triggerId, inert: expanded ? undefined : "" }, [
          h("div", { class: "zen-accordion__panel-inner" }, [h("div", { class: accordion.contentClass }, [slots.default?.()])]),
        ]),
      ]);
    };
  },
});
