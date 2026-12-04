/**
 * Wave 3, group 1: Tooltip and Toast (tests/vue-behaviour/harness.ts). A Tooltip opens at once on keyboard focus and
 * after its delay on hover; useToast() puts a toast in the outermost ZenProvider's queue, which portals it into the
 * provider's portal root, and its action or close button dismisses it.
 *
 * Timing rules the steps follow:
 * - A tooltip that closed less than 600 ms ago makes the next hover open at once (the warm window, shared by both
 *   libraries through the core). The hover scenario first waits that window out, so neither side starts warm from the
 *   scenario played before it.
 * - A dismissed toast fades out (reduced motion keeps the fade) and its row leaves on the fade's animationend, which a
 *   step's snapshot may or may not catch. The toast screens switch the fade off, so a closing row stays until the
 *   stack's 600 ms fallback removes it, at the same moment in both libraries; a `wait` step then sees it gone.
 */
import { defineComponent, Fragment, h, type PropType } from "vue";
import * as R from "../../../src/index";
import * as V from "../../../platforms/vue/src/index";
import type { Record as Recorder, Scenario } from "../harness";
import { describeBehaviour } from "../suite";

/** Longer than the warm window (600 ms): the next hover waits its full delay. */
const COLD = 700;
/** Longer than a closing row's fallback (600 ms). The closing state itself is not compared: a loaded runner can pass the
 *  fallback before the click's snapshot (harness `compare: false`). */
const ROW_GONE = 800;
const still = ".zen-toast { animation: none !important; }";

/** The options each side passes to toast(): a title and caption, kept until closed, with or without an Undo action. */
const archived = (record: Recorder, undo: boolean) => ({
  title: "Project archived",
  children: "It moved to the archive.",
  duration: null,
  ...(undo ? { action: { label: "Undo", onClick: () => record("undo") } } : {}),
});

function ReactArchive({ record, undo }: { record: Recorder; undo: boolean }) {
  const { toast } = R.useToast();
  return <R.Button onClick={() => record("toast", toast(archived(record, undo)))}>Archive</R.Button>;
}

const VueArchive = defineComponent({
  props: {
    record: { type: Function as PropType<Recorder>, required: true },
    undo: { type: Boolean, default: false },
  },
  setup(props) {
    const { toast } = V.useToast();
    return () => h(V.Button, { onClick: () => props.record("toast", toast(archived(props.record, props.undo))) }, () => "Archive");
  },
});

export const scenarios: Scenario[] = [
  {
    name: "Tooltip: keyboard focus shows it at once and describes the trigger, Escape closes it",
    react: (record) => (
      <R.Tooltip content="Archive (E)" onOpenChange={(open) => record("openChange", open)}>
        <R.Button>Archive</R.Button>
      </R.Tooltip>
    ),
    vue: (record) => h(V.Tooltip, { content: "Archive (E)", onOpenChange: (open: boolean) => record("openChange", open) }, () => [h(V.Button, null, () => "Archive")]),
    steps: [{ press: "{Tab}" }, { press: "{Escape}" }],
  },
  {
    name: "Tooltip: a hover shows it below its trigger after the delay",
    react: (record) => (
      <R.Tooltip content="Duplicate layer" placement="bottom" onOpenChange={(open) => record("openChange", open)}>
        <R.IconButton aria-label="Duplicate" icon="icon-copy-solid" />
      </R.Tooltip>
    ),
    vue: (record) => h(V.Tooltip, { content: "Duplicate layer", placement: "bottom", onOpenChange: (open: boolean) => record("openChange", open) }, () => [
      h(V.IconButton, { "aria-label": "Duplicate", icon: "icon-copy-solid" }),
    ]),
    steps: [{ wait: COLD }, { hover: ".zen-button" }, { wait: R.TOOLTIP_HOVER_DELAY + 300 }],
  },
  {
    name: "Toast: useToast() shows a toast in the portal; Undo runs its action and dismisses it",
    react: (record) => <><style>{still}</style><ReactArchive record={record} undo /></>,
    vue: (record) => h(Fragment, null, [h("style", still), h(VueArchive, { record, undo: true })]),
    steps: [{ click: "button" }, { click: ".zen-toast__action", compare: false }, { wait: ROW_GONE }],
  },
  {
    name: "Toast: its close button dismisses it",
    react: (record) => <><style>{still}</style><ReactArchive record={record} undo={false} /></>,
    vue: (record) => h(Fragment, null, [h("style", still), h(VueArchive, { record, undo: false })]),
    steps: [{ click: "button" }, { click: ".zen-toast__close", compare: false }, { wait: ROW_GONE }],
  },
];

describeBehaviour("tooltip-toast", scenarios);
