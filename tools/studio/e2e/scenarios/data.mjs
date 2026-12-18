// Data rows: text and props whose value comes from data (a .map item, examples/data.ts) rather than a literal.
import { element, locOf } from "../lib/source.mjs";
import { inspectorRow, sleep, statusText, until } from "../lib/studio.mjs";
import { selectedName } from "./builder.mjs";
import { expectSource, freshSelect } from "./inspector.mjs";

/** The box of the deepest element under file:loc whose own text is `text` (to double-click the words themselves). */
async function textBox(page, file, loc, text) {
  return page.evaluate(({ src, text }) => {
    const root = window.__e2e.elementOf(src);
    if (!root) return null;
    const all = [root, ...root.querySelectorAll("*")].filter((el) => el.textContent.trim() === text);
    const el = all[all.length - 1];
    if (!el) return null;
    // The words themselves (a block span is wider than its text, and slot chips sit at its edges).
    const range = document.createRange();
    range.selectNodeContents(el);
    const r = range.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  }, { src: `${file}:${loc}`, text });
}

/**
 * Which rendering of `src` (0-based, document order) the selection outline covers: -1 when none does, -2 when `src`
 * renders nothing with its data-zen-src.
 */
async function selectedRendering(page, src) {
  return page.evaluate((src) => {
    const rows = [...document.querySelectorAll(`[data-zen-src="${CSS.escape(src)}"]`)].map((el) => el.getBoundingClientRect());
    if (!rows.length) return -2;
    const outline = document.querySelector('.studio-selection__outline[data-kind="selected"]');
    if (!outline) return -1;
    const box = outline.getBoundingClientRect();
    return rows.findIndex((r) => Math.abs(r.y + r.height / 2 - (box.y + box.height / 2)) < 4 && Math.abs(r.x - box.x) < 4);
  }, src);
}

async function editInPlace(page, rect, text) {
  await page.mouse.dblclick(rect.x + rect.width / 2, rect.y + rect.height / 2);
  await until(async () => page.evaluate(() => Boolean(document.querySelector("[contenteditable='true'], [contenteditable='plaintext-only']"))), { timeout: 2500, message: "an inline text editor" });
  await page.keyboard.press("ControlOrMeta+KeyA");
  await page.keyboard.type(text);
  await page.keyboard.press("Enter");
}

/** The fixture's Table frame (host-page.tsx TableFixture, the 11th example). */
export const TABLE_FRAME = 10;

/** `text` drawn in the fixture's Table: its box and centre (the Table's root carries its data-zen-src). */
export async function tableText(ctx, page, text) {
  const table = locOf(await ctx.text(), "table").loc;
  const rect = await until(() => textBox(page, ctx.file, table, text), { message: `"${text}" in the Table` });
  return { rect, x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
}

/** ⌘-click (Figma's deepest layer) at a point. */
async function deepClick(page, point) {
  await page.keyboard.down("ControlOrMeta");
  try {
    await page.mouse.click(point.x, point.y);
  } finally {
    await page.keyboard.up("ControlOrMeta");
  }
  await sleep(300);
}

export const rows = [
  {
    id: "DA-08", feature: "A Table cell's text from its row: ⌘-click, double-click edits that row's data (rows sorted in a useMemo over useState; a lookup into data.ts)", wp: "table 2026-10-10",
    async run(ctx) {
      const page = await freshSelect(ctx, "table", { frame: TABLE_FRAME, position: { dx: 4, dy: 4 } });
      // people[row.owner].name: t-2's owner is bao, so people.bao's name in data.ts.
      const bao = await tableText(ctx, page, "Bao Nguyen");
      await deepClick(page, bao);
      await editInPlace(page, bao.rect, "Bao N.");
      await until(async () => (await ctx.api.source(ctx.dataFile)).content.includes('bao: person("bao", "Bao N.",'), { message: "people.bao's name in data.ts" }).catch(async (error) => { throw new Error(`${error.message} · status: ${(await statusText(page)).slice(0, 120)}`); });
      // The frame starts again with the new data (the edit's remount): the next cell once the canvas shows it. The
      // double-click comes soon after, while the Table may still draw its rows anew: a press reads the selection as the
      // canvas draws it then (SelectionLayer liveSelection; it selected the Data-Row instead of editing, BACKLOG P3).
      await tableText(ctx, page, "Bao N.");
      await sleep(600);
      // row.title: the useState list's item t-2, found by its key although the rows are sorted.
      const title = await tableText(ctx, page, "Prototype");
      await deepClick(page, title);
      await editInPlace(page, title.rect, "Clickable prototype");
      await until(async () => (await ctx.text()).includes('{ id: "t-2", title: "Clickable prototype", owner: "bao", status: "In progress" }'), { message: "t-2's title in the fixture's list" });
      return "people.bao.name in data.ts · t-2.title in its list";
    },
  },
  {
    id: "DA-11", feature: "A double-click on a ⌘-selected Table cell's text edits it while the Table draws its rows anew after a cell edit (BACKLOG P3, user 2026-12-17: \"sửa lỗi double-click ô Table luôn\": it selected the Data-Row)", wp: "user 2026-12-17",
    async run(ctx) {
      const page = await freshSelect(ctx, "table", { frame: TABLE_FRAME, position: { dx: 4, dy: 4 } });
      const bao = await tableText(ctx, page, "Bao Nguyen");
      await deepClick(page, bao);
      await editInPlace(page, bao.rect, "Bao N.");
      await until(async () => (await ctx.api.source(ctx.dataFile)).content.includes('bao: person("bao", "Bao N.",'), { message: "people.bao's name in data.ts" });
      await tableText(ctx, page, "Bao N.");
      await sleep(600);
      // The write's remount comes about this time: watch the cell's text element, ⌘-click it, and double-click as soon as
      // the Table draws it anew (the press then met a selection on removed nodes; 2 of 3 runs on main selected the row).
      const title = await tableText(ctx, page, "Prototype");
      const src = `${ctx.file}:${locOf(await ctx.text(), "table").loc}`;
      await page.evaluate((src) => {
        const root = window.__e2e.elementOf(src);
        const words = [root, ...root.querySelectorAll("*")].filter((el) => el.textContent.trim() === "Prototype");
        const watch = { el: words[words.length - 1], start: performance.now(), gone: 0 };
        window.__da11 = watch;
        const tick = () => { if (watch.el.isConnected) requestAnimationFrame(tick); else watch.gone = performance.now(); };
        tick();
      }, src);
      await page.keyboard.down("ControlOrMeta");
      try {
        await page.mouse.click(title.x, title.y);
      } finally {
        await page.keyboard.up("ControlOrMeta");
      }
      const clicked = await page.evaluate(() => Math.round(performance.now() - window.__da11.start));
      const redrawn = await page.waitForFunction(() => window.__da11.gone > 0, null, { timeout: 4000, polling: "raf" }).then(() => true, () => false);
      const at = await page.evaluate(() => Math.round(window.__da11.gone - window.__da11.start));
      const words = await tableText(ctx, page, "Prototype");
      await page.mouse.dblclick(words.x, words.y);
      await until(async () => page.evaluate(() => Boolean(document.querySelector("[contenteditable='true'], [contenteditable='plaintext-only']"))), { timeout: 2500, message: "an inline text editor" })
        .catch(async (error) => { throw new Error(`${error.message} (selected: ${await selectedName(page)})`); });
      await page.keyboard.press("Escape");
      return redrawn && at > clicked ? `redrawn ${at - clicked} ms after the ⌘-click: the double-click edits the text` : "the double-click edits the text (the Table was redrawn before the ⌘-click)";
    },
  },
  {
    id: "DA-09", feature: "A Table column without `cell`: ⌘-click selects what the Table draws there, a double-click edits that row's field", wp: "table 2026-10-10",
    async run(ctx) {
      const page = await freshSelect(ctx, "table", { frame: TABLE_FRAME, position: { dx: 4, dy: 4 } });
      const status = await tableText(ctx, page, "In progress");
      await deepClick(page, status);
      // Figma's deep select: the text the cell draws (2026-10-13; it was the TableText around it).
      await until(async () => /^(Text|TableText)\b/.test(await selectedName(page)), { message: "the drawn text selected (a part of the Table)" }).catch(async (error) => { throw new Error(`${error.message} (selected: ${await selectedName(page)})`); });
      await editInPlace(page, status.rect, "Blocked");
      await until(async () => (await ctx.text()).includes('{ id: "t-2", title: "Prototype", owner: "bao", status: "Blocked" }'), { message: "t-2's status in the fixture's list" }).catch(async (error) => { throw new Error(`${error.message} · status: ${(await statusText(page)).slice(0, 120)}`); });
      return "t-2.status edited";
    },
  },
  {
    id: "DA-01", feature: "Double-click literal text edits it in place", wp: "GĐ0",
    async run(ctx) {
      const page = await freshSelect(ctx, "text");
      const rect = await textBox(page, ctx.file, locOf(await ctx.text(), "text").loc, "Literal text");
      if (!rect) throw new Error('no "Literal text" on the canvas');
      await editInPlace(page, rect, "Double-clicked");
      await expectSource(ctx, "text", (el) => el.text() === "Double-clicked", "the new text");
      return "written";
    },
  },
  {
    id: "DA-02", feature: "Double-click text that comes from a .map row: the first double-click goes into the row to its text (as ⌘-click, UX review 2026-10-27 §7.1), the next edits the data item", wp: "WP-F · gestures 2026-10-27",
    async run(ctx) {
      const page = await freshSelect(ctx, "crew-row", { frame: 1 });
      const rect = await textBox(page, ctx.file, locOf(await ctx.text(), "crew-row").loc, "Ava Tran");
      if (!rect) throw new Error('no "Ava Tran" on the canvas');
      await page.mouse.dblclick(rect.x + rect.width / 2, rect.y + rect.height / 2);
      await until(async () => /^Text\b/.test(await selectedName(page)), { message: "the row's text selected (a part of the ListItem)" }).catch(async (error) => { throw new Error(`${error.message} (selected: ${await selectedName(page)})`); });
      try {
        await editInPlace(page, rect, "Ava T.");
      } catch (error) {
        throw new Error(`${error.message} · status: ${(await statusText(page)).slice(0, 100)}`);
      }
      await until(async () => (await ctx.text()).includes('name: "Ava T."'), { message: "crew[0].name in the const" });
      return "crew[0].name edited";
    },
  },
  {
    id: "DA-03", feature: "Prop fed by examples/data.ts can be edited (at the data, with a warning)", wp: "WP-C",
    async run(ctx) {
      const page = await freshSelect(ctx, "people-row", { frame: 1 });
      const input = inspectorRow(page, "caption").locator("input").first();
      if (!(await input.count()) || !(await input.isEditable())) throw new Error(`caption is read-only (${(await inspectorRow(page, "caption").innerText()).replace(/\s+/g, " ").slice(0, 60)})`);
      await input.fill("Research lead");
      await input.press("Enter");
      await sleep(800);
      const draft = (await ctx.api.drafts()).drafts.map((row) => row.file);
      if (!draft.includes(ctx.dataFile)) throw new Error("no draft of examples/data.ts");
      return "data.ts drafted";
    },
  },
  {
    id: "DA-10", feature: "Resizing a .map row previews every row it draws, as the pill's \"all N\" says (not only the pressed one); Escape takes the preview away and writes nothing", wp: "BACKLOG 2026-10-24", timeout: 40_000,
    async run(ctx) {
      const page = await freshSelect(ctx, "crew-tile", { frame: 1 });
      await sleep(400);
      const before = await ctx.text();
      const handle = page.locator('.studio-resize__handle[data-handle="e"], .studio-resize__handle[data-handle="s"]').first();
      await handle.waitFor({ state: "visible", timeout: 5000 }).catch(() => { throw new Error("the .map row shows no width or height handle"); });
      const side = await handle.getAttribute("data-handle");
      const axis = side === "e" ? "width" : "height";
      const sizes = () => page.locator('[data-studio-frame="example:1"] [data-e2e="crew-tile"]').evaluateAll((nodes, which) => nodes.map((node) => Math.round(node.getBoundingClientRect()[which])), axis);
      const start = await sizes();
      if (start.length < 2) throw new Error(`the fixture draws ${start.length} crew tile(s)`);
      const box = await handle.boundingBox();
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      for (let step = 1; step <= 6; step += 1) await page.mouse.move(side === "e" ? x - (30 * step) / 6 : x, side === "s" ? y + (24 * step) / 6 : y);
      await sleep(200);
      const during = await sizes();
      await page.keyboard.press("Escape");
      await page.mouse.up();
      await sleep(300);
      const after = await sizes();
      if (during[0] === start[0]) throw new Error(`the pressed row did not preview (${axis} ${start[0]} → ${during[0]})`);
      if (new Set(during).size !== 1) throw new Error(`the rows previewed apart: ${during.join(", ")} (only the pressed one changes)`);
      if (after.join() !== start.join()) throw new Error(`Escape left a preview: ${after.join(", ")} (was ${start.join(", ")})`);
      if ((await ctx.text()) !== before) throw new Error("Escape wrote the resize");
      return `${start.length} rows: ${axis} ${start[0]} → ${during[0]} on every row while dragging → Escape → ${after[0]}, nothing written`;
    },
  },
  {
    id: "DA-05", feature: "⌘D on a .map row copies its data item (a new id), the JSX stays one element; the copy is selected", wp: "slots 2026-10-09",
    async run(ctx) {
      const page = await freshSelect(ctx, "crew-row", { frame: 1 });
      await page.locator(".studio-viewport").focus();
      await page.keyboard.press("ControlOrMeta+KeyD");
      await until(async () => (await ctx.text()).includes('{ id: "ava", name: "Ava Tran", role: "Design lead" },\n  { id: "ava-copy", name: "Ava Tran", role: "Design lead" },'), { message: "crew[1]: a copy of Ava with id ava-copy" });
      const text = await ctx.text();
      if ((text.match(/data-e2e="crew-row"/g) ?? []).length !== 1) throw new Error("the row's JSX was copied, not its data");
      const src = `${ctx.file}:${locOf(text, "crew-row").loc}`;
      let at = -1;
      await until(async () => (at = await selectedRendering(page, src)) === 1, { message: "the copy (second row) selected" }).catch((error) => {
        throw new Error(`${error.message}: the outline covers rendering ${at}`);
      });
      return "crew[1] = Ava's copy, selected";
    },
  },
  {
    id: "DA-06", feature: "Delete on a .map row removes its data item; the other rows and the JSX stay, nothing to confirm", wp: "slots 2026-10-09",
    async run(ctx) {
      const page = await freshSelect(ctx, "crew-row", { frame: 1 });
      await page.locator(".studio-viewport").focus();
      await page.keyboard.press("Backspace");
      await until(async () => !(await ctx.text()).includes('id: "ava"'), { message: "crew[0] (Ava) removed from the const" });
      const text = await ctx.text();
      if (!text.includes('{ id: "bao", name: "Bao Le", role: "Engineer" },') || !text.includes('{ id: "chi"')) throw new Error("other rows changed");
      if ((text.match(/data-e2e="crew-row"/g) ?? []).length !== 1) throw new Error("the row's JSX was removed");
      if (await page.getByRole("alertdialog").count()) throw new Error("a confirmation was asked");
      return "crew = [bao, chi]";
    },
  },
  {
    id: "DA-07", feature: "Menu › Bring forward on a .map row swaps it with the next row in its data; the moved row stays selected", wp: "slots 2026-10-09",
    async run(ctx) {
      const page = await freshSelect(ctx, "crew-row", { frame: 1 });
      const src = `${ctx.file}:${locOf(await ctx.text(), "crew-row").loc}`;
      const rect = await page.evaluate((src) => document.querySelector(`[data-zen-src="${CSS.escape(src)}"]`)?.getBoundingClientRect().toJSON() ?? null, src);
      if (!rect) throw new Error("no crew row on the canvas");
      // Near the row's left edge, below its slot chips: the selected row's slot "+" buttons sit at its centre.
      await page.mouse.click(rect.x + 24, rect.y + rect.height - 14, { button: "right" });
      await until(async () => (await page.getByRole("menuitem").count()) > 0, { message: "the canvas menu" });
      const item = page.getByRole("menuitem", { name: /^Bring forward/ });
      if (!(await item.count()) || (await item.getAttribute("aria-disabled")) === "true") {
        const items = await page.getByRole("menuitem").evaluateAll((all) => all.map((el) => `${el.textContent.trim().replace(/\s+/g, " ")}${el.getAttribute("aria-disabled") === "true" ? " (off)" : ""}`));
        throw new Error(`Bring forward not offered: ${items.join(" · ").slice(0, 400)}`);
      }
      await item.click();
      await until(async () => /const crew = \[\n {2}\{ id: "bao"[^\n]*\},\n {2}\{ id: "ava"/.test(await ctx.text()), { message: "crew = [bao, ava, chi]" });
      const text = await ctx.text();
      if ((text.match(/data-e2e="crew-row"/g) ?? []).length !== 1) throw new Error("the row's JSX moved, not its data");
      let at = -1;
      await until(async () => (at = await selectedRendering(page, `${ctx.file}:${locOf(text, "crew-row").loc}`)) === 1, { message: "Ava (now the second row) selected" }).catch((error) => {
        throw new Error(`${error.message}: the outline covers rendering ${at}`);
      });
      return "crew = [bao, ava, chi], Ava selected";
    },
  },
  {
    id: "DA-04", feature: "Unchanged rows of the same list keep their own values (one element renders all rows)", wp: "WP-C",
    async run(ctx) {
      // Guard for DA-02 / I-10: editing one row must never write a literal onto the shared <ListItem>.
      const el = element(await ctx.text(), ctx.file, "crew-row");
      if (el.attr("title") !== "{one.name}") throw new Error(`the row element now has title=${el.attr("title")}`);
      return "title={one.name} kept";
    },
  },
];
