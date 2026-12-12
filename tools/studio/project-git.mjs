// Local git for Studio project repos (docs/research/studio-project-repos-2026-12-08.md, the user's "Mỗi dự án nên có
// repo riêng"): each project folder is its own repo. Studio commits a project `delay` ms after its last write; a remote
// and Push are the user's own step (project-remote.mjs).
//
//   projectGit({ enabled, delay, log, beforeCommit }) → { ensure(abs, message), touch(abs, note), flush(), pending(abs), forget(abs), close() }
//
// - ensure(abs, message): `git init -b main`, a .gitignore when there is none, then a first commit of everything.
// - touch(abs, note): remembers the note ("edit Home") and (re)starts the project's timer.
// - beforeCommit(abs): runs right before each commit (project-app.mjs writes the app from the pages).
// - The author is the user's git config; without one, "Zen Studio". No `git` on PATH: files only, one warning.
import { execFile } from "node:child_process";
import fsp from "node:fs/promises";
import path from "node:path";

export const GITIGNORE = ["node_modules/", "dist/", ".trash/", ".*.tmp", ".DS_Store", ""].join("\n");
const FALLBACK_AUTHOR = ["-c", "user.name=Zen Studio", "-c", "user.email=studio@zen-ds.local"];
const SUBJECT_MAX = 72;

/** Runs git in `cwd`: { code, stdout, stderr, missing, timedOut } (missing: no git on PATH). */
export function runGit(cwd, args, { env, timeout = 60_000 } = {}) {
  return new Promise((resolve) => {
    execFile("git", args, { cwd, env, timeout, maxBuffer: 16 * 1024 * 1024, encoding: "utf8" }, (error, stdout, stderr) => {
      resolve({ code: error ? (typeof error.code === "number" ? error.code : -1) : 0, stdout, stderr, missing: error?.code === "ENOENT", timedOut: Boolean(error?.killed) });
    });
  });
}

/** "Studio: edit Home, Settings" (cut to one line) and the full list below it. */
export function commitMessage(notes) {
  const list = [...new Set(notes)].filter(Boolean);
  if (!list.length) return "Studio: save";
  let subject = `Studio: ${list.join(", ")}`;
  if (subject.length > SUBJECT_MAX) subject = `${subject.slice(0, SUBJECT_MAX - 1).replace(/[ ,]+$/, "")}…`;
  return list.length > 1 ? `${subject}\n\n${list.map((note) => `- ${note}`).join("\n")}\n` : subject;
}

export function projectGit({ enabled = true, delay = 10_000, log = console, beforeCommit = null } = {}) {
  let usable = enabled;
  let author = null;
  const pending = new Map();
  const chains = new Map();

  const off = (result) => {
    if (!result.missing) return false;
    usable = false;
    log.warn?.("[zen-studio] git is not on PATH: project folders are saved without history");
    return true;
  };
  async function authorArgs(cwd) {
    if (author) return author;
    const email = await runGit(cwd, ["config", "--get", "user.email"]);
    author = email.code === 0 && email.stdout.trim() ? [] : FALLBACK_AUTHOR;
    return author;
  }
  /** One git job at a time per repo. */
  function serial(abs, job) {
    const next = (chains.get(abs) ?? Promise.resolve()).then(job, job);
    chains.set(abs, next.catch(() => {}));
    return next;
  }
  async function commitAll(abs, message) {
    if (!usable) return { committed: false };
    await beforeCommit?.(abs);
    const added = await runGit(abs, ["add", "-A"]);
    if (off(added) || added.code !== 0) return { committed: false, error: added.stderr.trim() || undefined };
    const staged = await runGit(abs, ["diff", "--cached", "--quiet"]);
    if (staged.code === 0) return { committed: false };
    const done = await runGit(abs, [...(await authorArgs(abs)), "commit", "-q", "--no-verify", "-m", message]);
    if (done.code !== 0) {
      log.warn?.(`[zen-studio] git commit in ${abs} failed: ${done.stderr.trim()}`);
      return { committed: false, error: done.stderr.trim() };
    }
    return { committed: true };
  }

  async function ensure(abs, message) {
    if (!usable) return { created: false };
    return serial(abs, async () => {
      try {
        await fsp.lstat(path.join(abs, ".git"));
        return { created: false };
      } catch {
        // not a repo yet
      }
      const ignore = path.join(abs, ".gitignore");
      try {
        await fsp.lstat(ignore);
      } catch {
        await fsp.writeFile(ignore, GITIGNORE, "utf8");
      }
      const init = await runGit(abs, ["init", "-q", "-b", "main"]);
      if (off(init)) return { created: false };
      if (init.code !== 0) {
        log.warn?.(`[zen-studio] git init in ${abs} failed: ${init.stderr.trim()}`);
        return { created: false };
      }
      await commitAll(abs, message);
      return { created: true };
    });
  }

  function commitPending(abs) {
    const entry = pending.get(abs);
    if (!entry) return Promise.resolve({ committed: false });
    clearTimeout(entry.timer);
    pending.delete(abs);
    return serial(abs, () => commitAll(abs, commitMessage(entry.notes)));
  }

  return {
    ensure,
    touch(abs, note) {
      if (!usable) return;
      const entry = pending.get(abs) ?? { notes: [], timer: null };
      entry.notes.push(note);
      clearTimeout(entry.timer);
      entry.timer = setTimeout(() => { void commitPending(abs); }, delay);
      entry.timer.unref?.();
      pending.set(abs, entry);
    },
    /** Commits `abs` now (or every repo with pending notes). */
    flush(abs) {
      return abs ? commitPending(abs) : Promise.all([...pending.keys()].map(commitPending));
    },
    /** True while `abs` has saves waiting for their commit. */
    pending: (abs) => pending.has(abs),
    /** Drops `abs`'s pending notes without committing (its folder is about to move). */
    forget(abs) {
      clearTimeout(pending.get(abs)?.timer);
      pending.delete(abs);
    },
    close() {
      return Promise.all([...pending.keys()].map(commitPending));
    },
  };
}
