// Selftest of tools/studio/project-repos.mjs, project-git.mjs, project-remote.mjs and project-app.mjs: node tools/studio/project-repos.selftest.mjs
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { projectsRootOf, studioStore } from "./project-repos.mjs";
import { commitMessage } from "./project-git.mjs";
import { checkRemoteUrl } from "./project-remote.mjs";
import { GENERATED, projectAppFiles, writeProjectApp } from "./project-app.mjs";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "zen-repos-"));
const root = path.join(tmp, "Zen-DS");
const repos = path.join(tmp, "Zen-Projects");
const settingsFile = path.join(tmp, "home", "settings.json");
fs.mkdirSync(root, { recursive: true });
let checks = 0;
const ok = async (fn) => { await fn(); checks += 1; };
const page = (title, project, body = "null") => `// @zen-page ${JSON.stringify({ format: 1, title, ...(project ? { project } : {}) })}\nexport default function Page() { return ${body}; }\n`;
const screenPage = (title, project) => [
  `// @zen-page ${JSON.stringify({ format: 1, title, project })}`,
  'import { Board, Screen } from "@zen-ds/react/builder";',
  'import { Heading } from "@zen-ds/react";',
  "",
  "export const mock = {};",
  "",
  "export default function Page() {",
  "  return (",
  "    <Board>",
  `      <Screen id="screen-1" title="${title}" device="desktop" width={1512} height={982}>`,
  `        <Heading level={1}>${title}</Heading>`,
  "      </Screen>",
  "    </Board>",
  "  );",
  "}",
  "",
].join("\n");
const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
const env = { ZEN_STUDIO_PROJECTS_DIR: path.relative(root, repos) };

try {
  // The root: the E2E folder, else the settings file, else ~/Documents/Zen-Projects.
  await ok(() => assert.equal(projectsRootOf(root, { env, settingsFile }), repos));
  await ok(() => assert.match(projectsRootOf(root, { env: {}, settingsFile }), /Documents[\\/]Zen-Projects$/));
  fs.mkdirSync(path.dirname(settingsFile), { recursive: true });
  fs.writeFileSync(settingsFile, JSON.stringify({ projectsRoot: "/somewhere/else" }));
  await ok(() => assert.equal(projectsRootOf(root, { env: {}, settingsFile }), "/somewhere/else"));
  await ok(() => assert.equal(commitMessage(["edit Home", "edit Home", "theme"]), "Studio: edit Home, theme\n\n- edit Home\n- theme\n"));
  await ok(() => assert.equal(commitMessage([]), "Studio: save"));

  // Migration: an old project with a page, its comments and a photo moves to its own repo, the originals to the trash.
  fs.mkdirSync(path.join(root, ".zen-studio/projects/acme/fonts"), { recursive: true });
  fs.writeFileSync(path.join(root, ".zen-studio/projects/acme/project.json"), JSON.stringify({ format: 1, id: "acme", name: "Acme", theme: {} }));
  fs.writeFileSync(path.join(root, ".zen-studio/projects/acme/fonts/x.txt"), "font");
  fs.mkdirSync(path.join(root, ".zen-studio/pages/assets"), { recursive: true });
  fs.writeFileSync(path.join(root, ".zen-studio/pages/home.zen.tsx"), page("Home", "acme", '"zen-asset:logo-1a2b.png"'));
  fs.writeFileSync(path.join(root, ".zen-studio/pages/home.comments.json"), JSON.stringify({ format: 1, threads: [] }));
  fs.writeFileSync(path.join(root, ".zen-studio/pages/assets/logo-1a2b.png"), "png");
  fs.writeFileSync(path.join(root, ".zen-studio/pages/draft.zen.tsx"), page("Draft"));

  const appRuns = [];
  const store = studioStore(root, { env, settingsFile, log: { warn() {}, info() {} }, beforeCommit: (abs) => { appRuns.push(path.basename(abs)); } });
  const moved = await store.migrate();
  await ok(() => assert.deepEqual(moved.moved, [{ id: "acme", pages: 1 }]));
  await ok(() => assert.ok(fs.existsSync(path.join(repos, "acme/pages/home.zen.tsx"))));
  await ok(() => assert.ok(fs.existsSync(path.join(repos, "acme/pages/home.comments.json"))));
  await ok(() => assert.ok(fs.existsSync(path.join(repos, "acme/pages/assets/logo-1a2b.png"))));
  await ok(() => assert.ok(fs.existsSync(path.join(repos, "acme/fonts/x.txt"))));
  await ok(() => assert.ok(!fs.existsSync(path.join(root, ".zen-studio/projects/acme"))));
  await ok(() => assert.ok(!fs.existsSync(path.join(root, ".zen-studio/pages/home.zen.tsx"))));
  await ok(() => assert.ok(fs.existsSync(path.join(root, ".zen-studio/pages/draft.zen.tsx"))));
  const bin = fs.readdirSync(path.join(root, ".zen-studio/trash")).find((name) => name.startsWith("moved-to-repos-"));
  await ok(() => assert.ok(fs.existsSync(path.join(root, ".zen-studio/trash", bin, "home.zen.tsx"))));
  await ok(() => assert.match(git(path.join(repos, "acme"), "log", "--format=%s"), /^Import from Zen-DS \.zen-studio \(1 page\)$/));
  await ok(() => assert.equal(git(path.join(repos, "acme"), "status", "--porcelain"), ""));
  await ok(async () => assert.deepEqual((await store.migrate()).moved, []));

  // Pages: one list over Drafts and every repo; a write goes where its project says, and moves with what is beside it.
  await ok(async () => assert.deepEqual((await store.pages.list()).map((item) => item.id), ["draft", "home"]));
  await ok(async () => assert.equal((await store.pages.read("home")).text, page("Home", "acme", '"zen-asset:logo-1a2b.png"')));
  await store.pages.writeComments("draft", { format: 1, threads: [] });
  await store.pages.write("draft", page("Draft", "acme"));
  await ok(() => assert.ok(fs.existsSync(path.join(repos, "acme/pages/draft.zen.tsx"))));
  await ok(() => assert.ok(fs.existsSync(path.join(repos, "acme/pages/draft.comments.json"))));
  await ok(() => assert.ok(!fs.existsSync(path.join(root, ".zen-studio/pages/draft.zen.tsx"))));
  await ok(() => assert.ok(!fs.existsSync(path.join(root, ".zen-studio/pages/draft.comments.json"))));
  // A project the root lacks keeps the page in Drafts; back to Drafts moves it out of the repo.
  await store.pages.write("draft", page("Draft", "nowhere"));
  await ok(() => assert.ok(fs.existsSync(path.join(root, ".zen-studio/pages/draft.zen.tsx"))));
  await ok(() => assert.ok(!fs.existsSync(path.join(repos, "acme/pages/draft.zen.tsx"))));
  // A page written from outside to another folder (E2E FW-312: a script rewrites it in Drafts, without its project):
  // its newest copy is the page; the next save keeps one copy where its header says.
  await store.pages.write("twice", page("Twice", "acme"));
  const old = new Date(Date.now() - 60_000);
  fs.utimesSync(path.join(repos, "acme/pages/twice.zen.tsx"), old, old);
  fs.writeFileSync(path.join(root, ".zen-studio/pages/twice.zen.tsx"), page("Twice again"));
  await ok(async () => assert.equal((await store.pages.list()).find((item) => item.id === "twice").text, page("Twice again")));
  await ok(async () => assert.equal((await store.pages.read("twice")).text, page("Twice again")));
  await store.pages.write("twice", page("Twice again", null, "1"));
  await ok(() => assert.ok(!fs.existsSync(path.join(repos, "acme/pages/twice.zen.tsx"))));
  await ok(async () => assert.equal((await store.pages.read("twice")).text, page("Twice again", null, "1")));
  await store.pages.trash("twice");
  // Uploads land in the pool; reads find them in a repo too.
  await store.pages.writeAsset("photo-9f9f.png", new Uint8Array([1, 2, 3]));
  await ok(() => assert.ok(fs.existsSync(path.join(root, ".zen-studio/pages/assets/photo-9f9f.png"))));
  await ok(async () => assert.equal(String(await store.pages.readAsset("logo-1a2b.png")), "png"));
  // Saves are committed on flush (the timer in the server), with the notes as the message.
  await store.pages.write("home", page("Home", "acme", '"zen-asset:photo-9f9f.png"'));
  await ok(() => assert.ok(fs.existsSync(path.join(repos, "acme/pages/assets/photo-9f9f.png"))));
  await store.flush();
  await ok(() => assert.match(git(path.join(repos, "acme"), "log", "-1", "--format=%s"), /^Studio: add Draft, move Draft to Drafts, add Twice, /));
  await ok(() => assert.match(git(path.join(repos, "acme"), "log", "-1", "--format=%b"), /^- edit Home$/m));
  await ok(() => assert.ok(appRuns.includes("acme")));
  await store.pages.trash("home");
  await store.flush();
  await ok(() => assert.equal(git(path.join(repos, "acme"), "log", "-1", "--format=%s"), "Studio: delete Home"));
  await ok(() => assert.ok(fs.readdirSync(path.join(repos, "acme/.trash")).some((name) => name.startsWith("home-"))));
  await ok(() => assert.match(fs.readFileSync(path.join(repos, "acme/.gitignore"), "utf8"), /^\.trash\/$/m));

  // Connect repo: HTTPS or SSH addresses without a secret; a bare repo on disk stands in for the server.
  for (const good of ["https://github.com/you/acme.git", "git@github.com:you/acme.git", "ssh://git@gitlab.com:2222/you/acme.git", "  https://example.com/a  "]) {
    await ok(() => assert.equal(checkRemoteUrl(good), good.trim()));
  }
  for (const [bad, why] of [["", /Paste/], ["http://github.com/you/acme.git", /HTTPS or SSH/], ["ext::sh -c touch% /tmp/x", /isn't a repo address/], ["--upload-pack=x", /isn't a repo address/],
    ["file:///tmp/x", /HTTPS or SSH/], ["/tmp/x", /isn't a repo address/], ["https://me:ghp_secret@github.com/you/acme.git", /password or token/], ["https://me@github.com/you/acme.git", /password or token/], ["https://github.com/", /path/]]) {
    await ok(() => assert.throws(() => checkRemoteUrl(bad), why));
  }
  await ok(async () => assert.deepEqual(await store.remote.status("acme"), { git: true, branch: "main", url: null, pushed: false, ahead: 0, pending: false, dir: path.join(repos, "acme") }));
  await ok(() => assert.rejects(store.remote.status("nope"), /No project/));
  await ok(() => assert.rejects(store.remote.push("acme"), /Connect a repo first/));
  await ok(() => assert.rejects(store.remote.connect("acme", "/tmp/server.git"), /isn't a repo address/));
  const server = path.join(tmp, "server.git");
  execFileSync("git", ["init", "-q", "--bare", "-b", "main", server]);
  const commits = Number(git(path.join(repos, "acme"), "rev-list", "--count", "HEAD"));
  const connected = await store.remote.connect("acme", server, { allowLocal: true });
  await ok(() => assert.deepEqual([connected.url, connected.pushed, connected.ahead], [server, false, commits]));
  await store.pages.write("later", page("Later", "acme"));
  await ok(async () => assert.equal((await store.remote.status("acme")).pending, true));
  // Push commits the waiting save first, then sends everything.
  const pushed = await store.remote.push("acme", { allowLocal: true });
  await ok(() => assert.deepEqual([pushed.pushed, pushed.ahead, pushed.pending], [true, 0, false]));
  await ok(() => assert.equal(git(server, "log", "-1", "--format=%s", "main"), "Studio: add Later"));
  await store.pages.write("later", page("Later 2", "acme"));
  await store.flush();
  await ok(async () => assert.equal((await store.remote.status("acme")).ahead, 1));
  // The remote moved on without us: Push says so and leaves both sides alone.
  const other = path.join(tmp, "other-clone");
  execFileSync("git", ["clone", "-q", server, other]);
  execFileSync("git", ["-c", "user.name=T", "-c", "user.email=t@x", "commit", "-q", "--allow-empty", "-m", "elsewhere"], { cwd: other });
  execFileSync("git", ["push", "-q", "origin", "main"], { cwd: other });
  await ok(() => assert.rejects(store.remote.push("acme", { allowLocal: true }), /has commits this project doesn't/));
  await ok(() => assert.rejects(store.remote.push("acme"), /protocol|transport|git:/));
  // Another address starts over (no upstream); an empty one disconnects.
  const elsewhere = await store.remote.connect("acme", "https://github.com/you/acme.git");
  await ok(() => assert.deepEqual([elsewhere.url, elsewhere.pushed], ["https://github.com/you/acme.git", false]));
  const gone = await store.remote.disconnect("acme");
  await ok(() => assert.equal(gone.url, null));
  await ok(() => assert.equal(git(path.join(repos, "acme"), "remote"), ""));

  // A new project: its repo, and the Drafts pages that already named it.
  await store.pages.write("early", page("Early", "beta"));
  await ok(() => assert.ok(fs.existsSync(path.join(root, ".zen-studio/pages/early.zen.tsx"))));
  await store.projects.write({ id: "beta", name: "Beta" });
  await ok(() => assert.ok(fs.existsSync(path.join(repos, "beta/.git"))));
  await ok(() => assert.ok(fs.existsSync(path.join(repos, "beta/pages/early.zen.tsx"))));
  await ok(async () => assert.deepEqual((await store.projects.list()).map((item) => item.project.id), ["acme", "beta"]));
  // Trash a project: its pages go back to Drafts, its repo to the root's .trash/.
  await store.projects.trash("beta");
  await ok(() => assert.ok(fs.existsSync(path.join(root, ".zen-studio/pages/early.zen.tsx"))));
  await ok(() => assert.ok(!fs.existsSync(path.join(repos, "beta"))));
  await ok(() => assert.ok(fs.readdirSync(path.join(repos, ".trash")).some((name) => name.startsWith("beta-"))));

  // setRoot: absolute, under the home folder, outside Zen-DS; kept in the settings file.
  await ok(() => assert.rejects(store.setRoot("relative/dir"), /absolute/));
  await ok(() => assert.rejects(store.setRoot(path.join(path.parse(tmp).root, "zen-not-home")), /home folder/));
  const homed = studioStore(root, { env: {}, settingsFile, home: tmp, git: false, log: { warn() {} } });
  await ok(() => assert.rejects(homed.setRoot(path.join(root, "inside")), /outside Zen-DS/));
  await homed.setRoot(path.join(tmp, "Other"));
  await ok(() => assert.equal(homed.root(), path.join(tmp, "Other")));
  await ok(() => assert.equal(projectsRootOf(root, { env: {}, settingsFile }), path.join(tmp, "Other")));
  await ok(async () => assert.deepEqual(await homed.projects.list(), []));

  // The app: one component per page, App by hash, the project's brand; files written once stay the developer's.
  const files = projectAppFiles({ id: "acme", name: "Acme", locale: "vi-VN", theme: { modes: { density: "comfortable" } }, libraries: { theme: true } }, [{ id: "home", text: screenPage("Home", "acme") }, { id: "broken", text: "nope" }], { version: "0.3.0" });
  const app = files.generated.find((file) => file.path === "src/App.tsx").text;
  await ok(() => assert.match(app, /brand=\{"p-acme" as ZenBrand\}/));
  await ok(() => assert.match(app, /locale="vi-VN"/));
  await ok(() => assert.match(app, /density="comfortable"/));
  await ok(() => assert.match(app, /\{ id: "home", title: "Home", Page: HomePage \}/));
  await ok(() => assert.ok(files.generated.find((file) => file.path === "src/pages/HomePage.tsx").text.startsWith(GENERATED)));
  await ok(() => assert.match(files.generated.find((file) => file.path === "src/pages/Page1.tsx").text, /did not compile/));
  await ok(() => assert.equal(JSON.parse(files.once.find((file) => file.path === "package.json").text).dependencies["@zen-ds/react"], "^0.3.0"));
  await ok(() => assert.equal(files.once.find((file) => file.path === ".npmrc").text, "@zen-ds:registry=https://npm.dizai.studio/\n"));

  fs.writeFileSync(path.join(repos, "acme/pages/home.zen.tsx"), screenPage("Home", "acme"));
  const first = await writeProjectApp(path.join(repos, "acme"), { root, version: "0.3.0", log: { warn() {} } });
  await ok(() => assert.ok(first.written.includes("src/pages/HomePage.tsx")));
  await ok(() => assert.ok(first.written.includes("src/main.tsx")));
  fs.writeFileSync(path.join(repos, "acme/src/main.tsx"), "// mine\n");
  fs.writeFileSync(path.join(repos, "acme/src/pages/Mine.tsx"), "export const mine = 1;\n");
  fs.rmSync(path.join(repos, "acme/pages/home.zen.tsx"));
  const second = await writeProjectApp(path.join(repos, "acme"), { root, version: "0.3.0", log: { warn() {} } });
  await ok(() => assert.equal(fs.readFileSync(path.join(repos, "acme/src/main.tsx"), "utf8"), "// mine\n"));
  await ok(() => assert.ok(second.written.includes("src/pages/HomePage.tsx (removed)")));
  await ok(() => assert.ok(fs.existsSync(path.join(repos, "acme/src/pages/Mine.tsx"))));
  await store.close();
  console.log(`project-repos selftest: ${checks} checks passed`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
