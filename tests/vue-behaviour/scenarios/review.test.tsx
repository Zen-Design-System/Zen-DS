/**
 * Wave 3 review findings, played in the browser:
 * - A Menu whose trigger is an IconButton (its root is a fragment: the button, then its tooltip) finds the button, so
 *   Escape brings focus back to it.
 * - An inline Bottom Sheet that mounts already open starts its modal on its panel: focus moves into the sheet and Tab
 *   stays in it.
 */
import { h } from "vue";
import * as R from "../../../src/index";
import * as V from "../../../platforms/vue/src/index";
import { reactState, vueState, type Scenario } from "../harness";
import { describeBehaviour } from "../suite";

const actions = [{ id: "rename", label: "Rename" }, { id: "archive", label: "Archive" }];

export const scenarios: Scenario[] = [
  {
    name: "Menu with an IconButton trigger: Escape returns focus to the button",
    react: (record) => <R.Menu items={actions} onSelect={(item) => record("select", item.id)} trigger={<R.IconButton icon="icon-dots-horizontal-line" aria-label="More" />} />,
    vue: (record) => h(V.Menu, { items: actions, onSelect: (item: { id: string }) => record("select", item.id) }, {
      trigger: () => h(V.IconButton, { icon: "icon-dots-horizontal-line", "aria-label": "More" }),
    }),
    steps: [{ press: "{Tab}" }, { press: "{Enter}" }, { press: "{ArrowDown}" }, { press: "{Escape}" }, { press: "{Enter}" }, { press: "{Enter}" }],
  },
  {
    name: "Inline BottomSheet mounted open: focus moves in and Tab stays in the sheet",
    react: (record) => reactState(false, (shown, set) => (
      <div>
        <R.Button level="secondary" onClick={() => set(true)}>Show sheet</R.Button>
        {shown ? (
          <R.BottomSheet inline open title="Share" onOpenChange={(next) => { record("openChange", next); if (!next) set(false); }}
            primaryAction={{ label: "Copy link", onClick: () => record("copy") }} />
        ) : null}
      </div>
    )),
    vue: (record) => vueState(false, (shown, set) => h("div", [
      h(V.Button, { level: "secondary", onClick: () => set(true) }, () => "Show sheet"),
      shown ? h(V.BottomSheet, {
        inline: true, open: true, title: "Share",
        onOpenChange: (next: boolean) => { record("openChange", next); if (!next) set(false); },
        primaryAction: { label: "Copy link", onClick: () => record("copy") },
      }) : null,
    ])),
    steps: [{ press: "{Tab}" }, { press: "{Enter}" }, { press: "{Tab}" }, { press: "{Tab}" }, { press: "{Tab}" }, { press: "{Escape}" }],
  },
];

describeBehaviour("review", scenarios);
