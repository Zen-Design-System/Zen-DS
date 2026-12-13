import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { Button, IconButton } from "../../../components/Button";
import { ColorSelector } from "../../../components/ColorSelector";
import { Icon } from "../../../components/Icon";
import { ColorField, InputField, SelectField } from "../../../components/Input";
import { Menu } from "../../../components/Menu";
import { ZenProvider, type ZenBrand } from "../../../components/Provider";
import { Segmented } from "../../../components/Segmented";
import { SliderField } from "../../../components/SliderField";
import { TabPanel, Tabs } from "../../../components/Tabs";
import { Heading, Text } from "../../../components/Text";
import { VisuallyHidden } from "../../../components/VisuallyHidden";
import { announceEditStatus } from "../api";
import { SectionNote } from "../inspector/Section";
import { ScrubNumberField } from "../inspector/controls/ScrubNumberField";
import { ChromeScope } from "../shell/ChromeScope";
import { previewValueLabel } from "../shell/modes";
import { useStudio } from "../store";
import {
  DEFAULT_LOCALE, FONT_FAMILIES, MODE_VALUES, PRIMARY_RAMPS, PROJECT_LOCALES, RAMPS, SECTOR_NAMES, STATUS_ROLES, SUPPORT_FAMILIES, SUPPORT_LABELS, TYPE_ROLES, TYPE_SCALE_LIMITS,
  TYPE_SCALE_STEPS, TYPE_STEP_LIMITS, MAX_BRANDS, typeStepName, brandTheme, chartFollowsPrimary, defaultProjectTheme, projectBrands, projectFontStack, projectPalettes, projectTypeScale, statusAnchor, suggestedChart,
  type ProjectLocale, type ProjectModes, type ProjectTheme, type RampName, type StatusRole, type StatusSource, type SupportFamily, type TypeRole, type TypeScale, type TypeStep, type UploadedFont,
} from "../../../../tools/studio/project-theme.mjs";
import { uploadOf } from "../builder/assets/uploads";
import { openProjectHome } from "./activeProject";
import { addBrand, colorsOf } from "./projectBrands";
import { DRAFT_BRAND, createProject, setDraftStyles, updateProject, useProject, useProjects } from "./projectStore";
import { connectRemote, pushProject, readRemote, remoteHost, type ProjectRemote, type RemoteAnswer } from "./projectRemote";
import { FONT_ACCEPT, WEIGHT_NAMES, fontGaps, listedSample, loadFontSamples, removeFont, renameFont, setFaceWeight, uploadFonts, weightOptions } from "./projectFonts";
import { GALLERY, ThemePreview, type GalleryId } from "./ThemePreview";
// The floating bars are the editor's tools pill (canvas.css .studio-canvas-tools), loaded with it.
import "../canvas/canvas.css";
import "./project.css";

/*
 * New project / Project settings (user, 2026-10-17): the project's name, language and theme on one page, shaped as
 * one panel since the UX review of 2026-11-10 (option A, then v3 after the references: shadcn /create, Radix's Theme
 * panel, tweakcn): the settings on the left, four tabs on top of them (General: name and language; Color: Primary,
 * Neutral, status colours, chart sectors; Type: fonts, roles, type scale; Style: corner radius, component theme, size,
 * emphasis), and Zen components on the right — most of the window — in the draft's own mode, Light, Dark
 * or both. Opening a tab shows its preview tab. The draft is a mode of its own
 * ([data-brand="studio-draft"]) until Create / Save; Cancel leaves the project as it was. ⌘Z / ⇧⌘Z step through the
 * page's changes. A full-window layer like Present: the Studio under it is inert.
 */

/** `brand`: the brand whose colours the Color tab edits (a key of `project.brands`; null or unset: the theme's).
 *  `group`: the tab it opens on (the Color tab's Brand switch reopens the page on Color). */
type Setup = null | { kind: "create" } | { kind: "edit"; id: string; brand?: string | null; group?: GroupId };
let setup: Setup = null;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

/** Opens the theme page: a new project, or an existing one's settings. */
export function openProjectSetup(next: Exclude<Setup, null>) { setup = next; listeners.forEach((listener) => listener()); }
export function closeProjectSetup() { setup = null; listeners.forEach((listener) => listener()); }
export const useProjectSetup = (): Setup => useSyncExternalStore(subscribe, () => setup, () => setup);

const say = (kind: "saved" | "error", message: string) => announceEditStatus({ kind, message, at: Date.now() });
const RAMP_LABEL: Record<RampName, string> = Object.fromEntries(Object.keys(RAMPS).map((name) => [name, name])) as Record<RampName, string>;
const STATUS_LABEL: Record<StatusRole, string> = { positive: "Positive", negative: "Negative", warning: "Warning", info: "Info" };
/** A type scale step's name as its text style reads ("heading-1" → "Heading 1", "display-extra-1" → "Display Extra 1"). */
const stepLabel = (token: string) => typeStepName(token).replace(/-/g, " ");
const RADIUS_LABEL: Record<ProjectModes["radius"], string> = { rounded: "Rounded", smooth: "Smooth", standard: "Standard", luxury: "Luxury" };

/** The settings' tabs, and the preview tab each opens on (a change inside one never switches it: user, 2026-11-07). */
type GroupId = "general" | "color" | "typography" | "components";
const GROUPS: Array<{ id: GroupId; label: string; preview?: GalleryId }> = [
  { id: "general", label: "General" },
  { id: "color", label: "Color", preview: "cards" },
  { id: "typography", label: "Typography", preview: "typography" },
  { id: "components", label: "Style", preview: "components" },
];

export function ProjectSetup() {
  const current = useProjectSetup();
  if (!current) return null;
  return <SetupLayer key={current.kind === "edit" ? `${current.id}:${current.brand ?? ""}` : "new"} setup={current} />;
}

type History = { past: ProjectTheme[]; present: ProjectTheme; future: ProjectTheme[] };

function SetupLayer({ setup: current }: { setup: Exclude<Setup, null> }) {
  const project = useProject(current.kind === "edit" ? current.id : null);
  const chromeTheme = useStudio((state) => state.chromeTheme);
  const layerRef = useRef<HTMLDivElement>(null);
  const projects = useProjects();
  // A new project is "Untitled project" (then 2, 3…), as Figma names a new file: Create works at once, and the name is
  // selected so typing replaces it (user, 2026-10-18: "Không bấm tạo project được" with an empty name field).
  const [name, setName] = useState(() => project?.name ?? untitledName(new Set(projects.map((item) => item.name))));
  const [nameError, setNameError] = useState<string | null>(null);
  // The pages' language (project.json `locale`): saved with the theme, outside its undo history.
  const [locale, setLocale] = useState<ProjectLocale>(project?.locale ?? DEFAULT_LOCALE);
  // A brand besides the theme's (opened from its Variables column): the Color tab edits its colours, the other tabs the
  // project's settings, which every brand shares.
  const brandKey = current.kind === "edit" && current.brand && project?.brands?.some((each) => each.key === current.brand) ? current.brand : null;
  const brands = project ? projectBrands(project) : [];
  const editedBrand = brands.find((each) => each.key === brandKey) ?? brands[0] ?? null;
  // The brand the project's pages show (General › Brand, user 2026-12-08), saved with the rest.
  const [shown, setShown] = useState<string | null>(project?.brand ?? null);
  const [history, setHistory] = useState<History>(() => ({ past: [], present: project ? brandTheme(project, brandKey) : defaultProjectTheme(), future: [] }));
  const [view, setView] = useState<"light" | "dark" | "both">(chromeTheme);
  const [busy, setBusy] = useState(false);
  const [gallery, setGallery] = useState<GalleryId>("cards");
  const [group, setGroup] = useState<GroupId>(current.kind === "edit" && current.group ? current.group : "general");
  const panelId = useId();
  const openGroup = (id: GroupId) => {
    setGroup(id);
    const tab = GROUPS.find((item) => item.id === id)?.preview;
    if (tab) setGallery(tab);
  };
  const [swatches, setSwatches] = useState<DraftSwatches | null>(null);
  const theme = history.present;
  // `live`: a drag's next value replaces the present one, so the whole drag is one undo step (the letter-spacing nudge).
  const change = useCallback((next: ProjectTheme, live = false) => setHistory((h) => (live ? { ...h, present: next } : { past: [...h.past, h.present].slice(-100), present: next, future: [] })), []);
  const undo = useCallback(() => setHistory((h) => (h.past.length ? { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] } : h)), []);
  const redo = useCallback(() => setHistory((h) => (h.future.length ? { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) } : h)), []);

  // The draft's mode, kept in step with every change; gone with the page.
  useLayoutEffect(() => setDraftStyles(theme), [theme]);
  useEffect(() => () => setDraftStyles(null), []);
  // The page takes focus as it opens (a new project's name field takes it from there), and gives it back when it closes.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    if (current.kind === "edit") layerRef.current?.focus();
    return () => before?.focus?.();
  }, [current.kind]);

  const editing = current.kind === "edit";
  if (editing && !project) return null;
  // Changes not saved yet: the Color tab's Brand switch reopens the page for another brand, so it waits for Save.
  const unsaved = history.past.length > 0 || (project ? name !== project.name || locale !== (project.locale ?? DEFAULT_LOCALE) || shown !== (project.brand ?? null) : false);
  // A project's brands are found here, not only in Variables (user 2026-12-13: "vẫn không có chỗ đổi mode brand": with
  // one brand every switch was hidden and the only Add was the + of Variables › Base Colors (Project)). Added at once
  // (a copy of the theme's colours, as Add mode in Variables); the draft of this page stays.
  const newBrand = async () => {
    if (!project) return;
    try { const made = await addBrand(project); say("saved", `Added “${made.name}”: its colors are in the Color tab`); }
    catch (error) { say("error", error instanceof Error ? error.message : String(error)); }
  };
  const switchBrand = (key: string) => { if (project) openProjectSetup({ kind: "edit", id: project.id, brand: key || null, group: "color" }); };

  const save = async () => {
    const value = name.trim();
    if (!value) { setGroup("general"); setNameError("Give the project a name"); return; }
    setBusy(true);
    try {
      if (current.kind === "create") {
        const made = await createProject(value, theme, locale);
        say("saved", `Created “${made.name}”`);
        closeProjectSetup();
        openProjectHome(made.id);
      } else if (brandKey && project) {
        // The brand keeps the Color tab's colours; the project keeps the rest (fonts, radius, sizes are every brand's).
        const shared = { ...theme, ...colorsOf(project.theme) };
        await updateProject(current.id, { name: value, theme: shared, locale, brand: shown ?? undefined, brands: (project.brands ?? []).map((each) => (each.key === brandKey ? { ...each, colors: colorsOf(theme) } : each)) });
        say("saved", `Saved “${value}”`);
        closeProjectSetup();
      } else {
        await updateProject(current.id, { name: value, theme, locale, brand: shown ?? undefined });
        say("saved", `Saved “${value}”`);
        closeProjectSetup();
      }
    } catch (error) {
      say("error", error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // The Studio's own shortcuts never act under this page.
    event.stopPropagation();
    if (event.key === "Escape" && !event.defaultPrevented) { event.preventDefault(); closeProjectSetup(); return; }
    const mod = event.metaKey || event.ctrlKey;
    if (!mod || event.altKey || event.key.toLowerCase() !== "z") return;
    if (event.target instanceof Element && event.target.closest("input, textarea, [contenteditable]:not([contenteditable='false'])")) return;
    event.preventDefault();
    if (event.shiftKey) redo(); else undo();
  };

  const themes = view === "both" ? (["light", "dark"] as const) : ([view] as const);
  return (
    // Laid out as the editor (user 2026-12-02: "chia kiểu y hệt trong editor", "cho hẳn bên phải thành canvas"): the
    // settings in a Border pane, the preview a canvas beside it, its actions and gallery switch floating on it.
    // The page keeps the project's name for assistive tech ("<name> · Settings"); its head shows Back and "Settings" alone.
    <div ref={layerRef} className="studio-project-setup" role="dialog" aria-modal="true" aria-label={editing ? `${project?.name} · Settings` : "New project"} tabIndex={-1} onKeyDown={onKeyDown}>
      <ChromeScope as="aside" className="studio-project-setup__settings" aria-label="Project settings">
        {/* Back and the page's name centred in Body/Extra/Bold, as TopNavigation's bar title (user 2026-12-02: "bỏ tên
            project chỗ điều hướng. chỉ còn button back và chữ settings canh giữa bold lên"). The Studio chrome's Light
            emphasis draws Bold at 500, so the name takes Zen's Medium emphasis (Bold = 600), a mode, not a set weight. */}
        <header className="studio-project-setup__head">
          <IconButton icon="icon-arrow-left-line" aria-label="Close" appearance="flat" level="secondary" size="sm" onClick={closeProjectSetup} />
          <Heading level={2} textStyle="Body/Extra/Bold" data-emphasis="medium" className="studio-project-setup__title">{editing ? "Settings" : "New project"}</Heading>
        </header>
        {/* The items hug their labels, as Figma's Tab-Bar: shared equally, "Typography" was squeezed to its text (user
            2026-11-27: "Kích thướt tab kì quá"). */}
        <div className="studio-project-setup__tabs">
          <Tabs aria-label="Settings" variant="subtle" size="sm" idPrefix={panelId} value={group} onValueChange={(id) => openGroup(id as GroupId)} items={GROUPS.map(({ id, label }) => ({ id, label }))} />
        </div>
        <TabPanel idPrefix={panelId} id={group} className="studio-project-setup__panel">
        {group === "general" ? (
          <>
            <Section title="Project">
              <Fields name="name" fields={[
                <InputField key="name" size="sm" layout="inline" label="Name" placeholder="Untitled project" value={name} autoFocus={!editing} onFocus={(event) => { if (!editing) event.currentTarget.select(); }}
                  error={nameError ?? undefined} onChange={(event) => { setName(event.target.value); if (nameError) setNameError(null); }}
                  onKeyDown={(event) => { if (event.key === "Enter" && !event.nativeEvent.isComposing) { event.preventDefault(); void save(); } }} />,
              ]} />
            </Section>
            {editing ? (
              <Section title="Brand" note={<SectionNote text="The brand its pages show" more="Each brand has its own colors (Color tab); a Screen can show another: Apply variable mode › Base Colors (Project). Also in Variables › Base Colors (Project)." />}
                actions={<IconButton icon="icon-plus-line" aria-label="Add brand" tooltip="Add brand" appearance="flat" level="secondary" size="xs" disabled={busy || (project?.brands?.length ?? 0) >= MAX_BRANDS} onClick={() => void newBrand()} />}>
                <Fields name="brand" fields={[
                  <SelectField key="brand" size="sm" layout="inline" label="Pages show" value={shown ?? ""} onValueChange={(value) => setShown(value || null)}
                    options={brands.map((each) => ({ value: each.key ?? "", label: each.name }))} />,
                ]} />
              </Section>
            ) : null}
            <Section title="Language" note={<SectionNote text="Dates and built-in words on its pages" more="On the canvas, in Play, on a phone, in Figma and in the export. Drafts stay in English." />}>
              <Fields name="locale" fields={[
                <SelectField key="locale" size="sm" layout="inline" label="Language" value={locale} onValueChange={(value) => setLocale(value as ProjectLocale)}
                  options={(Object.keys(PROJECT_LOCALES) as ProjectLocale[]).map((code) => ({ value: code, label: PROJECT_LOCALES[code] }))} />,
              ]} />
            </Section>
            {editing ? <RepoSettings id={current.id} name={project?.name ?? current.id} /> : null}
          </>
        ) : null}
        {/* A change never switches the preview's tab (user, 2026-11-07: "Đổi chọn không nên nhảy trang preview"). */}
        {group === "color" ? <ColorSettings theme={theme} swatches={swatches} onChange={change}
          brand={brands.length > 1 ? { value: editedBrand?.key ?? "", options: brands.map((each) => ({ value: each.key ?? "", label: each.name })), locked: unsaved, onChange: switchBrand } : undefined} /> : null}
        {group === "typography" ? <TypographySettings theme={theme} onChange={change} /> : null}
        {group === "components" ? <ComponentSettings theme={theme} swatches={swatches} onChange={change} /> : null}
        </TabPanel>
      </ChromeScope>
      <main className="studio-project-setup__preview" aria-label="Preview">
        {/* Floating on the canvas, first in the tab order after the settings (user 2026-12-02: "phần button và segment
            góc bên phải thành floating"). */}
        <ChromeScope className="studio-project-setup__float" data-place="top-end" role="toolbar" aria-label="Settings actions">
          <IconButton icon="icon-reverse-left-line" aria-label="Undo" appearance="flat" level="secondary" size="sm" disabled={!history.past.length} onClick={undo} />
          <IconButton icon="icon-reverse-right-line" aria-label="Redo" appearance="flat" level="secondary" size="sm" disabled={!history.future.length} onClick={redo} />
          <IconButton icon="icon-refresh-ccw-01-line" aria-label="Reset to Zen" tooltip="Reset to Zen" appearance="flat" level="secondary" size="sm" onClick={() => change(defaultProjectTheme())} />
          <span className="studio-canvas-tools__divider" aria-hidden="true" />
          <Segmented aria-label="Mode" level="primary" value={view} onValueChange={(value) => setView(value as typeof view)} options={[{ id: "light", label: "Light" }, { id: "dark", label: "Dark" }, { id: "both", label: "Both" }]} />
          <span className="studio-canvas-tools__divider" aria-hidden="true" />
          <Button level="tertiary" size="sm" onClick={closeProjectSetup}>Cancel</Button>
          {/* Words while the project is written: about 2 s with no sign before (walk 2026-10-29 W-01). */}
          <Button level="primary" size="sm" disabled={busy} aria-busy={busy || undefined} onClick={() => void save()}>{busy ? (editing ? "Saving…" : "Creating…") : editing ? "Save" : "Create project"}</Button>
        </ChromeScope>
        {/* The galleries as a floating Segmented at the canvas's foot, where the editor's tools float ("các tab chuyển
            bên canvas thành floating segmented"); the actions keep the top. */}
        <ChromeScope className="studio-project-setup__float" data-place="bottom">
          <Segmented aria-label="Preview" level="primary" value={gallery} onValueChange={(id) => setGallery(id as GalleryId)} options={GALLERY.map((item) => ({ id: item.id, label: item.label }))} />
        </ChromeScope>
        <div className="studio-project-setup__canvas">
          <ThemePreview brand={DRAFT_BRAND} modes={theme.modes} type={theme.type} themes={themes} gallery={gallery} />
          <DraftProbes theme={theme} onRead={setSwatches} />
        </div>
      </main>
    </div>
  );
}

/**
 * General › Repo (projectRemote.ts): the project's git remote and Push. They act at once, outside Save and Cancel, as
 * git does. A Viewer sees the address and where it stands; a server without git shows nothing.
 */
function RepoSettings({ id, name }: { id: string; name: string }) {
  const admin = useStudio((state) => state.role === "admin");
  const [remote, setRemote] = useState<ProjectRemote | null>(null);
  const [address, setAddress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"connect" | "push" | "disconnect" | null>(null);
  useEffect(() => {
    let live = true;
    void readRemote(id).then((next) => { if (live) setRemote(next); });
    return () => { live = false; };
  }, [id]);
  if (!remote?.git) return null;

  const run = async (kind: NonNullable<typeof busy>, task: () => Promise<RemoteAnswer>, done: (next: ProjectRemote) => string) => {
    setBusy(kind);
    setError(null);
    const answer = await task();
    setBusy(null);
    if ("error" in answer) { setError(answer.error); return; }
    setRemote(answer.remote);
    say("saved", done(answer.remote));
  };
  const connect = () => {
    if (!address.trim()) { setError("Paste the repo's address"); return; }
    void run("connect", () => connectRemote(id, address), (next) => `Connected “${name}” to ${remoteHost(next.url ?? "")}`);
  };
  const host = remote.url ? remoteHost(remote.url) : "";
  const toPush = remote.ahead > 0 || remote.pending || !remote.pushed;
  const state = !remote.pushed ? "Not pushed yet" : remote.ahead ? `${remote.ahead} commit${remote.ahead === 1 ? "" : "s"} to push` : remote.pending ? "Changes to push" : `Up to date with ${host}`;
  return (
    <Section title="Repo" note={<SectionNote text={remote.url ? state : "Git on this computer"} more={`Studio commits each save in ${remote.dir}. Connect a repo you made on GitHub, GitLab or your own server, and Push sends the commits there. Git signs in with this computer's credentials: Studio keeps no password or token. Connect and Push act at once.`} />}>
      {remote.url ? (
        <>
          <Fields name="remote" fields={[<InputField key="url" size="sm" layout="inline" label="Remote" value={remote.url} readOnly />]} />
          {admin ? (
            <div className="studio-project-setup__actions">
              <Button level="tertiary" size="sm" disabled={busy !== null || !toPush} aria-busy={busy === "push" || undefined}
                onClick={() => void run("push", () => pushProject(id), () => `Pushed “${name}” to ${host}`)}>{busy === "push" ? "Pushing…" : "Push"}</Button>
              <Button level="tertiary" size="sm" disabled={busy !== null} onClick={() => void run("disconnect", () => connectRemote(id, ""), () => `Disconnected “${name}” from ${host}`)}>Disconnect</Button>
            </div>
          ) : null}
          {error ? <Text as="p" role="alert" textStyle="Body/Small/Regular" tone="negative" className="studio-project-setup__note">{error}</Text> : null}
        </>
      ) : admin ? (
        <Fields name="remote" columns="minmax(0, 1fr) auto" fields={[
          <InputField key="url" size="sm" layout="inline" label="Remote" placeholder="https://github.com/you/project.git" value={address} error={error ?? undefined} spellCheck={false} autoCapitalize="off"
            onChange={(event) => { setAddress(event.target.value); if (error) setError(null); }}
            onKeyDown={(event) => { if (event.key === "Enter" && !event.nativeEvent.isComposing) { event.preventDefault(); connect(); } }} />,
          <Button key="connect" level="tertiary" size="sm" disabled={busy !== null} aria-busy={busy === "connect" || undefined} onClick={connect}>{busy === "connect" ? "Connecting…" : "Connect"}</Button>,
        ]} />
      ) : <Text as="p" textStyle="Body/Small/Regular" tone="light" className="studio-project-setup__note">No repo connected</Text>}
    </Section>
  );
}

/** "Untitled project", or "Untitled project 2", 3… while one of that name exists. */
function untitledName(taken: ReadonlySet<string>): string {
  let name = "Untitled project";
  for (let n = 2; taken.has(name); n += 1) name = `Untitled project ${n}`;
  return name;
}

/**
 * A group's section (the page's own rhythm, project.css; not the Inspector's, whose rows keep an icon column): its title
 * and action, one short note, its controls.
 */
function Section({ title, note, actions, children }: { title: string; note?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <section className="studio-project-setup__section" aria-labelledby={id}>
      <div className="studio-project-setup__section-head">
        <Heading id={id} level={3} textStyle="Body/Small/Bold">{title}</Heading>
        {actions}
      </div>
      {note ? <Text as="div" textStyle="Body/Small/Regular" tone="light" className="studio-project-setup__note">{note}</Text> : null}
      {children}
    </section>
  );
}

/** Controls side by side in equal columns (or `columns`, a grid template), every row ending on the same right edge.
 *  `name`: the row's data-prop. */
function Fields({ name, fields, columns }: { name?: string; fields: ReactNode[]; columns?: string }) {
  return <div className="studio-project-setup__fields" data-prop={name} style={columns ? { gridTemplateColumns: columns } : undefined}>{fields}</div>;
}

/** The nudge's groups, as the plugin's Target roles. */
type StepGroup = "all" | "display" | "heading" | "body" | "button";
const STEP_GROUPS: { id: StepGroup; label: string }[] = [{ id: "all", label: "All" }, { id: "display", label: "Display" }, { id: "heading", label: "Heading" }, { id: "body", label: "Body" }, { id: "button", label: "Button" }];
const stepGroup = (token: string): StepGroup => (token.startsWith("display") ? "display" : token.startsWith("heading") || token === "subheading" ? "heading" : token.startsWith("button") ? "button" : "body");

/** Text styles' columns: the style's name, size, line height, letter spacing (room for "-19.99"), Back to the scale. */
const STEP_COLUMNS = "minmax(0, 1fr) 44px 44px 56px 24px";

/** A colour's dot, leading its field and its options. */
const dot = (color: string | undefined) => <span className="studio-project-setup__dot" style={{ background: color }} aria-hidden="true" />;
/** A field's colour (or theme) at its left edge, before its inline label (user 2026-12-02: "watch màu trong input nên để
 *  bên trái", option "Sát mép trái ô"): the library draws `leading` after an inline label (Figma Input/Inline-Field). The
 *  hex fields go unlabelled, not inline, so ColorField's own swatch leads the hex ("■ #3A9C4C"). */
const lead = (visual: ReactNode, text: string) => <span className="studio-project-setup__lead">{visual}{text}</span>;

/* ── Color ─────────────────────────────────────────────────────────────────────────────────────────────────────── */

/** The Color tab's Brand switch, in a project with several: whose colours it edits; `locked` while changes wait for Save. */
type BrandPick = { value: string; options: { value: string; label: string }[]; locked: boolean; onChange: (key: string) => void };

function ColorSettings({ theme, swatches, onChange, brand }: { theme: ProjectTheme; swatches: DraftSwatches | null; onChange: (next: ProjectTheme) => void; /** The brand these colours are (a project with several). */ brand?: BrandPick }) {
  const palettes = useMemo(() => projectPalettes(theme), [theme]);
  const set = <K extends keyof ProjectTheme>(key: K, value: ProjectTheme[K]) => onChange({ ...theme, [key]: value });
  const primaryHex = palettes.primary.anchor;
  const onBrand = palettes.onBrand.light;
  // Every colour picker's Saved row (Figma's): the project's own colours first, then Zen's ramps (user, 2026-11-29: "các
  // phần popover chọn các màu trong phần project setting đang thiếu watch màu").
  const savedColors = [...new Set([primaryHex, palettes.neutral.anchor, ...(Object.keys(STATUS_ROLES) as StatusRole[]).map((role) => statusAnchor(theme.status[role])),
    ...PRIMARY_RAMPS.map((ramp) => RAMPS[ramp]), RAMPS.Gray].map((hex) => hex.toUpperCase()))];
  // A sector option's dot: its family in the slot's tone (solid step 9, soft step 5); Primary and Neutral from the draft.
  const familyDot = (family: SupportFamily, tone: "solid" | "soft") => {
    const step = tone === "soft" ? 4 : 8;
    if (family === "brand") return dot(palettes.primary.lightSolid[step]);
    if (family === "neutral") return dot(palettes.neutral.lightSolid[step]);
    return dot(`var(--zen-color-background-support-${family}-${tone})`);
  };
  // Sectors 3–7 follow a new Primary while nobody picked one of them (suggestedChart, project-theme.mjs).
  const follows = chartFollowsPrimary(theme);
  const setPrimary = (primary: ProjectTheme["primary"]) =>
    onChange({ ...theme, primary, ...(follows ? { chart: suggestedChart(primary.ramp ? RAMPS[primary.ramp] : primary.hex!) } : {}) });
  const neutralKind = theme.neutral.tint ? "tint" : theme.neutral.hex ? "custom" : "gray";
  // A status colour (user, 2026-11-26: "cho phép thêm màu mới vào chứ k chỉ chọn màu có sẵn, hoặc cho chỉnh từ chính màu
  // hiện tại"): a shipped ramp, or any colour in the field beside it, which opens on the current one.
  const statusRow = (role: StatusRole) => {
    const source = theme.status[role];
    const anchor = statusAnchor(source);
    const own = typeof source !== "string";
    const setStatus = (next: StatusSource) => set("status", { ...theme.status, [role]: next });
    return (
      <Fields key={role} name={`status-${role}`} columns="minmax(0, 1fr) 112px" fields={[
        <SelectField key="ramp" size="sm" layout="inline" label={lead(dot(anchor), STATUS_LABEL[role])} value={own ? "custom" : source} popoverSearch
          onValueChange={(value) => { if (value !== "custom") setStatus(value as RampName); }}
          options={[
            ...(own ? [{ value: "custom", label: "Custom", leading: dot(anchor) }] : []),
            ...PRIMARY_RAMPS.map((ramp) => ({ value: ramp, label: RAMP_LABEL[ramp], leading: dot(RAMPS[ramp]), ...(ramp === STATUS_ROLES[role] ? { meta: "Zen" } : {}) })),
          ]} />,
        <ColorField key="color" size="sm" aria-label={`${STATUS_LABEL[role]} color`} value={anchor} colorPicker savedColors={savedColors}
          onValueChange={(value) => {
            if (!/^#[0-9a-f]{6}$/i.test(value) || value.toUpperCase() === anchor.toUpperCase()) return;
            const next = rampOrHex(value);
            setStatus(next.ramp ?? { hex: next.hex! });
          }} />,
      ]} />
    );
  };
  // White text on a status colour of the project's own (its solids' Content/On-Colors) that APCA finds hard to read.
  const hardToRead = (Object.keys(STATUS_ROLES) as StatusRole[]).filter((role) => typeof theme.status[role] !== "string" && palettes.status[role].lc < 60);

  return (
    <>
      {/* Which brand's colours these are, in a project with several: switching reopens the page for that brand. */}
      {brand ? (
        <Fields name="edited-brand" fields={[
          <SelectField key="brand" size="sm" layout="inline" label="Brand" value={brand.value} options={brand.options} disabled={brand.locked}
            helpText={brand.locked ? "Save to switch to another brand" : undefined} onValueChange={brand.onChange} />,
        ]} />
      ) : null}
      <Section title="Primary" note={`${onBrand.default === "#ffffff" ? "White" : "Dark"} text on Primary · Lc ${onBrand.lc}${onBrand.lc < 60 ? " — hard to read" : ""}`}>
        <ColorSelector aria-label="Primary ramp" name="studio-primary" value={theme.primary.ramp ? RAMPS[theme.primary.ramp] : ""}
          colors={PRIMARY_RAMPS.map((ramp) => ({ value: RAMPS[ramp], label: ramp }))}
          onValueChange={(value) => { const ramp = PRIMARY_RAMPS.find((name) => RAMPS[name] === value); if (ramp) setPrimary({ ramp }); }} />
        <Fields fields={[
          <ColorField key="primary" size="sm" aria-label="Primary color" value={primaryHex} colorPicker savedColors={savedColors}
            onValueChange={(value) => { if (/^#[0-9a-f]{6}$/i.test(value) && value.toUpperCase() !== primaryHex.toUpperCase()) setPrimary(rampOrHex(value)); }} />,
        ]} />
        <RampStrip palette={palettes.primary.lightSolid} label="Primary, Light" />
      </Section>

      <Section title="Neutral">
        <Segmented aria-label="Neutral" size="sm" fullWidth value={neutralKind}
          onValueChange={(value) => set("neutral", value === "tint" ? { tint: "primary" } : value === "custom" ? { hex: palettes.neutral.anchor } : { ramp: "Gray" })}
          options={[{ id: "gray", label: "Gray" }, { id: "tint", label: "Tinted" }, { id: "custom", label: "Custom" }]} />
        {neutralKind === "custom" ? (
          <Fields fields={[
            <ColorField key="neutral" size="sm" aria-label="Neutral color" value={palettes.neutral.anchor} colorPicker savedColors={savedColors}
              onValueChange={(value) => { if (/^#[0-9a-f]{6}$/i.test(value)) set("neutral", { hex: value.toUpperCase() }); }} />,
          ]} />
        ) : null}
        <RampStrip palette={palettes.neutral.lightSolid} label="Neutral, Light" />
      </Section>

      <Section title="Status colors" note={hardToRead.length ? `White text hard to read on ${hardToRead.map((role) => `${STATUS_LABEL[role]} · Lc ${palettes.status[role].lc}`).join(", ")}` : undefined}>
        {(Object.keys(STATUS_ROLES) as StatusRole[]).map(statusRow)}
      </Section>

      <Section title="Chart colors" note={follows ? <SectionNote text="Suggested from Primary" more="Sectors 1 and 2 follow Primary and Neutral, 3–7 follow Primary until you pick one." /> : "Sectors 1 and 2 follow Primary and Neutral"}
        actions={follows ? undefined : <IconButton icon="icon-magic-wand-02-line" aria-label="Suggest from Primary" tooltip="Suggest from Primary" appearance="flat" level="secondary" size="xs" onClick={() => set("chart", suggestedChart(primaryHex))} />}>
        <ol className="studio-project-setup__sectors" aria-label="Chart sectors">
          {SECTOR_NAMES.map((sector, index) => (
            <li key={sector} className="studio-project-setup__sector" title={`Sector ${index + 1}`} style={{ background: swatches?.sectors[index] }} />
          ))}
        </ol>
        {theme.chart.map((slot, index) => (
          <Fields key={index} columns="minmax(0, 1fr) 112px" fields={[
            <SelectField key="family" size="sm" layout="inline" label={lead(dot(swatches?.sectors[index + 2]), `Sector ${index + 3}`)} value={slot.family} popoverSearch
              onValueChange={(value) => set("chart", theme.chart.map((item, at) => (at === index ? { ...item, family: value as SupportFamily } : item)))}
              options={SUPPORT_FAMILIES.map((family) => ({ value: family, label: SUPPORT_LABELS[family], leading: familyDot(family, slot.tone) }))} />,
            <Segmented key="tone" aria-label={`Sector ${index + 3} tone`} size="sm" fullWidth value={slot.tone}
              onValueChange={(value) => set("chart", theme.chart.map((item, at) => (at === index ? { ...item, tone: value === "soft" ? "soft" : "solid" } : item)))}
              options={[{ id: "solid", label: "Solid" }, { id: "soft", label: "Soft" }]} />,
          ]} />
        ))}
      </Section>
    </>
  );
}

/* ── Components ────────────────────────────────────────────────────────────────────────────────────────────────── */

function ComponentSettings({ theme, swatches, onChange }: { theme: ProjectTheme; swatches: DraftSwatches | null; onChange: (next: ProjectTheme) => void }) {
  const setMode = <K extends keyof ProjectModes>(key: K, value: ProjectModes[K]) => onChange({ ...theme, modes: { ...theme.modes, [key]: value } });
  // A component theme's primary button and selected chip, in the draft's colours (DraftProbes).
  const themeArt = (mode: ProjectModes["componentTheme"]) => (
    <span className="studio-project-setup__theme-art" aria-hidden="true">
      <span className="studio-project-setup__theme-fill" style={{ background: swatches?.themes[mode]?.primary }} />
      <span className="studio-project-setup__theme-fill" style={{ background: swatches?.themes[mode]?.selected }} />
    </span>
  );
  return (
    <>
      <Section title="Corner radius">
        <TileGroup label="Corner radius" value={theme.modes.radius} onChange={(value) => setMode("radius", value)}
          options={MODE_VALUES.radius.map((radius) => ({ id: radius, label: RADIUS_LABEL[radius], art: <span className="studio-project-setup__radius-art" data-radius={radius} aria-hidden="true"><span /></span> }))} />
      </Section>
      <Section title="Components">
        <Fields name="component-theme" fields={[
          <SelectField key="theme" size="sm" layout="inline" label={lead(themeArt(theme.modes.componentTheme), "Theme")} aria-label="Component theme" value={theme.modes.componentTheme}
            onValueChange={(value) => setMode("componentTheme", value as ProjectModes["componentTheme"])}
            options={MODE_VALUES.componentTheme.map((mode) => ({ value: mode, label: previewValueLabel("componentTheme", mode), leading: themeArt(mode) }))} />,
        ]} />
        <Fields name="density" fields={[
          <SelectField key="density" size="sm" layout="inline" label="Size" aria-label="Component size" value={theme.modes.density} onValueChange={(value) => setMode("density", value as ProjectModes["density"])}
            options={MODE_VALUES.density.map((id) => ({ value: id, label: previewValueLabel("density", id) }))} />,
        ]} />
        <Fields name="emphasis" fields={[
          <SelectField key="emphasis" size="sm" layout="inline" label="Emphasis" value={theme.modes.emphasis} onValueChange={(value) => setMode("emphasis", value as ProjectModes["emphasis"])}
            options={(["light", "medium", "strong"] as const).map((id) => ({ value: id, label: previewValueLabel("emphasis", id) }))} />,
        ]} />
      </Section>
    </>
  );
}

/* ── Typography ────────────────────────────────────────────────────────────────────────────────────────────────── */

/* Typography (user, 2026-11-06: "thiếu phần typography", then "vẫn không cho đổi typo như trong plugin"; 2026-11-10 its
   own fonts and option A): Fonts (Inter and the fonts the project uploaded, each opening its files), Roles (a font per
   role, the Zen Figma plugin's Typeface; each list shows its fonts in their own face and ends in Upload font…), Type scale
   (a shipped mode, or Custom: the Body/Base size and the ratio between steps, the plugin's formula). */
const TYPE_ROLE_LABEL: Record<TypeRole, string> = { sans: "Body", heading: "Heading", display: "Display", button: "Button" };
/** The Body/Base size of each shipped mode (tokens.css), where a Custom scale starts. */
const MODE_BASE: Record<ProjectModes["typography"], number> = { dashboard: 14, popular: 16, mobile: 16 };
/** A role list's last option: it opens the file picker, and the font uploaded takes that role. */
const UPLOAD = "zen-upload-font";
/** The listed fonts that are serif (the rest are sans): a role list says which. */
const SERIF = new Set(["Lora", "Playfair Display", "Fraunces", "Noto Serif", "Source Serif 4"]);

function TypographySettings({ theme, onChange }: { theme: ProjectTheme; onChange: (next: ProjectTheme, live?: boolean) => void }) {
  const { fonts, scale, uploads } = theme.type;
  const setType = (type: Partial<ProjectTheme["type"]>) => onChange({ ...theme, type: { ...theme.type, ...type } });
  const mode = theme.modes.typography;
  const tile = scale ? "custom" : mode;
  // A shipped mode as a scale: Custom starts from its values (Typography Configuration), not from the formula.
  const fromMode = (of: ProjectTheme): TypeScale => of.type.scale ?? { base: MODE_BASE[of.modes.typography], ratio: 1.14, from: of.modes.typography };
  const pickScale = (id: string) => {
    if (id === "custom") { if (!scale) setType({ scale: fromMode(theme) }); return; }
    onChange({ ...theme, modes: { ...theme.modes, typography: id as ProjectModes["typography"] }, type: { ...theme.type, scale: null } });
  };
  // A drag on a slider field is one undo step: its first value is a change, the next ones replace it until let go.
  const dragging = useRef<string | null>(null);
  const dragTo = (key: string, next: ProjectTheme) => {
    const live = dragging.current === key;
    dragging.current = key;
    onChange(next, live);
  };
  // Base or ratio set by hand (dragged or typed, user 2026-11-27: "phần scale có thể cho kéo hoặc điền bằng inline
  // slider"): the formula makes the steps from then on (`from` goes).
  const setScale = (key: "base" | "ratio", value: number) => {
    if (!scale) return;
    const { min, max } = TYPE_SCALE_LIMITS[key];
    const { from: _from, ...rest } = scale;
    dragTo(key, { ...theme, type: { ...theme.type, scale: { ...rest, [key]: Math.min(max, Math.max(min, value)) } } });
  };
  // Every step shows, on a shipped mode too (user, 2026-11-27: "luôn hiện như plugin figma"); a value set on one makes
  // the scale Custom from that mode. Each step of a custom scale is set by hand over what the scale makes (user,
  // 2026-11-26: "cho chỉnh typescale tuỳ ý", letter spacing too): a value back at the made one is no longer the step's own.
  const current = fromMode(theme);
  const made = useMemo(() => projectTypeScale({ base: current.base, ratio: current.ratio, from: current.from }), [current.base, current.ratio, current.from]);
  const shown = projectTypeScale(current);
  const withSteps = (of: TypeScale, steps: NonNullable<TypeScale["steps"]>): TypeScale =>
    ({ base: of.base, ratio: of.ratio, ...(of.from ? { from: of.from } : {}), ...(Object.keys(steps).length ? { steps } : {}) });
  /** `of` with `values` on its steps: a value at the made one is dropped from the step's own. */
  const ownSteps = (of: TypeScale, values: Record<string, Partial<TypeStep>>) => {
    const ofMade = projectTypeScale({ base: of.base, ratio: of.ratio, from: of.from });
    const steps = { ...of.steps };
    for (const [token, set] of Object.entries(values)) {
      const own: Partial<TypeStep> = { ...steps[token] };
      for (const [key, value] of Object.entries(set) as [keyof TypeStep, number][]) {
        if (value === ofMade[token][key]) delete own[key];
        else own[key] = value;
      }
      if (Object.keys(own).length) steps[token] = own;
      else delete steps[token];
    }
    return withSteps(of, steps);
  };
  const within = (key: keyof TypeStep, value: number) => {
    const { min, max } = TYPE_STEP_LIMITS[key];
    const kept = Math.min(max, Math.max(min, value));
    return key === "letterSpacing" ? Math.round(kept * 100) / 100 || 0 : Math.round(kept);
  };
  const setStep = (token: string, key: keyof TypeStep, value: number) => {
    const next = within(key, value);
    if (!scale && next === made[token][key]) return;
    setType({ scale: ownSteps(current, { [token]: { [key]: next } }) });
  };
  // The plugin's nudge (Typeface › Target + slider): a drag moves the letter spacing of every style in the group by a
  // share of its size (−2 … +2 %), from where the drag started, live; it springs back to 0 when let go (one undo step).
  const [group, setGroup] = useState<StepGroup>("all");
  const [nudge, setNudge] = useState(0);
  const nudgeStart = useRef<ProjectTheme | null>(null);
  const nudgeTo = (percent: number) => {
    const start = nudgeStart.current ?? theme;
    const live = nudgeStart.current !== null;
    nudgeStart.current = start;
    setNudge(percent);
    const from = fromMode(start);
    const before = projectTypeScale(from);
    const values = Object.fromEntries(TYPE_SCALE_STEPS.filter((token) => group === "all" || stepGroup(token) === group)
      .map((token) => [token, { letterSpacing: within("letterSpacing", before[token].letterSpacing + (before[token].size * percent) / 100) }]));
    onChange({ ...start, type: { ...start.type, scale: ownSteps(from, values) } }, live);
  };
  /** A drag, an arrow key or a typed value ends when let go: pointer up, key up, focus back on the field after typing. */
  const letGo = () => {
    dragging.current = null;
    if (nudgeStart.current === null) return;
    nudgeStart.current = null;
    setNudge(0);
  };
  const letGoOn = { onPointerUp: letGo, onPointerCancel: letGo, onKeyUp: letGo, onFocus: letGo, onBlur: letGo };
  const resetStep = (token: string) => {
    if (!scale?.steps) return;
    const { [token]: _gone, ...steps } = scale.steps;
    setType({ scale: withSteps(scale, steps) });
  };
  useEffect(() => loadFontSamples(FONT_FAMILIES.filter((family) => family !== "Inter")), []);
  const sample = (stack: string) => <span className="studio-project-setup__font-sample" style={{ fontFamily: stack }} aria-hidden="true">Ag</span>;
  // "Ag" in a font, and what kind it is (tweakcn's "sans-serif • Variable"): an uploaded one by its own name.
  const uploaded = (family: string) => uploads.find((font) => font.family === family);
  const stackOf = (family: string) => (uploaded(family) ? projectFontStack("draft", theme, family) : listedSample(family));
  const kindOf = (family: string) => {
    const own = uploaded(family);
    if (own) return own.faces.some((face) => Array.isArray(face.weight)) ? "Uploaded · Variable" : "Uploaded";
    return family === "Inter" ? "Zen · Variable" : SERIF.has(family) ? "Serif" : "Sans";
  };
  const options = [
    ...[...uploads.map((font) => font.family), ...FONT_FAMILIES].map((family) => ({ value: family, label: family, meta: kindOf(family), leading: sample(stackOf(family)) })),
    { value: UPLOAD, label: "Upload font…", leading: "icon-upload-01-line" as const },
  ];
  // The file picker, for Upload (the Fonts header, a role list's last option) and a font's Add files.
  const input = useRef<HTMLInputElement>(null);
  const target = useRef<{ role?: TypeRole; into?: string }>({});
  const [reading, setReading] = useState(false);
  const pick = (next: { role?: TypeRole; into?: string } = {}) => { target.current = next; input.current?.click(); };
  const upload = (files: File[]) => {
    if (!files.length) return;
    const { role, into } = target.current;
    setReading(true);
    void uploadFonts(files, theme, { into }).then(({ theme: next, added, families, refused }) => {
      if (added) onChange(role && families[0] ? { ...next, type: { ...next.type, fonts: { ...next.type.fonts, [role]: families[0] } } } : next);
      if (refused.length) say("error", `Not uploaded: ${refused.join("; ")}`);
      else say("saved", role ? `Uploaded ${families[0]}: ${TYPE_ROLE_LABEL[role]} uses it` : `Uploaded ${added} font file${added === 1 ? "" : "s"}`);
    }).finally(() => setReading(false));
  };
  return (
    <>
      <Section title="Fonts" note={<SectionNote text="WOFF2, WOFF, TTF or OTF, up to 5 MB" more="Use fonts your licence lets you put in apps and on the web. Files of one family (AcmeSans-Regular, AcmeSans-Bold) become one font." />}
        actions={<IconButton icon="icon-plus-line" aria-label="Upload font" tooltip="Upload font" appearance="flat" level="secondary" size="xs" disabled={reading} onClick={() => pick()} />}>
        <ul className="studio-project-setup__fonts" aria-label="Fonts">
          <li className="studio-project-setup__font">
            {/* Inter keeps room for an uploaded font's disclosure and ⋯ only beside one, so the samples line up; alone, it
                takes the list's padding on both sides (user 2026-11-30: "Padding 2 bên lỗi"). */}
            <div className="studio-project-setup__font-head" data-plain={uploads.length ? undefined : ""}>
              <div className="studio-project-setup__font-row">
                {uploads.length ? <span className="studio-project-setup__font-toggle" aria-hidden="true" /> : null}
                {sample('"Inter", sans-serif')}
                <Text as="span" textStyle="Body/Small/Medium" className="studio-project-setup__font-name">Inter</Text>
                <Text as="span" textStyle="Body/Small/Regular" tone="light" className="studio-project-setup__font-meta">Zen · Variable</Text>
              </div>
              {uploads.length ? <span className="studio-project-setup__font-menu" aria-hidden="true" /> : null}
            </div>
          </li>
          {uploads.map((font) => <FontRow key={font.family} font={font} theme={theme} onChange={onChange} onAddFiles={() => pick({ into: font.family })} />)}
        </ul>
        <input ref={input} type="file" accept={FONT_ACCEPT} multiple hidden data-e2e="upload-fonts" onChange={(event) => {
          // Copied first: clearing the input (so the same file can be picked again) empties its live FileList.
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          upload(files);
        }} />
      </Section>
      <Section title="Roles">
        {TYPE_ROLES.map((role) => (
          <Fields key={role} name={`font-${role}`} fields={[
            <SelectField key={role} size="sm" layout="inline" label={TYPE_ROLE_LABEL[role]} aria-label={`${TYPE_ROLE_LABEL[role]} font`} value={fonts[role]} popoverSearch options={options}
              onValueChange={(value) => { if (value === UPLOAD) pick({ role }); else setType({ fonts: { ...fonts, [role]: value } }); }} />,
          ]} />
        ))}
      </Section>
      <Section title="Type scale">
        <Fields name="type-scale" fields={[
          <SelectField key="scale" size="sm" layout="inline" label="Scale" aria-label="Type scale" value={tile} onValueChange={pickScale}
            options={[...MODE_VALUES.typography.map((mode) => ({ value: mode, label: previewValueLabel("typography", mode), meta: `${MODE_BASE[mode]} px` })), { value: "custom", label: "Custom" }]} />,
        ]} />
        {scale ? (
          <div {...letGoOn}>
            <Fields fields={[
              <SliderField key="base" size="sm" label="Base" aria-label="Base size in px" min={TYPE_SCALE_LIMITS.base.min} max={TYPE_SCALE_LIMITS.base.max} step={1}
                value={scale.base} onValueChange={(value) => setScale("base", value)} formatValue={(value) => `${value} px`} />,
              <SliderField key="ratio" size="sm" label="Ratio" aria-label="Scale ratio" min={TYPE_SCALE_LIMITS.ratio.min} max={TYPE_SCALE_LIMITS.ratio.max} step={0.01}
                value={scale.ratio} onValueChange={(value) => setScale("ratio", value)} formatValue={(value) => value.toFixed(2)} />,
            ]} />
          </div>
        ) : null}
      </Section>
      <Section title="Text styles" note={<SectionNote text="Size, line height, letter spacing in px" more="The scale makes every style; a value set here stays when it changes, and on Dashboard, Popular or Mobile makes the scale Custom. Back to the scale undoes it. The slider moves a group's letter spacing by a share of each size." />}>
        <div {...letGoOn}>
          <Fields name="step-nudge" fields={[
            <SelectField key="group" size="sm" layout="inline" label="Styles" aria-label="Letter spacing group" value={group} onValueChange={(value) => setGroup(value as StepGroup)}
              options={STEP_GROUPS.map(({ id, label }) => ({ value: id, label }))} />,
            <SliderField key="nudge" size="sm" label={<Icon name="icon-letter-spacing-01-line" size="sm" decorative />} aria-label="Letter spacing nudge" min={-2} max={2} step={0.1}
              value={nudge} onValueChange={nudgeTo} formatValue={(value) => `${value > 0 ? "+" : ""}${value.toFixed(1)}%`} />,
          ]} />
        </div>
        {/* A table: the numbers alone in their cells, under icons that name the columns (an icon in each cell left 10px
            for 78 in a 52px field). */}
        <Fields name="step-heads" columns={STEP_COLUMNS} fields={[
          <span key="name" aria-hidden="true" />,
          ...([["size", "icon-type-01-line", "Size"], ["line", "icon-line-height-line", "Line height"], ["letter", "icon-letter-spacing-01-line", "Letter spacing"]] as const).map(([key, icon, title]) => (
            <span key={key} className="studio-project-setup__step-head" title={title}><Icon name={icon} size="sm" decorative /></span>
          )),
          <span key="reset" aria-hidden="true" />,
        ]} />
        {TYPE_SCALE_STEPS.map((token) => {
          const label = stepLabel(token);
          const own = Boolean(scale?.steps?.[token]);
          return (
            <Fields key={token} name={`step-${token}`} columns={STEP_COLUMNS} fields={[
              <Text key="name" as="span" textStyle="Body/Small/Regular" tone={own ? "strongest" : "base"} className="studio-project-setup__step" title={label}>{label}</Text>,
              <ScrubNumberField key="size" name={`${label} size`} value={shown[token].size}
                min={TYPE_STEP_LIMITS.size.min} max={TYPE_STEP_LIMITS.size.max} onCommit={(value) => setStep(token, "size", value)} />,
              <ScrubNumberField key="line" name={`${label} line height`} value={shown[token].lineHeight}
                min={TYPE_STEP_LIMITS.lineHeight.min} max={TYPE_STEP_LIMITS.lineHeight.max} onCommit={(value) => setStep(token, "lineHeight", value)} />,
              <ScrubNumberField key="letter" name={`${label} letter spacing`} value={shown[token].letterSpacing} round={2}
                min={TYPE_STEP_LIMITS.letterSpacing.min} max={TYPE_STEP_LIMITS.letterSpacing.max} onCommit={(value) => setStep(token, "letterSpacing", value)} />,
              own
                ? <IconButton key="reset" icon="icon-reverse-left-line" aria-label={`${label} back to the scale`} tooltip="Back to the scale" appearance="flat" level="secondary" size="xs" onClick={() => resetStep(token)} />
                : <span key="reset" aria-hidden="true" />,
            ]} />
          );
        })}
      </Section>
    </>
  );
}

/** A face's style in words: its weight's name, Italic after it ("Bold Italic"; a regular italic is "Italic"). */
const styleName = (face: UploadedFont["faces"][number]) => {
  if (Array.isArray(face.weight)) return face.style === "italic" ? "Variable Italic" : "Variable";
  const weight = face.weight === 400 && face.style === "italic" ? "" : WEIGHT_NAMES[face.weight];
  return [weight, face.style === "italic" ? "Italic" : ""].filter(Boolean).join(" ");
};
/** A static face's weight field: the number shows, the name follows it in the list. */
const weightNumbers = weightOptions.map((option) => ({ value: option.value, label: option.value, meta: WEIGHT_NAMES[Number(option.value)] }));

/**
 * An uploaded font in the Fonts list, as Figma lists a family's styles: a row with a disclosure (its styles under it),
 * "Ag" in its face, its name, what it is (in the warning tone when it lacks a Zen weight or the Vietnamese letters), and
 * ⋯ for Rename, Add files and Remove font (the roles that took it go back to Inter). Under it, a slim row per file: its
 * style in its own face ("Bold" in bold) and its weight, the file's name in the tooltip; then what the font lacks.
 * Rename turns the name into a field (Enter or leaving it renames; the roles follow; Escape keeps the name).
 */
function FontRow({ font, theme, onChange, onAddFiles }: { font: UploadedFont; theme: ProjectTheme; onChange: (next: ProjectTheme) => void; onAddFiles: () => void }) {
  const [open, setOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(font.family);
  const [error, setError] = useState<string | null>(null);
  const detailsId = useId();
  useEffect(() => { setName(font.family); setError(null); }, [font.family]);
  const rename = () => {
    const next = renameFont(theme, font.family, name);
    if (!next) { setError("Taken, or has a quote"); return; }
    setError(null);
    setRenaming(false);
    if (next !== theme) onChange(next);
  };
  const family = projectFontStack("draft", theme, font.family);
  const gaps = fontGaps(font);
  const lacks = [
    gaps.weights.length ? `No ${gaps.weights.map((weight) => WEIGHT_NAMES[weight]).join(", ")}: text takes the nearest weight` : null,
    gaps.vietnamese ? null : "No Vietnamese letters: they show in Inter",
  ].filter(Boolean).join(". ");
  const variable = font.faces.some((face) => Array.isArray(face.weight));
  const weights = new Set(font.faces.map((face) => JSON.stringify(face.weight))).size;
  const fileOf = (file: string) => uploadOf(file)?.name ?? file;
  return (
    <li className="studio-project-setup__font">
      <div className="studio-project-setup__font-head">
        {renaming ? (
          <div className="studio-project-setup__font-rename">
            <InputField size="sm" layout="inline" label="Name" aria-label="Font name" autoFocus value={name} error={error ?? undefined} onChange={(event) => setName(event.target.value)} onBlur={rename}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.nativeEvent.isComposing) { event.preventDefault(); rename(); }
                // Escape keeps the name (and leaves the page open).
                if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setName(font.family); setError(null); setRenaming(false); }
              }} />
          </div>
        ) : (
          <button type="button" className="studio-project-setup__font-row" aria-expanded={open} aria-controls={detailsId} onClick={() => setOpen(!open)}>
            <span className="studio-project-setup__font-toggle"><Icon name={open ? "icon-chevron-down-line" : "icon-chevron-right-line"} size="xs" decorative /></span>
            <span className="studio-project-setup__font-sample" style={{ fontFamily: family }} aria-hidden="true">Ag</span>
            <Text as="span" textStyle="Body/Small/Medium" className="studio-project-setup__font-name">{font.family}</Text>
            <Text as="span" textStyle="Body/Small/Regular" tone={lacks ? "warning-base" : "light"} className="studio-project-setup__font-meta" title={lacks || undefined}>
              {lacks ? <Icon name="icon-alert-triangle-line" size="xs" decorative /> : null}
              {variable ? "Variable" : `${weights} weight${weights === 1 ? "" : "s"}`}
              {lacks ? <VisuallyHidden>{`, ${lacks}`}</VisuallyHidden> : null}
            </Text>
          </button>
        )}
        <span className="studio-project-setup__font-menu">
          <Menu align="end" trigger={<IconButton icon="icon-dots-horizontal-line" aria-label={`${font.family} actions`} appearance="flat" level="secondary" size="xs" />}
            items={[
              { id: "rename", label: "Rename", icon: "icon-edit-02-line", onSelect: () => setRenaming(true) },
              { id: "add", label: "Add files", icon: "icon-upload-01-line", onSelect: onAddFiles },
              { type: "separator" },
              { id: "remove", label: "Remove font", icon: "icon-trash-line", danger: true, onSelect: () => onChange(removeFont(theme, font.family)) },
            ]} />
        </span>
      </div>
      {open ? (
        <div id={detailsId} className="studio-project-setup__font-faces" role="group" aria-label={`${font.family} files`}>
          {font.faces.map((face) => (
            <div key={face.file} className="studio-project-setup__font-face" title={fileOf(face.file)}>
              <Text as="span" textStyle="Body/Small/Regular" className="studio-project-setup__font-style"
                style={{ fontFamily: family, fontWeight: Array.isArray(face.weight) ? 400 : face.weight, fontStyle: face.style }}>{styleName(face)}</Text>
              {Array.isArray(face.weight)
                ? <Text as="span" textStyle="Body/Small/Regular" tone="light" className="studio-project-setup__font-range">{`${face.weight[0]}–${face.weight[1]}`}</Text>
                : <SelectField size="sm" aria-label={`Weight of ${fileOf(face.file)}`} value={String(face.weight)} options={weightNumbers}
                  onValueChange={(value) => onChange(setFaceWeight(theme, font.family, face.file, Number(value)))} />}
            </div>
          ))}
          {lacks ? (
            <Text as="p" textStyle="Caption/Regular" tone="warning-base" className="studio-project-setup__font-gap">
              <Icon name="icon-alert-triangle-line" size="xs" decorative />{lacks}
            </Text>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

/** A colour typed or picked: the shipped ramp it is step 9 of, else a custom colour. */
function rampOrHex(value: string): ProjectTheme["primary"] {
  const hex = value.toUpperCase();
  const ramp = PRIMARY_RAMPS.find((name) => RAMPS[name] === hex);
  return ramp ? { ramp } : { hex };
}

/** A ramp's twelve solid steps in a row. */
function RampStrip({ palette, label }: { palette: string[]; label: string }) {
  return (
    <ol className="studio-project-setup__strip" aria-label={label}>
      {palette.map((hex, index) => <li key={index} style={{ background: hex }} title={`${index + 1} · ${hex.toUpperCase()}`} />)}
    </ol>
  );
}

/** Picture tiles as one radio group (arrow keys move and pick, one Tab stop), as the Figma community theme pages show
 *  radius and theme choices. */
function TileGroup<T extends string>({ label, value, options, onChange, columns = 4 }: { label: string; value: T; options: Array<{ id: T; label: string; art: ReactNode }>; onChange: (value: T) => void; columns?: number }) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const move = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    const to = event.key === "Home" ? 0 : event.key === "End" ? options.length - 1 : step ? (index + step + options.length) % options.length : -1;
    if (to < 0) return;
    event.preventDefault();
    onChange(options[to].id);
    refs.current[to]?.focus();
  };
  return (
    <div className="studio-project-setup__tiles" role="radiogroup" aria-label={label} style={{ "--studio-tiles": columns } as CSSProperties}>
      {options.map((option, index) => (
        <button key={option.id} ref={(node) => { refs.current[index] = node; }} type="button" role="radio" aria-checked={option.id === value} tabIndex={option.id === value ? 0 : -1}
          className="studio-project-setup__tile" onClick={() => onChange(option.id)} onKeyDown={(event) => move(event, index)}>
          {option.art}
          <Text as="span" textStyle="Caption/Medium" tone={option.id === value ? "strongest" : "base"}>{option.label}</Text>
        </button>
      ))}
    </div>
  );
}

/* ── colours the settings show ─────────────────────────────────────────────────────────────────────────────────── */

type DraftSwatches = { themes: Partial<Record<ProjectModes["componentTheme"], { primary: string; selected: string }>>; sectors: string[] };

/**
 * What a component theme's primary button and selected chip, and each chart sector, are in the draft: read from probes
 * on the preview side. The settings column is Studio chrome (Neutral-S7), and tokens.css re-resolves the component
 * theme for every [data-theme] under a [data-component-theme] ancestor, so a swatch drawn there would show S7's
 * colours. Read after the draft's styles are in place (an effect runs after the page's layout effect that writes them).
 */
function DraftProbes({ theme, onRead }: { theme: ProjectTheme; onRead: (swatches: DraftSwatches) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    const read = (node: Element | null, name: string) => (node ? getComputedStyle(node).getPropertyValue(name).trim() : "");
    const themes: DraftSwatches["themes"] = {};
    for (const mode of MODE_VALUES.componentTheme) {
      const probe = host.querySelector(`[data-probe="${mode}"] > span`);
      themes[mode] = { primary: read(probe, "--zen-button-primary-background-default"), selected: read(probe, "--zen-chip-secondary-background-seclected-default") };
    }
    const chart = host.querySelector("[data-probe=\"chart\"] > span");
    onRead({ themes, sectors: SECTOR_NAMES.map((sector) => read(chart, `--zen-chart-sector-${sector}`)) });
  }, [theme, onRead]);
  return (
    <div ref={ref} className="studio-project-setup__probes" aria-hidden="true">
      {MODE_VALUES.componentTheme.map((mode) => (
        <ZenProvider key={mode} data-probe={mode} brand={DRAFT_BRAND as ZenBrand} theme="light" componentTheme={mode} paint={false} portal={false} syncDocument={false}><span /></ZenProvider>
      ))}
      <ZenProvider data-probe="chart" brand={DRAFT_BRAND as ZenBrand} theme="light" componentTheme={theme.modes.componentTheme} paint={false} portal={false} syncDocument={false}><span /></ZenProvider>
    </div>
  );
}
