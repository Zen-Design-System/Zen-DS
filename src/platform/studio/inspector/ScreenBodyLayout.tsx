import { IconButton } from "../../../components/Button";
import { announceEditStatus, applyEdit, squashEdits, studioApi } from "../api";
import { loadEngine } from "../builder/engine";
import type { PageChild, PageNode } from "../builder/render/renderPage";
import { canvasApi, getViewport } from "../canvas/viewport";
import { FLOATS, pinPlan, POSITION } from "../edit/autoLayoutPlan";
import { isFloatWrapper } from "../position/float";
import { findBySrc } from "../select/picker";
import type { EditOp, SourceElement } from "../types";
import { tokenName } from "./controls/scale";
import { ScaleField } from "./controls/ScaleField";
import { InspectorHostContext } from "./controls/hostContext";
import { propSpecs } from "./propSchema";
import { InspectorFields, InspectorSection } from "./Section";
import { inspectorStatus } from "./status";

/*
 * A Screen's master layout Body as Figma's frame auto layout (user 2026-12-19: "template screnn đang là auto-layout và
 * không cho tắt hoặc hiệu chỉnh auto layout đó"; choice A). A Screen with one root AppShell (a page from a template, the
 * master layout of 2026-10-15) lays its layers out in the AppShell's Body: the page margin at the sides and the layout's
 * section gap. The Screen's Inspector shows that Body as an Auto layout section:
 * - Gap, Horizontal and Vertical padding write the AppShell's bodyGap / bodyPaddingX / bodyPaddingY (⌫ the default).
 * - − (Remove auto layout) pins every layer of the Body where it shows (X / Y in px, edit/pinFlow.ts's plan), as Figma's
 *   frame without auto layout holds its layers: one write, one ⌘Z. + puts them back in the flow, top to bottom.
 */

const BODY = ".zen-app-shell__body, .studio-builder-screen__shell-body";

const fail = (message: string) => { announceEditStatus({ kind: "error", message, at: Date.now() }); return false; };

/** The Body the Screen draws (the AppShell's, or the Screen's own on a phone), or null when it is not on the canvas. */
function bodyOf(frame: Element | null): HTMLElement | null {
  return frame?.querySelector<HTMLElement>(BODY) ?? null;
}

/** The AppShell's element children (its Body's layers); null when it holds a list or code a plan cannot place. */
function layersOf(shell: PageNode): PageNode[] | null {
  const kids: PageNode[] = [];
  for (const child of shell.children as PageChild[]) {
    if (child.kind === "text" && !child.value.trim()) continue;
    if (child.kind !== "element") return null;
    kids.push(child);
  }
  return kids;
}

/** Whether a Body layer floats (Ignore auto layout: its own position, or the Box that floats it). */
function floats(layer: PageNode): boolean {
  const position = layer.props.position;
  return position?.kind === "literal" && position.value === "absolute";
}

type Measured = { element: SourceElement; host: HTMLElement; box: { x: number; y: number; w: number; h: number } };

/** Each Body layer's element and its box in px from `block` (the box it floats in), in source order; null on a failure. */
async function measure(file: string, shell: SourceElement, frame: Element, block: (first: HTMLElement) => HTMLElement | null): Promise<{ layers: Measured[]; block: HTMLElement } | null> {
  const world = canvasApi.getWorldElement();
  if (!world) return null;
  const { zoom } = getViewport();
  const found: Array<{ element: SourceElement; host: HTMLElement }> = [];
  for (const child of shell.children) {
    if (child.kind === "text" && !child.value.trim()) continue;
    if (child.kind !== "element") { fail("The page holds a list or code (a .map, a condition): lay it out in the code"); return null; }
    const element = await studioApi.element(file, child.loc).catch(() => null);
    const host = findBySrc(world, `${file}:${child.loc}`).map((hit) => hit.hosts.find((node): node is HTMLElement => node instanceof HTMLElement)).find((node) => node && frame.contains(node));
    if (!element || !host) { fail(`${element?.name ?? "A layer"} on the Screen is not drawn right now (hidden?): show it, then try again`); return null; }
    found.push({ element, host });
  }
  const into = found.length ? block(found[0].host) : null;
  if (!into) { fail("The Screen's layers are not on the canvas right now"); return null; }
  const origin = into.getBoundingClientRect();
  const layers = found.map(({ element, host }) => {
    const rect = host.getBoundingClientRect();
    return { element, host, box: { x: (rect.left - origin.left) / zoom - into.clientLeft, y: (rect.top - origin.top) / zoom - into.clientTop, w: rect.width / zoom, h: rect.height / zoom } };
  });
  return { layers, block: into };
}

/** The Screen a Body is drawn in: its layer and the height it writes (px), for − to keep the size it shows. */
export type BodyScreen = { loc: string; name: string; height: number | undefined };

/** Writes `plan` over the AppShell (relayout.mjs), one edit and one ⌘Z. */
async function relayout(file: string, shell: SourceElement, plan: Record<string, unknown>, label: string): Promise<Extract<Awaited<ReturnType<typeof applyEdit>>, { ok: true }> | null> {
  const engine = await loadEngine();
  const source = await studioApi.source(file);
  let code: string;
  try {
    code = engine.relayoutCode(source.content, shell.range!, plan);
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
    return null;
  }
  const response = await applyEdit({ file, loc: shell.loc, name: shell.name, ops: [{ op: "replaceElement", code }], hash: shell.hash }, label);
  return response.ok ? response : null;
}

/**
 * − : every Body layer where it shows, at X / Y (px); a layer the flow stretched across keeps the width it shows. The
 * Screen keeps the height it shows (Figma: a frame keeps its size when its auto layout goes), written in the same undo
 * step: its layers no longer push it down, and a Screen on the canvas clips at its height.
 */
export async function removeBodyAutoLayout(file: string, shellLoc: string, frame: Element, screen?: BodyScreen): Promise<boolean> {
  const shell = await studioApi.element(file, shellLoc).catch(() => null);
  const body = bodyOf(frame);
  if (!shell?.range || !body) return fail("The Screen's layout is not on the canvas right now");
  const measured = await measure(file, shell, frame, (first) => (first.offsetParent instanceof HTMLElement ? first.offsetParent : null));
  if (!measured) return false;
  const style = getComputedStyle(body);
  const contentWidth = body.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const written = (element: SourceElement, axis: "width" | "height") => element.attributes.some((attr) => attr.kind === "string" && attr.name === axis && attr.value === "fill");
  const plan = pinPlan(measured.layers.map(({ element, host, box }) => ({
    box,
    name: element.name,
    floatWrapper: false,
    floating: host.dataset.position === "absolute",
    fill: { width: written(element, "width") || Math.abs(box.w - contentWidth) < 0.5, height: written(element, "height") },
  })));
  const label = "Remove auto layout";
  // Measured before the write: the Screen's CSS height (offsetHeight ignores the canvas zoom).
  const shown = frame.querySelector<HTMLElement>(".studio-builder-screen")?.offsetHeight ?? 0;
  const first = await relayout(file, shell, plan, label);
  if (!first) return false;
  // The AppShell first: it starts after the Screen's opening tag, so the Screen's place stays.
  if (screen && shown > (screen.height ?? 0) + 0.5) {
    const height = await applyEdit({ file, loc: screen.loc, name: screen.name, ops: [{ op: "setProp", name: "height", value: { kind: "number", value: Math.round(shown) } }] }, label);
    if (height.ok && height.before !== height.after) squashEdits(2, label, first.before, height.after);
  }
  inspectorStatus.set("positive", "Auto layout removed: each layer keeps its place (X / Y)");
  return true;
}

/** + : the Body's layers back in its flow, top to bottom (a Box that only floated a layer gives it back). */
export async function addBodyAutoLayout(file: string, shellLoc: string, frame: Element): Promise<boolean> {
  const shell = await studioApi.element(file, shellLoc).catch(() => null);
  if (!shell?.range) return fail("The Screen's layout is not there any more");
  const measured = await measure(file, shell, frame, (first) => (first.offsetParent instanceof HTMLElement ? first.offsetParent : null));
  if (!measured) return false;
  // The Body is a column: the layers in their order down the Screen, each without its X / Y.
  const column = measured.layers.map((_, index) => index).sort((a, b) => measured.layers[a].box.y - measured.layers[b].box.y || a - b);
  const children = measured.layers.map(({ element }) => (isFloatWrapper(element) ? { unwrap: true } : FLOATS.has(element.name) ? { remove: POSITION } : {}));
  const done = await relayout(file, shell, { children, order: column }, "Add auto layout");
  if (done) inspectorStatus.set("positive", "Auto layout: the Screen's layers flow top to bottom again");
  return Boolean(done);
}

export function ScreenBodyLayout({ file, shell, screen, frame, disabled }: { file: string; shell: PageNode; screen: BodyScreen; frame: Element | null; disabled: boolean }) {
  const layers = layersOf(shell);
  const specs = propSpecs("AppShell");
  const optionsOf = (name: string) => {
    const spec = specs.find((entry) => entry.name === name);
    return spec?.editor.kind === "enum" ? spec.editor.options : [];
  };
  const written = (name: string) => { const value = shell.props[name]; return value?.kind === "literal" && typeof value.value === "string" ? value.value : undefined; };
  const body = bodyOf(frame);
  // Every layer floats: the Body places none of them (Figma's frame without auto layout), so + puts them back.
  const pinned = Boolean(layers?.length) && layers!.every(floats);
  const write = (name: string, key: string | null, label: string) => {
    const op: EditOp = key === null ? { op: "removeProp", name } : { op: "setProp", name, value: { kind: "string", value: key } };
    void applyEdit({ file, loc: shell.loc, name: shell.name, ops: [op] }, label);
  };
  const run = (action: typeof removeBodyAutoLayout) => { if (frame) void action(file, shell.loc, frame, screen); };
  const actions = !layers?.length || !frame ? undefined : pinned
    ? <IconButton icon="icon-plus-line" appearance="flat" size="xs" aria-label="Add auto layout" tooltip="Add auto layout" disabled={disabled} onClick={() => run(addBodyAutoLayout)} />
    : <IconButton icon="icon-minus-line" appearance="flat" size="xs" aria-label="Remove auto layout" tooltip="Remove auto layout" disabled={disabled} onClick={() => run(removeBodyAutoLayout)} />;
  const field = (name: "bodyGap" | "bodyPaddingX" | "bodyPaddingY", prop: "gap" | "paddingX" | "paddingY", label: string, leading: string, fallback?: string) => {
    const value = written(name);
    const scale = prop === "gap" ? "gap" : "padding";
    return (
      <div key={name} className="studio-layout-field" data-prop={name}>
        <ScaleField
          label={label}
          prop={prop}
          scale={scale}
          options={optionsOf(name)}
          value={value}
          fallback={fallback}
          disabled={disabled || pinned}
          leading={leading as never}
          onSet={(key) => write(name, key, `Screen ${label.toLowerCase()} → ${tokenName(key, scale)}`)}
          onReset={value !== undefined ? () => write(name, null, `Screen ${label.toLowerCase()} → default`) : undefined}
        />
      </div>
    );
  };
  return (
    <InspectorSection title="Auto layout" fieldGrid actions={actions} note={pinned ? "Each layer sits at its X / Y: + puts them back in the flow" : undefined}>
      {/* Steps measure on the Body (its density and breakpoint), and an unset field reads what the Body renders. */}
      <InspectorHostContext value={body}>
        <InspectorFields name="body-gap" labels={["Gap"]} code="AppShell bodyGap" fields={[field("bodyGap", "gap", "Gap", "icon-spacing-height-01-line"), <span key="none" />]} />
        <InspectorFields
          name="body-padding"
          labels={["Padding"]}
          code="AppShell bodyPaddingX · bodyPaddingY"
          fields={[field("bodyPaddingX", "paddingX", "Horizontal padding", "icon-spacing-width-02-line", "margin-comfortable"), field("bodyPaddingY", "paddingY", "Vertical padding", "icon-spacing-height-02-line")]}
        />
      </InspectorHostContext>
    </InspectorSection>
  );
}
