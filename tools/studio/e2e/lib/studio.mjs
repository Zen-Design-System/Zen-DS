// Zen Studio E2E: Playwright helpers that drive the Studio like a person (real pointer and keys) and read its state
// from the DOM it already exposes: frames ([data-studio-frame]), Layers rows ([data-layer-id="<file>:<line>:<col>#n"],
// aria-selected), Inspector rows ([data-prop]) and the canvas status line.
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

export const VIEWPORT = { width: 1512, height: 982 };
const PREFS_KEY = "zen-studio:prefs";

export async function launchBrowser({ headed = false } = {}) {
  const { chromium } = require("playwright");
  // The gate row opens the Studio on a non-loopback name; map it to the harness server's loopback address.
  return chromium.launch({ headless: !headed, args: ["--host-resolver-rules=MAP studio-e2e.test 127.0.0.1"] });
}

/** Finds the first DOM element a JSX element (file:loc) rendered: its own data-zen-src, else through the React fiber. */
function installHelpers() {
  const fiberOf = (el) => {
    for (const key in el) if (key.startsWith("__reactFiber$")) return el[key];
    return null;
  };
  // A page made in the Studio marks elements by id (src/platform/studio/select/srcIds.ts): read back as file:line:col.
  const resolve = (raw) => (typeof window.__zenResolveSrc === "function" ? window.__zenResolveSrc(raw) : raw);
  const srcOfFiber = (fiber) => {
    for (let f = fiber; f; f = f.return) {
      const src = f.memoizedProps?.["data-zen-src"];
      if (typeof src === "string") return resolve(src);
    }
    return null;
  };
  window.__e2e = {
    elementOf(src) {
      const direct = document.querySelector(`[data-zen-src="${CSS.escape(src)}"]`)
        ?? [...document.querySelectorAll("[data-zen-src]")].find((el) => resolve(el.getAttribute("data-zen-src")) === src);
      if (direct) return direct;
      for (const el of document.querySelectorAll(".studio-frame *")) {
        const fiber = fiberOf(el);
        if (fiber && srcOfFiber(fiber) === src) return el;
      }
      return null;
    },
    rectOf(src) {
      const el = this.elementOf(src);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    },
    /** Keydown default-prevented check: dispatches on the focused element and says whether a handler prevented it. */
    keyPrevented(init) {
      const target = document.activeElement ?? document.body;
      return !target.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }));
    },
  };
}

/**
 * A fresh context (fresh sessionStorage, Admin role unless `role` says otherwise) on <url>/studio.html?page=<page>.
 * Returns { context, page, errors } — errors collects page errors and console errors for the smoke row.
 */
export async function openStudio(browser, { url, page: pageId, role = "admin", viewport = VIEWPORT, path = "/studio.html", chrome = "light" }) {
  const context = await studioContext(browser, { url, role, viewport, chrome });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => { if (message.type() === "error") errors.push(`console: ${message.text()}`); });
  await page.goto(`${url}${path}${path.includes("?") ? "&" : "?"}page=${pageId}`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-studio-frame="example:0"]', { timeout: 60_000 });
  return { context, page, errors };
}

/** Notes of Studio loads that had to be done twice (loadStudio), taken by run.mjs into the row's evidence. */
export const loadNotes = [];

/**
 * Loads the Studio in `page` (a reload, or `url`) and waits until its app has mounted (.studio-app). Chromium sometimes
 * cuts such a load short in a tab the rows have used for a while (E2E PT-19, PT-22, PT-23, PT-27, 2026-10-27): some
 * 250–350 ms in, every module request still in flight and the HMR socket end net::ERR_ABORTED (canceled), with no
 * navigation, no command from Playwright and the server answering. The page then stays empty, or Vite's client reloads
 * it and the tab loses its renderer; why Chromium cancels them is not known. Such a load is noted (`loadNotes`) and done
 * once more as a fresh navigation; a second one throws.
 */
export async function loadStudio(page, { url = null, timeout = 10_000 } = {}) {
  const target = url ?? page.url();
  for (let attempt = 1; ; attempt += 1) {
    let cancelled = 0;
    const onFailed = (request) => { if (request.failure()?.errorText === "net::ERR_ABORTED") cancelled += 1; };
    page.on("requestfailed", onFailed);
    let failure = null;
    try {
      if (attempt === 1 && !url) await page.reload({ waitUntil: "domcontentloaded" });
      else await page.goto(target, { waitUntil: "domcontentloaded", timeout: 20_000 });
      await page.locator(".studio-app").first().waitFor({ state: "attached", timeout });
      return;
    } catch (error) {
      failure = String(error?.message ?? error).split("\n")[0];
    } finally {
      page.off("requestfailed", onFailed);
    }
    const shown = await Promise.race([
      page.evaluate(() => `${document.readyState}, #root with ${document.getElementById("root")?.childElementCount ?? "no"} children`),
      sleep(3000).then(() => "the tab does not answer"),
    ]).catch((error) => String(error?.message ?? error).split("\n")[0]);
    const what = `the Studio did not load (${shown}; ${cancelled} requests cancelled; ${failure})`;
    if (attempt > 1) throw new Error(`${what}, twice`);
    loadNotes.push(`${what}: loaded once more`);
  }
}

/**
 * The browser context a Studio page opens in (openStudio's): its own renderer and storage, Admin role unless `role` says
 * otherwise, reduced motion, the helpers rows read the DOM with. The chrome opens Light as a picked mode (`chrome`), as
 * the rows were written for it, until a row picks another; `chrome: null` leaves the Studio's own default (Dark since
 * 2026-12-16, S-15).
 */
export async function studioContext(browser, { url, role = "admin", viewport = VIEWPORT, chrome = "light" }) {
  const context = await browser.newContext({ viewport, reducedMotion: "reduce", deviceScaleFactor: 1 });
  // A step that waits for something that never comes fails with its own message (which locator, which wait) before the
  // row's 20 s limit, instead of Playwright's 30 s default outliving it as a bare "timed out after 20 s".
  context.setDefaultTimeout(10_000);
  context.setDefaultNavigationTimeout(60_000);
  // ⌘C / ⌘V rows: the Studio copies layers through the system clipboard.
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: url }).catch(() => {});
  await context.addInitScript(({ key, role, chrome }) => {
    const pinned = (prefs) => (chrome && !prefs.chromeThemePicked ? { chromeTheme: chrome, chromeThemePicked: true } : {});
    try {
      const prefs = JSON.parse(localStorage.getItem(key) ?? "{}");
      localStorage.setItem(key, JSON.stringify({ ...prefs, ...pinned(prefs), role }));
    } catch {
      localStorage.setItem(key, JSON.stringify({ ...pinned({}), role }));
    }
  }, { key: PREFS_KEY, role, chrome });
  await context.addInitScript(installHelpers);
  return context;
}

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Polls `fn` (async ok) until it returns a truthy value; returns it, or throws `message` after `timeout` ms. */
export async function until(fn, { timeout = 6000, interval = 100, message = "condition" } = {}) {
  const end = Date.now() + timeout;
  let last;
  while (Date.now() < end) {
    try {
      last = await fn();
      if (last) return last;
    } catch (error) {
      last = error;
    }
    await sleep(interval);
  }
  throw new Error(`Timed out waiting for ${message}${last instanceof Error ? ` (${last.message})` : ""}`);
}

/** Studio (the folders and the pages people made, user 2026-10-09) through the Zen Studio menu's Switch to Studio (no
 *  Document | Studio Segmented since 2026-10-17). Nothing when the menu offers Switch to Document (already there). */
export async function openStudioSpace(page) {
  // Already there (the app root says which space it shows): no menu, so an open dialog is left as it is.
  if ((await page.locator(".studio-app").first().getAttribute("data-space")) === "studio") return;
  await page.getByRole("button", { name: "Zen Studio menu" }).first().click();
  const menu = page.getByRole("menu", { name: "Zen Studio" });
  await menu.waitFor({ state: "visible" });
  const studio = menu.getByRole("menuitem", { name: "Switch to Studio", exact: true });
  if (await studio.count()) { await studio.click(); await sleep(200); }
  else await page.keyboard.press("Escape");
}

export async function showLeftTab(page, tab) {
  // A doc page and the Studio home show the Pages panel alone, without tabs.
  if (tab === "pages" && !(await page.locator(`#studio-left-tab-${tab}`).count())) {
    await page.waitForSelector(`#studio-left-panel-${tab}`, { state: "visible" });
    return;
  }
  await page.click(`#studio-left-tab-${tab}`);
  await page.waitForSelector(`#studio-left-panel-${tab}`, { state: "visible" });
}

/** Selects frame example:<index> from Layers and zooms to it (⇧2), so its content is on screen at a readable zoom. */
export async function focusFrame(page, index) {
  await showLeftTab(page, "layers");
  const row = page.locator(`[data-layer-id="frame:example:${index}"]`);
  await row.scrollIntoViewIfNeeded();
  await row.click();
  await page.locator(".studio-viewport").focus();
  await page.keyboard.press("Shift+Digit2");
  await sleep(250);
}

export async function rectOf(page, file, loc) {
  return page.evaluate((src) => window.__e2e.rectOf(src), `${file}:${loc}`);
}

/** Whether the selection's outline covers `rect` (a box from getBoundingClientRect / boundingBox). */
export async function outlines(page, rect) {
  return page.evaluate((r) => {
    const box = document.querySelector('.studio-selection__outline[data-kind="selected"]')?.getBoundingClientRect();
    return Boolean(box && Math.abs(box.x - r.x) < 3 && Math.abs(box.y - r.y) < 3 && Math.abs(box.width - r.width) < 3 && Math.abs(box.height - r.height) < 3);
  }, { x: rect.x, y: rect.y, width: rect.width, height: rect.height });
}

/**
 * Selects the element whose box is `rect` by a click at (x, y): ⌘ / Ctrl held (Figma's deep select reaches the
 * element itself) unless the element is selected already (a plain click inside it keeps it; ⌘ would go into its parts).
 */
export async function selectAt(page, rect, x = rect.x + rect.width / 2, y = rect.y + rect.height / 2) {
  const deep = !(await outlines(page, rect));
  if (deep) await page.keyboard.down("ControlOrMeta");
  try {
    await page.mouse.click(x, y);
  } finally {
    if (deep) await page.keyboard.up("ControlOrMeta");
  }
  if (deep) await ownerOfLayer(page);
}

/**
 * ⌘-click goes on into an instance's text or nested instance (Figma's deep select, 2026-10-13); a row that ⌘-clicks to
 * select the element itself climbs back to it with ⇧Enter, as a person does in Figma.
 */
export async function ownerOfLayer(page) {
  const inPart = () => page.evaluate(async () => {
    try { return Boolean((await import("/src/platform/studio/store.ts")).studioStore.getState().selection?.part); } catch { return false; }
  });
  if (!(await inPart())) return false;
  // ⇧Enter climbs one layer at a time (a MetricCard's value › its Metric › the MetricCard).
  for (let step = 0; step < 6 && (await inPart()); step++) {
    await page.locator(".studio-viewport").focus();
    await page.keyboard.press("Shift+Enter");
    await sleep(150);
  }
  return true;
}

/**
 * Clicks the centre of what file:loc rendered (real pointer, through the canvas picker), so that element is selected:
 * ⌘ / Ctrl is held (Figma's deep select; a plain click picks the outermost layer in context, 2026-10-09), except on the
 * element already selected (⌘ there goes on into its parts; a plain click keeps it) and for a double-click (the drill
 * gesture). `deep: false` clicks plainly, `deep: true` always holds ⌘.
 */
export async function clickLoc(page, file, loc, { modifiers, clickCount, position = "center", deep } = {}) {
  const rect = await until(() => rectOf(page, file, loc), { message: `${file}:${loc} on the canvas` });
  // "center", or { dx, dy } from the top-left corner (a container's padding, where no child covers it).
  const x = position === "center" ? rect.x + rect.width / 2 : rect.x + (position.dx ?? 2);
  const y = position === "center" ? rect.y + rect.height / 2 : rect.y + (position.dy ?? 2);
  const selected = await outlines(page, rect);
  const deepSelect = deep ?? (!selected && !(clickCount > 1));
  const keys = [...(modifiers ?? []), ...(deepSelect ? ["ControlOrMeta"] : [])];
  // page.mouse.click has no `modifiers`: hold the keys around the click.
  for (const key of keys) await page.keyboard.down(key);
  try {
    await page.mouse.click(x, y, { clickCount });
  } finally {
    for (const key of [...keys].reverse()) await page.keyboard.up(key);
  }
  // The element itself is wanted (not its text inside): ⇧Enter from a layer the ⌘-click went on to.
  if (deepSelect && !(modifiers ?? []).includes("Shift")) await ownerOfLayer(page);
  return rect;
}

/** The locs ("<file>:<line>:<col>") of the selected layers, from the Layers tree (the primary first); empty when nothing is selected. */
export async function selectedSrc(page) {
  return page.evaluate(() => {
    const rows = [...document.querySelectorAll('.studio-layers__tree [role="treeitem"][aria-selected="true"]')];
    return rows.map((row) => (row.getAttribute("data-layer-id") ?? "").replace(/#\d+$/, ""));
  });
}

export const inspector = (page) => page.locator("#studio-right");
/**
 * Opens an Assets library (Components · Icons · Photos) from wherever the tab was left: Figma's drill-in (2026-10-09) —
 * back to the libraries first, then the library's row; resolves once its search ("Search components") shows.
 */
export async function openAssetLibrary(page, kind) {
  await showLeftTab(page, "assets");
  const panel = page.locator("#studio-left-panel-assets");
  const back = panel.getByRole("button", { name: "All libraries" });
  if (await back.count()) await back.click();
  await panel.getByRole("button", { name: kind, exact: true }).click();
  await panel.getByLabel(`Search ${kind.toLowerCase()}`).waitFor({ state: "visible", timeout: 5000 });
}

export const inspectorRow = (page, prop) => page.locator(`#studio-right [data-prop="${prop}"]`).first();

/** Opens the folded Properties group (Behavior, Advanced: UX review 2026-10-27 §2.8) that holds `prop`, if one is folded. */
export async function openPropertyGroup(page, prop) {
  const folded = page.locator(`#studio-right [data-property-group][data-open="false"][data-props~="${prop}"]`);
  if (await folded.count()) await folded.first().getByRole("button").first().click();
}

/**
 * Opens the Inspector's Code tab and waits for its Properties: what only code reads (HTML element, Type, Link, aria…),
 * never on the Design tab (§3a). The tab persists across rows: a row that opens it shows the Design tab again after.
 */
export async function openCodeProperties(page) {
  await page.locator("#studio-right").getByRole("tab", { name: "Code", exact: true }).click();
  await page.locator('#studio-right [data-e2e="code-properties"]').first().waitFor({ state: "visible", timeout: 5000 });
}

/** Shows the Inspector's Design tab (after openCodeProperties). */
export async function showDesignTab(page) {
  await page.locator("#studio-right").getByRole("tab", { name: "Design", exact: true }).click();
}

/** The canvas status hint text (CanvasStatus), where the Studio reports refusals and results. */
export async function statusText(page) {
  return page.evaluate(() => [...document.querySelectorAll('[role="status"]')].map((el) => el.textContent?.trim()).filter(Boolean).join(" | "));
}

/** Is the box fully inside the viewport? */
export const inViewport = (box, viewport = VIEWPORT) => Boolean(box) && box.x >= 0 && box.y >= 0 && box.x + box.width <= viewport.width + 0.5 && box.y + box.height <= viewport.height + 0.5;
