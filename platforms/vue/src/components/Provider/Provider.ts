import { computed, defineComponent, h, onMounted, provide, ref, shallowRef, watch, type Component, type ComputedRef, type PropType, type Ref, type SlotsType, type VNodeChild } from "vue";
import {
  syncDocumentModes,
  zenProviderBreakpoint,
  zenProviderContext,
  zenProviderModes,
  zenProviderQueries,
  zenProviderSyncsDocument,
  type ZenBrand,
  type ZenBreakpoint,
  type ZenComponentTheme,
  type ZenContrast,
  type ZenDensity,
  type ZenEmphasis,
  type ZenLabelOverrides,
  type ToastPlacement,
  type ZenProviderContext,
  type ZenRadius,
  type ZenTheme,
  type ZenTypography,
} from "@zen-ds/core";
import { restAttrs } from "../../_shared/attrs";
import { useZen, zenContextKey, type ZenContextValue } from "../../_shared/context";
import { liveView } from "../../_shared/live-view";
import { ZenPortalProvider } from "../Portal/Portal";
import { ToastProvider } from "../Toast/Toast";

export { useZen, useZenLabels, type ZenContextValue } from "../../_shared/context";
export {
  resolveZenLabels,
  zenBrands,
  zenBreakpoints,
  zenComponentThemes,
  zenContrasts,
  zenDensities,
  zenEmphases,
  zenLabels,
  zenRadii,
  zenThemes,
  zenTypographies,
  type ZenBrand,
  type ZenBreakpoint,
  type ZenComponentTheme,
  type ZenContrast,
  type ZenDensity,
  type ZenEmphasis,
  type ZenLabelOverrides,
  type ZenLabels,
  type ZenRadius,
  type ZenTheme,
  type ZenTypography,
} from "@zen-ds/core";

/** The nearest provider's BCP 47 locale for Intl formatting (dates, numbers); `en-US` outside any provider. */
export function useZenLocale(): ComputedRef<string> {
  const zen = useZen();
  return computed(() => zen?.locale ?? "en-US");
}

/**
 * Whether a media query matches while `query()` names one (React: ZenProvider's useMedia). Unknown (undefined) on the
 * server and in the first client render, so a hydrated page starts from the server's markup; it is read on mount, and
 * the update renders before the browser paints.
 */
function useMedia(query: () => string | null): Ref<boolean | undefined> {
  const matches = ref<boolean | undefined>(undefined);
  onMounted(() => {
    watch(query, (current, _previous, onCleanup) => {
      if (!current || typeof window === "undefined" || !window.matchMedia) return;
      const list = window.matchMedia(current);
      const update = () => { matches.value = list.matches; };
      update();
      list.addEventListener("change", update);
      onCleanup(() => list.removeEventListener("change", update));
    }, { immediate: true });
  });
  return matches;
}

/**
 * Root of a Zen UI (React: components/Provider). Sets the token modes (`data-theme`, `data-density`…), paints the page
 * Canvas and text colour, and hosts a portal root so overlays inherit the same modes. Wrap the app once; nest another
 * provider to switch a region (e.g. a dark hero). Unset props inherit from the parent provider. Its descendants read the
 * modes, the locale and the built-in labels with `useZen()`, `useZenLocale()` and `useZenLabels()`; the outermost provider
 * hosts the toast queue of `useToast()` (`toast-placement`).
 *
 *   <ZenProvider theme="system" typography="dashboard">…</ZenProvider>
 *   <ZenProvider typography="mobile" density="comfortable" locale="vi">…phone app…</ZenProvider>
 */
export const ZenProvider = defineComponent({
  name: "ZenProvider",
  inheritAttrs: false,
  props: {
    /** Colour mode. `system` follows the OS (prefers-color-scheme). Unset: inherit (the page default is light). */
    theme: { type: String as PropType<ZenTheme> },
    /** Component colour theme (Figma "Component Theme" mode). Default neutral-s1. */
    componentTheme: { type: String as PropType<ZenComponentTheme> },
    /** Spacing density. Default compact (dashboards); comfortable for touch-first or marketing layouts. */
    density: { type: String as PropType<ZenDensity> },
    /** Corner-radius scale. Default rounded. */
    radius: { type: String as PropType<ZenRadius> },
    /** Font weights and active stroke widths (Figma "Emphasis Level" mode). Default medium. */
    emphasis: { type: String as PropType<ZenEmphasis> },
    /**
     * Layout tokens (page margin, gutter, modal/card padding). `auto` follows the viewport: < 744px mobile, < 1024px
     * tablet, else desktop. Default: `auto` on the outermost provider, inherited in nested ones.
     */
    breakpoint: { type: String as PropType<ZenBreakpoint> },
    /** Text-style scale. dashboard (default) for web apps, mobile for phone apps, popular for marketing pages. */
    typography: { type: String as PropType<ZenTypography> },
    brand: { type: String as PropType<ZenBrand> },
    /** Contrast. `high` raises borders and light text to 3:1 / 4.5:1; `system` follows the OS Increase Contrast setting. */
    contrast: { type: String as PropType<ZenContrast> },
    /** BCP 47 language of the content: sets `lang`, date formats and the built-in labels of every Zen component (en, vi). */
    locale: { type: String },
    /** Override single built-in labels, or supply every label for another language: `:labels="{ close: 'Schließen' }"`. */
    labels: { type: Object as PropType<ZenLabelOverrides> },
    /** Paint the Canvas background, the primary text colour and the Zen font on this element. */
    paint: { type: Boolean, default: true },
    /**
     * Also write the modes onto <html>, so the page background and anything teleported to <body> follow them. Default:
     * true for the outermost provider that paints, false otherwise.
     */
    syncDocument: { type: Boolean, default: undefined },
    /** Render a portal root inside this provider so overlays inherit its modes. */
    portal: { type: Boolean, default: true },
    /** Where toasts from useToast() appear (the outermost provider hosts them; nested providers share it). Default bottom-center. */
    toastPlacement: { type: String as PropType<ToastPlacement> },
    as: { type: [String, Object, Function] as PropType<string | Component>, default: "div" },
    id: { type: String },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const parent = useZen() as ZenProviderContext | null;
    const nested = parent !== null;
    const breakpoint = computed(() => zenProviderBreakpoint(props.breakpoint, nested));
    const queries = computed(() => zenProviderQueries({ theme: props.theme, contrast: props.contrast, breakpoint: breakpoint.value }));
    const prefersDark = useMedia(() => queries.value.dark);
    const prefersMoreContrast = useMedia(() => queries.value.moreContrast);
    const isMobile = useMedia(() => queries.value.mobile);
    const isTablet = useMedia(() => queries.value.tablet);

    const modes = computed(() => zenProviderModes(
      { theme: props.theme, componentTheme: props.componentTheme, density: props.density, radius: props.radius, emphasis: props.emphasis, breakpoint: breakpoint.value, typography: props.typography, brand: props.brand, contrast: props.contrast },
      parent?.theme,
      { prefersDark: prefersDark.value, prefersMoreContrast: prefersMoreContrast.value, isMobile: isMobile.value, isTablet: isTablet.value },
    ));

    // The descendants' context: the parent's, with this provider's set modes, locale and labels over it.
    const value = computed(() => zenProviderContext(parent, {
      theme: modes.value.theme,
      componentTheme: props.componentTheme,
      density: props.density,
      radius: props.radius,
      emphasis: props.emphasis,
      breakpoint: modes.value.breakpoint,
      typography: props.typography,
      brand: props.brand,
      contrast: modes.value.contrast,
      locale: props.locale,
      labels: props.labels,
    }));
    provide(zenContextKey, liveView(() => value.value as ZenContextValue));

    // The outermost provider that paints writes its modes onto <html> (client only), and puts the old ones back after.
    const syncs = computed(() => zenProviderSyncsDocument(props.syncDocument, nested, props.paint));
    onMounted(() => {
      watch(() => [syncs.value, JSON.stringify(modes.value.attributes), modes.value.theme] as const, ([sync, attributeKey, theme], _previous, onCleanup) => {
        if (sync) onCleanup(syncDocumentModes(JSON.parse(attributeKey) as Record<string, string | undefined>, theme));
      }, { immediate: true });
    });

    const portalRoot = shallowRef<HTMLDivElement | null>(null);
    return () => {
      const { theme, attributes } = modes.value;
      // The outermost provider hosts the toast queue for useToast(); nested providers reuse it.
      const content = nested ? slots.default?.() : h(ToastProvider, { placement: props.toastPlacement }, { default: () => slots.default?.() });
      const children = [content, props.portal ? h("div", { ref: portalRoot, class: "zen-provider__portal" }) : null];
      const root = h(props.as, {
        ...restAttrs(attrs),
        id: props.id,
        class: ["zen-provider", attrs.class],
        "data-paint": props.paint ? "true" : undefined,
        lang: props.locale,
        style: [theme && props.paint ? { colorScheme: theme } : null, attrs.style],
        ...attributes,
      }, typeof props.as === "string" ? children : { default: () => children });
      // Without its own portal root the provider keeps the parent's container (or <body>).
      return props.portal ? h(ZenPortalProvider, { container: portalRoot.value }, { default: () => root }) : root;
    };
  },
});
