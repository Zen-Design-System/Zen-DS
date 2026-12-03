// Builder rows (Studio builder GĐ2 M1, spec docs/research/studio-builder-pages-spec-2026-10-06.md): a page made in the
// Studio and kept in the browser (IndexedDB), edited with the same tools as example code. Each row makes its own page.
import fs from "node:fs";
import path from "node:path";
import { pagesDirOf } from "../lib/server.mjs";
import { inspectorRow, loadStudio, openAssetLibrary, openStudioSpace, ownerOfLayer, selectAt, selectedSrc, showLeftTab, sleep, statusText, until } from "../lib/studio.mjs";
import { pickOption, scaleStep } from "./inspector.mjs";
import { codeWordsIn } from "../../../../src/platform/studio/words.ts";
import { newPageText } from "../../dialect.mjs";
import { withStarter } from "../../dnd-engine.mjs";

/** The page's text as the browser keeps it (IndexedDB "zen-studio-builder"). */
export const pageText = (page, id) => page.evaluate((key) => new Promise((resolve) => {
  const request = indexedDB.open("zen-studio-builder");
  request.onsuccess = () => {
    const get = request.result.transaction("pages").objectStore("pages").get(key);
    get.onsuccess = () => resolve(get.result?.text ?? null);
    get.onerror = () => resolve(null);
  };
  request.onerror = () => resolve(null);
}), id);

/** A page as the Studio wrote it before the master layout (2026-10-15): the Screen's own Sidebar and Page header, and a
 *  template's AppShell with its own Sidebar and a Page header in its content. */
const legacyFramePage = (title) => `// @zen-page ${JSON.stringify({ format: 1, title })}
import { Board, Screen, proto } from "@zen-ds/react/builder";
import { AppShell, PageHeader, Sidebar, SidebarMenuItem, Stack, Text } from "@zen-ds/react";

export const mock = {};

export default function Page() {
  return (
    <Board>
      <Screen id="screen-1" title=${JSON.stringify(title)} device="desktop"
        sidebar={<Sidebar aria-label="Main" selectedId="home">
          <SidebarMenuItem id="home" label="Home" icon="icon-home-03-line" />
        </Sidebar>}
        header={<PageHeader title=${JSON.stringify(title)} />}>
        <AppShell
          sidebar={<Sidebar aria-label="Main" selectedId="dashboard">
            <SidebarMenuItem id="dashboard" label="Dashboard" icon="icon-home-03-line" />
          </Sidebar>}
        >
          <Stack gap="lg" padding="xl">
            <PageHeader title="Dashboard" />
            <Text tone="base">Revenue this month</Text>
          </Stack>
        </AppShell>
      </Screen>
    </Board>
  );
}
`;

let made = 0;
/** New page from the Pages tab; returns its id (from the address). */
export async function newPage(ctx, { title, device = "phone" } = {}) {
  const { page } = await ctx.studio();
  made += 1;
  const name = title ?? `Builder ${made} ${Date.now().toString(36)}`;
  const from = page.url();
  await showLeftTab(page, "pages");
  await openStudioSpace(page);
    await page.locator("#studio-left").getByRole("button", { name: "New page", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "New page" });
  await dialog.waitFor({ state: "visible", timeout: 5000 });
  // A page with its AppShell (2026-10-18: Empty page is the default, the AppShell a choice) on a desktop Screen…
  await dialog.getByText("Page with App shell", { exact: true }).click();
  await dialog.getByRole("button", { name: "Create page" }).click();
  await until(async () => page.url() !== from && /page=local%3A/.test(page.url()) && (await page.locator('[data-studio-frame^="screen:"]').count()) > 0, { message: "the new page on the canvas" });
  const id = decodeURIComponent(new URL(page.url()).searchParams.get("page")).replace(/^local:/, "");
  // …named with nothing selected (the Page section's Name, on the Design tab: a row before may have left Prototype open)…
  const design = page.locator("#studio-right").getByRole("tab", { name: "Design" });
  if (await design.count()) await design.click();
  const field = page.locator("#studio-right").getByLabel("Page name");
  await field.waitFor({ state: "visible", timeout: 5000 });
  await field.fill(name);
  await field.press("Enter");
  // The committed title: the page's row in the Pages list (the Inspector's h2 is the "Page" section since 2026-10-27, UX
  // review §2.10; its Name field shows the draft while typing).
  await until(async () => (await page.locator("#studio-left .studio-pages__name").allInnerTexts()).some((text) => text.trim() === name), { message: `the page named "${name}"` });
  // …and on its device from the Screen's frame panel (Screen › Device).
  if (device !== "desktop") {
    await showLeftTab(page, "layers");
    await page.locator('[data-layer-id^="frame:screen:"]').first().click();
    await page.locator("#studio-right").getByRole("button", { name: new RegExp(`^${device === "phone" ? "Phone" : "Tablet"},`) }).click();
    await until(async () => new RegExp(`<Screen [^>]*device="${device}"`).test((await pageText(page, id)) ?? ""), { message: `the Screen on ${device}` });
    await page.locator(".studio-viewport").focus();
    await page.keyboard.press("Escape");
  }
  return { page, id, name };
}

/** New page › Empty page (one Screen with nothing in it, B-38); returns its id. */
export async function emptyPage(ctx) {
  const { page } = await ctx.studio();
  const from = page.url();
  await showLeftTab(page, "pages");
  await openStudioSpace(page);
  await page.locator("#studio-left").getByRole("button", { name: "New page", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "New page" });
  await dialog.waitFor({ state: "visible", timeout: 5000 });
  await dialog.getByText("Empty page", { exact: true }).click();
  await dialog.getByRole("button", { name: "Create page" }).click();
  await until(async () => page.url() !== from && /page=local%3A/.test(page.url()) && (await page.locator('[data-studio-frame^="screen:"]').count()) > 0, { message: "the empty page on the canvas" });
  const id = decodeURIComponent(new URL(page.url()).searchParams.get("page")).replace(/^local:/, "");
  await sleep(500);
  return { page, id };
}

/** Assets › Components › `label` (a click: the insert lands at the selection); resolves once the page's text holds `tag`
 *  one more time. */
export async function insertFromAssets(page, id, label, tag) {
  const before = tagCountIn((await pageText(page, id)) ?? "", tag);
  await openAssetLibrary(page, "Components");
  const assets = page.locator("#studio-left-panel-assets");
  await assets.getByLabel("Search components").fill(label);
  await until(async () => (await assets.locator('.studio-assets__section[aria-label="Results"] [data-asset]').count()) > 0, { message: `results for "${label}"` });
  await assets.locator('.studio-assets__section[aria-label="Results"] [data-asset]').filter({ hasText: new RegExp(`^${label}`) }).first().click();
  await until(async () => tagCountIn((await pageText(page, id)) ?? "", tag) === before + 1, { message: `<${tag}> in the page` });
  await sleep(600);
  return (await pageText(page, id)) ?? "";
}
const tagCountIn = (text, tag) => (text.match(new RegExp(`<${tag}\\b`, "g")) ?? []).length;

/** The floating layers of the page's first Screen as drawn: the Box of each (name: the component in it) with its box in
 *  the Screen's own px, in document order; the Screen's width last. */
export const floatingLayers = (page) => page.evaluate(() => {
  const screen = document.querySelector('[data-studio-frame^="screen:"] .studio-builder-screen');
  const sr = screen.getBoundingClientRect();
  const zoom = sr.width / screen.offsetWidth || 1;
  const layers = [...screen.querySelectorAll(':scope > .zen-box[data-position="absolute"]')].map((box) => {
    const r = box.getBoundingClientRect();
    return { name: box.querySelector("[data-zen-name]")?.getAttribute("data-zen-name") ?? "?", x: Math.round((r.left - sr.left) / zoom), y: Math.round((r.top - sr.top) / zoom), width: Math.round(r.width / zoom), height: Math.round(r.height / zoom) };
  });
  return { layers, width: screen.offsetWidth, flowing: screen.querySelectorAll(":scope > :not([data-position='absolute']):not([data-studio-placeholder]):not([class^='studio-device'])").length };
});

/** "line:col" of the n-th (0-based) `<Tag` in the page's text, as data-zen-src names it. */
export function locOfTag(text, tag, index = 0) {
  const lines = text.split("\n");
  let seen = 0;
  for (let line = 0; line < lines.length; line += 1) {
    const col = lines[line].indexOf(`<${tag}`);
    if (col < 0) continue;
    if (seen === index) return `${line + 1}:${col}`;
    seen += 1;
  }
  return null;
}

/** Zooms the canvas to the page's first Screen (its Layers row, then ⇧2), as focusFrame does for an example. */
export async function focusScreen(page) {
  await showLeftTab(page, "layers");
  // The page's first Screen: screen-1 by its id (Layers lists the front-most frame on top, as Figma: F1 2026-10-18),
  // else the lowest frame row.
  const first = page.locator('[data-layer-id="frame:screen:screen-1"]');
  const row = (await first.count()) ? first.first() : page.locator('[data-layer-id^="frame:screen:"]').last();
  await row.waitFor({ state: "attached", timeout: 5000 }).catch(async () => { throw new Error(`no Screen row in Layers (rows: ${(await page.locator("[data-layer-id]").evaluateAll((els) => els.slice(0, 4).map((el) => el.getAttribute("data-layer-id")))).join(", ")})`); });
  await row.scrollIntoViewIfNeeded();
  await row.click();
  await page.locator(".studio-viewport").focus();
  await page.keyboard.press("Shift+Digit2");
  await sleep(300);
}

/** Selects the n-th element of the page named `name` (a click at its centre, through the canvas picker; ⌘ held: Figma's
 *  deep select, so the element itself is selected, not the outermost layer there). */
export async function clickNamed(page, id, name, index = 0) {
  const target = page.locator(`[data-zen-src^="local:${id}.zen.tsx:"][data-zen-name="${name}"]`).nth(index);
  await target.waitFor({ state: "attached", timeout: 5000 }).catch(async () => { throw new Error(`no <${name}> of ${id} on the canvas (url ${page.url()})`); });
  const box = await target.boundingBox();
  if (!box) throw new Error(`<${name}> has no box on the canvas`);
  await selectAt(page, box);
  await sleep(500);
}

/** The index of the last drawn `name` of page `id` on the canvas: the one just inserted into the page's Stack, after the
 *  AppShell placeholder's own (a Button in its header). */
export async function lastIndex(page, id, name) {
  return Math.max(0, (await page.locator(`[data-zen-src^="local:${id}.zen.tsx:"][data-zen-name="${name}"]`).count()) - 1);
}

/** The Inspector's heading: the selected layer's name. */
export const selectedName = async (page) => (await page.locator("#studio-right h2").first().innerText({ timeout: 1000 }).catch(() => "")).trim();

/** Selects the screen's Stack (its heading, then Escape to the parent). The Design tab names the selection (the tab
 *  persists across rows, and the Prototype tab has no h2 for selectedName to read). */
export async function selectStack(page, id) {
  await page.locator("#studio-right").getByRole("tab", { name: "Design" }).click();
  await focusScreen(page);
  // The Screen's content Stack. Empty (a new page, walk W-56): the canvas's hint gives it a box to click. Holding layers:
  // its first one, then Escape up to the Stack.
  const content = page.locator(`:is(.studio-builder-screen__content, .studio-builder-screen__shell-body, .zen-app-shell__body) > [data-zen-src^="local:${id}.zen.tsx:"][data-zen-name="Stack"]`).first();
  const first = content.locator(":scope > [data-zen-src]").first();
  if (!(await content.count())) {
    await clickNamed(page, id, "Text");
    await page.keyboard.press("Escape");
  } else if (!(await first.count())) {
    await selectAt(page, await content.boundingBox());
    await sleep(500);
  } else {
    await selectAt(page, await first.boundingBox());
    await sleep(500);
    await page.keyboard.press("Escape");
  }
  await until(async () => (await selectedName(page)) === "Frame", { message: "the Stack selected (its panel heads it Frame, as Figma)" }).catch(async (error) => { throw new Error(`${error.message} (selected: ${await selectedName(page)}; status: ${await statusText(page)})`); });
}

async function insertAsset(page, label) {
  await openAssetLibrary(page, "Components");
  await page.locator("#studio-left-panel-assets").getByLabel("Search components").fill(label);
  await page.locator("#studio-left-panel-assets [data-asset]", { hasText: new RegExp(`^${label}`) }).first().click();
}


/* ── M2: the dev server's pages folder, page actions, Trash, history, Export / Import ── */

/** The page's file in this server's pages folder (null when absent). */
const folderText = (ctx, id) => {
  try {
    return fs.readFileSync(path.join(ctx.root, pagesDirOf(ctx.server.port), `${id}.zen.tsx`), "utf8");
  } catch {
    return null;
  }
};

/** The page's row under My pages. */
const mineRow = (page, name) => page.locator('[data-section="mine"] .studio-pages__item').filter({ has: page.getByRole("button", { name, exact: true }) });

/** Chooses one of a page's actions (its row's menu). */
async function pageAction(page, name, action) {
  await showLeftTab(page, "pages");
  await openStudioSpace(page);
  const row = mineRow(page, name);
  await row.hover();
  await row.getByRole("button", { name: `${name} actions` }).click();
  await page.getByRole("menuitem", { name: action }).click();
}

/** Chooses one of the Studio options (the folders' ⋯). */
export async function mineOption(page, action) {
  await showLeftTab(page, "pages");
  await openStudioSpace(page);
    await page.getByRole("button", { name: "Studio options" }).click();
  await page.getByRole("menuitem", { name: action }).click();
}

const listed = async (page, name) => { await openStudioSpace(page); return (await mineRow(page, name).count()) > 0; };

/* ── M3: Prototype tab, Play ── */

/** Opens the Inspector's Prototype tab. */
async function prototypeTab(page) {
  await page.locator("#studio-right").getByRole("tab", { name: "Prototype" }).click();
  await page.locator('[data-e2e="prototype-panel"]').waitFor({ state: "visible", timeout: 5000 });
}

/** A new page with a Button (from Assets) and a second Screen; returns the page and the Button's text check. */
async function flowPage(ctx) {
  const made = await newPage(ctx);
  const { page, id } = made;
  await selectStack(page, id);
  await insertAsset(page, "Button");
  await until(async () => /<Button /.test((await pageText(page, id)) ?? ""), { message: "a Button" });
  await prototypeTab(page);
  await page.getByRole("button", { name: "Add Screen" }).click();
  await page.getByRole("menuitem", { name: "New Screen" }).click(); // Add Screen asks: a new Screen or a template (W-49)
  await until(async () => /<Screen id="screen-2"/.test((await pageText(page, id)) ?? ""), { message: "screen-2 in the page" });
  await until(async () => (await page.locator('[data-studio-frame="screen:screen-2"]').count()) > 0, { message: "screen-2 on the canvas" });
  return made;
}

/** Sets the selected element's onClick action in the Prototype tab. */
async function setAction(page, action, target) {
  await pickOption(page, "proto:onClick", action);
  if (target) await pickOption(page, "proto:onClick:target", target);
}

const playing = (page) => page.locator(".studio-player");
const playScreen = (page) => playing(page).locator(".studio-player__device").getAttribute("data-screen-id");


/** A header page (user, 2026-10-16: header slots as Figma's): a root AppShell whose top bar holds one Search and whose
 *  actions are a fragment of three layers, and a phone Screen with a desktop-only and a phone-only Text. */
const headerSlotsPage = (title) => `// @zen-page ${JSON.stringify({ format: 1, title })}
import { Board, Screen } from "@zen-ds/react/builder";
import { AppShell, AppShellAccount, AppShellAction, AppShellHeader, Badge, Search, Stack, Text } from "@zen-ds/react";

export const mock = {};

export default function Page() {
  return (
    <Board>
      <Screen id="screen-1" title=${JSON.stringify(title)} device="desktop">
        <AppShell
          header={<AppShellHeader
            leading={<Search aria-label="Search" placeholder="Search expenses" />}
            actions={<><Badge theme="neutral">Pro</Badge><AppShellAction icon="icon-bell-01-line" aria-label="Notifications" count={4} /><AppShellAccount name="Khoa Dang" /></>}
          />}
        >
          <Stack gap="md" padding="xl">
            <Text>Always</Text>
            <Text hidden="mobile">Desktop only</Text>
            <Text hidden="desktop">Phone only</Text>
          </Stack>
        </AppShell>
      </Screen>
      <Screen id="screen-2" title="Phone" device="phone">
        <Stack gap="md" padding="lg">
          <Text>Always</Text>
          <Text hidden="mobile">Desktop only</Text>
          <Text hidden="desktop">Phone only</Text>
        </Stack>
      </Screen>
    </Board>
  );
}
`;

/** A new page whose text is `text(name)`, written to the pages folder and synced into the browser (as B-36 does). */
export async function seededPage(ctx, text, has) {
  const { page, id, name } = await newPage(ctx, { device: "desktop" });
  await until(async () => (folderText(ctx, id) ?? "").includes(JSON.stringify(name)), { message: "the named page in the folder" });
  await sleep(500);
  fs.writeFileSync(path.join(ctx.root, pagesDirOf(ctx.server.port), `${id}.zen.tsx`), text(name));
  await mineOption(page, /^Sync with the folder/);
  await until(async () => has.test((await pageText(page, id)) ?? ""), { message: "the seeded page in the browser" });
  await loadStudio(page);
  await page.locator('[data-studio-frame^="screen:"]').first().waitFor({ state: "attached", timeout: 10000 });
  return { page, id, name, text: async () => (await pageText(page, id)) ?? "" };
}


/** A drawn frame (FW-312): a Box without auto layout holding a Button and a Text in flow, beside a Stack. */
const freeFlowPage = (title) => `// @zen-page ${JSON.stringify({ format: 1, title })}
import { Board, Screen } from "@zen-ds/react/builder";
import { Box, Button, Stack, Text } from "@zen-ds/react";

export default function Page() {
  return (
    <Board>
      <Screen id="screen-1" title="Frame 1" device="desktop">
        <Box surface="surface" width="fill" height={160}>
          <Button level="primary">Save changes</Button>
          <Text>Draft saved</Text>
        </Box>
        <Stack gap="md">
          <Text>First</Text>
          <Text>Second</Text>
        </Stack>
      </Screen>
    </Board>
  );
}
`;

/** A desktop Screen with one Button (FW-313). */
const labelsPage = (title) => `// @zen-page ${JSON.stringify({ format: 1, title })}
import { Board, Screen } from "@zen-ds/react/builder";
import { Button, Stack } from "@zen-ds/react";

export default function Page() {
  return (
    <Board>
      <Screen id="screen-1" title="Labels" device="desktop">
        <Stack gap="md" padding="margin-compact">
          <Button level="primary">Save changes</Button>
        </Stack>
      </Screen>
    </Board>
  );
}
`;

/** SVGs for FW-317: a 24px icon drawn at 48 (a filled circle and a stroked tick), and a leaf with a viewBox only. */
const SVG_BADGE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="48" height="48"><title>Badge</title><circle cx="12" cy="12" r="10" fill="#1F6FEB"/><path d="M7 12l3 3 7-7" fill="none" stroke="#111111" stroke-width="2"/></svg>';
const SVG_LEAF = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 10C0 4 4 0 10 0C10 6 6 10 0 10z" fill="#3A9C4C"/></svg>';

/** A drawn frame on a page that imports the builder only (FW-314). */
const drawnFramePage = (title) => `// @zen-page ${JSON.stringify({ format: 1, title })}
import { Board, Screen } from "@zen-ds/react/builder";

export default function Page() {
  return (
    <Board>
      <Screen id="screen-1" title="Frame 1" device="desktop" frame x={0} y={0} width={1512} height={982}>
      </Screen>
    </Board>
  );
}
`;

/** A page whose desktop and phone Screens share a master layout and have no phone parts yet (user, 2026-10-16: the
 *  phone header drawn from the desktop's, component-usage-rules §17). */
const phoneHeaderPage = (title) => {
  const shell = (indent) => [
    `${indent}<AppShell`,
    `${indent}  sidebar={<Sidebar aria-label="Main" selectedId="invoices">`,
    `${indent}    <SidebarMenuItem id="home" label="Home" icon="icon-home-03-line" />`,
    `${indent}    <SidebarMenuItem id="projects" label="Projects" icon="icon-folder-line" />`,
    `${indent}    <SidebarMenuItem id="invoices" label="Invoices" icon="icon-receipt-line" />`,
    `${indent}  </Sidebar>}`,
    `${indent}  header={<AppShellHeader`,
    `${indent}    actions={<><AppShellAction icon="icon-bell-01-line" aria-label="Notifications" count={2} /><AppShellAccount name="Khoa Dang" /></>}`,
    `${indent}    main={<PageHeader title="Invoices" actions={<Button level="primary">New invoice</Button>} />}`,
    `${indent}  />}`,
    `${indent}>`,
    `${indent}  <Stack gap="md" padding="xl">`,
    `${indent}    <Text>INV-1024</Text>`,
    `${indent}  </Stack>`,
    `${indent}</AppShell>`,
  ].join("\n");
  return `// @zen-page ${JSON.stringify({ format: 1, title })}
import { Board, Screen } from "@zen-ds/react/builder";
import { AppShell, AppShellAccount, AppShellAction, AppShellHeader, Button, PageHeader, Sidebar, SidebarMenuItem, Stack, Text } from "@zen-ds/react";

export const mock = {};

export default function Page() {
  return (
    <Board>
      <Screen id="screen-1" title=${JSON.stringify(title)} device="desktop">
${shell("        ")}
      </Screen>
      <Screen id="screen-2" title="Phone" device="phone">
${shell("        ")}
      </Screen>
    </Board>
  );
}
`;
};
/** One Screen's code in the page text. */
const screenCode = (text, id) => { const at = text.indexOf(`<Screen id="${id}"`); return at < 0 ? "" : text.slice(at, text.indexOf("</Screen>", at)); };
/** A Screen's opening tag: up to its first `>` outside braces (its slot props hold JSX). */
const screenTag = (text, id) => {
  const at = text.indexOf(`<Screen id="${id}"`);
  if (at < 0) return "";
  let depth = 0;
  for (let k = at; k < text.length; k++) {
    if (text[k] === "{") depth += 1;
    else if (text[k] === "}") depth -= 1;
    else if (text[k] === ">" && depth === 0) return text.slice(at, k + 1);
  }
  return text.slice(at);
};

/** A page with the project's own Status set and an editable Table whose status column draws Badges (user, 2026-10-24:
 *  a Table cell's Content slot holds one instance of the project's component per value). */
const statusSetPage = (title) => `// @zen-page ${JSON.stringify({ format: 1, title })}
import { Board, Component, ComponentSet, Screen } from "@zen-ds/react/builder";
import { Badge, Stack, Table } from "@zen-ds/react";

export default function Page() {
  return (
    <Board>
      <Screen id="screen-1" title="${title}" device="desktop">
        <Stack gap="xl" padding="xl">
          <ComponentSet id="status" name="Status">
            <Component id="status-todo" variant={{ Status: "To do" }}><Badge theme="neutral" background="subtle">To do</Badge></Component>
            <Component id="status-doing" variant={{ Status: "Doing" }}><Badge theme="blue" background="subtle">Doing</Badge></Component>
            <Component id="status-done" variant={{ Status: "Done" }}><Badge theme="green" background="subtle">Done</Badge></Component>
          </ComponentSet>
          <Table aria-label="Tasks" editable columns={[{ id: "title", header: "Task" }, { id: "status", header: "Status", content: "badge", width: "160px" }]} rows={[{ id: "t1", title: "Agenda", status: "Doing" }, { id: "t2", title: "Minutes", status: "Done" }]} />
        </Stack>
      </Screen>
    </Board>
  );
}
`;

/** Table → Data-Row → Cell, as Figma: selects the cell `t1::status` (row id :: column id) of the page's Table. */
async function selectTableCell(page, key) {
  const cell = page.locator(`[data-studio-frame="screen:screen-1"] td.zen-table__cell[data-cell="${key}"]`);
  await cell.waitFor({ state: "attached", timeout: 5000 });
  const box = await cell.boundingBox();
  const at = { x: box.x + 24, y: box.y + box.height / 2 };
  await page.mouse.click(at.x, at.y);
  for (const name of ["Data-Row", "Cell"]) {
    if ((await selectedName(page)).startsWith("Cell")) break;
    await page.mouse.dblclick(at.x, at.y);
    await until(async () => (await selectedName(page)).startsWith(name) || (await selectedName(page)).startsWith("Cell"), { message: `${name} selected (selected: ${await selectedName(page)})` });
  }
  await until(async () => (await selectedName(page)).startsWith("Cell"), { message: `the Cell ${key} selected` });
}

/** Drags Assets › Components › `label` onto the board's empty space right of the first frame; the drag's label just
 *  before the drop (B-55…B-57). */
async function dragAssetToBoard(page, label) {
  const frame = await page.locator('[data-studio-frame^="screen:"]').first().boundingBox();
  // Empty canvas beside the Screen, inside the canvas area (B4, 2026-11-01: the Inspector pane is beside the canvas, so
  // 80px right of a Screen fitted to the view can be the pane); else below the Screen, above the tools.
  const canvas = await page.locator(".studio-canvas-area").boundingBox();
  const to = frame.x + frame.width + 80 < canvas.x + canvas.width - 24
    ? { x: frame.x + frame.width + 80, y: frame.y + 40 }
    : { x: frame.x + 40, y: Math.min(frame.y + frame.height + 80, canvas.y + canvas.height - 120) };
  return dragAssetTo(page, label, to);
}

/** Drags the Components tile `label` from Assets to the client point `to`; returns what the drag's label said there. */
async function dragAssetTo(page, label, to) {
  await openAssetLibrary(page, "Components");
  const assets = page.locator("#studio-left-panel-assets");
  await assets.getByLabel("Search components").fill(label);
  const tile = assets.locator('.studio-assets__section[aria-label="Results"] [data-asset]').filter({ hasText: new RegExp(`^${label}`) }).first();
  await tile.waitFor({ state: "visible", timeout: 5000 });
  const from = await tile.boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  for (let step = 1; step <= 12; step += 1) {
    await page.mouse.move(from.x + from.width / 2 + ((to.x - from.x - from.width / 2) * step) / 12, from.y + from.height / 2 + ((to.y - from.y - from.height / 2) * step) / 12);
    await sleep(14);
  }
  await sleep(150);
  const shown = (await page.locator(".studio-drag__label").first().innerText().catch(() => "")).trim();
  await page.mouse.up();
  return shown;
}

/** The Screens of a page's text: id, title, width, height and what each holds (its code, one line). */
const screensOf = (text) => [...text.matchAll(/<Screen\b([^>]*?)(\/>|>([\s\S]*?)<\/Screen>)/g)].map(([, attrs, , inner]) => ({
  id: /\bid="([^"]+)"/.exec(attrs)?.[1], title: /\btitle="([^"]+)"/.exec(attrs)?.[1], width: Number(/\bwidth=\{(\d+)\}/.exec(attrs)?.[1]), height: Number(/\bheight=\{(\d+)\}/.exec(attrs)?.[1]), inner: (inner ?? "").replace(/\s+/g, " ").trim(),
}));
/** The page's layers on the canvas (<Layer>, Figma's layers outside any frame; user 2026-11-20). */
const layersOf = (text) => [...text.matchAll(/<Layer\b([^>]*?)>([\s\S]*?)<\/Layer>/g)].map(([, attrs, inner]) => ({
  id: /\bid="([^"]+)"/.exec(attrs)?.[1], x: Number(/\bx=\{(-?\d+)\}/.exec(attrs)?.[1]), y: Number(/\by=\{(-?\d+)\}/.exec(attrs)?.[1]), width: Number(/\bwidth=\{(\d+)\}/.exec(attrs)?.[1] ?? NaN), inner: inner.replace(/\s+/g, " ").trim(),
}));

export const rows = [
  {
    id: "B-01", feature: "New page: a blank phone page opens on the canvas, listed under My pages; its Stack starts empty, the canvas hinting at Assets (no starter Text layer: walk W-56)", wp: "GĐ2 M1",
    async run(ctx) {
      const { page, id, name } = await newPage(ctx, { device: "phone" });
      const width = await page.locator('[data-studio-frame="screen:screen-1"]').evaluate((frame) => Math.round(frame.getBoundingClientRect().width / (Number(getComputedStyle(frame.closest(".studio-world") ?? frame).getPropertyValue("--studio-zoom")) || 1)));
      const text = await pageText(page, id);
      if (!/^\/\/ @zen-page \{"format":1/.test(text ?? "")) throw new Error("no page header in the stored text");
      await showLeftTab(page, "pages");
      if (!(await page.locator('[data-section="mine"]').getByRole("button", { name }).count())) throw new Error("not listed under My pages");
      if (/<Text\b/.test(text)) throw new Error("the new page holds a Text layer");
      const hint = await page.locator(`[data-zen-src^="local:${id}.zen.tsx:"][data-zen-name="Stack"]:empty`).first().evaluate((stack) => getComputedStyle(stack, "::before").content);
      if (hint !== '"Add components from Assets"') throw new Error(`the empty Stack's hint is ${hint}`);
      return `screen-1 at ${width}px; stored with its header; empty Stack hinting ${hint}`;
    },
  },
  {
    id: "B-02", feature: "Assets insert a Button into the page (no preset action, as a Figma asset: walk W-15; package import); it gets selected", wp: "GĐ2 M1",
    async run(ctx) {
      const { page, id } = await newPage(ctx);
      await selectStack(page, id);
      await insertAsset(page, "Button");
      await until(async () => /<Button level="tertiary">Export report<\/Button>/.test((await pageText(page, id)) ?? ""), { message: "a Button with no action in the page" });
      const text = await pageText(page, id);
      // The package import holds the app frame's components too (a new page comes with them).
      if (!/import \{[^}]*\bButton\b[^}]*\} from "@zen-ds\/react";/.test(text)) throw new Error("Button not imported from the package");
      await until(async () => (await selectedName(page)) === "Button", { message: "the new Button selected" });
      return "inserted, imported, selected";
    },
  },
  {
    id: "B-03", feature: "Inspector edit on a page element, then ⌘Z", wp: "GĐ2 M1",
    async run(ctx) {
      const { page, id } = await newPage(ctx);
      await selectStack(page, id);
      await insertAsset(page, "Button");
      await until(async () => /<Button level="tertiary"/.test((await pageText(page, id)) ?? ""), { message: "the Button" });
      await sleep(400);
      await clickNamed(page, id, "Button");
      await pickOption(page, "level", "Primary");
      await until(async () => /<Button level="primary"/.test((await pageText(page, id)) ?? ""), { message: 'level="primary"' });
      await page.locator(".studio-viewport").focus();
      await page.keyboard.press("ControlOrMeta+KeyZ");
      await until(async () => /<Button level="tertiary"/.test((await pageText(page, id)) ?? ""), { message: "⌘Z back to tertiary" });
      return "tertiary → primary → ⌘Z";
    },
  },
  {
    id: "B-34", feature: "⌘D on a page you made duplicates the layer (the renderer's React key is not a written key); ⌘Z removes the copy", wp: "usability walk 2026-10-10",
    async run(ctx) {
      const { page, id } = await newPage(ctx);
      // The new page's AppShell placeholder already holds Buttons (Secondary · Main Action): counts are relative to them.
      const buttons = async () => ((await pageText(page, id)) ?? "").match(/<Button /g)?.length ?? 0;
      const base = await buttons();
      await selectStack(page, id);
      await insertAsset(page, "Button");
      await until(async () => (await buttons()) === base + 1, { message: "one Button" });
      await sleep(400);
      await clickNamed(page, id, "Button", await lastIndex(page, id, "Button"));
      await page.locator(".studio-viewport").focus();
      await page.keyboard.press("ControlOrMeta+KeyD");
      await until(async () => (await buttons()) === base + 2, { message: "two Buttons after ⌘D" }).catch(async (error) => { throw new Error(`${error.message} · status: ${(await statusText(page)).slice(-160)}`); });
      await page.keyboard.press("ControlOrMeta+KeyZ");
      await until(async () => (await buttons()) === base + 1, { message: "one Button after ⌘Z" });
      return "⌘D → 2 Buttons · ⌘Z → 1";
    },
  },
  {
    id: "B-35", feature: "Design words on a page you made (plan criterion 7): the status line, the canvas tag, the Inspector header, its notes and tooltips name no file:line and no code ({…}, <Tag>, prop, children); a refusal too", wp: "design words 2026-10-12",
    async run(ctx) {
      const { page, id } = await newPage(ctx);
      // Relative to the AppShell placeholder's own Buttons (Secondary · Main Action).
      const buttons = async () => ((await pageText(page, id)) ?? "").match(/<Button /g)?.length ?? 0;
      const base = await buttons();
      await selectStack(page, id);
      await insertAsset(page, "Button");
      await until(async () => (await buttons()) === base + 1, { message: "one Button" });
      await sleep(400);
      await clickNamed(page, id, "Button", await lastIndex(page, id, "Button"));
      const read = () => page.evaluate(() => {
        const texts = (selector) => [...document.querySelectorAll(selector)].map((el) => el.textContent ?? "");
        return {
          status: texts(".studio-inspector__status-text, .studio-inspector__status-details li"),
          tag: texts('.studio-selection__outline[data-kind="selected"] .studio-selection__tag'),
          header: texts("#studio-right .studio-inspector__src"),
          notes: texts("#studio-right .studio-inspector__note, #studio-right .studio-inspector__row-hint"),
          tips: [...document.querySelectorAll("#studio-right [title]")].map((el) => el.getAttribute("title") ?? ""),
        };
      });
      const findings = (seen) => Object.entries(seen).flatMap(([where, list]) => list.flatMap((text) => codeWordsIn(text).map((word) => `${where}: ${word} in "${text.slice(0, 90)}"`)));
      await until(async () => (await read()).header.join() === "Show code", { message: 'the Inspector header reads "Show code"' }).catch(async (error) => { throw new Error(`${error.message} (header: ${(await read()).header.join(" | ")})`); });
      // The edit's own line: "Saved in this browser · ⌘Z to undo"-like, never the page's file and line.
      await page.locator(".studio-viewport").focus();
      await page.keyboard.press("ControlOrMeta+KeyD");
      await until(async () => (await buttons()) === base + 2, { message: "two Buttons after ⌘D" });
      await until(async () => /Duplicated|Saved/.test(await statusText(page)), { message: "the duplicate's line in the status" });
      const afterEdit = await read();
      const found = findings(afterEdit);
      if (found.length) throw new Error(`code words on a Studio page: ${found.slice(0, 6).join(" · ")}`);
      // A refusal (an item that keeps state) speaks design words too.
      await selectStack(page, id);
      await insertAsset(page, "Tabs");
      await until(async () => /needs interactions/.test(await statusText(page)), { message: "the refusal in the status" });
      const refused = findings({ status: [await statusText(page)] });
      if (refused.length) throw new Error(`code words in the refusal: ${refused.join(" · ")}`);
      return `header "Show code" · status "${afterEdit.status[0]?.slice(0, 40)}" · tag "${afterEdit.tag[0]}" · ${afterEdit.notes.length} notes, ${afterEdit.tips.length} tips clean`;
    },
  },
  {
    id: "B-04", feature: "Layout on a page: the Stack's gap through the Layout section", wp: "GĐ2 M1",
    async run(ctx) {
      const { page, id } = await newPage(ctx);
      await selectStack(page, id);
      await pickOption(page, "gap", scaleStep("xl"));
      await until(async () => /<Stack gap="xl"/.test((await pageText(page, id)) ?? ""), { message: 'gap="xl"' });
      return "gap md → xl";
    },
  },
  {
    id: "B-05", feature: "A page survives a reload (and keeps its edits)", wp: "GĐ2 M1",
    async run(ctx) {
      const { page, id } = await newPage(ctx);
      await selectStack(page, id);
      await insertAsset(page, "Badge");
      await until(async () => /<Badge/.test((await pageText(page, id)) ?? ""), { message: "a Badge" });
      await page.reload({ waitUntil: "domcontentloaded" });
      await until(async () => (await page.locator(`[data-zen-src^="local:${id}.zen.tsx:"][data-zen-name="Badge"]`).count()) > 0, { timeout: 30000, message: "the Badge rendered after the reload" });
      return "Badge still there after a reload";
    },
  },
  {
    id: "B-06", feature: "An item that keeps state is refused with a reason (the page stays valid)", wp: "GĐ2 M1",
    async run(ctx) {
      const { page, id } = await newPage(ctx);
      await selectStack(page, id);
      const before = await pageText(page, id);
      await insertAsset(page, "Tabs");
      await until(async () => /needs interactions/.test(await statusText(page)), { message: "the refusal in the status" });
      if ((await pageText(page, id)) !== before) throw new Error("the page changed");
      if ((await inspectorRow(page, "gap").count()) === 0) throw new Error("the Stack is no longer selected");
      return "Tabs refused; nothing written";
    },
  },
  {
    id: "B-07", feature: "Dev server: a page and its edits are kept in the pages folder (.zen-studio/pages)", wp: "GĐ2 M2",
    async run(ctx) {
      const { page, id } = await newPage(ctx);
      await until(async () => folderText(ctx, id) === (await pageText(page, id)), { message: "the new page in the folder" });
      await selectStack(page, id);
      await insertAsset(page, "Badge");
      await until(async () => /<Badge/.test(folderText(ctx, id) ?? ""), { message: "the Badge in the folder's file" });
      if (folderText(ctx, id) !== (await pageText(page, id))) throw new Error("the folder and the browser differ");
      // Where the pages are kept is the info icon's tooltip by Folders (its accessible name) since 2026-10-09.
      if (!/Kept in/.test((await page.locator(".studio-pages__info").getAttribute("aria-label")) ?? "")) throw new Error("the panel does not say the folder keeps the pages");
      return `${id}.zen.tsx written, same text as the browser`;
    },
  },
  {
    id: "B-08", feature: "Rename a page from its row's menu, in place in the list (header title, list, folder)", wp: "GĐ2 M2",
    async run(ctx) {
      const { page, id, name } = await newPage(ctx);
      const renamed = `${name} renamed`;
      await pageAction(page, name, /^Rename/);
      // In place (2026-10-10): the row's name becomes a field, Enter saves.
      const field = page.locator("#studio-left").getByRole("textbox", { name: "Page name" });
      await field.fill(renamed);
      await field.press("Enter");
      await until(async () => (await pageText(page, id))?.startsWith(`// @zen-page {"format":1,"title":${JSON.stringify(renamed)}}`), { message: "the header renamed" });
      await until(async () => listed(page, renamed), { message: "the new name under My pages" });
      await until(async () => (folderText(ctx, id) ?? "").includes(JSON.stringify(renamed)), { message: "the folder's file renamed" });
      return "renamed in the header, the list and the folder";
    },
  },
  {
    id: "B-09", feature: "Duplicate a page: a copy opens under a new id", wp: "GĐ2 M2",
    async run(ctx) {
      const { page, id, name } = await newPage(ctx);
      await pageAction(page, name, /^Duplicate/);
      // The copy's id comes from its title ("<name> copy"), the page's own id from the name it was made with.
      const copyId = await until(async () => { const at = /page=local:([a-z0-9-]+)/.exec(decodeURIComponent(page.url()))?.[1]; return at && at !== id && at.endsWith("-copy") ? at : null; }, { message: "the copy opened" });
      const copy = await pageText(page, copyId);
      if (!copy?.includes(JSON.stringify(`${name} copy`))) throw new Error("the copy's header is not renamed");
      if (!(await listed(page, `${name} copy`))) throw new Error("the copy is not listed");
      return `${copyId} opened`;
    },
  },
  {
    id: "B-10", feature: "Export a page, Import the file: the same text byte for byte", wp: "GĐ2 M2",
    async run(ctx) {
      const { page, id, name } = await newPage(ctx);
      await selectStack(page, id);
      await insertAsset(page, "Badge");
      await until(async () => /<Badge/.test((await pageText(page, id)) ?? ""), { message: "a Badge" });
      const downloading = page.waitForEvent("download");
      await pageAction(page, name, /^Export file/);
      const download = await downloading;
      if (download.suggestedFilename() !== `${id}.zen.tsx`) throw new Error(`file named ${download.suggestedFilename()}`);
      const exported = fs.readFileSync(await download.path(), "utf8");
      if (exported !== (await pageText(page, id))) throw new Error("the exported file differs from the page");
      const copyId = `${id}-imported`;
      await page.locator('[data-e2e="import-pages"]').setInputFiles({ name: `${copyId}.zen.tsx`, mimeType: "text/plain", buffer: Buffer.from(exported, "utf8") });
      await until(async () => (await pageText(page, copyId)) !== null, { message: "the imported page stored" });
      if ((await pageText(page, copyId)) !== exported) throw new Error("the imported text differs from the file");
      await until(async () => decodeURIComponent(page.url()).includes(`page=local:${copyId}`), { message: "the imported page opened" });
      await page.locator('[data-e2e="import-pages"]').setInputFiles({ name: "broken.zen.tsx", mimeType: "text/plain", buffer: Buffer.from("export default 1;\n") });
      await until(async () => /Not imported: broken\.zen\.tsx/.test(await statusText(page)), { message: "an invalid file refused" });
      return `${exported.length} bytes out and back in; an invalid file refused`;
    },
  },
  {
    id: "B-11", feature: "Move to Trash and Restore (the folder's file goes to its trash and comes back)", wp: "GĐ2 M2",
    async run(ctx) {
      const { page, id, name } = await newPage(ctx);
      await until(async () => folderText(ctx, id) !== null, { message: "the page in the folder" });
      await pageAction(page, name, /^Move to Trash/);
      await until(async () => !(await listed(page, name)), { message: "gone from My pages" });
      await until(async () => folderText(ctx, id) === null, { message: "gone from the folder" });
      const trashDir = path.join(ctx.root, pagesDirOf(ctx.server.port), "..", "trash");
      if (!fs.readdirSync(trashDir).some((file) => file.startsWith(`${id}-`))) throw new Error("not in the folder's trash");
      if (decodeURIComponent(page.url()).includes(`local:${id}`)) throw new Error("the trashed page is still open");
      await mineOption(page, /^Trash/);
      const dialog = page.getByRole("dialog", { name: "Trash" });
      await dialog.locator(".studio-page-list__row", { hasText: name }).getByRole("button", { name: "Restore" }).click();
      await until(async () => listed(page, name), { message: "back under My pages" });
      await until(async () => folderText(ctx, id) !== null, { message: "back in the folder" });
      await dialog.getByRole("button", { name: "Close" }).click();
      return "trashed (file kept in trash/), restored";
    },
  },
  {
    id: "B-12", feature: "Version history: restore the text from before the edits", wp: "GĐ2 M2",
    async run(ctx) {
      const { page, id, name } = await newPage(ctx);
      await selectStack(page, id);
      await insertAsset(page, "Badge");
      await until(async () => /<Badge/.test((await pageText(page, id)) ?? ""), { message: "a Badge" });
      await pageAction(page, name, /^Version history/);
      const dialog = page.getByRole("dialog", { name: "Version history" });
      await dialog.getByRole("button", { name: "Restore" }).first().click();
      // The newest kept version is from before the edits (rename and device included): a page with no Badge.
      await until(async () => { const text = (await pageText(page, id)) ?? ""; return /<Screen\b/.test(text) && !/<Badge/.test(text); }, { message: "the text from before the Badge" });
      await until(async () => (await page.locator(`[data-zen-src^="local:${id}.zen.tsx:"][data-zen-name="Badge"]`).count()) === 0, { message: "the Badge gone from the canvas" });
      return "restored the first version";
    },
  },
  {
    id: "B-13", feature: "A change made in the folder reaches the Studio (Sync with the folder)", wp: "GĐ2 M2",
    async run(ctx) {
      const { page, id, name } = await newPage(ctx);
      await until(async () => folderText(ctx, id) !== null, { message: "the page in the folder" });
      const changed = `${name} from disk`;
      const file = path.join(ctx.root, pagesDirOf(ctx.server.port), `${id}.zen.tsx`);
      fs.writeFileSync(file, folderText(ctx, id).replace(JSON.stringify(name), JSON.stringify(changed)));
      await mineOption(page, /^Sync with the folder/);
      await until(async () => listed(page, changed), { message: "the folder's title under My pages" });
      if ((await pageText(page, id)) !== fs.readFileSync(file, "utf8")) throw new Error("the browser copy differs from the folder");
      return "folder edit synced into the browser";
    },
  },
  {
    id: "B-14", feature: "Prototype tab: Add screen and Add overlay put frames on the Board", wp: "GĐ2 M3",
    async run(ctx) {
      const { page, id } = await flowPage(ctx);
      await page.getByRole("button", { name: "Add overlay" }).click();
      await page.getByRole("menuitem", { name: "Dialog" }).click(); // Add overlay asks what it holds
      await until(async () => /<Overlay id="overlay-1">/.test((await pageText(page, id)) ?? ""), { message: "overlay-1 in the page" });
      const text = await pageText(page, id);
      if (!/import \{ Board, Overlay, Screen, proto \} from "@zen-ds\/react\/builder";/.test(text)) throw new Error("Overlay not imported");
      if (!/import \{[^}]*\bDialog\b[^}]*\} from "@zen-ds\/react";/.test(text)) throw new Error("Dialog not imported");
      await until(async () => (await page.locator('[data-studio-frame="overlay:overlay-1"]').count()) > 0, { message: "the overlay frame on the canvas" });
      const listed = await page.locator('[data-e2e="prototype-panel"] .studio-prototype__frame').count();
      if (listed !== 3) throw new Error(`Flow lists ${listed} frames`);
      return "screen-2 and overlay-1 added, imported, listed";
    },
  },
  {
    id: "B-15", feature: "Prototype tab: a Button's onClick navigates to a Screen (code + arrow on the canvas)", wp: "GĐ2 M3",
    async run(ctx) {
      const { page, id } = await flowPage(ctx);
      await clickNamed(page, id, "Button");
      await prototypeTab(page);
      await setAction(page, "Navigate to", "Screen 2");
      await until(async () => /onClick=\{proto\.navigate\("screen-2"\)\}/.test((await pageText(page, id)) ?? ""), { message: 'onClick={proto.navigate("screen-2")}' });
      await until(async () => (await page.locator(".studio-proto-links").getAttribute("data-links").catch(() => null)) === "1", { message: "one arrow on the canvas" });
      await page.locator(".studio-viewport").focus();
      await page.keyboard.press("ControlOrMeta+KeyZ");
      await until(async () => /<Button level="tertiary">/.test((await pageText(page, id)) ?? ""), { message: "⌘Z back to no action" });
      return "navigate written, arrow drawn, ⌘Z undoes it";
    },
  },
  {
    id: "B-16", feature: "Play (⌥⌘↵): the Button navigates, Back returns, R restarts, Esc leaves", wp: "GĐ2 M3",
    async run(ctx) {
      const { page, id } = await flowPage(ctx);
      await clickNamed(page, id, "Button");
      await prototypeTab(page);
      await setAction(page, "Navigate to", "Screen 2");
      await until(async () => /proto\.navigate\("screen-2"\)/.test((await pageText(page, id)) ?? ""), { message: "the action" });
      await page.locator(".studio-viewport").focus();
      await page.keyboard.press("ControlOrMeta+Alt+Enter");
      await playing(page).waitFor({ state: "visible", timeout: 5000 });
      if ((await playScreen(page)) !== "screen-1") throw new Error(`Play starts on ${await playScreen(page)}`);
      if (!new URL(page.url()).searchParams.has("play")) throw new Error("no ?play= in the address");
      await playing(page).locator(`[data-zen-name="Button"]`).first().click();
      await until(async () => (await playScreen(page)) === "screen-2", { message: "screen-2 after the click" });
      await playing(page).getByRole("button", { name: "Back" }).click();
      await until(async () => (await playScreen(page)) === "screen-1", { message: "Back to screen-1" });
      await playing(page).locator(`[data-zen-name="Button"]`).first().click();
      await until(async () => (await playScreen(page)) === "screen-2", { message: "screen-2 again" });
      await page.keyboard.press("r");
      await until(async () => (await playScreen(page)) === "screen-1", { message: "R restarts" });
      await page.keyboard.press("Escape");
      await until(async () => (await playing(page).count()) === 0, { message: "Esc leaves Play" });
      if (new URL(page.url()).searchParams.has("play")) throw new Error("?play= stays after Play");
      return "navigate · Back · R · Esc";
    },
  },
  {
    id: "B-17", feature: "Play: a Button opens an Overlay's Dialog; its Cancel closes it", wp: "GĐ2 M3",
    async run(ctx) {
      const { page, id } = await flowPage(ctx);
      await page.getByRole("button", { name: "Add overlay" }).click();
      await page.getByRole("menuitem", { name: "Dialog" }).click(); // Add overlay asks what it holds
      await until(async () => /<Overlay id="overlay-1">/.test((await pageText(page, id)) ?? ""), { message: "overlay-1" });
      await sleep(400);
      await clickNamed(page, id, "Button");
      await prototypeTab(page);
      await setAction(page, "Open overlay", "Are you sure?"); // an Overlay is listed by its dialog's title
      await until(async () => /onClick=\{proto\.open\("overlay-1"\)\}/.test((await pageText(page, id)) ?? ""), { message: "the open action" });
      await page.locator(".studio-viewport").focus();
      await page.keyboard.press("ControlOrMeta+Alt+Enter");
      await playing(page).waitFor({ state: "visible", timeout: 5000 });
      await playing(page).locator(`[data-zen-name="Button"]`).first().click();
      const dialog = playing(page).getByRole("dialog", { name: "Are you sure?" });
      await dialog.waitFor({ state: "visible", timeout: 5000 });
      await dialog.getByRole("button", { name: "Cancel" }).click();
      await until(async () => (await dialog.count()) === 0, { message: "Cancel closes the Dialog" });
      if (!(await playing(page).count())) throw new Error("closing the Dialog left Play");
      await page.keyboard.press("Escape");
      await until(async () => (await playing(page).count()) === 0, { message: "Esc leaves Play" });
      return "open → Dialog → Cancel closes";
    },
  },
  {
    id: "B-18", feature: "?play= in the address opens the page in Play after a reload", wp: "GĐ2 M3",
    async run(ctx) {
      const { page } = await flowPage(ctx);
      const url = new URL(page.url());
      url.searchParams.set("play", "screen-2");
      await page.goto(url.toString(), { waitUntil: "domcontentloaded" });
      await playing(page).waitFor({ state: "visible", timeout: 30000 });
      await until(async () => (await playScreen(page)) === "screen-2", { message: "Play on screen-2" });
      await page.keyboard.press("Escape");
      await until(async () => (await playing(page).count()) === 0, { message: "Esc leaves Play" });
      return "reloaded into Play on screen-2";
    },
  },
  {
    id: "B-19", feature: "Inspector › Frames names the open page's Screens after a switch (two pages share screen-1)", wp: "backlog 2026-10-07",
    async run(ctx) {
      const frameNames = async (page) => (await page.locator('#studio-right ul[aria-label="Frames"]').innerText({ timeout: 1000 }).catch(() => "")).trim();
      const listed = (page, name, message) => until(async () => (await frameNames(page)).includes(name), { message }).catch(async (error) => { throw new Error(`${error.message} (Frames: ${JSON.stringify(await frameNames(page))})`); });
      const first = await newPage(ctx, { title: `Frames A ${Date.now().toString(36)}` });
      await listed(first.page, first.name, "Frames lists page A's Screen");
      const second = await newPage(ctx, { title: `Frames B ${Date.now().toString(36)}` });
      await listed(second.page, second.name, "Frames lists page B's Screen");
      const names = await frameNames(second.page);
      if (names.includes(first.name)) throw new Error(`Frames still names page A after opening B: ${JSON.stringify(names)}`);
      // And back: A's own title again.
      await showLeftTab(second.page, "pages");
      await mineRow(second.page, first.name).getByRole("button", { name: first.name, exact: true }).click();
      await listed(second.page, first.name, "Frames lists page A's Screen again");
      return `Frames: "${second.name}" on B, "${first.name}" back on A`;
    },
  },
  {
    id: "B-20", feature: "Toolbar › Frame on a page you made: the right panel lists Figma's frame presets (Phone, Tablet, Desktop…); Phone › iPhone adds an empty 390 × 844 phone frame beside the page's frame, selected, and the tool goes back to Move (user 2026-10-19: \"Như Figma\")", wp: "toolbar 2026-10-09, free frames 2026-10-15, frame presets F4 2026-10-19",
    async run(ctx) {
      const { page, id } = await newPage(ctx);
      await page.locator(".studio-canvas-tools").getByRole("button", { name: "Frame", exact: true }).click();
      const presets = page.locator("#studio-right").getByRole("region", { name: "Frame presets" });
      await presets.waitFor({ state: "visible", timeout: 5000 });
      for (const group of ["Phone", "Tablet", "Desktop", "Presentation", "Watch", "Paper", "Social media"]) {
        if (!(await presets.getByRole("button", { name: group, exact: true }).count())) throw new Error(`no ${group} group in the presets`);
      }
      await presets.getByRole("list", { name: "Phone" }).getByRole("button", { name: /^iPhone\s*390 × 844$/ }).click();
      await until(async () => /<Screen id="screen-2"/.test((await pageText(page, id)) ?? ""), { message: "a second Screen" });
      // Read until the new Screen's tag settles (a phone, 390 × 844): one read of the stored page can come back empty
      // (null) under a loaded matrix run, as B-45's did (gate 2026-10-20).
      let text = "";
      let added = "";
      await until(async () => {
        text = (await pageText(page, id)) ?? "";
        added = screenTag(text, "screen-2");
        return /device="phone"/.test(added) && /width=\{390\} height=\{844\}/.test(added);
      }, { message: "a 390 × 844 phone Screen" }).catch(() => undefined);
      const first = screenTag(text, "screen-1");
      if (!/device="phone"/.test(added)) throw new Error(`the new Screen is not a phone: ${added}`);
      if (!/width=\{390\} height=\{844\}/.test(added)) throw new Error(`the new Screen is not 390 × 844: ${added}`);
      // Beside the page's frame (Figma places a preset frame right of the frames), top-aligned.
      const x = Number(first.match(/\sx=\{(-?\d+)\}/)?.[1] ?? 0);
      const y = Number(first.match(/\sy=\{(-?\d+)\}/)?.[1] ?? 0);
      const width = Number(first.match(/\swidth=\{(\d+)\}/)?.[1] ?? (/device="phone"/.test(first) ? 390 : 1440));
      if (!added.includes(` x={${x + width + 96}} y={${y}}`)) throw new Error(`the new Screen is not beside the first (${added} · first ${first.replace(/\s+/g, " ").slice(0, 160)})`);
      await until(async () => (await page.locator(".studio-canvas-tools").getByRole("button", { name: "Move", exact: true }).getAttribute("aria-pressed")) === "true", { message: "back to Move" });
      // The Studio selects the new frame once the board shows it, waiting up to 10 s (board/frames.ts): a loaded full
      // run can take longer than until's 6 s to show it.
      await until(async () => (await page.locator('[data-studio-frame="screen:screen-2"]').getAttribute("data-selected")) === "true", { timeout: 12_000, message: "the new frame selected" });
      return "Frame tool → presets › Phone › iPhone → an empty 390 × 844 phone frame beside screen-1, selected, Move again";
    },
  },
  {
    id: "B-45", feature: "Toolbar › Frame, a click on the canvas (Figma's): an empty 100 × 100 frame named Frame 2 at the click, no device chrome, no menu (user 2026-10-19)", wp: "frame presets F4 2026-10-19",
    async run(ctx) {
      const { page, id } = await newPage(ctx);
      await page.locator(".studio-canvas-tools").getByRole("button", { name: "Frame", exact: true }).click();
      // On the empty canvas right of the page's frame (inside a frame the Frame tool draws a frame in it).
      const first = await page.locator('[data-studio-frame="screen:screen-1"]').boundingBox();
      const view = await page.locator(".studio-viewport").boundingBox();
      const at = { x: Math.min(first.x + first.width + 80, view.x + view.width - 420), y: Math.max(first.y, view.y + 80) };
      await page.mouse.move(at.x, at.y);
      await page.mouse.down();
      await page.mouse.up();
      await until(async () => /<Screen id="screen-2"/.test((await pageText(page, id)) ?? ""), { message: "a second frame" });
      if (await page.getByRole("menu", { name: "New frame" }).count()) throw new Error("a click still asks for a frame kind");
      // Read until the frame's tag settles: one read of the stored page can come back empty (null) under a loaded matrix
      // run, which failed this row with an empty tag (gate 2026-10-20).
      let text = "";
      let frame = "";
      await until(async () => {
        text = (await pageText(page, id)) ?? "";
        frame = text.match(/<Screen id="screen-2"[^>]*>/)?.[0] ?? "";
        return /width=\{100\} height=\{100\}/.test(frame);
      }, { message: "a 100 × 100 frame" }).catch(() => { throw new Error(`the frame is not 100 × 100: ${frame}`); });
      if (/device="(phone|tablet)"/.test(frame)) throw new Error(`the frame has a device: ${frame}`);
      if (!/title="Frame 2"/.test(frame)) throw new Error(`the frame is not named Frame 2: ${frame}`);
      const own = text.slice(text.indexOf('<Screen id="screen-2"')).split(/(?=<Screen )/)[0];
      if (/<(AppShell|Sidebar|PageHeader|TopNavigation|BottomNavigation)\b/.test(own)) throw new Error("the frame came with an app frame");
      // At the click: its top-left is where the pointer was.
      const placed = await page.locator('[data-studio-frame="screen:screen-2"]').boundingBox();
      if (!placed || Math.abs(placed.x - at.x) > 3 || Math.abs(placed.y - at.y) > 3) throw new Error(`the frame is not at the click (${placed ? `${Math.round(placed.x)},${Math.round(placed.y)}` : "none"})`);
      return "Frame tool click → an empty 100 × 100 frame (Frame 2) at the click";
    },
  },
  {
    id: "B-63", feature: "Toolbar › Frame, a drag on the canvas draws a plain frame whatever its width (user 2026-11-07: \"tự nhảy theo thiết bị\"): a 375-wide drag writes <Screen frame> on desktop, no phone bars; Frame › This is a screen makes it a phone Screen, one ⌘Z back", wp: "plain frames 2026-11-07",
    async run(ctx) {
      const { page, id } = await newPage(ctx);
      await page.locator(".studio-canvas-tools").getByRole("button", { name: "Frame", exact: true }).click();
      // On the empty canvas right of the page's frame: about 375 × 600 at this zoom.
      const first = await page.locator('[data-studio-frame="screen:screen-1"]').boundingBox();
      const view = await page.locator(".studio-viewport").boundingBox();
      // The canvas zoom: screen-1's drawn width over its own (its width prop, else a desktop Screen's 1440).
      const firstTag = ((await pageText(page, id)) ?? "").match(/<Screen id="screen-1"[^>]*>/)?.[0] ?? "";
      const scale = first.width / Number(firstTag.match(/\swidth=\{(\d+)\}/)?.[1] ?? 1440);
      const at = { x: Math.min(first.x + first.width + 80, view.x + view.width - 260), y: Math.max(first.y, view.y + 80) };
      const end = { x: at.x + 375 * scale, y: Math.min(at.y + 600 * scale, view.y + view.height - 20) };
      await page.mouse.move(at.x, at.y);
      await page.mouse.down();
      await page.mouse.move((at.x + end.x) / 2, (at.y + end.y) / 2, { steps: 4 });
      await page.mouse.move(end.x, end.y, { steps: 4 });
      await page.mouse.up();
      const tag = async () => ((await pageText(page, id)) ?? "").match(/<Screen id="screen-2"[^>]*>/)?.[0] ?? "";
      let frame = "";
      await until(async () => /\swidth=\{\d+\}/.test(frame = await tag()), { message: "a drawn frame" }).catch(() => { throw new Error(`no drawn frame: ${frame}`); });
      const width = Number(frame.match(/\swidth=\{(\d+)\}/)?.[1] ?? 0);
      if (width >= 600) throw new Error(`the drag was not phone-wide (${width}): ${frame}`);
      if (!/device="desktop"/.test(frame) || !/\sframe[\s/>]/.test(frame)) throw new Error(`a ${width}-wide drag is not a plain desktop frame: ${frame}`);
      if (!/title="Frame 2"/.test(frame)) throw new Error(`the frame is not named Frame 2: ${frame}`);
      // No device of its own on the canvas: no OS bars.
      const root = page.locator('[data-studio-frame="screen:screen-2"] [data-screen="screen-2"]').first();
      await until(async () => (await root.getAttribute("data-device")) === "desktop", { message: "the frame draws on desktop" });
      if (await root.getAttribute("data-os")) throw new Error("the plain frame draws phone bars");
      // Its panel: Frame, This is a screen off, no Device row.
      const right = page.locator("#studio-right");
      const box = right.getByRole("checkbox", { name: "This is a screen" });
      await until(async () => (await box.count()) > 0 && !(await box.isChecked()), { timeout: 12_000, message: "This is a screen, off" });
      if (await right.locator('[data-prop="device"]').count()) throw new Error("a plain frame shows the Device row");
      // The Zen Checkbox's label is the target (its native input is visually hidden).
      await right.locator('[data-prop="screen"]').getByText("This is a screen").click();
      await until(async () => { const next = await tag(); return /device="phone"/.test(next) && !/\sframe[\s/>]/.test(next); }, { message: "This is a screen → a phone Screen" });
      await page.locator(".studio-viewport").focus();
      await page.keyboard.press("ControlOrMeta+z");
      await until(async () => { const back = await tag(); return /device="desktop"/.test(back) && /\sframe[\s/>]/.test(back); }, { message: "one ⌘Z: the plain frame again" });
      return `Frame tool drag ${width} wide → <Screen frame> on desktop, no bars; This is a screen → phone; ⌘Z → plain`;
    },
  },
  {
    id: "B-46", feature: "Screen › Size (Figma's frame presets): iPhone → iPad, portrait writes the tablet's device and 744 × 1133 in one edit (one ⌘Z back to the phone) (user 2026-10-18)", wp: "frame picker 2026-10-18",
    async run(ctx) {
      const { page, id } = await newPage(ctx);
      await page.locator(".studio-canvas-tools").getByRole("button", { name: "Frame", exact: true }).click();
      await page.locator("#studio-right").getByRole("list", { name: "Phone" }).getByRole("button", { name: /^iPhone\s*390 × 844$/ }).click();
      const screen2 = async () => ((await pageText(page, id)) ?? "").match(/<Screen id="screen-2"[^>]*>/)?.[0] ?? "";
      await until(async () => /width=\{390\} height=\{844\}/.test(await screen2()), { message: "a 390 × 844 iPhone Screen" });
      // The new Screen is selected: its Screen section shows Size iPhone.
      const size = page.locator('#studio-right [data-prop="screen-size"] button').first();
      await until(async () => /iPhone/.test(await size.innerText().catch(() => "")), { message: "Size reads iPhone" });
      await size.click();
      await page.getByRole("option", { name: /^iPad, portrait/ }).click();
      await until(async () => { const tag = await screen2(); return /device="tablet"/.test(tag) && /width=\{744\} height=\{1133\}/.test(tag); }, { message: "Size › iPad, portrait → a 744 × 1133 tablet" });
      const tablet = await screen2();
      if (/layout="desktop"/.test(tablet)) throw new Error(`a portrait iPad got the desktop layout: ${tablet}`);
      await page.locator(".studio-viewport").focus();
      await page.keyboard.press("ControlOrMeta+z");
      await until(async () => { const tag = await screen2(); return /device="phone"/.test(tag) && /width=\{390\} height=\{844\}/.test(tag); }, { message: "one ⌘Z brings the phone back" });
      return "Size iPhone → iPad, portrait: device tablet, 744 × 1133 in one edit; ⌘Z → iPhone 390 × 844";
    },
  },
  {
    id: "B-37", feature: "Free frames: a Screen dragged by its name moves there (x, y in the page, one ⌘Z); ⌥-drag drops a copy and leaves the Screen", wp: "free frames 2026-10-15",
    async run(ctx) {
      const { page, id } = await newPage(ctx);
      const label = page.locator('.studio-frame-label[data-chrome-key="label:screen:screen-1"]');
      const frame = page.locator('[data-studio-frame="screen:screen-1"]');
      const drag = async (dx, dy, alt) => {
        const box = await label.boundingBox();
        const from = { x: box.x + 8, y: box.y + box.height / 2 };
        await page.mouse.move(from.x, from.y);
        if (alt) await page.keyboard.down("Alt");
        await page.mouse.down();
        for (let step = 1; step <= 6; step += 1) await page.mouse.move(from.x + (dx * step) / 6, from.y + (dy * step) / 6);
        await page.mouse.up();
        if (alt) await page.keyboard.up("Alt");
      };
      // A Screen's opening tag (its app frame's props make it several lines): x / y, null without a place.
      const placeOf = async (screen) => {
        const text = (await pageText(page, id)) ?? "";
        const start = text.indexOf(`<Screen id="${screen}"`);
        if (start < 0) return null;
        const match = text.slice(start, text.indexOf("<Stack", start)).match(/\bx=\{(-?\d+)\}\s+y=\{(-?\d+)\}/);
        return match ? [Number(match[1]), Number(match[2])] : null;
      };
      const before = await frame.boundingBox();
      // Towards the open canvas (a drag over a side panel pans, as in Figma).
      await drag(150, 100, false);
      await until(async () => (await placeOf("screen-1")) !== null, { message: "screen-1 placed" });
      const moved = await frame.boundingBox();
      // The 3 px threshold and a snap may take a few px; the frame follows the pointer.
      if (Math.abs(moved.x - before.x - 150) > 8 || Math.abs(moved.y - before.y - 100) > 8) throw new Error(`moved by ${Math.round(moved.x - before.x)}, ${Math.round(moved.y - before.y)} (expected 150, 100)`);
      await drag(200, 0, true);
      await until(async () => (await placeOf("screen-2")) !== null, { message: "a copy screen-2" });
      const stayed = await frame.boundingBox();
      if (Math.abs(stayed.x - moved.x) > 1 || Math.abs(stayed.y - moved.y) > 1) throw new Error("the ⌥-dragged Screen moved");
      await page.locator(".studio-viewport").focus();
      await page.keyboard.press(process.platform === "darwin" ? "Meta+z" : "Control+z");
      await until(async () => !/<Screen id="screen-2"/.test((await pageText(page, id)) ?? ""), { message: "⌘Z takes the copy back" });
      return "moved by its name, ⌥ copy at the drop, ⌘Z";
    },
  },
  {
    id: "B-44", feature: "Delete on a selected Screen of a page you made removes it, from its name on the canvas (one ⌘Z brings it back)", wp: "user 2026-10-16: \"Chưa bấm delete frame màn hình\"",
    async run(ctx) {
      const { page, id } = await newPage(ctx);
      // A second Screen to delete: ⌥-drag screen-1 by its name drops a copy (B-37).
      const label1 = page.locator('.studio-frame-label[data-chrome-key="label:screen:screen-1"]');
      const box = await label1.boundingBox();
      const from = { x: box.x + 8, y: box.y + box.height / 2 };
      await page.mouse.move(from.x, from.y);
      await page.keyboard.down("Alt");
      await page.mouse.down();
      for (let step = 1; step <= 6; step += 1) await page.mouse.move(from.x + (200 * step) / 6, from.y);
      await page.mouse.up();
      await page.keyboard.up("Alt");
      const has = async (screen) => new RegExp(`<Screen id="${screen}"`).test((await pageText(page, id)) ?? "");
      await until(() => has("screen-2"), { message: "a copy screen-2" });
      // Select it by its name (the click focuses the name's button) and press Delete, as a person does.
      await page.locator('.studio-frame-label[data-chrome-key="label:screen:screen-2"]').click();
      await page.keyboard.press("Delete");
      await until(async () => !(await has("screen-2")) && (await has("screen-1")), { message: "Delete removes screen-2 and keeps screen-1" });
      await page.locator(".studio-viewport").focus();
      await page.keyboard.press(process.platform === "darwin" ? "Meta+z" : "Control+z");
      await until(() => has("screen-2"), { message: "⌘Z brings screen-2 back" });
      return "Delete from the frame's name removes it · ⌘Z restores";
    },
  },
  {
    id: "B-21", feature: "Right-click on a selected Stack's spacing (its padding) opens the canvas menu for that Stack", wp: "studio fixes 2026-10-09",
    async run(ctx) {
      const { page, id } = await newPage(ctx);
      await selectStack(page, id);
      const stack = await page.locator(`[data-zen-src^="local:${id}.zen.tsx:"][data-zen-name="Stack"]`).first().boundingBox();
      // The Stack's left padding, level with its Text: a spacing area of the selection overlay.
      await page.mouse.click(stack.x + 6, stack.y + stack.height / 2, { button: "right" });
      const menu = page.getByRole("menu").last();
      await menu.waitFor({ state: "visible", timeout: 2500 }).catch(() => { throw new Error("no menu on the Stack's padding"); });
      const items = await menu.getByRole("menuitem").allInnerTexts();
      await page.keyboard.press("Escape");
      if (!items.some((item) => /Add auto layout/.test(item))) throw new Error(`not the layer menu (${items.slice(0, 4).join(", ")})`);
      if ((await selectedName(page)) !== "Frame") throw new Error(`the selection moved to ${await selectedName(page)}`);
      return `${items.length} items, the Stack still selected`;
    },
  },
  {
    id: "B-22", feature: "⇧A wraps one layer (a single Text) in a new Stack on a page you made", wp: "studio fixes 2026-10-09",
    async run(ctx) {
      // A new Screen starts empty (walk W-56): the page holds the Text the person added.
      const { page, id } = await seededPage(ctx, (title) => withStarter(newPageText({ title, device: "phone", chrome: true })), /Start building here/);
      await page.locator("#studio-right").getByRole("tab", { name: "Design" }).click();
      await focusScreen(page);
      await clickNamed(page, id, "Text");
      await until(async () => (await selectedName(page)) === "Text", { message: "the Text selected" });
      await page.locator(".studio-viewport").focus();
      await page.keyboard.press("Shift+KeyA");
      await until(async () => /<Stack[^>]*>\s*<Stack[^>]*>\s*<Text/.test((await pageText(page, id)) ?? ""), { message: "the Text in a new Stack" }).catch(async (error) => { throw new Error(`${error.message} (status: ${await statusText(page)})`); });
      await until(async () => (await selectedName(page)) === "Frame", { message: "the new Stack selected (heading Frame)" });
      return "Text → Stack › Text, the Stack selected";
    },
  },
  {
    id: "B-23", feature: "Assets › Sidebar goes into a page's Stack (a static selected item: a page keeps no state)", wp: "studio fixes 2026-10-09",
    async run(ctx) {
      const { page, id } = await newPage(ctx);
      await selectStack(page, id);
      await insertAsset(page, "Sidebar");
      await until(async () => /<Sidebar aria-label="Workspace" selectedId="projects">\s*<SidebarMenuItem id="home"/.test((await pageText(page, id)) ?? ""), { message: "a Sidebar with its Menu-Item rows in the page" }).catch(async (error) => { throw new Error(`${error.message} (status: ${await statusText(page)})`); });
      const text = (await pageText(page, id)) ?? "";
      if (/useState|setSection/.test(text)) throw new Error("the page got state");
      if (!/import \{ [^}]*\bSidebarMenuItem\b[^}]* \} from "@zen-ds\/react";/.test(text)) throw new Error("SidebarMenuItem is not imported");
      await until(async () => (await page.locator(`[data-studio-frame="screen:screen-1"] .zen-sidebar`).count()) > 0, { message: "the Sidebar on the canvas" });
      return "Sidebar inserted, selectedId fixed, no state";
    },
  },
  {
    id: "B-24", feature: "Screen › Canvas: Alt paints the Screen Canvas/Alt (canvas=\"alt\"); Default takes the prop away", wp: "studio fixes 2026-10-09",
    async run(ctx) {
      const { page, id } = await newPage(ctx);
      await showLeftTab(page, "layers");
      await page.locator('[data-layer-id^="frame:screen:"]').first().click();
      const screen = page.locator('[data-studio-frame="screen:screen-1"] .studio-builder-screen');
      const paint = () => screen.evaluate((el) => getComputedStyle(el).backgroundColor);
      const before = await paint();
      await page.locator("#studio-right").getByRole("button", { name: /^Alt canvas,/ }).click();
      // The Screen's tag holds its app frame's components (their `/>`), so the prop is matched on its own.
      await until(async () => /\bcanvas="alt"/.test((await pageText(page, id)) ?? ""), { message: 'canvas="alt" on the Screen' });
      const alt = await page.evaluate(() => { const probe = document.createElement("div"); probe.style.background = "var(--zen-color-background-canvas-alt)"; document.querySelector(".studio-builder-screen")?.append(probe); const value = getComputedStyle(probe).backgroundColor; probe.remove(); return value; });
      await until(async () => (await paint()) === alt, { message: `the Screen painted Canvas/Alt (${alt})` });
      await page.locator("#studio-right").getByRole("button", { name: /^Default canvas,/ }).click();
      await until(async () => !/canvas=/.test((await pageText(page, id)) ?? ""), { message: "the canvas prop removed" });
      await until(async () => (await paint()) === before, { message: "the Screen back on Canvas/Default" });
      return `${before} → ${alt} → ${before}`;
    },
  },
  {
    id: "B-25", feature: "A blank page comes with its app frame (desktop: Sidebar + Page header); Screen › Sidebar (a toggle) switches it off and on, keeping its rows (hiddenSlots, 2026-10-16)", wp: "app frame 2026-10-09",
    async run(ctx) {
      const { page, id, name } = await newPage(ctx, { device: "desktop" });
      const frame = page.locator('[data-studio-frame="screen:screen-1"]');
      await until(async () => (await frame.locator(".zen-sidebar").count()) > 0 && (await frame.locator(".zen-page-header").count()) > 0, { message: "Sidebar and Page header on the Screen" });
      if ((await frame.locator(".zen-top-nav, .zen-bottom-nav").count()) > 0) throw new Error("the phone bars show on a desktop Screen");
      const header = (await frame.locator(".zen-page-header h1").first().innerText()).trim();
      if (header !== name) throw new Error(`the Page header reads "${header}", not the page's name "${name}"`);
      await showLeftTab(page, "layers");
      await page.locator('[data-layer-id^="frame:screen:"]').first().click();
      // The Toggle's label (it switches the part like the switch itself).
      const toggle = inspectorRow(page, "sidebar").getByText("Sidebar", { exact: true });
      await toggle.click();
      // Off hides the part and keeps its rows (user, 2026-10-16: as Figma's boolean), so on brings the same Sidebar back.
      await until(async () => /hiddenSlots=\{\["sidebar"\]\}/.test((await pageText(page, id)) ?? "") && /\bsidebar=\{<Sidebar /.test((await pageText(page, id)) ?? ""), { message: "the sidebar hidden, its rows kept" });
      await until(async () => (await frame.locator(".zen-sidebar").count()) === 0, { message: "no Sidebar on the Screen" });
      await toggle.click();
      await until(async () => !/hiddenSlots/.test((await pageText(page, id)) ?? "") && /\bsidebar=\{<Sidebar /.test((await pageText(page, id)) ?? ""), { message: "the Sidebar shown again" });
      await until(async () => (await frame.locator(".zen-sidebar").count()) > 0, { message: "the Sidebar back on the Screen" });
      return "Sidebar + Page header; Sidebar off → on";
    },
  },
  {
    id: "B-26", feature: "A phone Screen shows Top + Bottom navigation and the page without its master layout (AppShell); a tablet is laid out as mobile or (Screen › Layout) desktop, where the AppShell's Sidebar is a drawer (narrower than 1024)", wp: "app frame 2026-10-09, master layout 2026-10-15",
    async run(ctx) {
      const { page, id } = await newPage(ctx, { device: "phone" });
      const frame = page.locator('[data-studio-frame="screen:screen-1"]');
      await until(async () => (await frame.locator(".zen-top-nav").count()) > 0 && (await frame.locator(".zen-bottom-nav").count()) > 0, { message: "Top and Bottom navigation on the phone" });
      if ((await frame.locator(".zen-sidebar, .zen-app-shell").count()) > 0) throw new Error("the master layout (AppShell, Sidebar) shows on a phone");
      await showLeftTab(page, "layers");
      await page.locator('[data-layer-id^="frame:screen:"]').first().click();
      await page.locator("#studio-right").getByRole("button", { name: /^Tablet,/ }).click();
      await until(async () => /<Screen [^>]*device="tablet"/.test((await pageText(page, id)) ?? ""), { message: "the Screen on tablet" });
      await page.locator("#studio-right").getByRole("button", { name: /^Laid out as desktop/ }).click();
      await until(async () => /\blayout="desktop"/.test((await pageText(page, id)) ?? ""), { message: 'layout="desktop"' });
      // AppShell's own breakpoint: under 1024 its Sidebar opens as a drawer from the top bar's menu button.
      await until(async () => (await frame.locator('.zen-app-shell .zen-app-shell-header__toggle [aria-haspopup="dialog"]').count()) === 1 && (await frame.locator(".zen-bottom-nav, .zen-top-nav").count()) === 0, { message: "the master layout on the tablet (its Sidebar behind the menu button), no phone bars" });
      return "phone bars, no AppShell; tablet → desktop layout shows the AppShell, its Sidebar a drawer";
    },
  },
  {
    id: "B-27", feature: "The Screen's Sidebar and Page header have Figma's slots: Header-, Body-, Footer-Content (rows are layers; + adds a Menu item) and Action- / Trailing-Slots (+ adds a button)", wp: "slots 2026-10-09",
    async run(ctx) {
      const { page, id } = await newPage(ctx, { device: "desktop" });
      const frame = page.locator('[data-studio-frame="screen:screen-1"]');
      // Figma's placeholder Sidebar (appshell-placeholder.mjs, 2026-10-26): six "Label" rows.
      await until(async () => (await frame.locator(".zen-sidebar__body .zen-sidebar__item").count()) === 6, { message: "six Menu-Item rows in the Sidebar's Body-Content" });
      await page.locator("#studio-right").getByRole("tab", { name: "Design" }).click();
      await focusScreen(page);
      const clickIn = async (locator, what) => {
        const box = await locator.first().boundingBox();
        if (!box) throw new Error(`${what} has no box on the canvas`);
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        await sleep(500);
      };
      // The Sidebar's empty header (no logo yet) picks the Sidebar itself.
      await clickIn(frame.locator(".zen-sidebar__header"), "the Sidebar header");
      await until(async () => (await selectedName(page)) === "Sidebar", { message: "the Sidebar selected" }).catch(async (error) => { throw new Error(`${error.message} (selected: ${await selectedName(page)})`); });
      const slots = page.locator("#studio-right .studio-slots__slot");
      await until(async () => (await slots.evaluateAll((els) => els.map((el) => el.getAttribute("data-slot")).join(","))) === "brand,children,footer", { message: "Slots: Header-Content, Body-Content, Footer-Content" });
      const tag = page.locator(".studio-slots__outline .studio-slots__tag", { hasText: "Body content" });
      await until(() => tag.count(), { message: "the Body-Content outline on the canvas" });
      await page.locator('#studio-right [data-slot="footer"]').getByRole("button", { name: "Add to Footer content" }).click();
      await page.getByRole("option", { name: /^Menu item/ }).first().click();
      await until(async () => /footer=\{<SidebarMenuItem id="invoices-\w+"/.test((await pageText(page, id)) ?? ""), { message: "footer={<SidebarMenuItem id=\"invoices-…\" …/>} in the page" });
      await until(async () => (await frame.locator(".zen-sidebar__footer-content .zen-sidebar__item").count()) === 1, { message: "the footer row on the Screen" });
      await page.locator(".studio-viewport").focus();
      await page.keyboard.press("Escape");
      // The Page header's title picks the header (its heading is the component's own part).
      await clickIn(frame.locator(".zen-page-header h1"), "the Page header title");
      await until(async () => (await selectedName(page)) === "PageHeader", { message: "the Page header selected" }).catch(async (error) => { throw new Error(`${error.message} (selected: ${await selectedName(page)})`); });
      await until(async () => (await slots.evaluateAll((els) => els.map((el) => el.getAttribute("data-slot")).join(","))) === "breadcrumbs,meta,actions,trailing,tabs", { message: "Slots: Breadcrumbs, Meta, Action-Slots, Trailing-Slots, Tabs" });
      // Figma's placeholder header already holds Settings · Secondary · Main Action: + adds one more.
      const buttons = frame.locator(".zen-page-header__actions .zen-button");
      const primaries = async () => (((await pageText(page, id)) ?? "").match(/<Button level="primary"/g) ?? []).length;
      const [beforeButtons, beforePrimaries] = [await buttons.count(), await primaries()];
      await page.locator('#studio-right [data-slot="actions"]').getByRole("button", { name: "Add to Actions" }).click();
      await page.getByRole("option", { name: /^Primary button/ }).first().click();
      await until(async () => (await primaries()) === beforePrimaries + 1, { message: "one more <Button level=\"primary\" …> in the page's actions" });
      await until(async () => (await buttons.count()) === beforeButtons + 1, { message: "the action on the Screen" });
      return `Sidebar: brand · children (6 rows) · footer (+ Menu item) · PageHeader: actions (${beforeButtons} + Primary button) · trailing`;
    },
  },
  {
    id: "B-28", feature: "Page header › Breadcrumbs on puts a real Breadcrumbs (not a text label) whose Item-List + adds an item; the master layout's Sections (the AppShell's, under the top bar) is a slot (+ adds content); a Menu item outside a Sidebar keeps the row's padding", wp: "slots 2026-10-10, master layout 2026-10-15",
    async run(ctx) {
      const { page, id } = await newPage(ctx, { device: "desktop" });
      const frame = page.locator('[data-studio-frame="screen:screen-1"]');
      await page.locator("#studio-right").getByRole("tab", { name: "Design" }).click();
      await focusScreen(page);
      const text = async () => (await pageText(page, id)) ?? "";
      // The Page header: its Breadcrumbs row is a switch (a slot), not a text field.
      await clickNamed(page, id, "PageHeader");
      await until(async () => (await selectedName(page)) === "PageHeader", { message: "the Page header selected" });
      const toggle = page.locator('#studio-right [data-prop="breadcrumbs"]').getByRole("switch", { name: "Breadcrumbs" });
      await toggle.click();
      await until(async () => /<PageHeader\b[^]*breadcrumbs=\{<Breadcrumbs /.test(await text()), { message: "breadcrumbs={<Breadcrumbs …/>} in the page" }).catch(async (error) => { throw new Error(`${error.message} (status: ${await statusText(page)})`); });
      await until(async () => (await frame.locator(".zen-page-header__breadcrumbs .zen-breadcrumbs").count()) === 1, { message: "a real Breadcrumbs on the Screen" });
      // Its Item-List takes another item.
      // The Page header's own Breadcrumbs (the AppShell header's top row holds Master › Child before it).
      const crumbItems = async () => (await text()).match(/<PageHeader\b[^]*?breadcrumbs=\{<Breadcrumbs [^]*?items=\{\[([^]*?)\]\}/)?.[1] ?? "";
      const items = await crumbItems();
      const before = (items.match(/\bid:/g) ?? []).length;
      // Breadcrumbs keeps the annotation off its DOM: selected by its box (⌘: the element itself).
      await selectAt(page, await frame.locator(".zen-page-header__breadcrumbs .zen-breadcrumbs").first().boundingBox());
      await until(async () => (await selectedName(page)) === "Breadcrumbs", { message: "the Breadcrumbs selected" }).catch(async (error) => { throw new Error(`${error.message} (selected: ${await selectedName(page)})`); });
      await page.locator("#studio-right").getByRole("button", { name: "Add Item to Item list" }).click();
      await until(async () => ((await crumbItems()).match(/\bid:/g) ?? []).length === before + 1, { message: `${before + 1} breadcrumb items` });
      // The add ends with the new item selected once the canvas draws it (slots/actions.ts selectItemWhenRendered, Figma's).
      // Escapes pressed before that started from the Breadcrumbs, after it from the item: one level short, 1 run in 10.
      const selection = () => page.evaluate(async () => { const current = (await import("/src/platform/studio/store.ts")).studioStore.getState().selection; return current?.kind === "node" ? { name: current.name, part: current.part?.name ?? null } : null; });
      await until(async () => (await selection())?.part, { message: "the new item selected" });
      // Up to the master layout's header, a level per Escape (item → Breadcrumbs → PageHeader → AppShellHeader): its
      // Sections slot takes any content.
      await page.locator(".studio-viewport").focus();
      for (const name of ["Breadcrumbs", "PageHeader", "AppShellHeader"]) {
        await page.keyboard.press("Escape");
        await until(async () => { const current = await selection(); return current?.name === name && !current.part; }, { message: `the ${name} selected` }).catch(async (error) => { throw new Error(`${error.message} (selected: ${await selectedName(page)})`); });
      }
      await page.locator('#studio-right [data-slot="sections"]').getByRole("button", { name: "Add to Sections" }).click();
      await page.getByRole("option", { name: /^Search/ }).first().click();
      await until(async () => /main=\{<PageHeader\b[^]*sections=\{<Search /.test(await text()), { message: "the Main row holds the PageHeader, the Sections a Search" }).catch(async (error) => { throw new Error(`${error.message} (status: ${await statusText(page)})`); });
      // A Menu item placed outside a Sidebar still draws Figma's Menu-Item (padding and gap Small).
      await selectStack(page, id);
      await insertAsset(page, "Menu item");
      await until(async () => (await frame.locator(".zen-app-shell__main .zen-sidebar__item").count()) === 1, { message: "the Menu item in the page's Stack" });
      const spacing = await frame.locator(".zen-app-shell__main .zen-sidebar__item").first().evaluate((el) => { const style = getComputedStyle(el); return `${style.paddingLeft} ${style.columnGap}`; });
      if (spacing !== "12px 12px") throw new Error(`the row outside a Sidebar has padding/gap ${spacing}`);
      return `Breadcrumbs: ${before} → ${before + 1} items · Main: PageHeader, Sections: Search · Menu item outside a Sidebar: ${spacing}`;
    },
  },
  {
    id: "B-36", feature: "A page made before the master layout (its Screen's own Sidebar and Page header beside a template's AppShell: two Sidebars) opens with one Sidebar and one Page header, in the AppShell; Screen › Sidebar reads the AppShell's", wp: "master layout 2026-10-15",
    async run(ctx) {
      const { page, id, name } = await newPage(ctx, { device: "desktop" });
      // The folder has the page once its name is there (an earlier push would overwrite the old page written below).
      await until(async () => (folderText(ctx, id) ?? "").includes(JSON.stringify(name)), { message: "the named page in the folder" });
      await sleep(500);
      // The page as the Studio kept it before 2026-10-15 (user: "trang Dashboard tôi vừa tạo từ template bị lỗi").
      fs.writeFileSync(path.join(ctx.root, pagesDirOf(ctx.server.port), `${id}.zen.tsx`), legacyFramePage(name));
      await mineOption(page, /^Sync with the folder/);
      // The folder is watched (2026-10-16): the old page may already be moved to the master layout when it arrives, as
      // opening it does (the template's Sidebar, selectedId "dashboard", is how its text shows either way).
      await until(async () => /<Screen [^>]*\bsidebar=\{|selectedId="dashboard"/.test((await pageText(page, id)) ?? ""), { message: "the old page in the browser" }).catch(async (error) => { throw new Error(`${error.message} (browser: ${((await pageText(page, id)) ?? "").slice(0, 400).replace(/\s+/g, " ")} · folder: ${(folderText(ctx, id) ?? "").slice(0, 200).replace(/\s+/g, " ")})`); });
      await page.reload();
      const text = async () => (await pageText(page, id)) ?? "";
      await until(async () => !/<Screen [^>]*\bsidebar=\{/.test(await text()) && ((await text()).match(/<Sidebar\b/g) ?? []).length === 1 && ((await text()).match(/<PageHeader\b/g) ?? []).length === 1, { message: "the Screen's frame moved into the AppShell, one Sidebar and one Page header left" }).catch(async (error) => { throw new Error(`${error.message} (Sidebars ${((await text()).match(/<Sidebar\b/g) ?? []).length})`); });
      const frame = page.locator('[data-studio-frame="screen:screen-1"]');
      await until(async () => (await frame.locator(".zen-sidebar").count()) === 1 && (await frame.locator(".zen-page-header").count()) === 1 && (await frame.locator(".zen-app-shell").count()) === 1, { message: "one Sidebar, one Page header, one AppShell on the Screen" });
      if (!/selectedId="dashboard"/.test(await text())) throw new Error("the template's own Sidebar was not the one kept");
      await showLeftTab(page, "layers");
      await page.locator('[data-layer-id^="frame:screen:"]').first().click();
      const sidebar = inspectorRow(page, "sidebar").getByRole("switch");
      await sidebar.waitFor({ state: "visible", timeout: 5000 });
      if ((await sidebar.getAttribute("aria-checked")) !== "true") throw new Error("Screen › Sidebar reads off on the master layout");
      return "two Sidebars → one (the template's), one Page header, Screen › Sidebar on";
    },
  },
  {
    id: "B-32", feature: "Menu Item-List as Figma's flat slot (user: \"hành vi tự do này áp dụng cho mọi nơi\"): + Separator, + Section title, + an item in that section, its label edited in the Menu's Properties, the separator removed", wp: "nested items 2026-10-10",
    async run(ctx) {
      const { page, id } = await newPage(ctx, { device: "desktop" });
      const menuItems = async () => {
        const text = (await pageText(page, id)) ?? "";
        const at = text.indexOf("<Menu");
        const list = at < 0 ? "" : text.slice(at).match(/items=\{\[[\s\S]*?\]\}\s*\n?\s*\/?>/)?.[0] ?? "";
        return [...list.matchAll(/type: "(group|separator)"|label: "([^"]*)"/g)].map((match) => (match[1] ? `<${match[1]}>` : match[2])).join(" ");
      };
      await selectStack(page, id);
      await insertAsset(page, "Menu");
      await until(async () => (await selectedName(page)) === "Menu", { message: "the Menu selected" });
      const block = page.locator('#studio-right .studio-slots__slot[data-slot="items"]');
      const add = async (label) => {
        await block.getByRole("button", { name: "Add to Item list" }).click();
        await page.getByRole("menuitem", { name: label, exact: true }).click();
      };
      await add("Separator");
      await until(async () => /<separator>$/.test(await menuItems()), { message: "a separator at the end" });
      await add("Section title");
      const title = page.locator('#studio-right input[aria-label="Section title"]');
      await title.fill("Danger zone");
      await title.press("Enter");
      await until(async () => /<group> Danger zone$/.test(await menuItems()), { message: "the Danger zone group" });
      await block.getByRole("button", { name: "Add Item to Danger zone" }).click();
      await until(async () => /<group> Danger zone \w+/.test(await menuItems()), { message: "an item in Danger zone" });
      const label = page.locator('#studio-right [role="group"] [data-prop="label"] input').last();
      await label.fill("Delete project");
      await label.press("Enter");
      await until(async () => /Danger zone Delete project$/.test(await menuItems()), { message: "the grouped item renamed" });
      // The Delete key on a focused row removes it, as the trash button does.
      await block.locator("li", { hasText: "Separator" }).first().locator("button.studio-inspector__item").focus();
      await page.keyboard.press("Delete");
      await until(async () => /^Send reminder Download PDF <group> Danger zone Delete project$/.test(await menuItems()), { message: "the separator removed, the rest kept" }).catch(async (error) => { throw new Error(`${error.message} (items: ${await menuItems()})`); });
      return await menuItems();
    },
  },
  {
    id: "B-33", feature: "Several selected, everywhere (user: \"Hành vi này phải làm được ở mọi nơi trong thiết kế\"): Sidebar rows written as children ⇧A into a SidebarMenuSection; a TopNavigation action added on a page you make (proto.toast), two actions ⌘ / ⇧-clicked and ⇧A share one pill", wp: "nested items 2026-10-10",
    timeout: 60_000,
    async run(ctx) {
      const { page, id } = await newPage(ctx, { device: "desktop" });
      const frame = page.locator('[data-studio-frame="screen:screen-1"]');
      await focusScreen(page);
      // The Sidebar's empty header picks the Sidebar (B-27); its first row from Slots, the second ⇧-clicked in Layers.
      const head = await frame.locator(".zen-sidebar__header").first().boundingBox();
      await page.mouse.click(head.x + head.width / 2, head.y + head.height / 2);
      await until(async () => (await selectedName(page)) === "Sidebar", { message: "the Sidebar selected" });
      await page.locator("#studio-right .studio-slots__slot li").nth(0).locator("button.studio-inspector__item").click();
      await until(async () => (await selectedName(page)) === "SidebarMenuItem", { message: "the first row selected" });
      const rows = page.locator('.studio-layers__tree [role="treeitem"][data-kind="node"]', { hasText: "SidebarMenuItem" });
      await rows.nth(1).click({ modifiers: ["Shift"] });
      await page.locator(".studio-viewport").focus();
      await page.keyboard.press("Shift+KeyA");
      // Figma's placeholder rows (appshell-placeholder.mjs, 2026-10-26): label-1 … label-6.
      await until(async () => /<SidebarMenuSection label="Section">\s*<SidebarMenuItem id="label-1"[^>]*\/>\s*<SidebarMenuItem id="label-2"/.test((await pageText(page, id)) ?? ""), { message: "the first two rows in a SidebarMenuSection" });
      const phone = await newPage(ctx, { device: "phone" });
      await selectStack(page, phone.id);
      await insertAsset(page, "Top navigation");
      await until(async () => (await selectedName(page)) === "TopNavigation", { message: "the TopNavigation selected" });
      await page.locator('#studio-right .studio-slots__slot[data-slot="trailing"]').getByRole("button", { name: /^Add Action/ }).click();
      const trailing = async () => ((await pageText(page, phone.id)) ?? "").match(/trailing=\{\[[\s\S]*?\]\}/)?.[0] ?? "";
      await until(async () => /label: "Share", onClick: proto\.toast/.test(await trailing()), { message: "a second action with proto.toast" }).catch(async (error) => { throw new Error(`${error.message} (status: ${await statusText(page)})`); });
      const press = async (label, keys) => {
        const box = await page.locator(`[data-studio-frame^="screen:"] button[aria-label="${label}"]`).first().boundingBox();
        for (const key of keys) await page.keyboard.down(key);
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        for (const key of [...keys].reverse()) await page.keyboard.up(key);
        await sleep(400);
      };
      // The new action may be selected after its add: start from New task (its own panel names it).
      const onNewTask = async () => (await selectedName(page)).startsWith("Action · in ") && /New task · 1 of/.test(await page.locator("#studio-right").innerText());
      for (let k = 0; k < 4 && !(await onNewTask()); k++) await press("New task", ["ControlOrMeta"]);
      await until(onNewTask, { message: "New task selected" });
      await press("Share", ["Shift"]);
      await until(async () => (await selectedName(page)).startsWith("2 Actions"), { message: "2 Actions selected" });
      await page.locator(".studio-viewport").focus();
      await page.keyboard.press("Shift+KeyA");
      await until(async () => (await trailing()).match(/group: "new-task"/g)?.length === 2, { message: "both actions in one group" }).catch(async (error) => { throw new Error(`${error.message} (${(await trailing()).replace(/\s+/g, " ").slice(0, 300)})`); });
      return "Sidebar rows → SidebarMenuSection · TopNavigation: + Action (proto.toast) · 2 selected → ⇧A → one pill";
    },
  },
  {
    id: "B-31", feature: "Pages list: a double-click renames a page or a folder in place (user: \"cho phép double click sửa tên folder, project trực tiếp trên list\"); Escape keeps the name", wp: "pages 2026-10-10",
    async run(ctx) {
      const { page, id, name } = await newPage(ctx);
      await showLeftTab(page, "pages");
      const field = page.locator("#studio-left input.studio-pages__rename");
      await page.locator("#studio-left .studio-pages__row", { hasText: name }).first().dblclick();
      await field.fill(`${name} v2`);
      await field.press("Enter");
      await until(async () => (await pageText(page, id))?.includes(JSON.stringify(`${name} v2`)), { message: "the page renamed" });
      await page.locator("#studio-left .studio-pages__row", { hasText: `${name} v2` }).first().dblclick();
      await field.fill("Not this");
      await field.press("Escape");
      await sleep(300);
      if (!(await pageText(page, id))?.includes(JSON.stringify(`${name} v2`))) throw new Error("Escape changed the name");
      await page.locator("#studio-left").getByRole("button", { name: "New folder" }).first().click();
      const dialog = page.getByRole("dialog", { name: "New folder" });
      const folder = `Flows ${Date.now().toString(36)}`;
      await dialog.getByLabel("Name").fill(folder);
      await dialog.getByRole("button", { name: "Create folder" }).click();
      const folderRow = page.locator("#studio-left .studio-folder__row", { hasText: folder }).first();
      await folderRow.dblclick();
      await field.fill(`${folder} v2`);
      await field.press("Enter");
      await until(async () => (await page.locator("#studio-left .studio-folder__row", { hasText: `${folder} v2` }).count()) === 1, { message: "the folder renamed" });
      // The Delete key (user: "xoá nên cho phép bấm phím xoá trên bàn phím"): a folder asks first, a page goes to Trash.
      const renamedRow = page.locator("#studio-left .studio-folder__row", { hasText: `${folder} v2` }).first();
      await renamedRow.focus();
      await page.keyboard.press("Delete");
      const ask = page.getByRole("alertdialog", { name: new RegExp(`Delete “${folder} v2”`) });
      await ask.waitFor({ state: "visible", timeout: 4000 });
      await ask.getByRole("button", { name: "Cancel" }).click();
      const pageRow = page.locator("#studio-left .studio-pages__row", { hasText: `${name} v2` }).first();
      await pageRow.focus();
      await page.keyboard.press("Delete");
      await until(async () => (await page.locator("#studio-left .studio-pages__row", { hasText: `${name} v2` }).count()) === 0, { message: "the page moved to Trash by Delete" });
      return "page renamed in place (Escape keeps it) · folder renamed in place · Delete: the folder asks, the page goes to Trash";
    },
  },
  {
    id: "B-29", feature: "Nested items: ⌘-click on a crumb or a tab selects that item (user: \"Không chỉnh được props của nested\"); a crumb's own Emphasis / Dash write that crumb (Figma's Item-List instance), a tab's Label its item and its Variant (passed by Tabs) the owner", wp: "nested items 2026-10-10",
    async run(ctx) {
      const { page, id } = await newPage(ctx, { device: "desktop" });
      const frame = page.locator('[data-studio-frame="screen:screen-1"]');
      const text = async () => (await pageText(page, id)) ?? "";
      for (const label of ["Breadcrumbs", "Tab bar"]) {
        await selectStack(page, id);
        await insertAsset(page, label);
      }
      // Two Breadcrumbs: the AppShell header's Master › Child and the one inserted.
      await until(async () => (await frame.locator(".zen-breadcrumbs").count()) === 2 && (await frame.locator('.zen-tabs [role="tab"]').count()) === 2, { message: "a Breadcrumbs and a Tab bar on the Screen" });
      await focusScreen(page);
      // ⌘-click selects the owner, a second ⌘-click on the selected owner its item (Figma's deep select).
      // The item's heading: "Tab · in Item-List of Tabs" (the owner's is "Tabs").
      const pickItem = async (locator, heading) => {
        const isItem = async () => (await selectedName(page)).startsWith(`${heading} · in `);
        for (let k = 0; k < 3 && !(await isItem()); k++) {
          const box = await locator.boundingBox();
          if (!box) throw new Error(`no box for the ${heading}`);
          await page.keyboard.down("ControlOrMeta");
          await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
          await page.keyboard.up("ControlOrMeta");
          await sleep(500);
        }
        await until(isItem, { message: `the ${heading} selected` }).catch(async (error) => { throw new Error(`${error.message} (selected: ${await selectedName(page)})`); });
      };
      // A crumb: its own Emphasis (that crumb only), and its Dash, on while unset because a crumb follows it.
      await pickItem(frame.locator(".zen-breadcrumb__label", { hasText: "Projects" }).first(), "Item");
      await until(() => inspectorRow(page, "emphasis").count(), { message: "Emphasis on the crumb" });
      await pickOption(page, "emphasis", "medium");
      await until(async () => /\{ id: "projects", label: "Projects", emphasis: "medium" \}/.test(await text()), { message: 'the crumb { …, emphasis: "medium" } in the page' }).catch(async (error) => { throw new Error(`${error.message} (${(await text()).match(/<Breadcrumbs [^<]*/)?.[0]}; status: ${await statusText(page)})`); });
      const dash = inspectorRow(page, "dash").getByRole("switch");
      if ((await dash.getAttribute("aria-checked")) !== "true") throw new Error("Dash reads off on a crumb a chevron follows");
      await dash.click();
      await until(async () => /emphasis: "medium", dash: false \}/.test(await text()), { message: "the crumb's dash: false in the page" });
      await until(async () => (await frame.locator(".zen-breadcrumbs").last().locator(".zen-breadcrumbs__item").first().locator(".zen-breadcrumbs__separator").count()) === 0, { message: "no chevron after the first crumb" });
      // A tab: found by its key (Tabs passes the fields one by one), its Label writes the item, Variant writes Tabs.
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
      await pickItem(frame.locator('.zen-tabs [role="tab"]', { hasText: "Activity" }).first(), "Tab");
      const label = inspectorRow(page, "label").locator("input").first();
      await label.fill("History");
      await label.press("Enter");
      await until(async () => /\{ id: "activity", label: "History" \}/.test(await text()), { message: '{ id: "activity", label: "History" } in the page' }).catch(async (error) => { throw new Error(`${error.message} (${(await text()).match(/<Tabs [^<]*/)?.[0]}; status: ${await statusText(page)})`); });
      await pickItem(frame.locator('.zen-tabs [role="tab"]', { hasText: "History" }).first(), "Tab");
      await pickOption(page, "variant", "Subtle");
      await until(async () => /<Tabs [^<]*variant="subtle"/.test(await text()), { message: '<Tabs … variant="subtle"> in the page' }).catch(async (error) => { throw new Error(`${error.message} (status: ${await statusText(page)})`); });
      return "crumb › Emphasis medium + Dash off → that crumb · tab › Label History → its item · tab › Variant Subtle → Tabs variant";
    },
  },
  {
    id: "B-38", feature: "New page › Empty page: one Screen with nothing in it (no app frame, no Stack), as Figma's new frame (user: \"cho phép tạo trang frame trống hoàn toàn\")", wp: "header slots 2026-10-16",
    async run(ctx) {
      const { page } = await ctx.studio();
      const from = page.url();
      await showLeftTab(page, "pages");
      await openStudioSpace(page);
      await page.locator("#studio-left").getByRole("button", { name: "New page", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "New page" });
      await dialog.waitFor({ state: "visible", timeout: 5000 });
      // Empty page is the default (user 2026-10-18: the AppShell is not made by default).
      if (!(await dialog.getByRole("radio", { name: /Empty page/ }).isChecked())) throw new Error("Empty page is not the default start");
      await dialog.getByText("Empty page", { exact: true }).click();
      await dialog.getByRole("button", { name: "Create page" }).click();
      await until(async () => page.url() !== from && /page=local%3A/.test(page.url()) && (await page.locator('[data-studio-frame^="screen:"]').count()) > 0, { message: "the new page on the canvas" });
      const id = decodeURIComponent(new URL(page.url()).searchParams.get("page")).replace(/^local:/, "");
      const text = (await pageText(page, id)) ?? "";
      if (!/<Screen [^>]*device="desktop" width=\{1512\} height=\{982\} \/>/.test(text)) throw new Error(`the Screen is not empty: ${text.slice(text.indexOf("<Board>"), text.indexOf("</Board>")).replace(/\s+/g, " ")}`);
      if (/<AppShell|<Stack|<Text|topNavigation|bottomNavigation/.test(text)) throw new Error("the empty page came with an app frame or content");
      const frame = page.locator('[data-studio-frame^="screen:"]').first();
      if (await frame.locator('[data-zen-name]:not([data-zen-name="Screen"])').count()) throw new Error("the empty Screen draws layers");
      return "Empty page → <Screen … />, nothing drawn";
    },
  },
  {
    id: "B-39", feature: "A header slot holding one layer takes a second one (a prop holds several layers, <>…</>): ⌘D on the top bar's Search makes two Searches in the bar; ⌘Z takes the copy back", wp: "header slots 2026-10-16",
    async run(ctx) {
      const { page, id, text } = await seededPage(ctx, headerSlotsPage, /\bactions=\{<>/);
      await focusScreen(page);
      await clickNamed(page, id, "Search");
      await until(async () => (await selectedName(page)) === "Search", { message: "the Search selected" });
      await page.keyboard.press("ControlOrMeta+KeyD");
      await until(async () => /leading=\{<>\s*<Search[^]*<Search[^]*<\/>\}/.test(await text()), { message: "two Searches in the top bar's prop" }).catch(async (error) => { throw new Error(`${error.message} (status: ${await statusText(page)})`); });
      const bar = page.locator('[data-studio-frame="screen:screen-1"] .zen-app-shell__header');
      await until(async () => (await bar.locator(".zen-search").count()) === 2, { message: "two Searches drawn in the bar" });
      await page.keyboard.press("ControlOrMeta+KeyZ");
      // The top bar's prop holds one Search again (the linked phone bar draws its own copy in its control bar since 2026-10-25).
      await until(async () => /leading=\{<Search aria-label="Search" placeholder="Search expenses" \/>\}/.test(await text()) && !/leading=\{<>/.test(await text()), { message: "⌘Z: one Search again" });
      return "⌘D in a one-layer slot → <>Search Search</> in the bar; ⌘Z → one";
    },
  },
  {
    id: "B-40", feature: "Hide a layer as Figma's eye: ⇧⌘H on the Badge in the top bar's actions writes hidden, the canvas leaves it out and Layers lists it dimmed; its eye shows it again. hidden=\"mobile\" / \"desktop\" draw on the other layout only", wp: "header slots 2026-10-16",
    async run(ctx) {
      const { page, id, text } = await seededPage(ctx, headerSlotsPage, /\bactions=\{<>/);
      const desktop = page.locator('[data-studio-frame="screen:screen-1"]');
      const phone = page.locator('[data-studio-frame="screen:screen-2"]');
      const words = async (frame) => (await frame.innerText()).replace(/\s+/g, " ");
      await until(async () => (await words(desktop)).includes("Desktop only") && !(await words(desktop)).includes("Phone only") && (await words(phone)).includes("Phone only") && !(await words(phone)).includes("Desktop only"), { message: "each layout draws its own Text" });
      await focusScreen(page);
      await clickNamed(page, id, "Badge");
      await until(async () => (await selectedName(page)) === "Badge", { message: "the Badge selected" });
      await page.keyboard.press("ControlOrMeta+Shift+KeyH");
      await until(async () => /<Badge [^>]*\bhidden\b/.test(await text()), { message: "<Badge … hidden> in the page" }).catch(async (error) => { throw new Error(`${error.message} (status: ${await statusText(page)})`); });
      await until(async () => (await desktop.locator('[data-zen-name="Badge"]').count()) === 0, { message: "the Badge not drawn" });
      await showLeftTab(page, "layers");
      const row = page.locator('.studio-layers__row[data-hidden="true"]').filter({ hasText: "Badge" }).first();
      await row.waitFor({ state: "visible", timeout: 5000 }).catch(() => { throw new Error("no dimmed Badge row in Layers"); });
      await row.hover();
      await row.locator(".studio-layers__eye").click();
      await until(async () => !/<Badge [^>]*\bhidden\b/.test(await text()) && (await desktop.locator('[data-zen-name="Badge"]').count()) === 1, { message: "the eye shows the Badge again" });
      return "⇧⌘H → hidden, not drawn, dimmed row in Layers; eye → back; mobile/desktop-only Texts on their layout";
    },
  },
  {
    id: "B-41", feature: "Screen › Top bar actions off hides the slot and keeps its three layers (hiddenSlots, Figma's boolean); on brings the same layers back, not a starting AppShellAccount", wp: "header slots 2026-10-16",
    async run(ctx) {
      const { page, text } = await seededPage(ctx, headerSlotsPage, /\bactions=\{<>/);
      await showLeftTab(page, "layers");
      await page.locator('[data-layer-id="frame:screen:screen-1"]').click();
      const toggle = inspectorRow(page, "actions").getByRole("switch");
      await toggle.waitFor({ state: "visible", timeout: 5000 });
      if ((await toggle.getAttribute("aria-checked")) !== "true") throw new Error("Top bar actions reads off");
      await toggle.click();
      await until(async () => /hiddenSlots=\{\["actions"\]\}/.test(await text()), { message: "hiddenSlots on the AppShellHeader" }).catch(async (error) => { throw new Error(`${error.message} (status: ${await statusText(page)})`); });
      if (!/<Badge[^>]*>Pro<\/Badge>/.test(await text()) || !/<AppShellAccount name="Khoa Dang"/.test(await text())) throw new Error("switching off removed the layers");
      const desktop = page.locator('[data-studio-frame="screen:screen-1"]');
      await until(async () => (await desktop.locator(".zen-app-shell-header__actions").count()) === 0, { message: "the actions not drawn" });
      await toggle.click();
      await until(async () => !/hiddenSlots/.test(await text()) && (await desktop.locator(".zen-app-shell-header__actions [data-zen-name]").count()) === 3, { message: "the same three layers back" });
      // In the AppShellHeader's actions (the linked phone bar keeps its own copy of the account, component-usage-rules §17).
      const actions = async () => (await text()).match(/\bactions=\{<>[^]*?<\/>\}/)?.[0] ?? "";
      if (((await actions()).match(/<AppShellAccount\b/g) ?? []).length !== 1) throw new Error("switching on added a starting account");
      return "off → hiddenSlots, layers kept; on → the same three";
    },
  },
  {
    id: "B-42", feature: "A Screen on its master layout gets its phone header drawn from the desktop's as the page opens (component-usage-rules §17): the PageHeader title as the large title, the account in leading, New invoice as +, Notifications with its dot; the Sidebar's rows as the Bottom Navigation; both linked", wp: "responsive header 2026-10-16",
    async run(ctx) {
      const { page, text } = await seededPage(ctx, phoneHeaderPage, /<Screen id="screen-2"/);
      await until(async () => (screenCode(await text(), "screen-1").match(/phoneLinked=/g) ?? []).length === 1 && /phoneLinked=\{\["topNavigation", ?"bottomNavigation"\]\}/.test(screenCode(await text(), "screen-2")), { message: "both Screens' phone parts linked" }).catch(async (error) => { throw new Error(`${error.message} (${screenCode(await text(), "screen-2").slice(0, 300).replace(/\s+/g, " ")})`); });
      const code = screenCode(await text(), "screen-2");
      if (!/topNavigation=\{<TopNavigation type="alt" title="Invoices" largeTitle="Invoices" leading=\{<AppShellAccount name="Khoa Dang" \/>\}/.test(code)) throw new Error(`the bar is not the desktop's: ${code.slice(0, 400).replace(/\s+/g, " ")}`);
      if (!/label: "New invoice"/.test(code) || !/label: "Notifications", dot: true/.test(code)) throw new Error("the + action or the notifications dot is missing");
      if (!/bottomNavigation=\{<BottomNavigation value="invoices" showLabels items=\{\[\{ id: "home"[^\]]*\{ id: "projects"[^\]]*\{ id: "invoices"/.test(code)) throw new Error("the Bottom Navigation is not the Sidebar's rows");
      const phone = page.locator('[data-studio-frame="screen:screen-2"]');
      await until(async () => (await phone.locator(".zen-top-nav").count()) === 1 && /Invoices/.test(await phone.locator(".zen-top-nav").innerText()) && (await phone.locator(".zen-bottom-nav, nav[aria-label]").count()) > 0, { message: "the phone draws its bar and its Bottom Navigation" });
      const desktop = page.locator('[data-studio-frame="screen:screen-1"]');
      if (await desktop.locator(".zen-top-nav").count()) throw new Error("the desktop Screen draws the phone bar");
      return "phone parts drawn from the desktop header, linked; the phone shows them, the desktop does not";
    },
  },
  {
    id: "B-43", feature: "Linked phone parts follow the desktop: a new PageHeader title redraws the bar; the bar edited on the phone becomes its own (off the linked list, the desktop leaves it alone); Screen › Reset to desktop links it again", wp: "responsive header 2026-10-16",
    async run(ctx) {
      const { page, id, text } = await seededPage(ctx, phoneHeaderPage, /<Screen id="screen-2"/);
      await until(async () => /phoneLinked=/.test(screenCode(await text(), "screen-2")), { message: "the phone parts linked" });
      // The desktop's title: the desktop Screen's PageHeader (a phone draws none: its bar holds the title).
      await focusScreen(page);
      if (await page.locator(`[data-studio-frame="screen:screen-2"] [data-zen-name="PageHeader"]`).count()) throw new Error("the phone draws the PageHeader beside its bar");
      await clickNamed(page, id, "PageHeader");
      await until(async () => (await selectedName(page)) === "PageHeader", { message: "the PageHeader selected" });
      const title = inspectorRow(page, "title").locator("input, textarea").first();
      await title.waitFor({ state: "visible", timeout: 5000 }).catch(async () => { throw new Error(`no title field for the PageHeader (rows: ${(await page.locator("#studio-right [data-prop]").evaluateAll((els) => els.map((el) => el.getAttribute("data-prop")))).join(", ")})`); });
      await title.fill("Billing");
      await title.press("Enter");
      const barOf = async (screen) => screenCode(await text(), screen).match(/topNavigation=\{<TopNavigation[^]*?\/>\}/)?.[0] ?? "";
      await until(async () => /title="Billing" largeTitle="Billing"/.test(await barOf("screen-1")), { message: "the linked bar follows the desktop title" }).catch(async (error) => { throw new Error(`${error.message} (${(await barOf("screen-1")).slice(0, 200)})`); });
      const phoneBar = () => barOf("screen-2");
      // The bar edited on the phone (its Layers row).
      await showLeftTab(page, "layers");
      const navRow = page.locator('.studio-layers__row[data-kind="node"]').filter({ hasText: /^TopNavigation/ }).first();
      await navRow.waitFor({ state: "visible", timeout: 5000 }).catch(async () => { throw new Error(`no TopNavigation row in Layers (rows: ${(await page.locator(".studio-layers__row").allInnerTexts()).slice(0, 30).join(" · ").replace(/\s+/g, " ")})`); });
      await navRow.click();
      await until(async () => (await selectedName(page)) === "TopNavigation", { message: "the TopNavigation selected" });
      // Its type set on the phone (compact): the person's own bar from now on.
      await pickOption(page, "type", /^compact$/i).catch(async (error) => { throw new Error(`Type › Compact: ${error.message.split("\n")[0]} (row: ${(await inspectorRow(page, "type").innerText().catch(() => "?")).replace(/\s+/g, " ").slice(0, 120)}; options: ${(await page.getByRole("option").allInnerTexts().catch(() => [])).join(" · ").slice(0, 200)})`); });
      await until(async () => /type="compact"/.test(await phoneBar()) && /phoneLinked=\{\["bottomNavigation"\]\}/.test(screenCode(await text(), "screen-2")), { message: "the bar is the person's own (off the linked list)" }).catch(async (error) => { throw new Error(`${error.message} (${screenCode(await text(), "screen-2").match(/phoneLinked=\{[^}]*\}/)?.[0]}; bar ${(await phoneBar()).slice(0, 80)})`); });
      // Reset to desktop (Screen section).
      await page.locator('[data-layer-id="frame:screen:screen-2"]').click();
      const reset = page.locator("#studio-right").getByRole("button", { name: "Reset to desktop" }).first();
      await reset.waitFor({ state: "visible", timeout: 5000 }).catch(() => { throw new Error("no Reset to desktop in the Screen section"); });
      await reset.click();
      await until(async () => /title="Invoices" largeTitle="Invoices"/.test(await phoneBar()) && /phoneLinked=\{\[[^\]]*"topNavigation"/.test(screenCode(await text(), "screen-2")), { message: "Reset to desktop: the bar follows its desktop again" });
      return "desktop title → its bar; the phone's bar set to Compact → its own; Reset to desktop → linked again";
    },
  },
  {
    id: "B-47", feature: "A Table cell's Content takes the project's own component set, one instance per value (Figma's Content slot): Content → Status writes the column's cells from the set's variants, the cells draw them, and the cell's Value picks among them", wp: "table cells 2026-10-24", timeout: 60_000,
    async run(ctx) {
      const { page, id, text } = await seededPage(ctx, statusSetPage, /<ComponentSet id="status"/);
      await focusScreen(page);
      await selectTableCell(page, "t1::status");
      await pickOption(page, "content", "Status");
      await until(async () => /cells: \{ "To do": <Use of="status" variant=\{\{ "?Status"?: "To do" \}\} \/>, "?Doing"?: <Use of="status" variant=\{\{ "?Status"?: "Doing" \}\} \/>, "?Done"?: <Use of="status" variant=\{\{ "?Status"?: "Done" \}\} \/> \}/.test(await text()), { message: "the column's cells: one Status instance per variant" })
        .catch(async (error) => { throw new Error(`${error.message} (status: ${await statusText(page)}; column: ${/\{ id: "status"[^\n]*?\}\] rows/.exec(await text())?.[0]?.slice(0, 300)})`); });
      // The cells draw the instances: row 1 Doing (blue), row 2 Done (green).
      const tone = (row) => page.locator(`[data-studio-frame="screen:screen-1"] td.zen-table__cell[data-cell="${row}::status"] .zen-badge`).first().getAttribute("data-tone");
      await until(async () => (await tone("t1")) === "blue" && (await tone("t2")) === "green", { message: "the cells draw their value's Status instance" });
      // The cell's Value is one of the set's values: Done swaps the instance, as Figma swaps the variant.
      await pickOption(page, "value-status", "Done");
      await until(async () => /\{ id: "t1", title: "Agenda", status: "Done" \}/.test(await text()) && (await tone("t1")) === "green", { message: "row 1's value Done, its cell the Done instance" });
      return "Cell › Content → Status: cells = 3 instances; cells draw Doing/Done; Value → Done swaps row 1's instance";
    },
  },
  {
    id: "B-48", feature: "An instance put into a Table cell's slot as in Figma: a Cell selected, the Status set from Assets goes into its Content slot (the column takes the set, the row keeps a value a variant names); a value no variant names takes the set's first; a drag of the set onto a cell does the same", wp: "table cells 2026-10-24", timeout: 60_000,
    async run(ctx) {
      // The page's rows: t1 Doing, t2 Done. A third value no variant names shows the fallback.
      const { page, text } = await seededPage(ctx, (title) => statusSetPage(title).replace('{ id: "t2", title: "Minutes", status: "Done" }', '{ id: "t2", title: "Minutes", status: "Done" }, { id: "t3", title: "Roadmap", status: "Late" }'), /<ComponentSet id="status"/);
      await focusScreen(page);
      await selectTableCell(page, "t1::status");
      await showLeftTab(page, "assets");
      const tile = page.locator("#studio-left").getByRole("button", { name: "Status, component set", exact: true });
      await tile.waitFor({ state: "visible", timeout: 5000 });
      await tile.click();
      await until(async () => /cells: \{ "To do": <Use of="status"/.test(await text()), { message: "the column took the Status set" })
        .catch(async (error) => { throw new Error(`${error.message} (status: ${await statusText(page)})`); });
      const t = await text();
      if (!/\{ id: "t1", title: "Agenda", status: "Doing" \}/.test(t)) throw new Error("row 1 kept its value (Doing names a variant)");
      const tone = (row) => page.locator(`[data-studio-frame="screen:screen-1"] td.zen-table__cell[data-cell="${row}::status"] .zen-badge`).first().getAttribute("data-tone");
      await until(async () => (await tone("t1")) === "blue" && (await tone("t2")) === "green", { message: "the cells draw their Status instances" });
      // A drag of the set onto row 3 (Late, no variant): the row takes the set's first value, To do.
      const target = await page.locator(`[data-studio-frame="screen:screen-1"] td.zen-table__cell[data-cell="t3::status"]`).boundingBox();
      const from = await tile.boundingBox();
      await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
      await page.mouse.down();
      await page.mouse.move(target.x + 30, target.y + target.height / 2, { steps: 8 });
      await page.mouse.move(target.x + 32, target.y + target.height / 2, { steps: 2 });
      await page.mouse.up();
      await until(async () => /\{ id: "t3", title: "Roadmap", status: "To do" \}/.test(await text()), { message: "row 3 took the set's first value" })
        .catch(async (error) => { throw new Error(`${error.message} (status: ${await statusText(page)})`); });
      await until(async () => (await tone("t3")) === "neutral", { message: "row 3 draws the To do instance" });
      return "Cell selected + Status from Assets → cells = the set, row 1 keeps Doing; drag onto row 3 (Late) → To do";
    },
  },
  {
    id: "B-50", feature: "Insert like Figma (UX review 2026-10-27 §2.4, decision A): on an Empty page, Assets › Metric card ×3 land at their own size, each beside the last with the page gap (16) from the page margin (24), floating in the Screen (no 1512 px blocks); the new card is selected", wp: "first view + insert 2026-10-27", timeout: 60_000,
    async run(ctx) {
      const { page, id } = await emptyPage(ctx);
      let text = "";
      for (let n = 0; n < 3; n += 1) text = await insertFromAssets(page, id, "Metric card", "MetricCard");
      const boxes = text.match(/<Box position="absolute" insetLeft=\{(\d+)\} insetTop=\{(\d+)\}>\s*<MetricCard /g) ?? [];
      if (boxes.length !== 3) throw new Error(`${boxes.length} floating MetricCard boxes in the text: ${text.slice(text.indexOf("<Screen"), text.indexOf("</Screen>")).replace(/\s+/g, " ").slice(0, 400)}`);
      const drawn = await floatingLayers(page);
      if (drawn.flowing) throw new Error(`${drawn.flowing} layer(s) flow in the Screen (full width)`);
      const [a, b, c] = drawn.layers;
      if (drawn.layers.length !== 3 || a.name !== "MetricCard") throw new Error(`drawn: ${JSON.stringify(drawn.layers)}`);
      if (a.x !== 24 || a.y !== 24) throw new Error(`the first card is at (${a.x}, ${a.y}), not the page margin (24, 24)`);
      if (a.width >= drawn.width / 2) throw new Error(`the card is ${a.width} px wide: stretched`);
      for (const [prev, next] of [[a, b], [b, c]]) {
        if (next.x !== prev.x + prev.width + 16 || next.y !== prev.y) throw new Error(`not beside with the page gap: ${JSON.stringify([prev, next])}`);
      }
      const selected = (await selectedSrc(page))[0] ?? null;
      const third = locOfTag(text, "MetricCard", 2);
      if (!selected || !selected.endsWith(`:${third}`)) throw new Error(`selected ${selected}, not the new MetricCard at ${third}`);
      return `three cards ${a.width} × ${a.height} at x ${a.x}, ${b.x}, ${c.x} (gap 16, margin 24); the third selected`;
    },
  },
  {
    id: "B-51", feature: "Insert like Figma: a Chart card beside the cards takes the widget width (a third of the content row, 477 on 1512: its plot has no width of its own); a Table that would pass the right margin starts a new row at the margin, the gap under the lowest layer", wp: "first view + insert 2026-10-27", timeout: 90_000,
    async run(ctx) {
      const { page, id } = await emptyPage(ctx);
      for (let n = 0; n < 3; n += 1) await insertFromAssets(page, id, "Metric card", "MetricCard");
      let text = await insertFromAssets(page, id, "Chart card", "ChartCard");
      if (!/<Box position="absolute" insetLeft=\{\d+\} insetTop=\{24\} width=\{477\}>\s*<ChartCard /.test(text)) throw new Error(`the Chart card's Box has no widget width: ${text.match(/<Box[^>]*>\s*<ChartCard/)?.[0] ?? "no Box"}`);
      let drawn = await floatingLayers(page);
      const chart = drawn.layers[3];
      const third = drawn.layers[2];
      if (!chart || chart.name !== "ChartCard" || chart.x !== third.x + third.width + 16 || chart.y !== 24 || chart.width !== 477) throw new Error(`the chart card: ${JSON.stringify(chart)}, third card ${JSON.stringify(third)}`);
      text = await insertFromAssets(page, id, "Table", "Table");
      drawn = await floatingLayers(page);
      const table = drawn.layers[4];
      const lowest = Math.max(...drawn.layers.slice(0, 4).map((layer) => layer.y + layer.height));
      if (!table || table.name !== "Table") throw new Error(`no floating Table: ${JSON.stringify(drawn.layers)}`);
      if (table.x !== 24 || Math.abs(table.y - (lowest + 16)) > 1) throw new Error(`the Table is at (${table.x}, ${table.y}); a new row at the margin would be (24, ${lowest + 16})`);
      if (table.width >= drawn.width - 48) throw new Error(`the Table is ${table.width} px wide: stretched`);
      return `chart card at x ${chart.x} width 477; Table on a new row at (24, ${table.y}), ${table.width} wide`;
    },
  },
  {
    id: "B-52", feature: "Insert with nothing selected: an Empty page's first insert lands at the page margin corner; Escape, then a Button lands beside the frame's last layer; ⌘Z takes one insert back at a time (one undo step each, the Box with it)", wp: "first view + insert 2026-10-27", timeout: 60_000,
    async run(ctx) {
      const { page, id } = await emptyPage(ctx);
      await page.locator(".studio-viewport").focus();
      await page.keyboard.press("Escape");
      await insertFromAssets(page, id, "Metric card", "MetricCard");
      await page.locator(".studio-viewport").focus();
      // Escape climbs to the card's Box first (gestures, 2026-10-27), then clears the selection.
      for (let k = 0; k < 4 && (await selectedSrc(page)).length; k++) { await page.keyboard.press("Escape"); await sleep(150); }
      await until(async () => (await selectedSrc(page)).length === 0, { message: "nothing selected" });
      const text = await insertFromAssets(page, id, "Button", "Button");
      if (!/<Box position="absolute" insetLeft=\{\d+\} insetTop=\{24\}>\s*<Button /.test(text)) throw new Error("the Button does not float in a Box of its own");
      const drawn = await floatingLayers(page);
      const [card, button] = drawn.layers;
      if (!button || button.name !== "Button" || button.x !== card.x + card.width + 16 || button.y !== card.y) throw new Error(`the Button is at ${JSON.stringify(button)}, the card ${JSON.stringify(card)}`);
      await page.locator(".studio-viewport").focus();
      await page.keyboard.press("Meta+z");
      await until(async () => !/<Button\b/.test((await pageText(page, id)) ?? "") && !/<Box[^>]*>\s*<\/Box>/.test((await pageText(page, id)) ?? ""), { message: "the Button and its Box gone after one ⌘Z" });
      if (!/<MetricCard\b/.test((await pageText(page, id)) ?? "")) throw new Error("the first ⌘Z also took the Metric card");
      await page.keyboard.press("Meta+z");
      await until(async () => /<Screen [^>]*\/>/.test((await pageText(page, id)) ?? ""), { message: "the Screen empty again after the second ⌘Z" });
      return `card at (${card.x}, ${card.y}), Button beside at x ${button.x}; two ⌘Z back to the empty Screen`;
    },
  },
  {
    id: "B-53", feature: "Inside a layout the layout's rule stays: with the Text in a page's Stack selected, Assets › Metric card goes right after it in the Stack (no floating Box, no position)", wp: "first view + insert 2026-10-27", timeout: 60_000,
    async run(ctx) {
      // A new Screen starts empty (walk W-56): the page holds the Text the person added.
      const { page, id } = await seededPage(ctx, (title) => withStarter(newPageText({ title, device: "desktop", chrome: true })), /Start building here/);
      await focusScreen(page);
      await clickNamed(page, id, "Text");
      await until(async () => /:\d+:\d+$/.test((await selectedSrc(page))[0] ?? ""), { message: "the Text selected" });
      const text = await insertFromAssets(page, id, "Metric card", "MetricCard");
      const stack = text.slice(text.indexOf("<Stack"), text.indexOf("</Stack>"));
      if (!/<Text [^>]*>[^<]*<\/Text>\s*<MetricCard /.test(stack)) throw new Error(`the MetricCard is not right after the Text in the Stack: ${stack.replace(/\s+/g, " ").slice(0, 300)}`);
      if (/position="absolute"/.test(text)) throw new Error("the insert floated inside a layout");
      const selected = (await selectedSrc(page))[0] ?? null;
      if (!selected || !selected.endsWith(`:${locOfTag(text, "MetricCard")}`)) throw new Error(`selected ${selected}, not the new MetricCard`);
      return "MetricCard after the Text in the Stack, in flow, selected";
    },
  },
  {
    id: "B-55", feature: "A component dragged from Assets onto the empty canvas lands as Figma's loose instance: a layer on the canvas at the pointer, outside any frame (a <Layer> holding the Button as it is, no frame or floating Box), its layer selected; one ⌘Z takes it back (user 2026-10-28: kéo component ra canvas trống; 2026-11-20: không đặt ở ngoài frame được)", wp: "bug 2026-10-28, loose layers 2026-11-20",
    async run(ctx) {
      const { page, id } = await emptyPage(ctx);
      const before = (await pageText(page, id)) ?? "";
      const shown = await dragAssetToBoard(page, "Button");
      if (!/on the canvas/.test(shown)) throw new Error(`the drag over the empty canvas says "${shown}"`);
      let added = null;
      await until(async () => {
        added = layersOf((await pageText(page, id)) ?? "").find((layer) => !before.includes(`id="${layer.id}"`)) ?? null;
        return Boolean(added);
      }, { timeout: 6000, message: "a new layer on the canvas holding the Button" });
      if (!/^<Button\b[^>]*>[^<]*<\/Button>$/.test(added.inner)) throw new Error(`the Layer holds: ${added.inner.slice(0, 160)}`);
      if (screensOf((await pageText(page, id)) ?? "").length !== screensOf(before).length) throw new Error("a frame was added too");
      // No frame of its own: as big as the Button, no fill, no name on the canvas; the Button is selected.
      const drawn = await page.locator(`[data-studio-frame="layer:${added.id}"]`).evaluate((frame) => {
        const button = frame.querySelector(".zen-button");
        return { frame: [frame.offsetWidth, frame.offsetHeight], button: button ? [button.offsetWidth, button.offsetHeight] : null, fill: getComputedStyle(frame).backgroundColor };
      });
      if (!drawn.button || drawn.frame[0] !== drawn.button[0] || drawn.frame[1] !== drawn.button[1]) throw new Error(`the layer on the canvas is ${drawn.frame.join(" × ")} for a ${drawn.button?.join(" × ")} Button`);
      if (!/rgba\(0, 0, 0, 0\)|transparent/.test(drawn.fill)) throw new Error(`the layer on the canvas has a fill: ${drawn.fill}`);
      if (await page.locator(".studio-frame-label").filter({ hasText: /^Button$/ }).count()) throw new Error("the layer on the canvas shows a frame name");
      const button = locOfTag((await pageText(page, id)) ?? "", "Button");
      await until(async () => ((await selectedSrc(page))[0] ?? "").endsWith(`:${button}`), { timeout: 3000, message: `the Button (${button}) selected, a top-level row in Layers` }).catch(async (error) => { throw new Error(`${error.message}, not ${(await selectedSrc(page))[0] ?? "nothing"}`); });
      await page.locator(".studio-viewport").focus();
      await page.keyboard.press("ControlOrMeta+z");
      await until(async () => ((await pageText(page, id)) ?? "") === before, { timeout: 4000, message: "one ⌘Z takes the layer back" });
      return `"${shown}" · <Layer ${added.id} x=${added.x} y=${added.y}> holds the Button, ${drawn.frame.join(" × ")}, selected · one ⌘Z`;
    },
  },
  {
    id: "B-56", feature: "A component that fills its container, dragged onto the empty canvas, lands as a layer on the canvas (not a Screen's bar) at its Figma width: a Top Navigation 390, a Line chart 297, not hugging its content; one ⌘Z for the drop and its width (user 2026-10-29: giữ đúng chiều rộng như Figma khi thả ra canvas)", wp: "bug 2026-10-28, 2026-10-29, loose layers 2026-11-20",
    async run(ctx) {
      const done = [];
      for (const [label, tag, width] of [["Top navigation", "TopNavigation", 390], ["Line chart", "LineChart", 297]]) {
        const { page, id } = await emptyPage(ctx);
        const before = (await pageText(page, id)) ?? "";
        const shown = await dragAssetToBoard(page, label);
        let added = null;
        await until(async () => {
          added = layersOf((await pageText(page, id)) ?? "").find((layer) => !before.includes(`id="${layer.id}"`)) ?? null;
          return Boolean(added && Number.isFinite(added.width));
        }, { timeout: 6000, message: `a new layer on the canvas holding the ${label}, with a width (the drag said "${shown}")` });
        if (added.width !== width || !new RegExp(`^<${tag}\\b`).test(added.inner)) throw new Error(`the Layer is ${added.width} wide, not the ${label}'s Figma ${width}, holding ${added.inner.slice(0, 120)}`);
        const drawn = await page.locator(`[data-studio-frame="layer:${added.id}"]`).evaluate((frame) => [frame.offsetWidth, frame.firstElementChild?.offsetWidth ?? 0]);
        if (Math.abs(drawn[0] - width) > 1 || Math.abs(drawn[1] - width) > 1) throw new Error(`the ${label} draws ${drawn[1]} wide in a ${drawn[0]} layer, not ${width}`);
        if (tag === "LineChart") {
          await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : undefined));
          await page.keyboard.press("ControlOrMeta+z");
          await until(async () => ((await pageText(page, id)) ?? "") === before, { timeout: 4000, message: `one ⌘Z takes the ${label} and its width back` });
        }
        done.push(`${label} ${drawn[1]}`);
      }
      return `${done.join(" · ")} · one ⌘Z`;
    },
  },
  {
    id: "B-61", feature: "A component dropped into a Frame without auto layout (an Empty page's Screen) floats where it falls at its Figma width when it fills its container (a Text field 312, a Line chart 297), one ⌘Z for the drop and its width; one that hugs in code (an Icon button) keeps its own width (user 2026-11-02: áp dụng luôn cho thả vào frame không có auto layout)", wp: "bug 2026-11-02", timeout: 90_000,
    async run(ctx) {
      const { page, id } = await emptyPage(ctx);
      const done = [];
      for (const [index, [label, tag, width]] of [["Line chart", "LineChart", 297], ["Icon button", "IconButton", null], ["Text field", "InputField", 312]].entries()) {
        const before = (await pageText(page, id)) ?? "";
        const frame = await page.locator('[data-studio-frame^="screen:"]').first().boundingBox();
        const shown = await dragAssetTo(page, label, { x: frame.x + frame.width * 0.15, y: frame.y + frame.height * (0.2 + index * 0.25) });
        const float = new RegExp(`<Box position="absolute" insetLeft=\\{\\d+\\} insetTop=\\{\\d+\\}( width=\\{(\\d+)\\})?>\\s*<${tag}\\b`);
        let match = null;
        await until(async () => {
          match = float.exec((await pageText(page, id)) ?? "");
          return Boolean(match && (width === null || match[2]));
        }, { timeout: 6000, message: `the ${label} floating in the Screen (the drag said "${shown}")` });
        if (width === null) {
          await sleep(1200);
          match = float.exec((await pageText(page, id)) ?? "");
          if (match?.[2]) throw new Error(`the ${label} hugs its content in code but its Box took width ${match[2]}`);
        } else if (Number(match[2]) !== width) throw new Error(`the ${label}'s Box is ${match[2]} wide, not its Figma ${width}`);
        // Each drop is the Screen's next floating Box; what it holds draws at the Box's width (or its own).
        const drawn = await page.locator('[data-studio-frame^="screen:"] .studio-builder-screen [data-position="absolute"]').nth(index).evaluate((box) => box.firstElementChild?.offsetWidth ?? 0);
        if (width !== null && Math.abs(drawn - width) > 1) throw new Error(`the ${label} draws ${drawn} wide in its ${width} Box`);
        if (tag === "InputField") {
          // One ⌘Z takes the drop and the width written after it back together (Assets' search field, which the drag
          // typed in, would take the ⌘Z itself).
          await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : undefined));
          await page.keyboard.press("ControlOrMeta+z");
          const back = await until(async () => ((await pageText(page, id)) ?? "") === before, { timeout: 4000 }).then(() => true, () => false);
          if (!back) {
            const now = (await pageText(page, id)) ?? "";
            const at = [...now].findIndex((char, i) => char !== before[i]);
            throw new Error(`one ⌘Z did not take the ${label} and its width back (${now.includes(`<${tag}`) ? `the ${tag} stays${float.exec(now)?.[2] ? `, ${float.exec(now)[2]} wide` : ", no width"}` : `no ${tag} left`}): the page reads "${now.slice(Math.max(0, at - 40), at + 120).replace(/\s+/g, " ")}" where it read "${before.slice(Math.max(0, at - 40), at + 80).replace(/\s+/g, " ")}"`);
          }
        }
        done.push(`${label} ${width ?? `hugs (${drawn})`}`);
      }
      return done.join(" · ");
    },
  },
  {
    id: "B-62", feature: "A component clicked in Assets into a Frame without auto layout (an Empty page's Screen) floats beside the last at its Figma width, as its drop (B-61): a Line chart 297 (not the widget width), an Icon button its own 40, a Text field 312 once it renders, one ⌘Z for the insert and its width, the Icon button selected again (user 2026-11-04: áp dụng luôn cho bấm chèn từ Assets)", wp: "bug 2026-11-04", timeout: 90_000,
    async run(ctx) {
      const { page, id } = await emptyPage(ctx);
      const done = [];
      for (const [index, [label, tag, width]] of [["Line chart", "LineChart", 297], ["Icon button", "IconButton", null], ["Text field", "InputField", 312]].entries()) {
        const before = (await pageText(page, id)) ?? "";
        await insertFromAssets(page, id, label, tag);
        const float = new RegExp(`<Box position="absolute" insetLeft=\\{(\\d+)\\} insetTop=\\{(\\d+)\\}( width=\\{(\\d+)\\})?>\\s*<${tag}\\b`);
        let match = null;
        await until(async () => {
          match = float.exec((await pageText(page, id)) ?? "");
          return Boolean(match && (width === null || match[4]));
        }, { timeout: 6000, message: `the ${label} floating in the Screen at its Figma width` }).catch(async (error) => { throw new Error(`${error.message}: ${float.exec((await pageText(page, id)) ?? "")?.[0]?.replace(/\s+/g, " ") ?? "no floating Box"}`); });
        if (width === null) {
          await sleep(1200);
          match = float.exec((await pageText(page, id)) ?? "");
          if (match?.[4]) throw new Error(`the ${label} hugs its content in code but its Box took width ${match[4]}`);
        } else if (Number(match[4]) !== width) throw new Error(`the ${label}'s Box is ${match[4]} wide, not its Figma ${width}`);
        await sleep(300);
        const drawn = await floatingLayers(page);
        const layer = drawn.layers[index];
        if (!layer || layer.name !== tag) throw new Error(`the Screen's floating layer ${index + 1} is ${JSON.stringify(layer)}, not the ${label}`);
        if (width !== null && Math.abs(layer.width - width) > 1) throw new Error(`the ${label} draws ${layer.width} wide in its ${width} Box`);
        // Each beside the last with the page gap, the first at the page margin (B-50's row).
        const last = drawn.layers[index - 1];
        if (last ? layer.x !== last.x + last.width + 16 || layer.y !== last.y : layer.x !== 24 || layer.y !== 24) throw new Error(`the ${label} is at (${layer.x}, ${layer.y}), after ${JSON.stringify(last ?? "nothing")}`);
        if (tag === "InputField") {
          // One ⌘Z takes the insert and the width written after it back together; the Icon button is selected again.
          await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : undefined));
          await page.keyboard.press("ControlOrMeta+z");
          const back = await until(async () => ((await pageText(page, id)) ?? "") === before, { timeout: 4000 }).then(() => true, () => false);
          if (!back) {
            const now = (await pageText(page, id)) ?? "";
            throw new Error(`one ⌘Z did not take the ${label} and its width back (${now.includes(`<${tag}`) ? `the ${tag} stays${float.exec(now)?.[4] ? `, ${float.exec(now)[4]} wide` : ", no width"}` : `no ${tag} left, the text differs`})`);
          }
          const icon = locOfTag(before, "IconButton");
          await until(async () => ((await selectedSrc(page))[0] ?? "").endsWith(`:${icon}`), { timeout: 3000, message: `the Icon button (${icon}) selected after ⌘Z` }).catch(async (error) => { throw new Error(`${error.message}, not ${(await selectedSrc(page))[0] ?? "nothing"}`); });
        }
        done.push(`${label} ${width ?? `hugs (${layer.width})`} at ${layer.x}`);
      }
      return `${done.join(" · ")} · one ⌘Z, Icon button selected`;
    },
  },
  {
    id: "B-57", feature: "An App shell over the empty canvas is refused and says why (a whole page goes on an empty Screen); nothing is written", wp: "bug 2026-10-28",
    async run(ctx) {
      const { page, id } = await emptyPage(ctx);
      const before = (await pageText(page, id)) ?? "";
      const shown = await dragAssetToBoard(page, "App shell");
      if (!/whole page/.test(shown)) throw new Error(`the drag says "${shown}"`);
      await sleep(900);
      if (((await pageText(page, id)) ?? "") !== before) throw new Error("the App shell was written although refused");
      return `"${shown}" · nothing written`;
    },
  },
  {
    id: "B-58", feature: "A Donut chart's Data section (user 2026-10-28: thêm bớt sector, nhập số cho từng sector): a row per slice in its palette colour, a number typed redraws the chart, + adds a slice after the last (a fresh id, its number), − removes one, ⌘Z brings it back; Properties lists no Data items and the panel stays on its grid", wp: "chart data 2026-10-30", timeout: 90_000,
    async run(ctx) {
      const { page, id } = await emptyPage(ctx);
      await insertFromAssets(page, id, "Donut chart", "DonutChart");
      const panel = page.locator("#studio-right");
      const table = panel.locator('[role="table"][aria-label="DonutChart data"]');
      const rows = table.locator("[data-chart-row]");
      await until(async () => (await rows.count()) === 4, { message: "four slices in the Data section" });
      if (await panel.getByText("Data · 1", { exact: false }).count()) throw new Error("Properties still lists the data items one by one");
      if ((await table.locator(".studio-chart-data__colour").count()) !== 4) throw new Error("the slices show no palette colours");
      const { expectPanelFits } = await import("./figma.mjs");
      await expectPanelFits(page, "Donut chart › Data");
      const slices = () => page.locator(".studio-viewport .zen-chart__slice").count();
      const before = await slices();
      // A number typed: the page and the drawing follow.
      const value = panel.getByLabel("Phin & Co Value", { exact: true });
      await value.fill("120000");
      await value.press("Enter");
      await until(async () => /\{ id: "phin", label: "Phin & Co", value: 120000 \}/.test((await pageText(page, id)) ?? ""), { message: "Phin & Co at 120000 in the page" });
      // + adds a slice after the last one.
      await panel.getByRole("button", { name: "Add slice", exact: true }).click();
      await until(async () => /\{ id: "slice-5", label: "Slice 5", value: 86100 \}/.test((await pageText(page, id)) ?? ""), { message: "Slice 5 in the page" });
      await until(async () => (await rows.count()) === 5 && (await slices()) > before, { message: "five rows and one more slice drawn" });
      const label = panel.getByLabel("Slice 5 label", { exact: true });
      await label.fill("Partners");
      await label.press("Enter");
      await until(async () => /label: "Partners"/.test((await pageText(page, id)) ?? ""), { message: "the new slice renamed Partners" });
      // − removes one; ⌘Z brings it back.
      await panel.getByRole("button", { name: "Remove slice Lumen Bank", exact: true }).click();
      await until(async () => !/Lumen Bank/.test((await pageText(page, id)) ?? "") && (await rows.count()) === 4, { message: "Lumen Bank removed" });
      await page.locator(".studio-viewport").focus();
      await page.keyboard.press("ControlOrMeta+z");
      await until(async () => /\{ id: "lumen", label: "Lumen Bank", value: 89000 \}/.test((await pageText(page, id)) ?? ""), { message: "⌘Z brings Lumen Bank back" });
      return `4 slices; Phin & Co → 120000; + Slice 5 (${before} → more slices drawn), renamed Partners; − Lumen Bank, ⌘Z back`;
    },
  },
  {
    id: "B-59", feature: "A Stacked bar chart's Series and Data: + adds a series to the list and a number for it to every period, its name renames the legend on the canvas, a third series is edited through the column picker, + adds a period after the last (the next month), − removes a series with its numbers", wp: "chart data 2026-10-30", timeout: 90_000,
    async run(ctx) {
      const { page, id } = await emptyPage(ctx);
      await insertFromAssets(page, id, "Stacked bar chart", "StackBarChart");
      const panel = page.locator("#studio-right");
      const text = async () => (await pageText(page, id)) ?? "";
      await until(async () => (await panel.locator("[data-chart-entry]").count()) === 2, { message: "two series listed" });
      const { expectPanelFits } = await import("./figma.mjs");
      // Two series side by side: Jul's Engineering number typed.
      const engineering = panel.getByLabel("Jul Engineering", { exact: true });
      await engineering.fill("90");
      await engineering.press("Enter");
      await until(async () => /\{ label: "Jul", values: \{ design: 120, engineering: 90 \} \}/.test(await text()), { message: "Jul's Engineering at 90" });
      await expectPanelFits(page, "Stacked bar chart › two series");
      // + Series: a third, its numbers copied from the last series, then renamed: the legend follows.
      await panel.getByRole("button", { name: "Add series", exact: true }).click();
      await until(async () => /\{ id: "series3", label: "Series 3" \}/.test(await text()) && /\{ label: "Sep", values: \{ design: 110, engineering: 200, series3: 200 \} \}/.test(await text()), { message: "Series 3 with a number in every period" });
      const name = panel.getByLabel("Series 3 name", { exact: true });
      await name.fill("Delivery");
      await name.press("Enter");
      await until(async () => /label: "Delivery"/.test(await text()) && /Delivery/.test(await page.locator(".studio-viewport .zen-chart__legend").first().innerText().catch(() => "")), { message: "Delivery in the page and the legend" });
      // Three series: one at a time, picked above the rows.
      // The picker's button is named "Series to edit <series>"; the aria-label itself sits on the hidden native select.
      const picker = panel.getByRole("button", { name: /^Series to edit\b/ }).first();
      await picker.click();
      await page.getByRole("option", { name: "Delivery", exact: true }).click();
      const delivery = panel.getByLabel("Aug Delivery", { exact: true });
      await delivery.fill("55");
      await delivery.press("Enter");
      await until(async () => /\{ label: "Aug", values: \{ design: 140, engineering: 170, series3: 55 \} \}/.test(await text()), { message: "Aug's Delivery at 55" });
      await expectPanelFits(page, "Stacked bar chart › three series");
      // + Period after Sep.
      await panel.getByRole("button", { name: "Add period", exact: true }).click();
      await until(async () => /\{ label: "Oct", values: \{ design: 110, engineering: 200, series3: 200 \} \}/.test(await text()), { message: "Oct after Sep" });
      // − Series Design: gone from the list and every period.
      await panel.getByRole("button", { name: "Remove series Design", exact: true }).click();
      await until(async () => { const now = await text(); return !/design/.test(now) && /\{ label: "Jul", values: \{ engineering: 90, series3: 90 \} \}/.test(now); }, { message: "Design out of the series and every period" });
      return "Jul Engineering → 90; + Series 3 → Delivery (legend), Aug 55 through the picker; + Oct; − Design from every period";
    },
  },
  {
    id: "FW-312", feature: "A layer in flow in a frame without auto layout drags anywhere in it, as Figma's (user 2026-11-29: \"Khi frame không có auto layout tôi k di chuyển các element bên trong tự do như figma được?\"): the Button in a Box floats where it is let go, the Box's other layer (a Text in flow) is pinned where it showed, one ⌘Z takes both back; a layer in a Stack still reorders", wp: "user 2026-11-29", timeout: 90_000,
    async run(ctx) {
      const { page, id, text } = await seededPage(ctx, freeFlowPage, /Draft saved/);
      const before = await text();
      const frameBox = page.locator('[data-zen-src^="local:"][data-zen-name="Box"]').first();
      const button = frameBox.locator(".zen-button").first();
      const note = frameBox.getByText("Draft saved", { exact: true });
      // Where each layer shows in the Box (its padding box, canvas px), and the canvas zoom.
      const placeOf = (locator) => locator.evaluate((node) => {
        const box = node.closest('[data-zen-name="Box"]');
        const zoom = box.getBoundingClientRect().width / box.offsetWidth || 1;
        const outer = box.getBoundingClientRect();
        const rect = node.getBoundingClientRect();
        return { x: Math.round((rect.left - outer.left) / zoom - box.clientLeft), y: Math.round((rect.top - outer.top) / zoom - box.clientTop), zoom };
      });
      const from = await placeOf(button);
      const noteAt = await placeOf(note);
      // ⌘-click selects the Button inside the Box (a plain click selects the Box), then a plain drag moves it.
      const shown = await button.boundingBox();
      const center = { x: shown.x + shown.width / 2, y: shown.y + shown.height / 2 };
      await page.keyboard.down("ControlOrMeta");
      await page.mouse.click(center.x, center.y);
      await page.keyboard.up("ControlOrMeta");
      await ownerOfLayer(page);
      await sleep(400);
      const by = { x: 180, y: 50 };
      await page.mouse.move(center.x, center.y);
      await page.mouse.down();
      for (let step = 1; step <= 12; step += 1) await page.mouse.move(center.x + (by.x * from.zoom * step) / 12, center.y + (by.y * from.zoom * step) / 12);
      await sleep(150);
      await page.mouse.up();
      const floated = /<Box position="absolute" insetLeft=\{(\d+)\} insetTop=\{(\d+)\}>\s*<Button\b/;
      const pinned = /<Box position="absolute" insetLeft=\{(\d+)\} insetTop=\{(\d+)\}>\s*<Text>Draft saved/;
      await until(async () => floated.test(await text()) && pinned.test(await text()), { message: "the Button floating and the Text pinned in the Box", timeout: 8000 })
        .catch(async (error) => { const t = await text(); throw new Error(`${error.message} · status: ${await statusText(page)} · ${t.slice(t.indexOf("<Screen"), t.indexOf("</Screen>")).replace(/\n\s*/g, " ⏎ ")}`); });
      const now = await text();
      const [, bx, by2] = floated.exec(now).map(Number);
      const [, nx, ny] = pinned.exec(now).map(Number);
      const problems = [
        (Math.abs(bx - (from.x + by.x)) > 10 || Math.abs(by2 - (from.y + by.y)) > 10) && `the Button at ${bx}, ${by2} (want about ${from.x + by.x}, ${from.y + by.y})`,
        (Math.abs(nx - noteAt.x) > 1 || Math.abs(ny - noteAt.y) > 1) && `the Text pinned at ${nx}, ${ny}, not where it showed (${noteAt.x}, ${noteAt.y})`,
        /<Stack gap="md">\s*<Text>First<\/Text>\s*<Text>Second<\/Text>/.test(now) || "the Stack changed",
      ].filter((problem) => typeof problem === "string");
      if (problems.length) throw new Error(problems.join(" · "));
      await page.locator(".studio-viewport").focus();
      await page.keyboard.press("ControlOrMeta+z");
      await until(async () => (await text()) === before, { message: "one ⌘Z: the Button and the Text back in flow" });
      // Auto layout keeps reordering: Second dragged above First in the Stack swaps them, nothing floats.
      const stack = page.locator('[data-zen-src^="local:"][data-zen-name="Stack"]').first();
      const first = await stack.getByText("First", { exact: true }).boundingBox();
      const second = await stack.getByText("Second", { exact: true }).boundingBox();
      await page.keyboard.down("ControlOrMeta");
      await page.mouse.click(second.x + second.width / 2, second.y + second.height / 2);
      await page.keyboard.up("ControlOrMeta");
      await ownerOfLayer(page);
      await sleep(400);
      const start = { x: second.x + second.width / 2, y: second.y + second.height / 2 };
      await page.mouse.move(start.x, start.y);
      await page.mouse.down();
      for (let step = 1; step <= 12; step += 1) await page.mouse.move(start.x, start.y + ((first.y + 2 - start.y) * step) / 12);
      await sleep(150);
      await page.mouse.up();
      await until(async () => /<Stack gap="md">\s*<Text>Second<\/Text>\s*<Text>First<\/Text>\s*<\/Stack>/.test(await text()), { message: "Second above First in the Stack (a reorder)", timeout: 8000 })
        .catch(async (error) => { const t = await text(); throw new Error(`${error.message} · ${t.slice(t.indexOf("<Stack"), t.indexOf("</Stack>") + 8)}`); });
      return `Button → X ${bx} Y ${by2} · Text pinned at ${nx}, ${ny} · one ⌘Z · Stack reorders`;
    },
  },
  {
    id: "FW-313", feature: "A selection shows no name tag or size pill until ⌥ is held (user 2026-11-29: \"Bỏ các badge kích thước và tên element khi chọn cho đỡ rối\", \"chỉ hiện khi giữ option\"): hidden after a click, shown while ⌥ is down, hidden again on its release; a resize shows its live size", wp: "user 2026-11-29", timeout: 60_000,
    async run(ctx) {
      const { page } = await seededPage(ctx, labelsPage, /Save changes/);
      const button = page.locator('[data-zen-src^="local:"][data-zen-name="Button"]').first();
      const shown = await button.boundingBox();
      await page.mouse.click(shown.x + shown.width / 2, shown.y + shown.height / 2);
      await page.locator('.studio-selection__outline[data-kind="selected"]').first().waitFor({ state: "attached", timeout: 5000 });
      await sleep(400);
      const seen = () => page.evaluate(() => {
        const visible = (selector) => [...document.querySelectorAll(selector)].some((node) => getComputedStyle(node).visibility === "visible");
        return { tag: visible('.studio-selection__outline[data-kind="selected"] > .studio-selection__tag'), pill: visible(".studio-resize__pill") };
      });
      const rest = await seen();
      if (rest.tag || rest.pill) throw new Error(`after a click: tag ${rest.tag ? "shows" : "hidden"}, pill ${rest.pill ? "shows" : "hidden"} (want both hidden)`);
      await page.keyboard.down("Alt");
      await until(async () => { const now = await seen(); return now.tag && now.pill; }, { message: "the tag and the pill while ⌥ is held", timeout: 3000 });
      await page.keyboard.up("Alt");
      await until(async () => { const now = await seen(); return !now.tag && !now.pill; }, { message: "both hidden once ⌥ is let go", timeout: 3000 });
      // A resize shows its live size: the right handle dragged, the pill visible while dragging.
      const handle = page.locator('.studio-resize__handle[data-handle="e"]').first();
      const grip = await handle.boundingBox();
      await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
      await page.mouse.down();
      for (let step = 1; step <= 6; step += 1) await page.mouse.move(grip.x + grip.width / 2 + step * 6, grip.y + grip.height / 2);
      await sleep(150);
      const dragging = await page.evaluate(() => [...document.querySelectorAll('.studio-resize__pill[data-dragging="true"]')].some((node) => getComputedStyle(node).visibility === "visible"));
      await page.keyboard.press("Escape");
      await page.mouse.up();
      if (!dragging) throw new Error("no live size while resizing");
      return "click: no tag, no pill · ⌥ held: both · let go: hidden · resizing: live size";
    },
  },
  {
    id: "FW-314", feature: "A drawn frame made a screen takes its frame parts (user 2026-11-30: \"tạo frame không bật được các toggle này\"): its page imports the builder only, and Sidebar on writes an AppShell with its Sidebar imported from the package (was refused: \"./src/components/undefined\"); the switch reads on", wp: "user 2026-11-30", timeout: 60_000,
    async run(ctx) {
      const { page, text } = await seededPage(ctx, drawnFramePage, /Frame 1/);
      const frame = await page.locator('[data-studio-frame="screen:screen-1"]').first().boundingBox();
      await page.mouse.click(frame.x + frame.width / 2, frame.y + frame.height / 2);
      const right = page.locator("#studio-right");
      await right.getByRole("checkbox", { name: "This is a screen" }).click({ force: true });
      await until(async () => !/\bframe\b(?!=)/.test((await text()).match(/<Screen[^>]*>/)?.[0] ?? ""), { message: "the frame is a screen" });
      const sidebar = right.getByRole("switch", { name: "Sidebar" }).first();
      await sidebar.click({ force: true });
      await until(async () => /<AppShell\b[\s\S]*sidebar=\{<Sidebar\b/.test(await text()), { message: "an AppShell with its Sidebar written", timeout: 6000 })
        .catch(async (error) => { throw new Error(`${error.message} · status: ${await statusText(page)}`); });
      const code = await text();
      const imports = /import \{ ([^}]+) \} from "@zen-ds\/react";/.exec(code)?.[1] ?? "";
      if (!/\bAppShell\b/.test(imports) || !/\bSidebar\b/.test(imports) || /from "\.\//.test(code)) throw new Error(`imports: ${code.split("\n").filter((line) => line.startsWith("import")).join(" ⏎ ")}`);
      await until(async () => (await sidebar.getAttribute("aria-checked")) === "true", { message: "the Sidebar switch reads on" });
      return `frame → screen · Sidebar on: AppShell + Sidebar from @zen-ds/react · switch on`;
    },
  },
  {
    id: "FW-315", feature: "Screen › Canvas on a Screen with its AppShell (user 2026-11-30: \"đổi màu nền sang ALT nó không đổi\"): Alt writes canvas=\"alt\" on the AppShell and the Screen in one undo step, and the AppShell paints Canvas/Alt; Default takes both away; one Undo takes both back", wp: "user 2026-11-30", timeout: 60_000,
    async run(ctx) {
      const { page, id } = await newPage(ctx, { device: "desktop" });
      const shellPaint = () => page.locator('[data-studio-frame="screen:screen-1"] .zen-app-shell').first().evaluate((el) => getComputedStyle(el).backgroundColor);
      await until(async () => (await page.locator('[data-studio-frame="screen:screen-1"] .zen-app-shell').count()) > 0, { message: "the AppShell on the Screen" });
      await showLeftTab(page, "layers");
      await page.locator('[data-layer-id^="frame:screen:"]').first().click();
      const paint = await shellPaint();
      await page.locator("#studio-right").getByRole("button", { name: /^Alt canvas,/ }).click();
      // The Screen's and the AppShell's tags hold their parts' components (their \`/>\`): the prop is counted on its own.
      const both = (text) => (text ?? "").match(/\bcanvas="alt"/g)?.length === 2;
      await until(async () => both(await pageText(page, id)), { message: 'canvas="alt" on the Screen and its AppShell', timeout: 6000 })
        .catch(async (error) => { throw new Error(`${error.message} · status: ${await statusText(page)}`); });
      const alt = await page.evaluate(() => { const probe = document.createElement("div"); probe.style.background = "var(--zen-color-background-canvas-alt)"; document.querySelector(".studio-builder-screen")?.append(probe); const value = getComputedStyle(probe).backgroundColor; probe.remove(); return value; });
      await until(async () => (await shellPaint()) === alt, { message: `the AppShell painted Canvas/Alt (${alt})` });
      await until(async () => (await page.locator("#studio-right").getByRole("button", { name: /^Alt canvas,/ }).getAttribute("aria-pressed")) === "true", { message: "the field reads Alt" });
      // Back to Default: both props go, the AppShell paints Canvas/Default again. (The page's first write also draws its
      // phone parts from the desktop header, phoneLinked: the text is compared from here on.)
      await page.locator("#studio-right").getByRole("button", { name: /^Default canvas,/ }).click();
      await until(async () => !/\bcanvas=/.test((await pageText(page, id)) ?? ""), { message: "Default takes both props away", timeout: 6000 });
      await until(async () => (await shellPaint()) === paint, { message: "the AppShell back on Canvas/Default" });
      const plain = await pageText(page, id);
      // Alt again, then one Undo takes both back.
      await page.locator("#studio-right").getByRole("button", { name: /^Alt canvas,/ }).click();
      await until(async () => both(await pageText(page, id)), { message: "Alt written again", timeout: 6000 });
      await page.getByRole("button", { name: "Undo", exact: true }).first().click();
      await until(async () => (await pageText(page, id)) === plain, { message: "one Undo takes both back", timeout: 6000 });
      await until(async () => (await shellPaint()) === paint, { message: "the AppShell back on its canvas" });
      return `AppShell ${paint} → Alt ${alt} → Default → Alt → one Undo: ${paint}`;
    },
  },
  {
    id: "FW-316", feature: "Screen › Corner radius, on the canvas only (user 2026-11-30: \"cho phép chỉnh bo góc (chỉ về mặt hiển thị trên canvas)\", \"mặc định là bo góc =0\"): a new Screen's frame is square; Large writes radius=\"lg\" and the frame and its Screen take Corner-Radius/Large; None takes the prop away, square again", wp: "user 2026-11-30", timeout: 60_000,
    async run(ctx) {
      const { page, id } = await newPage(ctx, { device: "desktop" });
      const frame = page.locator('[data-studio-frame="screen:screen-1"]');
      const corner = (selector) => (selector ? frame.locator(selector).first() : frame).evaluate((el) => getComputedStyle(el).borderTopLeftRadius);
      const written = async () => ((await pageText(page, id)) ?? "").match(/\bradius="lg"/g)?.length ?? 0;
      await until(async () => (await corner()) === "0px", { message: "a new Screen's frame is square" });
      const before = await written();
      await showLeftTab(page, "layers");
      await page.locator('[data-layer-id^="frame:screen:"]').first().click();
      await pickOption(page, "radius", scaleStep("lg", "radius"));
      await until(async () => (await written()) === before + 1, { message: 'radius="lg" on the Screen', timeout: 6000 })
        .catch(async (error) => { throw new Error(`${error.message} · status: ${await statusText(page)}`); });
      const large = await page.evaluate(() => { const probe = document.createElement("div"); probe.style.borderRadius = "var(--zen-corner-radius-large)"; document.querySelector(".studio-builder-board")?.append(probe); const value = getComputedStyle(probe).borderTopLeftRadius; probe.remove(); return value; });
      await until(async () => (await corner()) === large && (await corner(".studio-builder-screen")) === large, { message: `the frame and its Screen at Corner-Radius/Large (${large})` });
      await pickOption(page, "radius", scaleStep("none", "radius"));
      await until(async () => (await written()) === before, { message: "None takes the prop away", timeout: 6000 });
      await until(async () => (await corner()) === "0px", { message: "square again" });
      return `square → Large ${large} → None: square`;
    },
  },
  {
    id: "FW-317", feature: "An SVG pasted (its markup) or dropped (a .svg file) on a frame becomes vector layers (user 2026-12-03: \"cho phép copy hoặc kéo svg vào canvas\", \"Vector chỉnh được\"): a frame named after it at its size, one Shape type=\"vector\" per shape, colours as Zen tokens (no hex), a stroke scaled with the viewBox; each import one ⌘Z", wp: "user 2026-12-03", timeout: 90_000,
    async run(ctx) {
      const { page, text } = await seededPage(ctx, drawnFramePage, /Frame 1/);
      const vectors = async () => (await text()).match(/<Shape type="vector"[^>]*\/>/g) ?? [];
      // ⌘V with SVG markup on the clipboard (Figma's Copy as SVG).
      await page.locator(".studio-viewport").focus();
      await page.evaluate((markup) => {
        const transfer = new DataTransfer();
        transfer.setData("text/plain", markup);
        (document.activeElement ?? document).dispatchEvent(new ClipboardEvent("paste", { clipboardData: transfer, bubbles: true, cancelable: true }));
      }, SVG_BADGE);
      await until(async () => /<Box data-name="Badge" position="absolute" insetLeft=\{[\d.]+\} insetTop=\{[\d.]+\} width=\{48\} height=\{48\}>/.test(await text()) && (await vectors()).length === 2, { message: "the pasted SVG: a 48 × 48 Badge frame with 2 vectors", timeout: 8000 })
        .catch(async (error) => { throw new Error(`${error.message} · status: ${await statusText(page)}`); });
      const [circle, tick] = await vectors();
      if (!/fill="(?!none")[a-z0-9-]+" stroke="none"/.test(circle)) throw new Error(`the circle: ${circle}`);
      if (!/fill="none" stroke="(?!none")[a-z0-9-]+" strokeWeight=\{4\}/.test(tick)) throw new Error(`the tick (stroke 2 × 2): ${tick}`);
      if (/#[0-9a-f]{3,6}/i.test(circle + tick)) throw new Error("a hex colour written");
      await until(async () => (await page.locator(".studio-frame [data-zen-name='Shape'] path").count()) >= 2, { message: "the vectors drawn on the canvas" });
      const pasted = await text();
      // A .svg file dropped on the frame.
      const box = await page.locator('[data-studio-frame="screen:screen-1"]').first().boundingBox();
      const at = { x: Math.round(box.x + 200), y: Math.round(box.y + 200) };
      await page.evaluate(({ markup, at }) => {
        const transfer = new DataTransfer();
        transfer.items.add(new File([markup], "leaf.svg", { type: "image/svg+xml" }));
        const target = document.elementFromPoint(at.x, at.y);
        for (const type of ["dragenter", "dragover", "drop"]) target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, clientX: at.x, clientY: at.y, dataTransfer: transfer }));
      }, { markup: SVG_LEAF, at });
      await until(async () => /<Box data-name="leaf"[^>]*width=\{10\} height=\{10\}>/.test(await text()) && (await vectors()).length === 3, { message: "the dropped leaf.svg: a 10 × 10 frame with its vector", timeout: 8000 });
      // One ⌘Z takes the drop back whole (the panel's Undo: e2e-cmdz-after-cmdd-lost).
      await page.getByRole("button", { name: "Undo", exact: true }).first().click();
      await until(async () => (await text()) === pasted, { message: "one Undo takes the dropped SVG back" });
      return `paste → Badge 48 × 48: ${circle.match(/fill="[^"]+"/)[0]}, ${tick.match(/stroke="[^"]+" strokeWeight=\{4\}/)[0]} · drop → leaf 10 × 10 · one Undo`;
    },
  },
  {
    id: "B-60", feature: "A Line chart's comparison and a Heatmap's columns from the Inspector: + Line adds the comparison (the line's numbers), its numbers sit beside the line's, + Period extends both, − removes the comparison; a Heatmap's + Column adds the next weekday to every row, − removes one; the panel stays on its grid", wp: "chart data 2026-10-30", timeout: 120_000,
    async run(ctx) {
      const { expectPanelFits } = await import("./figma.mjs");
      let { page, id } = await emptyPage(ctx);
      const panel = page.locator("#studio-right");
      await insertFromAssets(page, id, "Line chart", "LineChart");
      await until(async () => (await panel.locator("[data-chart-row]").count()) === 3, { message: "three periods" });
      await panel.getByRole("button", { name: "Add line", exact: true }).click();
      await until(async () => /compare=\{\{ label: "Compare", values: \[18400, 19650, 21000\] \}\}/.test((await pageText(page, id)) ?? ""), { message: "a comparison with the line's numbers" });
      const compare = panel.getByLabel("Sep Compare", { exact: true });
      await compare.waitFor({ state: "visible", timeout: 5000 });
      await compare.fill("15000");
      await compare.press("Enter");
      await until(async () => /values: \[18400, 19650, 15000\]/.test((await pageText(page, id)) ?? ""), { message: "Sep's comparison at 15000" });
      await expectPanelFits(page, "Line chart › line and comparison");
      await panel.getByRole("button", { name: "Add period", exact: true }).click();
      await until(async () => { const now = (await pageText(page, id)) ?? ""; return /\{ label: "Oct", value: 21000 \}/.test(now) && /values: \[18400, 19650, 15000, 15000\]/.test(now); }, { message: "Oct on the line and the comparison" });
      await panel.getByRole("button", { name: "Remove line Compare", exact: true }).click();
      await until(async () => !/compare=/.test((await pageText(page, id)) ?? ""), { message: "the comparison removed" });

      ({ page, id } = await emptyPage(ctx));
      await insertFromAssets(page, id, "Heatmap", "HeatmapChart");
      const heat = page.locator("#studio-right");
      await until(async () => (await heat.locator("[data-chart-entry]").count()) === 5, { message: "five columns listed" });
      await heat.getByRole("button", { name: "Add column", exact: true }).click();
      await until(async () => /columns=\{\["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"\]\}/.test((await pageText(page, id)) ?? "") && /\[38, 41, 40, 39, 35, 35\]/.test((await pageText(page, id)) ?? ""), { message: "Sat in the columns and every row" });
      await heat.getByRole("button", { name: "Remove column Mon", exact: true }).click();
      await until(async () => /columns=\{\["Tue", "Wed", "Thu", "Fri", "Sat"\]\}/.test((await pageText(page, id)) ?? "") && /\[41, 40, 39, 35, 35\]/.test((await pageText(page, id)) ?? ""), { message: "Mon out of the columns and every row" });
      await expectPanelFits(page, "Heatmap › columns");
      return "+ comparison, Sep 15000, + Oct on both, − comparison; Heatmap + Sat, − Mon";
    },
  },
  {
    id: "B-54", feature: "A component floated by an insert is one layer with its Box: Delete on the selected Metric card takes its Box too (no empty Box left); ⌘D duplicates the card in a Box of its own beside the first", wp: "first view + insert 2026-10-27", timeout: 60_000,
    async run(ctx) {
      const { page, id } = await emptyPage(ctx);
      await insertFromAssets(page, id, "Metric card", "MetricCard");
      await page.locator(".studio-viewport").focus();
      await page.keyboard.press("Meta+d");
      await until(async () => tagCountIn((await pageText(page, id)) ?? "", "MetricCard") === 2, { message: "a second MetricCard after ⌘D" });
      let text = (await pageText(page, id)) ?? "";
      if ((text.match(/<Box position="absolute"/g) ?? []).length !== 2) throw new Error(`⌘D did not duplicate the card's Box: ${text.slice(text.indexOf("<Screen"), text.indexOf("</Screen>")).replace(/\s+/g, " ").slice(0, 300)}`);
      await sleep(600);
      await page.locator(".studio-viewport").focus();
      await page.keyboard.press("Delete");
      await until(async () => tagCountIn((await pageText(page, id)) ?? "", "MetricCard") === 1, { message: "one MetricCard after Delete" });
      text = (await pageText(page, id)) ?? "";
      if ((text.match(/<Box position="absolute"/g) ?? []).length !== 1 || /<Box[^>]*>\s*<\/Box>/.test(text)) throw new Error(`Delete left a Box behind: ${text.slice(text.indexOf("<Screen"), text.indexOf("</Screen>")).replace(/\s+/g, " ").slice(0, 300)}`);
      return "⌘D made a second floating Box with a card; Delete removed a card with its Box";
    },
  },
  {
    id: "B-49", feature: "An edit made while the page's last write to the pages folder is on its way survives that write's echo (the folder's change event), and an edit made while a listing of the folder is on its way survives that older listing: the folder's older text no longer replaces it (an MCP insert or a ⌘D right after a rename was lost, E2E AG-08/AG-10/NO-06, 2026-10-26; a Screen switched to Phone went back, PT-02/PT-03, 2026-10-27)", wp: "pages folder sync 2026-10-26", timeout: 45_000,
    async run(ctx) {
      const { page, id, name } = await newPage(ctx, { device: "desktop" });
      // The page's own writes landed first (its name), so the held write is the first rename's.
      await until(async () => (folderText(ctx, id) ?? "").includes(JSON.stringify(name)), { message: "the named page in the folder" });
      await sleep(500);
      // The next write's answer held 1.5 s: its file lands at once, and the folder's change event comes back meanwhile.
      await page.route("**/pages/write", async (route) => { const response = await route.fetch(); await sleep(1500); await route.fulfill({ response }); }, { times: 1 });
      await page.evaluate(async (pageId) => {
        const store = await import("/src/platform/studio/builder/store/pageStore.ts");
        await store.renamePage(pageId, "Echo first");
        await new Promise((resolve) => setTimeout(resolve, 50));
        await store.renamePage(pageId, "Echo second");
      }, id);
      await until(async () => (folderText(ctx, id) ?? "").includes('"Echo second"'), { timeout: 8000, message: "the second name in the folder" })
        .catch(async (error) => { throw new Error(`${error.message} (this tab: ${/"title":"[^"]*"/.exec((await pageText(page, id)) ?? "")?.[0] ?? "no title"})`); });
      // Its own echo, synced too.
      await sleep(800);
      if (!((await pageText(page, id)) ?? "").includes('"Echo second"')) throw new Error("the folder's echo took the page back to its first name");
      // A listing read before this tab's later write landed: the sync's listing taken while the folder held "Echo third",
      // answered 1.5 s later, after "Echo fourth" was written. It showed this tab's own older text, not a change.
      let taken;
      const listed = new Promise((resolve) => { taken = resolve; });
      await page.route((url) => url.pathname === "/__zen-studio/pages", async (route) => { const response = await route.fetch(); taken(); await sleep(1500); await route.fulfill({ response }); }, { times: 1 });
      const rename = (title) => page.evaluate(async ({ pageId, title }) => (await import("/src/platform/studio/builder/store/pageStore.ts")).renamePage(pageId, title), { pageId: id, title });
      await rename("Echo third");
      await Promise.race([listed, sleep(5000)]);
      await rename("Echo fourth");
      await until(async () => (folderText(ctx, id) ?? "").includes('"Echo fourth"'), { timeout: 8000, message: "the fourth name in the folder" });
      // The held listing answered and synced.
      await sleep(2500);
      const title = /"title":"[^"]*"/.exec((await pageText(page, id)) ?? "")?.[0] ?? "no title";
      if (!title.includes("Echo fourth")) throw new Error(`a listing older than this tab's last write took the page back: ${title}`);
      if (!(folderText(ctx, id) ?? "").includes('"Echo fourth"')) throw new Error("the folder lost the fourth name");
      return "renamed while the first write was on its way, and while an older listing was: the last name kept here and in the folder";
    },
  },
];
