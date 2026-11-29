#!/usr/bin/env node
/*
 * The GitHub Pages trial site (user, 2026-11-29; .github/workflows/pages.yml runs it after every merge to main): the docs
 * at <base> and Zen Studio at <base>studio/, in dist-pages/. Both are the platform app (index.html → src/main.tsx) built
 * twice: the docs open the classic UI (VITE_ZEN_UI=classic), the Studio its default one. Neither shares
 * (VITE_STUDIO_SHARING=off) until the developer has put tools/studio/pocketbase's collections on the live instance, and
 * neither shows the seat door (no VITE_STUDIO_HOSTED). Both route by ?page=, so a deep link is <base>?page=button;
 * 404.html sends any path Pages has no file for to the app it sits under, keeping the query and the hash.
 *
 *   node tools/pages/build.mjs [--base=/Zen-DS/]      (npm run pages:build)
 *   npm run pages:preview                             → http://127.0.0.1:4173/Zen-DS/ and …/Zen-DS/studio/
 */
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));
const given = process.argv.find((arg) => arg.startsWith("--base="))?.slice("--base=".length) ?? "/Zen-DS/";
const base = `/${given.replace(/^\/+|\/+$/g, "")}/`.replace(/^\/\/$/, "/");
const out = path.join(root, "dist-pages");
const vite = path.join(root, "node_modules", ".bin", "vite");
// A shell that builds the hosted Studio (VITE_STUDIO_HOSTED=1) must not turn the seat door on here.
const { VITE_STUDIO_HOSTED: _hosted, ...env } = process.env;

function build(label, outDir, appBase, vars) {
  console.log(`\n▶ ${label}: ${appBase} → ${path.relative(root, outDir)}/`);
  const run = spawnSync(vite, ["build", "--base", appBase, "--outDir", outDir, "--emptyOutDir"], { cwd: root, stdio: "inherit", env: { ...env, VITE_STUDIO_SHARING: "off", ...vars } });
  if (run.status !== 0) process.exit(run.status ?? 1);
}

// The docs first: emptying dist-pages/ also clears the Studio of a previous run.
build("Docs", out, base, { VITE_ZEN_UI: "classic" });
build("Zen Studio", path.join(out, "studio"), `${base}studio/`, { VITE_ZEN_UI: "studio" });

// GitHub Pages answers a missing path with the site's 404.html. A path under the Studio (and studio.html, the Studio
// dev server's address) opens the Studio, any other the docs; at an app's own address it stops, so it never loops.
writeFileSync(path.join(out, "404.html"), `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="icon" href="data:," />
    <title>Zen Design System</title>
    <script>
      (function () {
        var base = ${JSON.stringify(base)};
        var app = location.pathname.indexOf(base + "studio") === 0 ? base + "studio/" : base;
        if (location.pathname !== app) location.replace(app + location.search + location.hash);
      })();
    </script>
  </head>
  <body>
    <p>Page not found. <a href="${base}">Open Zen Design System</a></p>
  </body>
</html>
`);
console.log(`\n✓ dist-pages/: docs at ${base}, Zen Studio at ${base}studio/, 404.html`);
