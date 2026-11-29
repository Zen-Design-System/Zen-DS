import { defineComponent, h, type PropType, type SlotsType, type VNodeChild } from "vue";
import { dashboardHeaderAttributes, dashboardHeaderCountStyle, type DashboardHeaderType } from "@zen-ds/core";
import { restAttrs } from "../../_shared/attrs";
import { slotContent } from "../../_shared/slots";
import { PageHeader } from "../PageHeader/PageHeader";
import { Text } from "../Text/Text";

export { dashboardHeaderTypes, type DashboardHeaderType } from "@zen-ds/core";

/** A slot's content, else the prop's value when React would draw it (`subheading ? … : null`: not 0 or ""). */
const contentOf = (slot: (() => VNodeChild) | undefined, value: string | number | undefined): VNodeChild | undefined => slotContent(slot) ?? (value || undefined);

/**
 * One row of a dashboard page's header (Figma ◇ Master-Layout, Primitives/Dashboard/Header 4122:33402), React:
 * DashboardHeader. A 40px row in one of Figma's four types: `control-bar` (the `search`, `controls`, `subheading` and
 * `actions` slots), `navigation` (`leading`, `center`, `trailing`), `main` (a PageHeader: `title`, `child-title`,
 * `subheading` as its description, `actions`, `trailing`) and `custom` (the default slot). `title`, `child-title` and
 * `subheading` take text or a slot of the same name. It paints nothing and adds no padding: inside an AppShell, put the
 * rows in its header's `sections`. Every attribute reaches the root.
 *
 *   <DashboardHeader subheading="96 results">
 *     <template #search><Search size="md" placeholder="Search leaves" /></template>
 *     <template #controls><Chip variant="advanced">Status</Chip></template>
 *     <template #actions><Button level="tertiary">Export</Button><Button level="primary">Submit leave</Button></template>
 *   </DashboardHeader>
 */
export const DashboardHeader = defineComponent({
  name: "DashboardHeader",
  inheritAttrs: false,
  props: {
    /** Figma Type: `control-bar` (Figma's default), `navigation`, `main` (a PageHeader) or `custom` (your own row). */
    type: { type: String as PropType<DashboardHeaderType>, default: "control-bar" },
    /** Figma Subheading. Control-Bar: what the filters leave ("96 results"). Main: one line under the title. */
    subheading: { type: [String, Number] },
    /** Main · Figma Header-Text: the page title (an h1 unless `headingLevel` is 2). */
    title: { type: [String, Number] },
    /** Main · Figma Child-Heading: a second title after the title, in Content/Neutral/Light. */
    childTitle: { type: [String, Number] },
    /** Main · heading level of the title. */
    headingLevel: { type: Number as PropType<1 | 2>, default: 1 },
  },
  slots: Object as SlotsType<{
    default?: () => VNodeChild;
    leading?: () => VNodeChild;
    center?: () => VNodeChild;
    trailing?: () => VNodeChild;
    search?: () => VNodeChild;
    controls?: () => VNodeChild;
    subheading?: () => VNodeChild;
    actions?: () => VNodeChild;
    title?: () => VNodeChild;
    childTitle?: () => VNodeChild;
  }>,
  setup(props, { attrs, slots }) {
    return () => {
      const type = props.type;
      if (type === "main") {
        // Figma Type=Main is PageHeader's row: Header-Text (title, Child-Heading, Subheading), Action-Slots, Trailing-Slots.
        const pageSlots: Record<string, () => VNodeChild> = {};
        if (slots.title) pageSlots.title = slots.title;
        if (slots.childTitle) pageSlots.childTitle = slots.childTitle;
        if (slots.subheading) pageSlots.description = slots.subheading;
        if (slots.actions) pageSlots.actions = slots.actions;
        if (slots.trailing) pageSlots.trailing = slots.trailing;
        return h(PageHeader, {
          ...restAttrs(attrs),
          class: ["zen-dashboard-header", attrs.class],
          style: attrs.style,
          "data-type": "main",
          title: props.title ?? "",
          childTitle: props.childTitle,
          description: props.subheading,
          headingLevel: props.headingLevel,
        }, pageSlots);
      }
      const center = slotContent(slots.center);
      let row: VNodeChild;
      if (type === "navigation") {
        const trailing = slotContent(slots.trailing);
        row = [
          h("div", { class: "zen-dashboard-header__leading" }, [slots.leading?.()]),
          center ? h("div", { class: "zen-dashboard-header__center" }, [center]) : null,
          trailing ? h("div", { class: "zen-dashboard-header__trailing" }, [trailing]) : null,
        ];
      } else if (type === "control-bar") {
        const search = slotContent(slots.search);
        const controls = slotContent(slots.controls);
        const subheading = contentOf(slots.subheading, props.subheading);
        const actions = slotContent(slots.actions);
        row = [
          search ? h("div", { class: "zen-dashboard-header__search" }, [search]) : null,
          controls ? h("div", { class: "zen-dashboard-header__controls" }, [controls]) : null,
          // Figma's Subheading here is the result count ("96 results"): body text beside the filters, not a title.
          subheading !== undefined ? h(Text, { as: "span", class: "zen-dashboard-header__subheading", textStyle: dashboardHeaderCountStyle }, () => [subheading]) : null,
          actions ? h("div", { class: "zen-dashboard-header__actions" }, [actions]) : null,
        ];
      } else {
        row = slots.default?.();
      }
      return h("div", {
        ...restAttrs(attrs),
        class: ["zen-dashboard-header", attrs.class],
        style: attrs.style,
        ...dashboardHeaderAttributes(type, Boolean(center)),
      }, row as never);
    };
  },
});
