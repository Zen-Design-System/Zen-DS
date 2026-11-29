import { defineComponent, h, useId, type PropType, type SlotsType, type VNodeChild } from "vue";
import { typographyStyles, type AppShellPaneSurface, type AppShellPaneTheme } from "@zen-ds/core";
import { restAttrs } from "../../_shared/attrs";
import { slotContent } from "../../_shared/slots";

export { appShellPaneSurfaces, appShellPaneThemes, type AppShellPaneSurface, type AppShellPaneTheme } from "@zen-ds/core";

type PaneHeading = "h2" | "h3" | "h4";

/**
 * Figma .Primitives/AppShell/Pane (16254:1099), React: AppShellPane. A side pane of Pattern/AppShell/Desktop (List-Detail's
 * list, Workspace's and Docs' leading and trailing panes, Focus' summary): the Pane-Header (`title`, Heading/3, which
 * names the region; the `action` slot) and Pane-Content (the default slot). The AppShell sizes it (`leading-pane`,
 * `trailing-pane` slots). `title` takes text or a slot; every attribute reaches the `<section>`.
 */
export const AppShellPane = defineComponent({
  name: "AppShellPane",
  inheritAttrs: false,
  props: {
    /** Figma Title: the pane's heading and its region name; the `title` slot takes any content. */
    title: { type: [String, Number] },
    /** Heading level of the title. Default 2: a pane sits beside the page's h1. */
    headingLevel: { type: Number as PropType<2 | 3 | 4>, default: 2 },
    /** Figma Theme (Card's Neutral themes). */
    theme: { type: String as PropType<AppShellPaneTheme>, default: "shadow" },
    /** Figma Surface for the default and border themes: `default` Surface/Default · `alt` Surface/Alt. */
    surface: { type: String as PropType<AppShellPaneSurface>, default: "default" },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild; title?: () => VNodeChild; action?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const titleId = `zen-pane-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
    return () => {
      const title = slotContent(slots.title) ?? (props.title || undefined);
      const action = slotContent(slots.action);
      return h("section", {
        ...restAttrs(attrs),
        class: ["zen-app-shell-pane", attrs.class],
        style: attrs.style,
        "data-tone": props.theme,
        "data-surface": props.surface,
        "aria-labelledby": title ? titleId : attrs["aria-labelledby"],
      }, [
        title || action ? h("div", { class: "zen-app-shell-pane__header" }, [
          title ? h(`h${props.headingLevel}` as PaneHeading, { id: titleId, class: `zen-app-shell-pane__title ${typographyStyles["Heading/3"]}` }, [title]) : null,
          action ? h("span", { class: "zen-app-shell-pane__action" }, [action]) : null,
        ]) : null,
        h("div", { class: "zen-app-shell-pane__content" }, [slots.default?.()]),
      ]);
    };
  },
});
