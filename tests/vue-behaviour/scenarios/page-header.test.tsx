/**
 * PageHeader on a phone (component-usage-rules §17): its Breadcrumbs give way to Back to the parent crumb, which reports
 * the crumb as the Breadcrumbs' navigate would. Vue wired it in wave 3, once the shared trail-back helper existed.
 */
import { h } from "vue";
import * as R from "../../../src/index";
import * as V from "../../../platforms/vue/src/index";
import type { Scenario } from "../harness";
import { describeBehaviour } from "../suite";

const trail = [
  { id: "projects", label: "Projects", href: "#projects" },
  { id: "loyalty", label: "Loyalty app", href: "#loyalty" },
  { id: "settings", label: "Settings", href: "#settings" },
];

export const scenarios: Scenario[] = [
  {
    name: "PageHeader on a phone: the trail becomes Back to the parent crumb",
    react: (record) => (
      <R.ZenProvider breakpoint="mobile">
        <R.PageHeader title="Settings" breadcrumbs={<R.Breadcrumbs items={trail} onNavigate={(item, event) => { event.preventDefault(); record("navigate", item.id); }} />} />
      </R.ZenProvider>
    ),
    vue: (record) => h(V.ZenProvider, { breakpoint: "mobile" }, {
      default: () => h(V.PageHeader, { title: "Settings" }, {
        breadcrumbs: () => h(V.Breadcrumbs, { items: trail, onNavigate: (item: { id: string }, event: Event) => { event.preventDefault(); record("navigate", item.id); } }),
      }),
    }),
    steps: [{ click: ".zen-page-header__breadcrumbs button, .zen-page-header__breadcrumbs a" }],
  },
];

describeBehaviour("page-header", scenarios);
