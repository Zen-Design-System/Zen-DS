import { presentKeys } from "../../shell/modKey";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Button, IconButton } from "../../../../components/Button";
import { Icon } from "../../../../components/Icon";
import { Menu } from "../../../../components/Menu";
import { Segmented } from "../../../../components/Segmented";
import { Text } from "../../../../components/Text";
import { Toggle } from "../../../../components/Toggle";
import { typographyStyles } from "../../../../tokens/typography.generated";
import { announceEditStatus, parseSrc } from "../../api";
import { zoomToFrame } from "../../board/presentFrame";
import { InspectorFields, InspectorRow, InspectorSection } from "../../inspector/Section";
import { fillPalette } from "../../inspector/palettes";
import { SwatchControl } from "../../inspector/PropField";
import { RowColorField, RowInputField, RowSelectField } from "../../inspector/rowFields";
import { canEdit, studioStore, useStudio } from "../../store";
import type { PageNode, PageTree, PageValue } from "../render/renderPage";
import { headerPrototypeBackground } from "../store/pageModel";
import { pageFile, setPagePrototypeBackground, usePage } from "../store/pageStore";
import { usePageTree } from "../usePageTree";
import { setStartScreen } from "../frameEdit";
import { templateChoices, type TemplateChoice } from "../starters/fromTemplate";
import { addTemplateScreen } from "../starters/templateScreen";
import { addFrame as addBoardFrame } from "./addFrame";
import { playStartOf, startPlay } from "./playStart";
import { defaultTarget, triggerCodeEdit, writeAction, writeItemTargets, writeProp, writeTriggerCode, type ProtoLayer } from "./protoEdit";
import { selectedItem } from "./protoDom";
import {
  ACTIONS, actionsFor, actionTriggerLabel, ANIMATIONS, protoActionCode, choiceItemsOf, columnsOf, DEFAULT_ANIMATION, DEFAULT_DELAY, DEFAULT_DIRECTION, DEFAULT_DURATION, DEFAULT_EASING, DELAY_TRIGGER, filterOf, findNode, frameNodeOf, framesOf,
  HOVER_TRIGGER, isItemTrigger, layerNameOf, layerWordsOf, layersIn, literalOf, moves, openerOf, optionsOf, protoOf, stepOf, stepsOf, targetLayerOf, targetsByItem, triggerLabel, triggerValue,
  type ChoiceItem, type ProtoAction, type ProtoAnimation, type ProtoDirection, type ProtoDuration, type ProtoEasing, type ProtoFilter, type ProtoFrame, type ProtoOptions, type ProtoStep,
} from "./protoModel";
import { anchorsItself, placesItself, protoSubject, takesText, type ProtoSubject } from "./protoTriggers";
import { turnOffPopover, turnOnPopover } from "./popoverEdit";
import { OWN_POPOVER, POPOVER_TRIGGER, popoverIn } from "./popoverModel";
import { PopoverRows } from "./PopoverRows";
import { VariablesSection } from "./VariablesSection";
import { DEFAULT_PROTOTYPE_BACKGROUND, PROTOTYPE_BACKGROUNDS, prototypeHex, prototypeToken } from "./prototypeBackground";
import { ConditionalRows, defaultIfCode, defaultSetCode, setCode, SetVariableRows, type CreateVar } from "./VarActionRows";
import { actionCode, addVarThen, pageVarsOf } from "./protoVars";

/*
 * The Inspector's Prototype tab on a builder page (Studio builder GĐ2 M3, spec
 * docs/research/studio-builder-pages-spec-2026-10-06.md §3 2d; Figma's Prototype panel since 2026-10-15):
 * - Flow: the page's Screens and Overlays (a click selects the frame and brings it into view, ▷ plays from a Screen; the
 *   first Screen is where Play starts), Add screen, Add overlay, Present (from the selected Screen, or the selected
 *   Overlay over the Screen that opens it; else the start).
 * - Interactions of the selected layer: each trigger it takes (On click / On tap, On change, While hovering; a Screen's
 *   After delay) with an action (navigate to a Screen, open an Overlay, close, back, show a toast, open a link) and how
 *   it animates (Instant, Dissolve, Move in, Push, Slide in; direction, duration, easing); the main trigger and every set one
 *   show, the others come from + (Add interaction). An action is written as the prop's `proto.*(…)` expression, so it is
 *   code like any other prop and ⌘Z undoes it. On the canvas the layer's ⊕ draws the same connection (ProtoLinks).
 * - Overlay: where an Overlay shows what it holds (Figma's overlay position; Manual: next to the layer that opens it),
 *   whether a press outside closes it and whether the screen dims behind it; a Dialog, Side Panel or Bottom Sheet places
 *   itself, a DatePicker or Popover opens next to the layer that opens it.
 * - Option C (user, 2026-10-23): Navigate to lists each Screen's states (Figma: every frame is a target); Filter table
 *   names the Table, its column and the value (none: what the trigger hands over); Change step goes Next or Previous on
 *   the Screen's Stepper.
 * - Scroll behavior of a selected frame (Stack, Grid, Box, Shape): Figma's Position when scrolling, written as `sticky`
 *   (spec docs/research/layout-sticky-spec-2026-10-23.md). The canvas draws it in place; Play and Present stick it.
 */

/** What Add overlay puts in the new Overlay: a component that places itself, or a Card the Overlay places. */
const OVERLAY_KINDS = [
  { id: "dialog", label: "Dialog", icon: "icon-browser-line" },
  { id: "sheet", label: "Bottom sheet", icon: "icon-layout-bottom-line" },
  { id: "panel", label: "Side panel", icon: "icon-layout-right-line" },
  { id: "card", label: "Card · you place it", icon: "icon-square-line" },
] as const;

export function PrototypePanel() {
  const localPage = useStudio((state) => state.localPage);
  const selection = useStudio((state) => state.selection);
  const editable = useStudio((state) => canEdit(state));
  const page = usePage(localPage);
  const tree = usePageTree(page?.text);
  const frames = useMemo(() => framesOf(tree), [tree]);
  if (!localPage || !page) return null;
  const file = pageFile(localPage);
  const src = selection?.kind === "node" ? parseSrc(selection.src) : null;
  // A selected frame is its Screen (After delay) or its Overlay (its settings).
  const frameNode = selection?.kind === "frame" ? frameNodeOf(tree, selection.frameId) : null;
  const subject = src && src.file === file ? protoSubject(tree, src.loc) : frameNode ? protoSubject(tree, frameNode.loc) : null;
  const overlayNode = subject?.node.name === "Overlay" ? subject.node : null;
  const selectedNode = src && src.file === file ? findNode(tree, src.loc) : null;
  const scrolls = selectedNode && STICKY_LAYERS.has(selectedNode.name) ? selectedNode : null;
  // An item of a choice control (a SidebarMenuItem) shows its control's interactions, that item marked.
  const via = subject?.item ? choiceItemsOf(subject.node).find((item) => item.value === subject.item)?.label ?? subject.item : null;
  const selectedFrame = selection?.kind === "frame" ? selection.frameId : selection?.kind === "node" ? selection.frameId : null;
  // Present starts from the selected Screen, or opens the selected Overlay over the Screen that opens it (Figma's).
  const playFrom = playStartOf(selectedFrame);
  const home = frames.find((frame) => frame.frameId === selectedFrame);
  const firstScreen = frames.find((frame) => frame.kind === "screen");

  return (
    <div className="studio-prototype" data-e2e="prototype-panel">
      <InspectorSection
        title="Flow"
        actions={<Button appearance="main" level="primary" size="sm" startIcon={<Icon name="icon-play-line" decorative />} aria-keyshortcuts={presentKeys} onClick={() => startPlay(playFrom)}>Present</Button>}
      >
        <ul className="studio-inspector__items studio-prototype__frames" aria-label="Screens and overlays">
          {frames.map((frame) => (
            <FlowRow key={frame.frameId} frame={frame} start={frame === firstScreen} current={frame.frameId === selectedFrame} onSetStart={editable && frame.kind === "screen" && !frame.state && frame !== firstScreen ? () => void setStartScreen(localPage, frame.frameId, frame.title) : undefined} />
          ))}
        </ul>
        <div className="studio-prototype__add">
          <AddScreenMenu localPage={localPage} disabled={!editable || !tree?.board} phone={Boolean(firstScreen && firstScreen.device !== "desktop")} />
          <Menu
            trigger={<Button appearance="main" level="tertiary" size="sm" disabled={!editable || !tree?.board} startIcon={<Icon name="icon-plus-line" decorative />} endIcon={<Icon name="icon-chevron-down-line" decorative />}>Add overlay</Button>}
            items={OVERLAY_KINDS.map((kind) => ({ id: kind.id, label: kind.label, icon: kind.icon }))}
            onSelect={(item) => void addBoardFrame(localPage, "overlay", { holds: item.id as (typeof OVERLAY_KINDS)[number]["id"] })}
          />
        </div>
      </InspectorSection>
      {/* Figma's Prototype settings, with nothing selected: the stage colour Play draws round the page. */}
      {!subject && !selectedNode ? <PrototypeSettings id={localPage} text={page.text} disabled={!editable} /> : null}
      {/* The page's prototype variables (W-52 B2), with nothing selected: Figma's Local variables for the prototype. */}
      {!subject && !selectedNode ? <VariablesSection file={file} tree={tree} disabled={!editable} /> : null}
      {overlayNode ? (
        <OverlaySettings key={overlayNode.loc} node={overlayNode} file={file} disabled={!editable} />
      ) : subject ? (
        <Interactions key={subject.node.loc} subject={subject} tree={tree} layer={{ file, loc: subject.node.loc, name: subject.node.name }} via={via} frames={frames} home={home ?? null} disabled={!editable} />
      ) : (
        <InspectorSection title="Interactions">
          <Text tone="base" textStyle="Body/Small/Regular">Select a layer, then drag its ⊕ onto a screen.</Text>
        </InspectorSection>
      )}
      {scrolls ? <ScrollBehavior key={`scroll:${scrolls.loc}`} node={scrolls} file={file} disabled={!editable} /> : null}
    </div>
  );
}

/** Prototype settings › Background (proto/prototypeBackground.ts), as Figma's fill row: any colour in the field (typed hex or
 *  the picker), or a Color/Background variable from the list below it. Neither set is Auto, Neutral/Solid in Play's mode
 *  (the opposite of the played page); picking Neutral / Solid goes back to it. Written in the page's header. */
function PrototypeSettings({ id, text, disabled }: { id: string; text: string; disabled: boolean }) {
  const own = headerPrototypeBackground(text);
  const hex = prototypeHex(own);
  const token = prototypeToken(own);
  const set = (next: string, said: string) => void setPagePrototypeBackground(id, next).then(() => announceEditStatus({ kind: "unchanged", message: `Prototype background → ${said}`, at: Date.now() }));
  return (
    <InspectorSection title="Prototype settings">
      <InspectorFields
        name="prototype-background"
        labels={["Background"]}
        fields={[<RowColorField key="color" size="sm" aria-label="Background color" value={hex ?? ""} placeholder={token ? fillPalette.label(token) : "Auto"} colorPicker disabled={disabled}
          onValueChange={(value) => { const next = prototypeHex(value); if (next && next !== hex) set(next, next); }} />]}
      />
      <InspectorFields
        name="prototype-background-variable"
        labels={["Variable"]}
        fields={[<SwatchControl key="variable" label="Background variable" value={token} fallback={hex ? undefined : DEFAULT_PROTOTYPE_BACKGROUND} disabled={disabled} options={[...PROTOTYPE_BACKGROUNDS]} palette={fillPalette} onSet={(next) => set(next, fillPalette.label(next))} />]}
      />
    </InspectorSection>
  );
}

/** Add Screen: an empty Screen, or one of the templates for the page's device (walk 2026-10-29 W-49), its overlays with
 *  it. The templates load when the menu first opens (their own chunk). */
function AddScreenMenu({ localPage, disabled, phone }: { localPage: string; disabled: boolean; phone: boolean }) {
  const [templates, setTemplates] = useState<TemplateChoice[] | null>(null);
  const load = (open: boolean) => {
    if (open && !templates) void templateChoices().then(setTemplates, () => setTemplates([]));
  };
  const fits = (templates ?? []).filter((template) => template.mobile === phone);
  return (
    <Menu
      trigger={<Button appearance="main" level="tertiary" size="sm" disabled={disabled} startIcon={<Icon name="icon-plus-line" decorative />} endIcon={<Icon name="icon-chevron-down-line" decorative />}>Add Screen</Button>}
      onOpenChange={load}
      items={[
        // Not "Empty": the Screen comes with its app frame and a starter line (walk 2026-10-29 W-56).
        { id: "empty", label: "New Screen", icon: "icon-plus-line" },
        { type: "separator", id: "templates-separator" },
        ...(templates === null ? [{ id: "loading", label: "Templates…", disabled: true }] : fits.map((template) => ({ id: `template:${template.id}`, label: template.title, icon: phone ? "icon-mobile-line" as const : "icon-monitor-01-line" as const }))),
      ]}
      onSelect={(item) => void (item.id === "empty" ? addBoardFrame(localPage, "screen") : item.id.startsWith("template:") ? addTemplateScreen(localPage, item.id.slice("template:".length)) : null)}
    />
  );
}

/** A frame of the flow: the row selects it and brings it into view; ▷ plays from a Screen; the flag makes a Screen the
 *  start (Figma's Set as starting point: it goes first in the Board, walk 2026-10-29 W-32). */
function FlowRow({ frame, start, current, onSetStart }: { frame: ProtoFrame; start: boolean; current: boolean; onSetStart?: () => void }) {
  const show = () => {
    studioStore.setState({ selection: { kind: "frame", frameId: frame.frameId } });
    const element = document.querySelector<HTMLElement>(`[data-studio-frame="${CSS.escape(frame.frameId)}"]`);
    if (element) zoomToFrame(element);
  };
  const meta = start ? "Start" : frame.state ?? (frame.kind === "overlay" ? "Overlay" : null);
  return (
    <li className="studio-inspector__item-wrap studio-prototype__frame" data-frame={frame.frameId}>
      <button type="button" className="studio-inspector__item" aria-current={current || undefined} onClick={show}>
        <span className="studio-inspector__item-icon" aria-hidden="true"><Icon name={frame.kind === "overlay" ? "icon-layers-three-01-line" : frame.device === "desktop" ? "icon-monitor-01-line" : "icon-mobile-line"} size="sm" decorative /></span>
        <span className={`studio-inspector__item-name ${typographyStyles["Body/Small/Medium"]}`}>{frame.title}</span>
        {meta ? <span className={`studio-inspector__item-meta ${typographyStyles["Body/Small/Regular"]}`}>{meta}</span> : null}
      </button>
      {frame.kind === "screen" ? (
        <IconButton className="studio-prototype__play" appearance="flat" level="primary" size="xs" icon="icon-play-line" aria-label={`Play from ${frame.title}`} tooltip="Play from here" onClick={() => startPlay(frame.id)} />
      ) : null}
      {onSetStart ? (
        <IconButton className="studio-prototype__start" appearance="flat" level="primary" size="xs" icon="icon-flag-03-line" aria-label={`Set ${frame.title} as start`} tooltip="Set as start" onClick={onSetStart} />
      ) : null}
    </li>
  );
}

/** The selected layer's interactions: the main trigger and every set one, the rest under + (Add interaction). `via`: the
 *  selected layer is this item of the control (its label, for the note). */
function Interactions({ subject, tree, layer, via, frames, home, disabled }: { subject: ProtoSubject; tree: PageTree | null; layer: ProtoLayer; via: string | null; frames: ProtoFrame[]; home: ProtoFrame | null; disabled: boolean }) {
  const { node, triggers, trigger: main } = subject;
  const [added, setAdded] = useState<string[]>([]);
  const shown = triggers.filter((trigger) => trigger === main || triggerValue(node, trigger) !== undefined || added.includes(trigger));
  const more = triggers.filter((trigger) => !shown.includes(trigger));
  const touch = Boolean(home && home.kind === "screen" && home.device !== "desktop");
  // An action object's button by its words and label ("Primary button · Confirm"), else the event's.
  const labelOf = (trigger: string) => actionTriggerLabel(node, trigger) ?? triggerLabel(trigger, touch);
  // A trigger picked from + opens its action list at once.
  const [opening, setOpening] = useState<string | null>(null);
  useEffect(() => {
    if (!opening) return;
    document.querySelector<HTMLElement>(`#studio-right [data-prop="proto:${CSS.escape(opening)}"] button`)?.click();
    setOpening(null);
  }, [opening]);

  const addMenu = more.length && !disabled ? (
    <Menu
      align="end"
      trigger={<IconButton appearance="flat" level="primary" size="xs" icon="icon-plus-line" aria-label="Add interaction" tooltip="Add interaction" />}
      items={more.map((trigger) => ({ id: trigger, label: labelOf(trigger) }))}
      onSelect={(item) => { setAdded((list) => [...list, item.id]); setOpening(item.id); }}
    />
  ) : null;

  return (
    <InspectorSection title="Interactions" actions={addMenu} note={via ? `${via} · in ${node.name}` : undefined}>
      {shown.length ? shown.map((trigger) => {
        const value = triggerValue(node, trigger);
        const items = isItemTrigger(node, trigger) ? choiceItemsOf(node) : [];
        const row = { trigger, words: layerWordsOf(node, trigger), items, tree, frames, home, disabled, onRemoved: () => setAdded((list) => list.filter((item) => item !== trigger)) };
        const steps = stepsOf(value);
        // Several actions (proto.run, W-52 B2): one row each, in order; each writes its own place among them.
        if (steps.length > 1) {
          const codes = steps.map((step) => actionCode(step as { action: string; args: unknown[] }));
          const composeAt = (index: number) => (code: string | null) => {
            const next = codes.map((entry, at) => (at === index ? code : entry)).filter((entry): entry is string => entry !== null);
            return next.length === 0 ? null : next.length === 1 ? next[0] : `proto.run(${next.join(", ")})`;
          };
          return (
            <div key={trigger} className="studio-prototype__steps" data-trigger-steps={trigger}>
              {steps.map((step, index) => (
                <div key={index} className="studio-prototype__step" data-step={index + 1}>
                  <TriggerRow {...row} label={index === 0 ? labelOf(trigger) : "Then"} value={step} layer={{ ...layer, compose: composeAt(index) }} step={index + 1} />
                </div>
              ))}
              {disabled ? null : <AddAction trigger={trigger} layer={layer} codes={codes} tree={tree} frames={frames} home={home} words={row.words} />}
            </div>
          );
        }
        const single = steps[0];
        // One action: Add action makes it the first of several (not for a choice control's per-item targets, an Open
        // popover or While hovering).
        const perItem = single?.kind === "proto" && (single.action === "navigate" || single.action === "open") && Boolean(single.args[0]) && typeof single.args[0] === "object";
        const popoverOpen = single?.kind === "proto" && single.action === "open" && typeof single.args[0] === "string" && trigger === POPOVER_TRIGGER && Boolean(popoverIn(frameNodeOf(tree, `overlay:${single.args[0]}`)));
        const chains = Boolean(single && protoOf(single)) && !perItem && !popoverOpen && trigger !== HOVER_TRIGGER && !disabled;
        return (
          <div key={trigger}>
            <TriggerRow {...row} label={labelOf(trigger)} value={value} layer={layer} />
            {chains ? <AddAction trigger={trigger} layer={layer} codes={[actionCode(single as { action: string; args: unknown[] })]} tree={tree} frames={frames} home={home} words={row.words} /> : null}
          </div>
        );
      }) : <Text tone="base" textStyle="Body/Small/Regular">{`${node.name} takes no clicks.`}</Text>}
    </InspectorSection>
  );
}

/** "None" in an item's target list (a Select option needs a value). */
const NO_TARGET = "__none";
/** On click's Open popover: Open overlay with a new Overlay holding a Popover (popoverModel.ts). */
const POPOVER_ACTION = { value: "popover", label: "Open popover" };

/** One trigger of the selected layer: its action and target, how it animates (After delay: how long first). A choice
 *  control's item trigger (a tab bar's On change) leads each item to its own Screen or Overlay: one row per item. */
function TriggerRow({ trigger, label, words, value, items, tree, layer, frames, home, disabled, onRemoved, step }: { trigger: string; label: string; words: string; value: PageValue | undefined; items: ChoiceItem[]; tree: PageTree | null; layer: ProtoLayer; frames: ProtoFrame[]; home: ProtoFrame | null; disabled: boolean; onRemoved: () => void; step?: number }) {
  const localPage = useStudio((state) => state.localPage);
  const proto = protoOf(value);
  const action: ProtoAction = proto?.action ?? "none";
  const arg = proto?.args[0];
  const argText = typeof arg === "string" ? arg : arg && typeof arg === "object" && "title" in arg ? String((arg as { title?: unknown }).title ?? "") : "";
  const options = proto ? optionsOf(action, proto.args) : {};
  const custom = value !== undefined && !proto;
  const [draft, setDraft] = useState(argText);
  useEffect(() => setDraft(argText), [argText]);
  const delayText = String(options.delay ?? DEFAULT_DELAY);
  const [delayDraft, setDelayDraft] = useState(delayText);
  useEffect(() => setDelayDraft(delayText), [delayText]);
  const picked = useSyncExternalStore(selectedItem.subscribe, selectedItem.get, selectedItem.get);
  const pickedItem = picked && picked.loc === layer.loc ? picked.item : null;
  const byItem = items.length > 0 && (action === "navigate" || action === "open");
  // Filter table on a layer that takes typed text (a Search) compares by "contains".
  const typed = takesText(layer.name);
  const targets = byItem ? targetsByItem(arg, items) ?? {} : {};
  const homeScreen = home?.kind === "screen" ? home.id : null;

  // On click › Open popover (the Popover option): an Overlay holding a Popover, which sits by the layer in Play. Not as one
  // of several actions.
  const offersPopover = trigger === POPOVER_TRIGGER && !items.length && !OWN_POPOVER[layer.name] && !layer.compose;
  // Prototype variables (W-52 B2): Set variable and Conditional, a variable made on the way when the page has none.
  const vars = pageVarsOf(tree);
  const create: CreateVar = (type, codeFor, said) => void addVarThen(layer.file, tree, type, said, (name, rebase) => triggerCodeEdit({ ...layer, loc: rebase(layer.loc) }, trigger, codeFor(name), said));
  const branchTarget = () => { const screen = defaultTarget("navigate", frames, homeScreenOf(home), words); return screen ? protoActionCode("navigate", screen) : "proto.close()"; };
  const openTarget = action === "open" && typeof arg === "string" ? frameNodeOf(tree, `overlay:${arg}`) : null;
  const popover = offersPopover ? popoverIn(openTarget) : null;
  const write = (next: ProtoAction | "popover", target?: string) => {
    const node = findNode(tree, layer.loc);
    if (next === "set" || next === "if") {
      const said = next === "set" ? "Set variable" : "Conditional";
      // A Conditional keeps what the trigger did as its Then (Figma wraps the action in the condition).
      const kept = proto && proto.action !== "set" && proto.action !== "if" && !byItem && !popover ? actionCode({ action: proto.action, args: proto.args }) : null;
      const code = next === "set" ? defaultSetCode(vars) : defaultIfCode(vars, kept ?? branchTarget());
      if (code && popover && node && localPage) void turnOffPopover(layer, node, tree, localPage, code, said);
      else if (code) void writeTriggerCode(layer, trigger, code, said);
      else create("boolean", (made) => (next === "set" ? setCode(made, `!vars.${made}`) : `proto.if(vars.${made}, ${branchTarget()})`), `${said} on a new variable`);
      return;
    }
    if (next === "popover") {
      if (!popover && node) void turnOnPopover(layer, tree, words);
      return;
    }
    if (popover && node && localPage) {
      // Leaving Open popover takes its Overlay away with it (when no other layer opens it), one undo step.
      const others = frames.filter((frame) => !(frame.kind === "overlay" && frame.id === arg));
      const code = next === "none" ? undefined : next === "filter" ? protoActionCode("filter", { match: typed ? "contains" : undefined }) : protoActionCode(next, target ?? defaultTarget(next, others, homeScreen, words) ?? "");
      void turnOffPopover(layer, node, tree, localPage, code, next === "none" ? "Remove interaction" : `${ACTIONS.find((entry) => entry.value === next)?.label ?? next}`);
      if (next === "none") onRemoved();
      return;
    }
    if (next === "none") {
      void writeAction(layer, trigger, "none");
      onRemoved();
      return;
    }
    if (next === "filter") { void writeAction(layer, trigger, "filter", { match: typed ? "contains" : undefined }); return; }
    // A new action keeps the animation (and the delay) it had.
    const kept: ProtoOptions = next === action ? options : { delay: options.delay, ...(next === "navigate" || next === "open" ? { animation: options.animation, direction: options.direction, duration: options.duration, easing: options.easing } : {}) };
    if (items.length && (next === "navigate" || next === "open") && target === undefined) {
      // Per item: the item selected on the canvas starts with a target, the others go nowhere until one is picked.
      const start = pickedItem ? { [pickedItem]: defaultTarget(next, frames, homeScreen, items.find((item) => item.value === pickedItem)?.label) } : {};
      void writeItemTargets(layer, trigger, next, start, ACTIONS.find((entry) => entry.value === next)?.label ?? next, kept);
      return;
    }
    void writeAction(layer, trigger, next, target ?? defaultTarget(next, frames, homeScreen, words), kept);
  };
  const writeItem = (item: ChoiceItem, target: string) => {
    if (action !== "navigate" && action !== "open") return;
    const next = { ...targets, [item.value]: target === NO_TARGET ? undefined : target };
    void writeItemTargets(layer, trigger, action, next, `${item.label} → ${target === NO_TARGET ? "none" : frames.find((frame) => frame.id === target)?.title ?? target}`, options);
  };
  /** The same action with other options (animation, direction, duration, easing, delay). */
  const writeOptions = (change: ProtoOptions, label: string) => {
    if (!proto || action === "none") return;
    const next = { ...options, ...change };
    if (byItem && (action === "navigate" || action === "open")) void writeItemTargets(layer, trigger, action, targets, label, next);
    else void writeAction(layer, trigger, action, typeof arg === "string" ? arg : argText, next, label);
  };

  // Every Screen and each of its states (a state's own frame, as Figma's), by the target Navigate to writes.
  const screens = frames.filter((frame) => frame.kind === "screen").map((frame) => ({ ...frame, id: frame.state ? `${frame.id}:${frame.state}` : frame.id, title: frame.state && !frame.title.includes(frame.state) ? `${frame.title} · ${frame.state}` : frame.title }));
  const overlays = frames.filter((frame) => frame.kind === "overlay");
  // A target deleted since (walk 2026-10-29 W-59: the overlay went, proto.open("overlay-1") stayed and the field showed
  // its raw id): the field shows none, and a line says what happened.
  const missing = !byItem && argText !== "" && (action === "open" || action === "navigate") && !(action === "open" ? overlays : screens).some((frame) => frame.id === argText);
  // An overlay that places itself (a Dialog…) animates itself too.
  const target = openTarget;
  const targetChild = target?.children.find((child): child is PageNode => child.kind === "element") ?? null;
  const selfPlaced = Boolean(targetChild && placesItself(targetChild.name));
  const animates = trigger !== HOVER_TRIGGER && (action === "navigate" || (action === "open" && !selfPlaced));
  const set = value !== undefined;
  const remove = set && !disabled
    ? <IconButton appearance="flat" level="primary" size="xs" icon="icon-minus-line" aria-label={step ? `Remove action ${step}` : `Remove ${label}`} tooltip={step ? "Remove action" : "Remove interaction"} onClick={() => write("none")} />
    : null;
  return (
    <div className="studio-prototype__trigger" data-trigger={trigger}>
      <InspectorRow label={label} labelTitle={trigger} name={`proto:${trigger}${step && step > 1 ? `:${step}` : ""}`} action={remove}>
        <RowSelectField aria-label={`${label} action`} size="sm" disabled={disabled} value={custom ? "" : popover ? "popover" : action} placeholder="Set in code" onValueChange={(next) => write(next as ProtoAction | "popover")} options={offersPopover ? actionsFor(trigger).flatMap((entry) => (entry.value === "open" ? [entry, POPOVER_ACTION] : [entry])) : [...actionsFor(trigger)]} />
      </InspectorRow>
      {trigger === DELAY_TRIGGER && action !== "none" ? (
        <InspectorRow label="Delay (ms)" name={`proto:${trigger}:delay`}>
          <RowInputField
            aria-label="Delay in milliseconds"
            size="sm"
            inputMode="numeric"
            disabled={disabled}
            value={delayDraft}
            onChange={(event) => setDelayDraft(event.target.value.replace(/[^\d]/g, ""))}
            onBlur={() => { if (delayDraft && delayDraft !== delayText) writeOptions({ delay: Number(delayDraft) }, `After delay ${delayDraft} ms`); }}
            onKeyDown={(event) => { if (event.key === "Enter" && delayDraft && delayDraft !== delayText) { event.preventDefault(); writeOptions({ delay: Number(delayDraft) }, `After delay ${delayDraft} ms`); } }}
          />
        </InspectorRow>
      ) : null}
      {byItem ? items.map((item) => (
        <div key={item.value} className="studio-prototype__item" data-current={item.value === pickedItem || undefined}>
          <InspectorRow label={item.label} name={`proto:${trigger}:item:${item.value}`}>
            <RowSelectField
              aria-label={`${item.label} ${action === "open" ? "overlay" : "screen"}`}
              size="sm"
              disabled={disabled}
              value={targets[item.value] ?? NO_TARGET}
              onValueChange={(next) => writeItem(item, next)}
              options={[{ value: NO_TARGET, label: "None" }, ...(action === "open" ? overlays : screens).map((frame) => ({ value: frame.id, label: frame.title }))]}
            />
          </InspectorRow>
        </div>
      )) : null}
      {action === "navigate" && !byItem ? (
        <InspectorRow label="Screen" name={`proto:${trigger}:target`}>
          <RowSelectField aria-label={`${label} screen`} size="sm" disabled={disabled} value={missing ? "" : argText} placeholder="—" onValueChange={(next) => write("navigate", next)} options={screens.map((frame) => ({ value: frame.id, label: frame.title }))} />
        </InspectorRow>
      ) : null}
      {popover ? <PopoverRows target={{ file: layer.file, loc: popover.loc, name: "Popover" }} items={popover.props.items} mock={tree?.mock ?? {}} disabled={disabled} /> : null}
      {action === "open" && !byItem && !popover ? (
        <InspectorRow label="Overlay" name={`proto:${trigger}:target`}>
          <RowSelectField aria-label={`${label} overlay`} size="sm" disabled={disabled || !overlays.length} value={missing ? "" : argText} placeholder={overlays.length ? "—" : "Add an overlay first"} onValueChange={(next) => write("open", next)} options={overlays.map((frame) => ({ value: frame.id, label: frame.title }))} />
        </InspectorRow>
      ) : null}
      {missing ? <Text as="p" tone="light" textStyle="Caption/Regular" className="studio-prototype__note">{action === "open" ? "The overlay it opened was deleted. Pick another." : "The screen it went to was deleted. Pick another."}</Text> : null}
      {action === "toast" || action === "link" ? (
        <InspectorRow label={action === "toast" ? "Title" : "URL"} name={`proto:${trigger}:target`}>
          <RowInputField
            aria-label={`${label} ${action === "toast" ? "toast title" : "link"}`}
            size="sm"
            disabled={disabled}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => { if (draft !== argText) write(action, draft); }}
            onKeyDown={(event) => { if (event.key === "Enter" && draft !== argText) { event.preventDefault(); write(action, draft); } }}
          />
        </InspectorRow>
      ) : null}
      {action === "filter" && proto ? <FilterRows trigger={trigger} filter={filterOf(proto.args)} screen={screenFor(tree, home)} hands={items.length > 0 || typed || trigger === "onPopoverSelect"} typed={typed} layer={layer} disabled={disabled} /> : null}
      {action === "step" && proto ? <StepRows trigger={trigger} step={stepOf(proto.args)} screen={screenFor(tree, home)} layer={layer} disabled={disabled} /> : null}
      {action === "set" && proto ? <SetVariableRows name={String(proto.args[0] ?? "")} value={proto.args[1]} vars={vars} write={(code, said) => void writeTriggerCode(layer, trigger, code, said)} create={create} disabled={disabled} prefix={`proto:${trigger}${step ? `:${step}` : ""}`} /> : null}
      {action === "if" && proto ? <ConditionalRows args={proto.args} vars={vars} frames={frames} write={(code, said) => void writeTriggerCode(layer, trigger, code, said)} create={create} disabled={disabled} prefix={`proto:${trigger}${step ? `:${step}` : ""}`} /> : null}
      {animates ? <AnimationRows trigger={trigger} options={options} disabled={disabled} onChange={writeOptions} /> : null}
      {target && !selfPlaced ? <OverlayFields node={target} file={layer.file} disabled={disabled} /> : null}
      {custom ? <Text as="p" tone="light" textStyle="Caption/Regular" className="studio-prototype__note">Picking an action replaces the code.</Text> : null}
    </div>
  );
}

const homeScreenOf = (home: ProtoFrame | null) => (home?.kind === "screen" ? home.id : null);

/** The actions Add action offers: the ones that take no item or popover of their own. */
const CHAINED = ACTIONS.filter((entry) => !["none", "filter", "step"].includes(entry.value));

/** + Add action (Figma's several actions on one interaction, W-52 B2/W-58): the trigger's actions become
 *  `proto.run(…)` with the new one last, written with its first target as a lone action would be. */
function AddAction({ trigger, layer, codes, tree, frames, home, words }: { trigger: string; layer: ProtoLayer; codes: string[]; tree: PageTree | null; frames: ProtoFrame[]; home: ProtoFrame | null; words: string }) {
  const vars = pageVarsOf(tree);
  const run = (next: string) => `proto.run(${[...codes, next].join(", ")})`;
  const add = (action: ProtoAction) => {
    const said = `Add action · ${ACTIONS.find((entry) => entry.value === action)?.label ?? action}`;
    const screen = defaultTarget("navigate", frames, homeScreenOf(home), words);
    const branch = screen ? protoActionCode("navigate", screen) : "proto.close()";
    if (action === "set" || action === "if") {
      const code = action === "set" ? defaultSetCode(vars) : defaultIfCode(vars, branch);
      if (code) void writeTriggerCode(layer, trigger, run(code), said);
      else void addVarThen(layer.file, tree, "boolean", said, (name, rebase) => triggerCodeEdit({ ...layer, loc: rebase(layer.loc) }, trigger, run(action === "set" ? setCode(name, `!vars.${name}`) : `proto.if(vars.${name}, ${branch})`), said));
      return;
    }
    const target = action === "navigate" || action === "open" || action === "toast" || action === "link" ? defaultTarget(action, frames, homeScreenOf(home), words) ?? "" : undefined;
    void writeTriggerCode(layer, trigger, run(protoActionCode(action as Exclude<ProtoAction, "none">, target)), said);
  };
  return (
    <div className="studio-prototype__add-action">
      <Menu
        trigger={<Button appearance="main" level="tertiary" size="sm" startIcon={<Icon name="icon-plus-line" decorative />}>Add action</Button>}
        items={CHAINED.map((entry) => ({ id: entry.value, label: entry.label }))}
        onSelect={(item) => add(item.id as ProtoAction)}
      />
    </div>
  );
}

/** The Screen whose Table or Stepper a layer's Filter table or Change step drives: its own, or (in an Overlay) the one
 *  that opens the Overlay. */
function screenFor(tree: PageTree | null, home: ProtoFrame | null): PageNode | null {
  if (!home) return null;
  if (home.kind === "screen") return frameNodeOf(tree, home.frameId);
  const opener = openerOf(tree, home.id);
  return opener ? frameNodeOf(tree, `screen:${opener}`) : null;
}

/** The layers of `component` an action can name on `screen`: the first (by no name) and every other one with a name. */
function namedTargets(screen: PageNode | null, component: string): Array<{ value: string; label: string }> {
  const layers = screen ? layersIn(screen, component) : [];
  return layers.flatMap((node, index) => {
    const name = layerNameOf(node);
    if (index === 0) return [{ value: NO_TARGET, label: name ?? component }];
    return name ? [{ value: name, label: name }] : [];
  });
}

/** Filter table: which Table (when the Screen has more than one with a name), the column it reads and the value (none:
 *  what the trigger hands over: the chosen item, what is typed). */
function FilterRows({ trigger, filter, screen, hands, typed, layer, disabled }: { trigger: string; filter: ProtoFilter; screen: PageNode | null; hands: boolean; typed: boolean; layer: ProtoLayer; disabled: boolean }) {
  const tables = namedTargets(screen, "Table");
  const table = targetLayerOf(screen, "Table", filter.table);
  const columns = table ? columnsOf(table) : [];
  const valueText = filter.value ?? "";
  const [draft, setDraft] = useState(valueText);
  useEffect(() => setDraft(valueText), [valueText]);
  const write = (change: ProtoFilter, label: string) => void writeAction(layer, trigger, "filter", { ...filter, ...change }, undefined, label);
  if (!table) return <Text as="p" tone="light" textStyle="Caption/Regular" className="studio-prototype__note">Add a Table to this screen.</Text>;
  const commit = () => { if (draft !== valueText) write({ value: draft || undefined }, draft ? `Filter by ${draft}` : "Filter by the trigger"); };
  return (
    <>
      {tables.length > 1 ? (
        <InspectorRow label="Table" name={`proto:${trigger}:table`}>
          <RowSelectField aria-label="Table" size="sm" disabled={disabled} value={filter.table ?? NO_TARGET} onValueChange={(next) => write({ table: next === NO_TARGET ? undefined : next, column: undefined }, `Filter ${next === NO_TARGET ? tables[0].label : next}`)} options={tables} />
        </InspectorRow>
      ) : null}
      <InspectorRow label="Column" name={`proto:${trigger}:column`}>
        <RowSelectField aria-label="Column" size="sm" disabled={disabled} value={filter.column ?? NO_TARGET} onValueChange={(next) => write({ column: next === NO_TARGET ? undefined : next }, `Filter ${next === NO_TARGET ? "any column" : columns.find((entry) => entry.value === next)?.label ?? next}`)} options={[{ value: NO_TARGET, label: "Any column" }, ...columns]} />
      </InspectorRow>
      <InspectorRow label="Value" name={`proto:${trigger}:value`}>
        <RowInputField
          aria-label="Filter value"
          size="sm"
          disabled={disabled}
          placeholder={hands ? (typed ? "What's typed" : "The chosen item") : "Value"}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); commit(); } }}
        />
      </InspectorRow>
    </>
  );
}

const STEPS: ReadonlyArray<{ id: ProtoStep; label: string }> = [{ id: "previous", label: "Previous" }, { id: "next", label: "Next" }];

/** Change step: Next or Previous, and which Stepper (when the Screen has more than one with a name). */
function StepRows({ trigger, step, screen, layer, disabled }: { trigger: string; step: { to: ProtoStep; stepper?: string }; screen: PageNode | null; layer: ProtoLayer; disabled: boolean }) {
  const steppers = namedTargets(screen, "Stepper");
  const write = (to: ProtoStep, stepper: string | undefined, label: string) => void writeAction(layer, trigger, "step", { to, stepper }, undefined, label);
  if (!steppers.length) return <Text as="p" tone="light" textStyle="Caption/Regular" className="studio-prototype__note">Add a Stepper to this screen.</Text>;
  return (
    <>
      <InspectorRow label="Step" name={`proto:${trigger}:step`}>
        <Segmented aria-label="Step" size="sm" fullWidth disabled={disabled} value={step.to} onValueChange={(next) => write(next as ProtoStep, step.stepper, `${next === "previous" ? "Previous" : "Next"} step`)} options={STEPS.map((entry) => ({ id: entry.id, label: entry.label }))} />
      </InspectorRow>
      {steppers.length > 1 ? (
        <InspectorRow label="Stepper" name={`proto:${trigger}:stepper`}>
          <RowSelectField aria-label="Stepper" size="sm" disabled={disabled} value={step.stepper ?? NO_TARGET} onValueChange={(next) => write(step.to, next === NO_TARGET ? undefined : next, `Change ${next === NO_TARGET ? steppers[0].label : next}`)} options={steppers} />
        </InspectorRow>
      ) : null}
    </>
  );
}

const DIRECTION_ICONS = { left: "icon-arrow-left-line", right: "icon-arrow-right-line", up: "icon-arrow-up-line", down: "icon-arrow-down-line" } as const;
const DURATION_LABELS: Readonly<Record<ProtoDuration, string>> = { fast: "Fast", base: "Base", slow: "Slow" };
/** Motion/Ease tokens by their names (tokens/source/motion.json). */
const EASING_LABELS: Readonly<Record<ProtoEasing, string>> = { standard: "Standard", emphasized: "Emphasized", exit: "Exit", spring: "Spring", linear: "Linear" };

/** Figma's Animation for a connection: the kind, which way it moves (an animation that moves), how long (Motion tokens). */
function AnimationRows({ trigger, options, disabled, onChange }: { trigger: string; options: ProtoOptions; disabled: boolean; onChange: (change: ProtoOptions, label: string) => void }) {
  const animation = options.animation ?? DEFAULT_ANIMATION;
  const direction = options.direction ?? DEFAULT_DIRECTION;
  const duration = options.duration ?? DEFAULT_DURATION;
  const easing = options.easing ?? DEFAULT_EASING;
  return (
    <>
      <InspectorRow label="Animation" name={`proto:${trigger}:animation`}>
        <RowSelectField aria-label="Animation" size="sm" disabled={disabled} value={animation} onValueChange={(next) => onChange({ animation: next as ProtoAnimation }, `Animation ${ANIMATIONS.find((entry) => entry.value === next)?.label ?? next}`)} options={[...ANIMATIONS]} />
      </InspectorRow>
      {moves(animation) ? (
        <InspectorRow label="Direction" name={`proto:${trigger}:direction`}>
          <Segmented
            aria-label="Direction"
            size="sm"
            fullWidth
            disabled={disabled}
            value={direction}
            onValueChange={(next) => onChange({ direction: next as ProtoDirection }, `Moves ${next}`)}
            options={(Object.keys(DIRECTION_ICONS) as ProtoDirection[]).map((id) => ({ id, label: "", leading: DIRECTION_ICONS[id], "aria-label": `Moves ${id}` }))}
          />
        </InspectorRow>
      ) : null}
      {animation !== "instant" ? (
        <InspectorRow label="Duration" name={`proto:${trigger}:duration`}>
          <RowSelectField aria-label="Duration" size="sm" disabled={disabled} value={duration} onValueChange={(next) => onChange({ duration: next as ProtoDuration }, `Duration ${DURATION_LABELS[next as ProtoDuration] ?? next}`)} options={(Object.keys(DURATION_LABELS) as ProtoDuration[]).map((id) => ({ value: id, label: DURATION_LABELS[id] }))} />
        </InspectorRow>
      ) : null}
      {animation !== "instant" ? (
        <InspectorRow label="Easing" name={`proto:${trigger}:easing`}>
          <RowSelectField aria-label="Easing" size="sm" disabled={disabled} value={easing} onValueChange={(next) => onChange({ easing: next as ProtoEasing }, `Easing ${EASING_LABELS[next as ProtoEasing] ?? next}`)} options={(Object.keys(EASING_LABELS) as ProtoEasing[]).map((id) => ({ value: id, label: EASING_LABELS[id] }))} />
        </InspectorRow>
      ) : null}
    </>
  );
}

/** Figma's overlay positions; Center is the default (not written). Manual: next to the layer that opens it (Figma's, by
 *  its trigger; Play places it as a Zen Popover: below, at its start edge, above when there is no room). */
const POSITIONS = [
  { value: "center", label: "Center" },
  { value: "manual", label: "Manual" },
  { value: "top", label: "Top" },
  { value: "bottom", label: "Bottom" },
  { value: "top-left", label: "Top left" },
  { value: "top-right", label: "Top right" },
  { value: "bottom-left", label: "Bottom left" },
  { value: "bottom-right", label: "Bottom right" },
];

/** A selected Overlay frame's settings (a Dialog, Side Panel or Bottom Sheet places itself: one line says so). */
function OverlaySettings({ node, file, disabled }: { node: PageNode; file: string; disabled: boolean }) {
  const child = node.children.find((entry): entry is PageNode => entry.kind === "element");
  const selfPlaced = Boolean(child && placesItself(child.name));
  return (
    <InspectorSection title="Overlay" note={selfPlaced && child ? `${child.name} ${anchorsItself(child.name) ? "opens by its trigger" : "places itself"}` : undefined}>
      {selfPlaced ? null : <OverlayFields node={node} file={file} disabled={disabled} />}
    </InspectorSection>
  );
}

/** Where an Overlay shows its layer, whether a press outside closes it, whether the screen dims behind it (Overlay props,
 *  read by Play). */
function OverlayFields({ node, file, disabled }: { node: PageNode; file: string; disabled: boolean }) {
  const layer: ProtoLayer = { file, loc: node.loc, name: "Overlay" };
  const position = String(literalOf(node, "position") ?? "center");
  const closes = literalOf(node, "closeOnOutside") !== false;
  const background = literalOf(node, "background") === true;
  return (
    <div className="studio-prototype__overlay" data-overlay={String(literalOf(node, "id") ?? "")}>
      <InspectorRow label="Position" name="overlay:position">
        <RowSelectField aria-label="Overlay position" size="sm" disabled={disabled} value={position} onValueChange={(next) => void writeProp(layer, "position", next === "center" ? null : { kind: "string", value: next }, `Overlay at ${POSITIONS.find((entry) => entry.value === next)?.label ?? next}`)} options={POSITIONS} />
      </InspectorRow>
      <InspectorFields name="overlay:closeOnOutside" fields={[<Toggle key="close" label="Close on outside press" checked={closes} disabled={disabled} onCheckedChange={(next) => void writeProp(layer, "closeOnOutside", next ? null : { kind: "boolean", value: false }, next ? "Close on outside press" : "Stay open on outside press")} />]} />
      <InspectorFields name="overlay:background" fields={[<Toggle key="background" label="Dim the screen behind" checked={background} disabled={disabled} onCheckedChange={(next) => void writeProp(layer, "background", next ? { kind: "boolean", value: true } : null, next ? "Dim behind the overlay" : "No dim behind the overlay")} />]} />
    </div>
  );
}

/** The frames that take `sticky` (position.ts): Figma lets any frame or shape fix its position when scrolling. */
const STICKY_LAYERS = new Set(["Stack", "Grid", "Box", "Shape"]);
const STICKY_OPTIONS = [
  { value: "none", label: "Scroll with parent" },
  { value: "top", label: "Stick to top" },
  { value: "bottom", label: "Stick to bottom" },
];

/** Figma's Scroll behavior › Position: the layer scrolls with its parent, or sticks to the top or bottom of the page
 *  while it scrolls (`sticky`). */
function ScrollBehavior({ node, file, disabled }: { node: PageNode; file: string; disabled: boolean }) {
  const layer: ProtoLayer = { file, loc: node.loc, name: node.name };
  const written = literalOf(node, "sticky");
  const value = written === "top" || written === "bottom" ? written : "none";
  return (
    <InspectorSection title="Scroll behavior">
      <InspectorRow label="Position" name="scroll:sticky">
        <RowSelectField aria-label="Position when scrolling" size="sm" disabled={disabled} value={value} options={STICKY_OPTIONS}
          onValueChange={(next) => void writeProp(layer, "sticky", next === "none" ? null : { kind: "string", value: next }, STICKY_OPTIONS.find((entry) => entry.value === next)?.label ?? next)} />
      </InspectorRow>
    </InspectorSection>
  );
}
