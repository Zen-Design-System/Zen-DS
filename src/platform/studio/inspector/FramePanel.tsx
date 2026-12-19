import { Badge } from "../../../components/Badge";
import { ExportSection } from "./ExportSection";
import { BreakpointSection } from "./BreakpointSection";
import { Button } from "../../../components/Button";
import { Checkbox } from "../../../components/Checkbox";
import { Icon } from "../../../components/Icon";
import { Segmented } from "../../../components/Segmented";
import { Toggle } from "../../../components/Toggle";
import { FRAME_PARTS, SCREEN_CHROME, screenChromeCode, screenFrameCode, screenLayout, type ScreenChromeLayout } from "../../../../tools/studio/screen-chrome.mjs";
import { Heading } from "../../../components/Text";
import type { IconName } from "../../../icons/generated/names";
import { typographyStyles } from "../../../tokens/typography.generated";
import { frameWidthPresets, isCustomFrameWidth } from "../board/frameLayout";
import { useStudioFrames } from "../board/frames";
import { presentFrame } from "../board/presentFrame";
import { pageKey, setFrameOverride, useStudio } from "../store";
import { modeCode, VariableModesPicker, type ModeOption } from "../appearance/VariableModes";
import { useActiveProject } from "../project/activeProject";
import { projectBrands } from "../../../../tools/studio/project-theme.mjs";
import type { ZenModes } from "../../../components/_shared/zen-context";
import { applyEdit, squashEdits } from "../api";
import { DEVICE_WIDTH, pageOsOf, type PageDevice, type ScreenCanvas } from "../builder/proto/runtime";
import type { PageChild, PageNode } from "../builder/render/renderPage";
import { pageFile, usePage } from "../builder/store/pageStore";
import { usePageTree } from "../builder/usePageTree";
import type { StudioFrameWidth } from "../types";
import { newPageFromFrame } from "../builder/starters/newPageFromFrame";
import { deviceFor } from "../builder/frameMove";
import { copyText, exampleOf, frameKind, frameLabel, isBuilderFrame } from "./frames";
import { FrameGeometry } from "../builder/FrameGeometry";
import { LayoutGuidePanel } from "../canvas/LayoutGuidePanel";
import { SectionPanel } from "../builder/SectionPanel";
import { SlicePanel } from "../builder/SlicePanel";
import { InspectorFields, InspectorRow, InspectorSection } from "./Section";
import { RowSelectField } from "./rowFields";
import { ScaleField } from "./controls/ScaleField";
import { ScreenBodyLayout } from "./ScreenBodyLayout";
import { InspectorHostContext } from "./controls/hostContext";
import { RADIUS_STEPS } from "../appearance/appearanceModel";
import { frameFillOptions, surfacePalette } from "./palettes";
import { SwatchControl } from "./PropField";
import { SlotHost, useSlotFilled } from "./SlotHost";
import { presentKeys } from "../shell/modKey";
import { setLayerHidden, slotSwitchOp } from "../edit/visibility";
import { HIDDEN_PROP, HIDDEN_SLOTS_PROP, hiddenSlotsOf, hiddenValueOf } from "../../../../tools/studio/visibility.mjs";
import { FRAME_DEVICES, deviceOfScreen, deviceOfSize, deviceSize, screenDevice } from "../../../../tools/studio/screen-devices.mjs";

/*
 * Inspector for a selected frame (spec §6): width, theme, Present (examples) or Zoom to frame (page-sized frames), and
 * for examples the description and Copy code. Widths are the frame toolbar's: Auto (the rule width) and the presets.
 */

/** A Screen's device, each with its Zen icon (user, 2026-10-09: Mobile, Tablet, Monitor). */
const DEVICES: Array<{ id: PageDevice; label: string; icon: IconName }> = [
  { id: "phone", label: "Phone", icon: "icon-mobile-line" },
  { id: "tablet", label: "Tablet", icon: "icon-tablet-line" },
  { id: "desktop", label: "Desktop", icon: "icon-monitor-01-line" },
];

/** A Screen's background layer (Zen's Canvas roles, as AppShell's `canvas`). */
const CANVASES: Array<{ id: ScreenCanvas; label: string; token: string }> = [
  { id: "default", label: "Default", token: "Background/Canvas/Default" },
  { id: "alt", label: "Alt", token: "Background/Canvas/Alt (a white page)" },
  { id: "flat", label: "Flat", token: "Background/Canvas/Flat" },
];

/** The first element named `name` among `children` and their children (props not searched), depth first. */
function firstElementNamed(children: PageChild[], name: string): PageNode | null {
  for (const child of children) {
    const node = child.kind === "element" ? child : child.kind === "map" ? child.node : null;
    if (!node) continue;
    if (node.name === name) return node;
    const inner = firstElementNamed(node.children, name);
    if (inner) return inner;
  }
  return null;
}

/**
 * A builder page's Screen frame (Figma: a frame's device preset and fill): its Device and its Canvas (the background
 * layer, user 2026-10-09), each written on `<Screen>` as one edit (one undo step). The page starts on a desktop Screen and changes here as you work (user, 2026-10-09: nothing to pick
 * when the page is made).
 */
function ScreenSection({ frameId }: { frameId: string }) {
  const localPage = useStudio((state) => state.localPage);
  const admin = useStudio((state) => state.role === "admin");
  const page = usePage(localPage);
  const tree = usePageTree(page?.text);
  const screenId = frameId.split(":")[1];
  const literal = (node: PageNode, prop: string) => { const value = node.props[prop]; return value?.kind === "literal" ? value.value : undefined; };
  const node = tree?.board?.children.find((child): child is PageNode => child.kind === "element" && child.name === "Screen" && literal(child, "id") === screenId);
  // The frame on the canvas: Corner radius measures its steps there ("Large 16px", in the frame's radius mode).
  const frameElement = useStudioFrames().find((entry) => entry.id === frameId)?.element ?? null;
  // A project's brands are Base Colors (Project)'s modes for its Screens (user 2026-12-08: "Cả hai": the project shows one,
  // a Screen may show another). Not while its theme library is off: the canvas shows Zen then.
  const project = useActiveProject();
  const brands: ModeOption[] | undefined = project?.libraries.theme ? projectBrands(project).map((each) => ({ value: each.brand, label: each.name })) : undefined;
  if (!localPage || !node) return null;
  const device = (literal(node, "device") as PageDevice | undefined) ?? "desktop";
  const surface = literal(node, "surface") as string | undefined;
  // A plain frame (`frame`, the Frame tool's; user 2026-11-07): Figma's frame, no device, app frame or breakpoints of its
  // own until "This is a screen" is ticked or a screen size picked.
  const plain = literal(node, "frame") === true;
  // Size (Figma's frame presets, user 2026-10-18): a device's size, device and layout in one edit; a drawn or typed size
  // that no device has reads Custom.
  const width = literal(node, "width") as number | undefined;
  const heightPx = literal(node, "height") as number | undefined;
  const sized = deviceOfSize(width, heightPx);
  const write = (next: PageDevice) => {
    if (next === device) return;
    // A Screen at a device's size takes the new device's (its type's on the page's OS: iPhone or Android phone, iPad or
    // Android tablet, or Desktop), as a Figma frame preset does; a drawn or typed size stays.
    const resized = sized ? (next === "desktop" ? screenDevice("desktop") : deviceOfScreen(next, literal(node, "layout") as string | undefined, undefined, undefined, pageOsOf(tree?.header))) : undefined;
    const size = resized ? [
      { op: "setProp" as const, name: "width", value: { kind: "number" as const, value: resized.width } },
      { op: "setProp" as const, name: "height", value: { kind: "number" as const, value: resized.height } },
    ] : [];
    void applyEdit({ file: pageFile(localPage), loc: node.loc, name: node.name, ops: [{ op: "setProp", name: "device", value: { kind: "string", value: next } }, ...size] }, `Screen device → ${next}`);
  };
  // The app frame (user, 2026-10-09): the parts of the layout the Screen shows, each switched on (its component
  // written into the prop, imported) or off (the prop taken away). A tablet is laid out as a phone (mobile) or a desktop.
  const layout = screenLayout(device, literal(node, "layout") as string | undefined);
  const title = String(literal(node, "title") ?? page?.title ?? "Untitled");
  const writeSize = (id: string) => {
    const entry = screenDevice(id);
    if (!entry || entry === sized) return;
    const ops = [
      // A screen size makes a plain frame that device's screen.
      ...(plain ? [{ op: "removeProp" as const, name: "frame" }] : []),
      { op: "setProp" as const, name: "device", value: { kind: "string" as const, value: entry.device } },
      entry.device === "tablet" && entry.layout === "desktop" ? { op: "setProp" as const, name: "layout", value: { kind: "string" as const, value: "desktop" } } : { op: "removeProp" as const, name: "layout" },
      { op: "setProp" as const, name: "width", value: { kind: "number" as const, value: entry.width } },
      { op: "setProp" as const, name: "height", value: { kind: "number" as const, value: entry.height } },
    ];
    void applyEdit({ file: pageFile(localPage), loc: node.loc, name: node.name, ops }, `Screen size → ${entry.label}`);
  };
  // This is a screen: on, the frame takes the device its width reads as (a phone below 600, a tablet below 1024); off, it
  // is a plain desktop frame again (its layout prop goes; its layers stay).
  const writeScreen = (on: boolean) => {
    if (on === !plain) return;
    const ops = on
      ? [{ op: "removeProp" as const, name: "frame" }, { op: "setProp" as const, name: "device", value: { kind: "string" as const, value: deviceFor(width ?? DEVICE_WIDTH.desktop) } }]
      : [{ op: "setProp" as const, name: "frame", value: { kind: "boolean" as const, value: true } }, { op: "setProp" as const, name: "device", value: { kind: "string" as const, value: "desktop" } }, { op: "removeProp" as const, name: "layout" }];
    void applyEdit({ file: pageFile(localPage), loc: node.loc, name: node.name, ops }, on ? "Frame → screen" : "Screen → frame");
  };
  const writeLayout = (next: ScreenChromeLayout) => {
    if (next === layout) return;
    const op = next === "mobile" ? { op: "removeProp" as const, name: "layout" } : { op: "setProp" as const, name: "layout", value: { kind: "string" as const, value: next } };
    void applyEdit({ file: pageFile(localPage), loc: node.loc, name: node.name, ops: [op] }, `Tablet laid out as ${next}`);
  };
  // Off hides a part and keeps its layers (`hiddenSlots`, Figma's boolean; edit/visibility.ts): on brings them back as
  // they were. A part never written gets its starting component.
  const screenOff = hiddenSlotsOf(node.props[HIDDEN_SLOTS_PROP]);
  // The phone parts drawn from the desktop header (tools/studio/responsive-header.mjs): Reset to desktop links one again,
  // and the page's next write draws it.
  const phoneLinked = hiddenSlotsOf(node.props.phoneLinked);
  const resetToDesktop = (prop: string) => {
    const next = [...new Set([...phoneLinked, prop])];
    void applyEdit({ file: pageFile(localPage), loc: node.loc, name: node.name, ops: [{ op: "setProp", name: "phoneLinked", value: { kind: "expression", code: JSON.stringify(next) } }] }, `${prop === "topNavigation" ? "Top" : "Bottom"} navigation follows the desktop`);
  };
  const writePart = (part: (typeof SCREEN_CHROME)[number], on: boolean) => {
    const label = `${part.label} ${on ? "on" : "off"}`;
    const keep = (on && screenOff.includes(part.prop)) || (!on && node.props[part.prop]?.kind === "element") ? slotSwitchOp(screenOff, part.prop, on) : null;
    if (keep) { void applyEdit({ file: pageFile(localPage), loc: node.loc, name: node.name, ops: [keep] }, label); return; }
    const op = on ? { op: "insertChild" as const, prop: part.prop, code: screenChromeCode(part.prop, title) } : { op: "removeProp" as const, name: part.prop };
    void applyEdit({ file: pageFile(localPage), loc: node.loc, name: node.name, ops: [op] }, label);
  };
  // The desktop layout's frame is the master layout (user, 2026-10-15): one AppShell at the Screen's root, as a page
  // from a template has it. Each part is a prop of that AppShell; the first part on wraps the content in it, the last off
  // takes it away (op screenFrame, tools/studio/screen-frame.mjs).
  const content = node.children.filter((child) => !(child.kind === "text" && !child.value.trim()));
  const shell = content.length === 1 && content[0].kind === "element" && content[0].name === "AppShell" ? content[0] : null;
  const canvas = (literal(shell ?? node, "canvas") as ScreenCanvas | undefined) ?? "default";
  // The header's parts (Top bar, its center and actions, the Page header) are props of the AppShellHeader in the
  // AppShell's `header` (Header/AppShell; the AppShell rebuilt on Figma's patterns 2026-10-19).
  const headerValue = shell?.props.header;
  const headerNode = headerValue?.kind === "element" && headerValue.node.name === "AppShellHeader" ? headerValue.node : null;
  // A Page header in the content, not the header's `main`: Page header reads it, so switching it on never adds a second
  // one, and off takes that one away.
  const contentHeader = shell ? firstElementNamed(shell.children, "PageHeader") : null;
  // A part holds one layer or several (a fragment: the template's header actions).
  const holds = (value: { kind: string } | undefined) => value?.kind === "element" || value?.kind === "fragment";
  // Off hides a part (the root AppShell's `hiddenSlots`; the content's Page header by its own `hidden`) and keeps its layers,
  // as Figma's boolean does: on brings back what the template or you put there (user, 2026-10-16).
  const shellOff = hiddenSlotsOf(shell?.props[HIDDEN_SLOTS_PROP]);
  const headerOff = hiddenSlotsOf(headerNode?.props[HIDDEN_SLOTS_PROP]);
  const headerHidden = Boolean(contentHeader && hiddenValueOf(contentHeader.props[HIDDEN_PROP]) === true);
  type FramePart = (typeof FRAME_PARTS)[number];
  const hostOf = (part: FramePart) => (part.host === "header" ? headerNode : shell);
  const offOf = (part: FramePart) => (part.host === "header" ? headerOff : shellOff);
  const partOn = (part: FramePart) => (holds(hostOf(part)?.props[part.prop]) && !offOf(part).includes(part.prop)) || (part.prop === "main" && Boolean(contentHeader) && !headerHidden && !holds(headerNode?.props.main));
  const writeFramePart = (part: FramePart, on: boolean) => {
    const label = `${part.label} ${on ? "on" : "off"}`;
    const file = pageFile(localPage);
    if (part.prop === "main" && contentHeader && !holds(headerNode?.props.main)) {
      void setLayerHidden(`${file}:${contentHeader.loc}`, contentHeader.name, on ? null : true);
      return;
    }
    const host = hostOf(part);
    const off = offOf(part);
    const keep = host && ((on && off.includes(part.prop)) || (!on && holds(host.props[part.prop]))) ? slotSwitchOp(off, part.prop, on) : null;
    if (host && keep) { void applyEdit({ file, loc: host.loc, name: host.name, ops: [keep] }, label); return; }
    const op = { op: "screenFrame" as const, prop: part.prop, on, code: screenFrameCode(part.prop, title) };
    void applyEdit({ file: pageFile(localPage), loc: node.loc, name: node.name, ops: [op] }, label);
  };
  // The Screen's own variable modes (Figma's Change variable mode; Studio Variables v2), written in the page.
  const modesValue = node.props.modes;
  const screenModes: ZenModes = modesValue?.kind === "object"
    ? Object.fromEntries(Object.entries(modesValue.fields).flatMap(([axis, value]) => (value.kind === "literal" && typeof value.value === "string" ? [[axis, value.value]] : [])))
    : {};
  const writeModes = (next: ZenModes | null, label: string) => {
    const op = next ? { op: "setProp" as const, name: "modes", value: { kind: "expression" as const, code: modeCode(next) } } : { op: "removeProp" as const, name: "modes" };
    void applyEdit({ file: pageFile(localPage), loc: node.loc, name: node.name, ops: [op] }, `Screen ${label}`);
  };
  // The frame's corner, on the canvas only (user 2026-11-30: "cho phép chỉnh bo góc (chỉ về mặt hiển thị trên canvas)"):
  // a Corner-Radius step as the Screen's `radius`; None, the default, is no prop and a square frame, as Figma's ("an toàn
  // là để mặc định là bo góc =0").
  const radius = literal(node, "radius") as string | undefined;
  const writeRadius = (next: string) => {
    if (next === (radius ?? "none")) return;
    const op = next === "none" ? { op: "removeProp" as const, name: "radius" } : { op: "setProp" as const, name: "radius", value: { kind: "string" as const, value: next } };
    void applyEdit({ file: pageFile(localPage), loc: node.loc, name: node.name, ops: [op] }, `Frame corner radius → ${next}`);
  };
  // A drawn frame's Fill (user 2026-11-11: "các màu background đều được phép đổ … nếu nó là Screen thì mới giới hạn"):
  // any Color/Background token, as a Box's (inspector/palettes.ts surfacePalette); None leaves the Canvas.
  const writeSurface = (next: string) => {
    const op = next === "none" ? { op: "removeProp" as const, name: "surface" } : { op: "setProp" as const, name: "surface", value: { kind: "string" as const, value: next } };
    void applyEdit({ file: pageFile(localPage), loc: node.loc, name: node.name, ops: [op] }, `Frame fill → ${surfacePalette.label(next)}`);
  };
  // Default is no prop at all, as the device's desktop default. A root AppShell paints the page over the Screen
  // (app-shell.css), so the Canvas is its canvas too, written in the same undo step (user 2026-11-30: "đổi màu nền sang
  // ALT nó không đổi"); the field reads the AppShell's, which is what shows.
  const writeCanvas = async (next: ScreenCanvas) => {
    if (next === canvas) return;
    const op = next === "default" ? { op: "removeProp" as const, name: "canvas" } : { op: "setProp" as const, name: "canvas", value: { kind: "string" as const, value: next } };
    const label = `Screen canvas → ${next}`;
    const file = pageFile(localPage);
    // The AppShell first: it starts after the Screen's opening tag, so the Screen's place stays.
    const shellWrite = shell ? await applyEdit({ file, loc: shell.loc, name: shell.name, ops: [op] }, label) : null;
    if (shellWrite && !shellWrite.ok) return;
    const screenWrite = await applyEdit({ file, loc: node.loc, name: node.name, ops: [op] }, label);
    // A write that changed nothing records no undo step (the Screen already Alt under a Default AppShell).
    const written = [shellWrite, screenWrite].flatMap((response) => (response?.ok && response.before !== response.after ? [response] : []));
    if (written.length === 2) squashEdits(2, label, written[0].before, written[1].after);
  };
  return (
    <>
    <InspectorSection title={plain ? "Frame" : "Screen"} fieldGrid actions={<VariableModesPicker modes={screenModes} disabled={!admin} onChange={writeModes} brands={brands} />}>
      <InspectorFields
        name="screen"
        code="Screen frame"
        fields={[<Checkbox key="screen" label="This is a screen" checked={!plain} disabled={!admin} onCheckedChange={(next) => writeScreen(next === true)} />]}
      />
      <InspectorRow label="Size" name="screen-size">
        <RowSelectField
          aria-label="Screen size"
          size="sm"
          popoverWidth="hug"
          disabled={!admin}
          value={sized?.id ?? "custom"}
          onValueChange={(value) => writeSize(value)}
          options={[
            ...FRAME_DEVICES.map((entry) => ({ value: entry.id, label: entry.label, meta: deviceSize(entry) })),
            ...(sized ? [] : [{ value: "custom", label: "Custom", meta: width && heightPx ? `${width} × ${heightPx}` : undefined, disabled: true }]),
          ]}
        />
      </InspectorRow>
      {plain ? null : <InspectorFields
        name="device"
        labels={["Device"]}
        code="Screen device"
        fields={[(
          <Segmented
            key="device"
            aria-label="Device"
            size="sm"
            fullWidth
            disabled={!admin}
            value={device}
            onValueChange={(next) => write(next as PageDevice)}
            options={DEVICES.map((item) => ({ id: item.id, label: "", leading: item.icon, "aria-label": `${item.label}, ${DEVICE_WIDTH[item.id]} px` }))}
          />
        )]}
      />}
      {!plain && device === "tablet" ? (
        <InspectorFields
          name="layout"
          labels={["Layout"]}
          code="Screen layout"
          fields={[(
            <Segmented
              key="layout"
              aria-label="Tablet layout"
              size="sm"
              fullWidth
              disabled={!admin}
              value={layout}
              onValueChange={(next) => writeLayout(next as ScreenChromeLayout)}
              options={[
                { id: "mobile", label: "Mobile", leading: "icon-mobile-line", "aria-label": "Laid out as mobile: top and bottom navigation" },
                { id: "desktop", label: "Desktop", leading: "icon-monitor-01-line", "aria-label": "Laid out as desktop: sidebar and page header" },
              ]}
            />
          )]}
        />
      ) : null}
      {/* One Toggle per part (user, 2026-10-09: "nó là toggle"): the label takes the field's whole width, the switch
          ends the row (a label column wrapped "Bottom navigation" onto two lines). */}
      {plain ? null : layout === "desktop" ? FRAME_PARTS.map((part) => (
        <InspectorFields
          key={part.prop}
          name={part.prop}
          code={part.host === "header" ? `AppShellHeader ${part.prop}` : `AppShell ${part.prop}`}
          fields={[<Toggle key={part.prop} label={part.label} checked={partOn(part)} disabled={!admin} onCheckedChange={(next) => writeFramePart(part, next)} />]}
        />
      )) : SCREEN_CHROME.filter((part) => part.layout === layout).map((part) => (
        <InspectorFields
          key={part.prop}
          name={part.prop}
          code={`Screen ${part.prop}`}
          fields={[
            <Toggle key={part.prop} label={part.label} checked={node.props[part.prop]?.kind === "element" && !screenOff.includes(part.prop)} disabled={!admin} onCheckedChange={(next) => writePart(part, next)} />,
            // With a desktop AppShell the phone parts follow its header (component-usage-rules §17) until edited here.
            ...(shell ? [phoneLinked.includes(part.prop)
              ? <span key="linked" className={`studio-inspector__note ${typographyStyles["Caption/Regular"]}`}>Follows the desktop header</span>
              : <Button key="reset" level="tertiary" size="sm" disabled={!admin} onClick={() => resetToDesktop(part.prop)}>Reset to desktop</Button>] : []),
          ]}
        />
      ))}
      {plain ? (
        <InspectorFields
          name="surface"
          labels={["Fill"]}
          code="Screen surface"
          fields={[<SwatchControl key="surface" label="Fill" value={surface} fallback="none" disabled={!admin} options={[...frameFillOptions]} palette={surfacePalette} onSet={writeSurface} />]}
        />
      ) : <InspectorFields
        name="canvas"
        labels={["Canvas"]}
        code="Screen canvas"
        fields={[(
          <Segmented
            key="canvas"
            aria-label="Canvas"
            size="sm"
            fullWidth
            disabled={!admin}
            value={canvas}
            onValueChange={(next) => void writeCanvas(next as ScreenCanvas)}
            options={CANVASES.map((item) => ({ id: item.id, label: item.label, "aria-label": `${item.label} canvas, ${item.token}` }))}
          />
        )]}
      />}
      <InspectorFields
        name="radius"
        labels={["Corner radius"]}
        code="Screen radius"
        // One field in the first column, as Appearance's Corner radius beside no Opacity.
        fields={[(
          <InspectorHostContext key="radius" value={frameElement}>
            <ScaleField
              label="Corner radius"
              prop="radius"
              scale="radius"
              options={[...RADIUS_STEPS]}
              value={radius}
              fallback="none"
              disabled={!admin}
              leading="icon-maximize-02-line"
              onSet={writeRadius}
              onReset={radius !== undefined ? () => writeRadius("none") : undefined}
            />
          </InspectorHostContext>
        ), null]}
      />
    </InspectorSection>
    {/* The master layout's Body as the Screen's auto layout (user 2026-12-19, choice A): gap, padding, − / +. */}
    {shell ? <ScreenBodyLayout file={pageFile(localPage)} shell={shell} screen={{ loc: node.loc, name: node.name, height: heightPx }} frame={frameElement} disabled={!admin} /> : null}
    {plain ? null : <BreakpointSection frameId={frameId} node={node} tree={tree} />}
    </>
  );
}

export function FramePanel({ frameId, controlsSlot }: { frameId: string; controlsSlot: HTMLElement }) {
  // A Section of a page you made (F4, Session C): its own panel (name, X / Y / W / H).
  if (frameId.startsWith("section:")) return <SectionPanel frameId={frameId} />;
  if (frameId.startsWith("slice:")) return <SlicePanel frameId={frameId} />;
  return <FramePanelBody frameId={frameId} controlsSlot={controlsSlot} />;
}

function FramePanelBody({ frameId, controlsSlot }: { frameId: string; controlsSlot: HTMLElement }) {
  const page = useStudio((state) => state.page);
  // The board's key (StudioFrame, FrameChrome): a builder page keeps its frames' width and theme under local:<id>, so a
  // width dragged on its frame's edge shows here and a width or theme set here reaches the frame.
  const key = useStudio((state) => pageKey(state.page, state.collection, state.localPage));
  const override = useStudio((state) => state.frameOverrides[key]?.[frameId]);
  const frames = useStudioFrames();
  const frame = frames.find((candidate) => candidate.id === frameId);
  const example = exampleOf(page, frameId);
  const controlsFilled = useSlotFilled(controlsSlot);
  const kind = frameKind(frameId);
  const label = frameLabel(frameId, page);
  const presentable = frame?.kind === "example" && Boolean(frame.example);
  const base = frame?.baseWidth;
  // A preset equal to the rule width would do what Auto does: only widths that change the frame are offered.
  const presetOptions = frameWidthPresets
    .filter((preset) => preset.value === "auto" || preset.value !== base)
    .map((preset) => ({ value: String(preset.value), label: preset.value === "auto" ? (base ? `Auto (${base}px)` : "Auto") : preset.label }));
  // A width dragged on the frame's right edge is offered too, in order, so the field shows it.
  const custom = isCustomFrameWidth(override?.width) && override.width !== base ? override.width : null;
  const customAt = custom === null ? -1 : presetOptions.findIndex((option, index) => index > 0 && Number(option.value) > custom);
  const widthOptions = custom === null ? presetOptions : [
    ...presetOptions.slice(0, customAt < 0 ? presetOptions.length : customAt),
    { value: String(custom), label: `${custom} (custom)` },
    ...(customAt < 0 ? [] : presetOptions.slice(customAt)),
  ];
  const width = override?.width === undefined || override.width === base ? "auto" : String(override.width);

  return (
    <div className="studio-inspector__panel">
      <header className="studio-inspector__head-block">
        <div className="studio-inspector__title-row">
          <span className="studio-inspector__kind-icon" aria-hidden="true"><Icon name="icon-layout-alt-01-line" size={16} /></span>
          <Heading level={2} textStyle="Body/Small/Bold" truncate title={label}>{label}</Heading>
          {!label.startsWith(kind) ? <Badge size="sm" theme="neutral" background="subtle" leadingIcon={false}>{kind}</Badge> : null}
        </div>
        {example?.description ? <p className={`studio-inspector__description ${typographyStyles["Body/Small/Regular"]}`}>{example.description}</p> : null}
      </header>

      {/* A frame of a page you made: Figma's X / Y / W / H, written in the page (builder/FrameGeometry.tsx, F4). */}
      {isBuilderFrame(frameId) ? <FrameGeometry frameId={frameId} /> : null}
      {frameId.startsWith("screen:") ? <ScreenSection frameId={frameId} /> : null}
      {/* Figma's Layout grid on a frame of a page you made (canvas/LayoutGuidePanel.tsx, F10). */}
      {isBuilderFrame(frameId) && frameId.startsWith("screen:") ? <LayoutGuidePanel frameId={frameId} /> : null}
      <InspectorSection title="Frame">
        {/* A view setting for example frames; a frame of a page you made has its own width (Layout › W). */}
        {isBuilderFrame(frameId) ? null : <InspectorRow label="Width">
          <RowSelectField
            aria-label="Frame width"
            size="sm"
            value={width}
            onValueChange={(value) => setFrameOverride(key, frameId, { width: value === "auto" ? "auto" : (Number(value) as StudioFrameWidth) })}
            options={widthOptions}
          />
        </InspectorRow>}
        {/* The label above and the Segmented across the fields, as a Screen's Canvas (user, 2026-10-15): beside a label
            its three options were cut ("P… L… D…"). */}
        {/* A view setting for example frames; a Screen of a page you made keeps its modes in the page (Screen › Apply
            variable mode, Studio Variables v2). */}
        {isBuilderFrame(frameId) && frameId.startsWith("screen:") ? null : <InspectorFields
          name="theme"
          labels={["Theme"]}
          code="Frame theme"
          fields={[(
            <Segmented
              key="theme"
              aria-label="Frame theme"
              size="sm"
              fullWidth
              value={override?.theme ?? "page"}
              onValueChange={(value) => setFrameOverride(key, frameId, { theme: value === "page" ? undefined : (value as "light" | "dark") })}
              options={[{ id: "page", label: "Page" }, { id: "light", label: "Light" }, { id: "dark", label: "Dark" }]}
            />
          )]}
        />}
        <div className="studio-inspector__actions">
          <Button
            level={presentable ? "primary" : "tertiary"}
            size="sm"
            startIcon={presentable ? "icon-play-line" : "icon-zoom-in-line"}
            aria-keyshortcuts={presentKeys}
            disabled={!frame}
            onClick={() => presentFrame(frameId)}
          >
            {presentable ? "Present" : "Zoom to frame"}
          </Button>
          {example ? <Button level="tertiary" size="sm" startIcon="icon-copy-line" onClick={() => copyText(example.code, "the example code")}>Copy code</Button> : null}
          {/* GĐ3b: a builder page that starts as this example (the canvas menu has it too). */}
          {example && frame ? <Button level="tertiary" size="sm" startIcon="icon-file-plus-line" onClick={() => { void newPageFromFrame({ element: frame.element, label }); }}>New page from this frame</Button> : null}
        </div>
      </InspectorSection>

      {frameId === "playground" ? (
        <div hidden={!controlsFilled}>
          <InspectorSection title="Playground properties">
            <SlotHost node={controlsSlot} className="studio-inspector__slot" />
          </InspectorSection>
        </div>
      ) : null}

      {/* Figma UI3 ends a frame's panel with Export too: the frame's body as PNG, JPG or SVG. */}
      {frame ? <ExportSection src={`frame:${key}:${frameId}`} layer={label} host={frame.element} /> : null}
    </div>
  );
}
