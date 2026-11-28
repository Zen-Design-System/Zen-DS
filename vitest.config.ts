import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";

// Browser tests: Vitest browser mode in headless Chromium (Playwright), so layout, focus, the CSS custom-property
// cascade and axe colour contrast are real.
//   npm test                                   every suite
//   npm test -- tests/smoke                    one folder
//   ZEN_UPDATE_AXE=1 npm test -- tests/smoke   rewrite tests/smoke/axe-baseline.json from the current results
export default defineConfig({
  plugins: [react()],
  // The docs' templates import the package by name (src/templates/*); suites that render the docs pages
  // (code-languages) reach them. Same alias as vite.config.ts, or Vite's dependency scan fails and reloads mid-run.
  // The Vue port (tests/vue-behaviour) reaches the web core by its package name, as platforms/vue's own builds do.
  resolve: { alias: { "@zen-ds/react/ai-ui": fileURLToPath(new URL("./src/ai-ui/index.ts", import.meta.url)), "@zen-ds/react": fileURLToPath(new URL("./src/index.ts", import.meta.url)), "@zen-ds/core": fileURLToPath(new URL("./src/core/index.ts", import.meta.url)) } },
  define: {
    __ZEN_UPDATE_AXE__: JSON.stringify(process.env.ZEN_UPDATE_AXE === "1"),
    // Vue's bundler build asks for its feature flags; unset, it warns on the first app.
    __VUE_OPTIONS_API__: "true",
    __VUE_PROD_DEVTOOLS__: "false",
    __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: "false",
  },
  // Pre-bundle what the suites import late (Studio's PocketBase client, react-dom/client): found mid-run, Vite re-optimizes
  // and reloads the page, and the test file loading at that moment fails to import (CI on #53, 2026-10-14).
  optimizeDeps: { include: ["pocketbase", "react-dom/client", "@babel/parser", "vue"] },
  test: {
    include: ["tests/**/*.test.{ts,tsx}"],
    setupFiles: ["tests/setup.ts"],
    browser: {
      enabled: true,
      headless: true,
      // Reduced motion: overlays leave at once (usePresence) and move no distance; tests/setup.ts also freezes every fade,
      // which reduced motion keeps, so axe never samples a colour mid-transition.
      provider: playwright({ contextOptions: { reducedMotion: "reduce" } }),
      instances: [{ browser: "chromium", viewport: { width: 1280, height: 900 } }],
      screenshotFailures: false,
      commands: {
        // Code view P3: vue-tsc on the Vue code the playgrounds show (tests/interaction/code-languages.test.tsx), in Node.
        async vueTypeCheck(_context, files: Record<string, string>, demo: string) {
          const { typeCheckVue } = await import(new URL("./tools/code-languages/vue-project.mjs", import.meta.url).href);
          const { ok, output } = typeCheckVue(files, { demo, excerpts: true });
          return { ok, output };
        },
      },
    },
  },
});
