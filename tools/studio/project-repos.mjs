// One repo per Studio project (docs/research/studio-project-repos-2026-12-08.md): every project is a folder (and a git
// repo, project-git.mjs) under the projects root, outside Zen-DS, holding its project.json, theme.css, fonts/ and its
// pages in pages/. Pages without a project (Drafts) stay in .zen-studio/pages/.
//
//   projectsRootOf(root, { env, settingsFile }) → absolute folder
//   studioStore(root, { validate, draftsDir, git, log, settingsFile, beforeCommit }) →
//     { pages, projects, root(), pageDirs(), setRoot(abs), migrate(), remote: { status, connect, disconnect, push }, flush(), close() }
//
// `pages` and `projects` answer as pagesFolder / projectsFolder do (the HTTP routes stay the same): a page goes to the
// repo its header's project names, else to Drafts; a page whose project changes moves with its comments, Figma bases
// and photos. Uploaded photos land in the Drafts pool (pages/assets/) and a repo page copies the ones it names.
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pageHeader } from "./dialect.mjs";
import { PAGES_DIR, PagesError, pagesFolder } from "./pages-folder.mjs";
import { projectGit } from "./project-git.mjs";
import { connectRemote, disconnectRemote, pushRepo, remoteStatus } from "./project-remote.mjs";
import { PROJECT_ID } from "./project-theme.mjs";
import { PROJECTS_DIR, ProjectsError, projectsFolder } from "./projects-folder.mjs";

export const DEFAULT_PROJECTS_ROOT = path.join(os.homedir(), "Documents", "Zen-Projects");
export const SETTINGS_FILE = path.join(os.homedir(), ".zen-studio", "settings.json");
const REPO_PAGES = "pages";
const REPO_TRASH = ".trash";
const SUFFIX = ".zen.tsx";
const BESIDE = [".comments.json", ".figma-base.json"];
const ASSET_REF = /zen-asset:([\w.-]+)/g;

function readSettings(file) {
  try {
    const json = JSON.parse(fs.readFileSync(file, "utf8"));
    return json && typeof json === "object" ? json : {};
  } catch {
    return {};
  }
}

/** The projects root: ZEN_STUDIO_PROJECTS_DIR (relative to the Zen-DS root), the settings file's projectsRoot, the default. */
export function projectsRootOf(root, { env = process.env, settingsFile = SETTINGS_FILE } = {}) {
  if (env.ZEN_STUDIO_PROJECTS_DIR) return path.resolve(root, env.ZEN_STUDIO_PROJECTS_DIR);
  const chosen = readSettings(settingsFile).projectsRoot;
  return typeof chosen === "string" && path.isAbsolute(chosen) ? chosen : DEFAULT_PROJECTS_ROOT;
}

/** A page's project id from its header, or null. */
export function projectOfPage(text) {
  const project = pageHeader(text)?.project;
  return typeof project === "string" && PROJECT_ID.test(project) ? project : null;
}
const titleOf = (text, id) => {
  const title = pageHeader(text)?.title;
  return typeof title === "string" && title.trim() ? title.trim() : id;
};
const isFile = (abs) => {
  try {
    const stat = fs.lstatSync(abs);
    return stat.isFile() && !stat.isSymbolicLink();
  } catch {
    return false;
  }
};

export function studioStore(root, { validate = () => [], draftsDir = PAGES_DIR, git = true, log = console, settingsFile = SETTINGS_FILE, home = os.homedir(), beforeCommit = null, env = process.env } = {}) {
  const drafts = pagesFolder(root, { validate, dir: draftsDir });
  const draftsAbs = path.join(root, draftsDir);
  const history = projectGit({ enabled: git, log, beforeCommit });
  let reposAbs = projectsRootOf(root, { env, settingsFile });
  let projects = null;
  const repoPages = new Map();

  const projectsOf = () => (projects ??= projectsFolder(reposAbs, { dir: ".", trashDir: REPO_TRASH }));
  const repoAbs = (id) => path.join(reposAbs, id);
  const hasRepo = (id) => typeof id === "string" && PROJECT_ID.test(id) && isFile(path.join(repoAbs(id), "project.json"));
  const repoOf = (id) => {
    if (!hasRepo(id)) throw new ProjectsError("not-found", `No project ${JSON.stringify(id)}`);
    return repoAbs(id);
  };
  function pagesOf(id) {
    if (!repoPages.has(id)) repoPages.set(id, pagesFolder(repoAbs(id), { validate, dir: REPO_PAGES, trashDir: REPO_TRASH }));
    return repoPages.get(id);
  }
  function repoIds() {
    try {
      return fs.readdirSync(reposAbs, { withFileTypes: true }).filter((entry) => entry.isDirectory() && hasRepo(entry.name)).map((entry) => entry.name).sort();
    } catch {
      return [];
    }
  }
  /**
   * Every place page `id` is: [{ project, folder, mtime }] (project null = Drafts), newest first. More than one when
   * its file was written from outside (an editor, a script) to another folder than Studio keeps it in.
   */
  function places(id) {
    const found = [];
    const add = (project, abs) => {
      try {
        const stat = fs.lstatSync(abs);
        if (stat.isFile() && !stat.isSymbolicLink()) found.push({ project, folder: project ? pagesOf(project) : drafts, mtime: stat.mtimeMs });
      } catch {
        // not here
      }
    };
    add(null, path.join(draftsAbs, `${id}${SUFFIX}`));
    for (const project of repoIds()) add(project, path.join(repoAbs(project), REPO_PAGES, `${id}${SUFFIX}`));
    return found.sort((a, b) => b.mtime - a.mtime);
  }
  /** Where page `id` is (its newest copy), or null. */
  const locate = (id) => places(id)[0] ?? null;
  const placeOf = (id) => locate(id) ?? { project: null, folder: drafts };
  const touch = (project, note) => { if (project) history.touch(repoAbs(project), note); };

  /** Copies the uploaded photos `text` names into the project's pages/assets/ (from the pool or another repo). */
  async function carryAssets(text, project) {
    const target = pagesOf(project);
    for (const [, asset] of text.matchAll(ASSET_REF)) {
      try {
        if (await target.readAsset(asset)) continue;
        const bytes = await readAsset(asset);
        if (bytes) await target.writeAsset(asset, new Uint8Array(bytes));
      } catch {
        // a bad id or a link: the page keeps its reference, Studio shows the photo as missing
      }
    }
  }
  async function readAsset(id) {
    const pooled = await drafts.readAsset(id);
    if (pooled) return pooled;
    for (const project of repoIds()) {
      const bytes = await pagesOf(project).readAsset(id).catch(() => null);
      if (bytes) return bytes;
    }
    return null;
  }
  /** Moves page `id` (its text already written to `to`) out of `from`: its comments and Figma bases follow. */
  async function moveOut(id, from, to) {
    const comments = await from.folder.readComments(id).catch(() => null);
    if (comments) await to.folder.writeComments(id, comments);
    const figma = await from.folder.readFigma(id).catch(() => null);
    if (figma) await to.folder.writeFigma(id, figma);
    await removeCopy(id, from);
  }
  /** Removes page `id`'s files from one place (its text is already kept elsewhere). */
  async function removeCopy(id, place) {
    const base = place.project ? path.join(repoAbs(place.project), REPO_PAGES) : draftsAbs;
    for (const suffix of [SUFFIX, ...BESIDE]) await fsp.rm(path.join(base, `${id}${suffix}`), { force: true });
  }
  /** Writes `text` where its project says and moves it there from where it was. */
  async function write(id, text) {
    const project = hasRepo(projectOfPage(text)) ? projectOfPage(text) : null;
    const to = project ? { project, folder: pagesOf(project) } : { project: null, folder: drafts };
    const where = places(id);
    const from = where[0] ?? null;
    const result = await to.folder.write(id, text);
    const title = titleOf(text, id);
    // Every other copy goes: the newest one's comments and Figma bases follow the page.
    for (const other of where) {
      if (other.project === to.project) continue;
      if (other === from) await moveOut(id, other, to);
      else await removeCopy(id, other);
      touch(other.project, `move ${title} to ${project ?? "Drafts"}`);
    }
    if (project) {
      await carryAssets(text, project);
      touch(project, from && from.project === project ? `edit ${title}` : `add ${title}`);
    }
    return result;
  }
  /** Moves every Drafts page naming project `id` into its repo (a page saved before its project reached the server). */
  async function adopt(id) {
    for (const page of await drafts.list()) if (projectOfPage(page.text) === id) await write(page.id, page.text);
  }

  const pages = {
    dir: draftsDir,
    /** Every page in Drafts and every repo; a page kept in two places shows its newest copy (as read and write do). */
    async list() {
      const byId = new Map();
      for (const folder of [drafts, ...repoIds().map(pagesOf)]) {
        for (const page of await folder.list()) if (!byId.has(page.id) || byId.get(page.id).mtime < page.mtime) byId.set(page.id, page);
      }
      return [...byId.values()].sort((a, b) => a.id.localeCompare(b.id));
    },
    async read(id) {
      const place = locate(id);
      if (!place) throw new PagesError("not-found", `No page ${id}`);
      return place.folder.read(id);
    },
    write,
    readComments: (id) => placeOf(id).folder.readComments(id),
    async writeComments(id, doc) {
      const place = placeOf(id);
      const result = await place.folder.writeComments(id, doc);
      touch(place.project, `comments on ${id}`);
      return result;
    },
    readFigma: (id) => placeOf(id).folder.readFigma(id),
    async writeFigma(id, doc) {
      const place = placeOf(id);
      const result = await place.folder.writeFigma(id, doc);
      touch(place.project, `Figma bases of ${id}`);
      return result;
    },
    writeAsset: (id, bytes) => drafts.writeAsset(id, bytes),
    readAsset,
    trashAsset: (id) => drafts.trashAsset(id),
    async trash(id) {
      const place = locate(id);
      if (!place) return { id, trashed: false };
      const title = titleOf((await place.folder.read(id)).text, id);
      const result = await place.folder.trash(id);
      touch(place.project, `delete ${title}`);
      return result;
    },
  };

  const projectsApi = {
    get dir() { return reposAbs; },
    list: () => projectsOf().list(),
    read: (id) => projectsOf().read(id),
    readFont: (id, file) => projectsOf().readFont(id, file),
    async write(input) {
      const existed = hasRepo(input?.id);
      const result = await projectsOf().write(input);
      const id = result.project.id;
      if (existed) touch(id, "theme");
      else {
        await history.ensure(repoAbs(id), `Create project ${result.project.name}`);
        await adopt(id);
      }
      return result;
    },
    async writeFont(id, file, bytes) {
      const result = await projectsOf().writeFont(id, file, bytes);
      if (result.written) touch(id, `font ${file}`);
      return result;
    },
    /** Its pages go back to Drafts (as before repos), then the repo folder moves to the root's .trash/. */
    async trash(id) {
      if (!hasRepo(id)) return projectsOf().trash(id);
      await history.flush(repoAbs(id));
      const folder = pagesOf(id);
      for (const page of await folder.list()) {
        await drafts.write(page.id, page.text);
        await moveOut(page.id, { project: id, folder }, { project: null, folder: drafts });
      }
      history.forget(repoAbs(id));
      repoPages.delete(id);
      return projectsOf().trash(id);
    },
  };

  /**
   * Moves each project of the old `.zen-studio/projects/` without a repo here: its folder, its pages (with comments,
   * Figma bases, photos), one commit; the originals go to `.zen-studio/trash/moved-to-repos-<stamp>/`, never deleted.
   */
  async function migrate({ oldDir = PROJECTS_DIR } = {}) {
    const old = projectsFolder(root, { dir: oldDir });
    const moved = [];
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const bin = path.join(root, path.dirname(oldDir), "trash", `moved-to-repos-${stamp}`);
    for (const { project } of await old.list()) {
      if (hasRepo(project.id)) continue;
      const from = path.join(root, oldDir, project.id);
      await fsp.mkdir(reposAbs, { recursive: true });
      await fsp.cp(from, repoAbs(project.id), { recursive: true, errorOnExist: true, force: false, filter: (src) => !fs.lstatSync(src).isSymbolicLink() });
      const pageIds = [];
      for (const page of await drafts.list()) {
        if (projectOfPage(page.text) !== project.id) continue;
        await pagesOf(project.id).write(page.id, page.text);
        const comments = await drafts.readComments(page.id).catch(() => null);
        if (comments) await pagesOf(project.id).writeComments(page.id, comments);
        const figma = await drafts.readFigma(page.id).catch(() => null);
        if (figma) await pagesOf(project.id).writeFigma(page.id, figma);
        await carryAssets(page.text, project.id);
        pageIds.push(page.id);
      }
      await history.ensure(repoAbs(project.id), `Import from Zen-DS .zen-studio (${pageIds.length} page${pageIds.length === 1 ? "" : "s"})`);
      await fsp.mkdir(path.join(bin, "projects"), { recursive: true });
      await fsp.rename(from, path.join(bin, "projects", project.id));
      for (const id of pageIds) {
        for (const suffix of [SUFFIX, ...BESIDE]) {
          const abs = path.join(draftsAbs, `${id}${suffix}`);
          if (isFile(abs)) await fsp.rename(abs, path.join(bin, `${id}${suffix}`));
        }
      }
      moved.push({ id: project.id, pages: pageIds.length });
    }
    return { moved, root: reposAbs };
  }

  return {
    pages,
    projects: projectsApi,
    root: () => reposAbs,
    /** Every project repo's pages folder (absolute). */
    pageDirs: () => repoIds().map((id) => path.join(repoAbs(id), REPO_PAGES)),
    /** Points Studio at another projects root (absolute, a real folder under the home folder), saved for next time. */
    async setRoot(dir) {
      if (typeof dir !== "string" || !path.isAbsolute(dir)) throw new ProjectsError("invalid", "Choose an absolute folder");
      const abs = path.resolve(dir);
      if (abs !== home && !abs.startsWith(`${home}${path.sep}`)) throw new ProjectsError("forbidden", "Choose a folder inside your home folder");
      if (abs === path.resolve(root) || abs.startsWith(`${path.resolve(root)}${path.sep}`)) throw new ProjectsError("invalid", "Choose a folder outside Zen-DS: each project is its own repo");
      await fsp.mkdir(abs, { recursive: true });
      if ((await fsp.lstat(abs)).isSymbolicLink()) throw new ProjectsError("forbidden", "The folder is a link");
      await history.flush();
      await fsp.mkdir(path.dirname(settingsFile), { recursive: true });
      await fsp.writeFile(settingsFile, `${JSON.stringify({ ...readSettings(settingsFile), projectsRoot: abs }, null, 2)}\n`, "utf8");
      reposAbs = abs;
      projects = null;
      repoPages.clear();
      return { dir: abs };
    },
    migrate,
    /** A project repo's remote (project-remote.mjs): `pending` is a save still waiting for its commit. Push commits first. */
    remote: {
      async status(id) {
        const abs = repoOf(id);
        return { ...(await remoteStatus(abs)), pending: history.pending(abs), dir: abs };
      },
      async connect(id, url, options) {
        const abs = repoOf(id);
        return { ...(await connectRemote(abs, url, options)), pending: history.pending(abs), dir: abs };
      },
      async disconnect(id) {
        const abs = repoOf(id);
        return { ...(await disconnectRemote(abs)), pending: history.pending(abs), dir: abs };
      },
      async push(id, options) {
        const abs = repoOf(id);
        await history.flush(abs);
        return { ...(await pushRepo(abs, options)), pending: history.pending(abs), dir: abs };
      },
    },
    flush: () => history.flush(),
    close: () => history.close(),
  };
}
