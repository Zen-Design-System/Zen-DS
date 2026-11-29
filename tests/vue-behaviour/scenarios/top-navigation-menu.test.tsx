/**
 * Wave 3: a TopNavigation action with `menu` (W2 left it for Menu). Enter on the ⋯ action opens the Menu on its first
 * item, ↓ and Enter choose an item (its own onSelect runs) and focus returns to the action.
 */
import { h } from "vue";
import * as R from "../../../src/index";
import * as V from "../../../platforms/vue/src/index";
import type { Record as Recorder, Scenario } from "../harness";
import { describeBehaviour } from "../suite";

const entries = (record: Recorder) => [
  { id: "rename", label: "Rename", onSelect: () => record("rename") },
  { type: "separator" as const },
  { id: "delete", label: "Delete", onSelect: () => record("delete") },
];

export const scenarios: Scenario[] = [
  {
    name: "TopNavigation: an action with a menu opens it, an entry is chosen, focus returns",
    react: (record) => <R.TopNavigation title="Projects" trailing={[{ icon: "icon-dots-horizontal-line", label: "More", menu: entries(record) }]} />,
    vue: (record) => h(V.TopNavigation, { title: "Projects", trailing: [{ icon: "icon-dots-horizontal-line", label: "More", menu: entries(record) }] }),
    steps: [{ press: "{Tab}" }, { press: "{Enter}" }, { press: "{ArrowDown}" }, { press: "{Enter}" }],
  },
];

describeBehaviour("top-navigation-menu", scenarios);
