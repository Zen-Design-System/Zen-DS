import type { ParitySpec } from "../../../parity";

const noop = () => {};
const content = { $: "p", children: "Workspace" };
// Reads the provider's labels: the close control's name is the locale's "Dismiss".
const banner = { $: "AlertBanner", onClose: noop, children: "Changes saved." };
// Reads the provider's breakpoint: the gap follows it.
const stack = { $: "Stack", gap: { mobile: "sm", desktop: "xl" }, children: content };

export default {
  ZenProvider: {
    base: { children: content },
    // The outermost provider hosts the toast queue (useToast); a provider with no toast adds nothing to the DOM.
    cases: [
      { toastPlacement: "top-right", children: { $: "ZenProvider", toastPlacement: "bottom-right", children: content }, $label: "the outermost provider's toast placement; a nested one shares its queue" },
      { theme: "dark", paint: false, $label: "dark without paint: no colour-scheme style" },
      { theme: "dark", style: { minHeight: "100vh" }, $label: "colour-scheme before the caller's style" },
      { theme: "light", style: { colorScheme: "dark" }, $label: "the caller's colour-scheme wins" },
      { theme: "system", contrast: "system", $label: "system modes resolve to light and standard on the server" },
      { theme: "dark", componentTheme: "brand-s1", density: "comfortable", radius: "smooth", emphasis: "strong", breakpoint: "tablet", typography: "mobile", brand: "zen", contrast: "high" },
      { contrast: "high", $label: "a contrast scope declares the theme too" },
      { breakpoint: "mobile", children: stack, $label: "the breakpoint reaches responsive props" },
      { breakpoint: "desktop", children: stack },
      { children: stack, $label: "auto breakpoint: unresolved on the server" },
      { locale: "vi", children: banner },
      { locale: "en-GB", children: banner, $label: "an unknown locale falls back to English labels" },
      { labels: { dismiss: "Hide" }, children: banner },
      {
        $label: "nested: inherits the theme under a contrast scope, keeps the outer overrides under its locale",
        theme: "dark",
        labels: { dismiss: "Hide" },
        children: { $: "ZenProvider", locale: "vi", contrast: "high", children: banner },
      },
      {
        $label: "nested: no auto breakpoint, its own density, no portal",
        breakpoint: "mobile",
        children: { $: "ZenProvider", density: "comfortable", portal: false, children: stack },
      },
      { $label: "nested: its own theme", theme: "light", contrast: "high", children: { $: "ZenProvider", theme: "dark", children: content } },
      { portal: false, paint: false, syncDocument: false },
      { children: [content, { $: "Button", level: "primary", children: "Save" }] },
      // The provider's own attributes win over the caller's (lang follows locale, data-theme the theme).
      { as: "main", id: "app", class: "app-root", "data-testid": "root", "aria-label": "Workspace", lang: "fr", "data-theme": "ignored", "data-paint": "ignored" },
      { as: "section", locale: "vi", theme: "dark", class: "region" },
    ],
  },
} satisfies ParitySpec;
