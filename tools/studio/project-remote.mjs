// Connect repo (user 2026-12-12, "Làm Kết nối repo"): a project repo's remote and its Push button. The user pastes the
// address of a repo they made (GitHub, GitLab, their own server); Studio keeps it as `origin` and pushes only when they
// press Push, signing in with this computer's own git credentials (keychain, credential helper, SSH key). Studio never
// stores a password or token, never creates a remote repo and never pulls.
//
//   checkRemoteUrl(url) → the trimmed address, or throws ProjectsError
//   remoteStatus(abs) → { git, branch, url, pushed, ahead }
//   connectRemote(abs, url) / disconnectRemote(abs) / pushRepo(abs) → remoteStatus(abs)
//
// `allowLocal` (selftest only) takes a folder path as the address, so a bare repo on disk can stand in for a server.
import fs from "node:fs";
import path from "node:path";
import { ProjectsError } from "./projects-folder.mjs";
import { runGit } from "./project-git.mjs";

const REMOTE = "origin";
const PUSH_TIMEOUT = 120_000;
/** git@github.com:you/project.git */
const SCP_LIKE = /^[\w.-]+@[\w.-]+:(?!\/)[\w./~-]+$/;
const EXAMPLE = "https://github.com/you/project.git";

const hasGit = (abs) => {
  try {
    return fs.lstatSync(path.join(abs, ".git")).isDirectory();
  } catch {
    return false;
  }
};

/** An HTTPS or SSH address with no password or token in it; anything else (a file path, ext::, an option) throws. */
export function checkRemoteUrl(url, { allowLocal = false } = {}) {
  const value = typeof url === "string" ? url.trim() : "";
  if (!value) throw new ProjectsError("invalid", `Paste the repo's address, like ${EXAMPLE}`);
  if (value.length > 400 || /[\s\0]/.test(value) || value.startsWith("-")) throw new ProjectsError("invalid", `That isn't a repo address. Paste one like ${EXAMPLE}`);
  if (allowLocal && value.startsWith("/")) return value;
  if (SCP_LIKE.test(value)) return value;
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new ProjectsError("invalid", `That isn't a repo address. Paste one like ${EXAMPLE}`);
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "ssh:") throw new ProjectsError("invalid", `Use an HTTPS or SSH address, like ${EXAMPLE}`);
  if (!parsed.hostname || parsed.pathname.length < 2) throw new ProjectsError("invalid", `Add the repo's path, like ${EXAMPLE}`);
  if (parsed.password || (parsed.protocol === "https:" && parsed.username)) throw new ProjectsError("invalid", "Leave the password or token out: git signs in with this computer's own credentials");
  return value;
}

/** The host for messages ("github.com"). */
function hostOf(url) {
  if (SCP_LIKE.test(url)) return url.slice(url.indexOf("@") + 1, url.indexOf(":"));
  try {
    return new URL(url).hostname || url;
  } catch {
    return url;
  }
}

const count = (result) => (result.code === 0 ? Number.parseInt(result.stdout.trim(), 10) || 0 : 0);

export async function remoteStatus(abs) {
  if (!hasGit(abs)) return { git: false };
  const branch = (await runGit(abs, ["branch", "--show-current"])).stdout.trim() || null;
  const url = await runGit(abs, ["remote", "get-url", REMOTE]);
  if (url.code !== 0) return { git: true, branch, url: null, pushed: false, ahead: 0 };
  const upstream = await runGit(abs, ["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}"]);
  const pushed = upstream.code === 0;
  // Commits the remote hasn't had from here: since the last push, or all of them before the first.
  const ahead = count(await runGit(abs, ["rev-list", "--count", pushed ? "@{u}..HEAD" : "HEAD"]));
  return { git: true, branch, url: url.stdout.trim(), pushed, ahead };
}

/** Keeps `url` as origin. Another address starts over: its old tracking and upstream go with the old remote. */
export async function connectRemote(abs, url, { allowLocal = false } = {}) {
  const address = checkRemoteUrl(url, { allowLocal });
  if (!hasGit(abs)) throw new ProjectsError("invalid", "This project has no git history yet: save it once, then connect");
  const current = await runGit(abs, ["remote", "get-url", REMOTE]);
  if (current.code === 0 && current.stdout.trim() === address) return remoteStatus(abs);
  if (current.code === 0) await runGit(abs, ["remote", "remove", REMOTE]);
  const added = await runGit(abs, ["remote", "add", REMOTE, address]);
  if (added.code !== 0) throw new ProjectsError("invalid", added.stderr.trim() || "git could not add the remote");
  return remoteStatus(abs);
}

export async function disconnectRemote(abs) {
  if (!hasGit(abs)) return { git: false };
  const current = await runGit(abs, ["remote", "get-url", REMOTE]);
  if (current.code === 0) await runGit(abs, ["remote", "remove", REMOTE]);
  return remoteStatus(abs);
}

/**
 * `git push -u origin <branch>` with no prompt to answer (a terminal prompt or SSH passphrase would hang the dev
 * server): git fails at once when this computer has no credentials for the host, and the message says what to do.
 * Only HTTPS and SSH transports run (file:// too for the selftest's local remote).
 */
export async function pushRepo(abs, { allowLocal = false } = {}) {
  const status = await remoteStatus(abs);
  if (!status.git) throw new ProjectsError("invalid", "This project has no git history yet");
  if (!status.url) throw new ProjectsError("invalid", "Connect a repo first");
  if (!status.branch) throw new ProjectsError("invalid", "The repo isn't on a branch: check it out with git first");
  const env = { ...process.env, GIT_TERMINAL_PROMPT: "0" };
  const sshCommand = await runGit(abs, ["config", "--get", "core.sshCommand"]);
  if (!env.GIT_SSH_COMMAND && sshCommand.code !== 0) env.GIT_SSH_COMMAND = "ssh -o BatchMode=yes";
  const protocols = ["-c", "protocol.allow=never", "-c", "protocol.https.allow=always", "-c", "protocol.ssh.allow=always"];
  if (allowLocal) protocols.push("-c", "protocol.file.allow=always");
  const done = await runGit(abs, [...protocols, "push", "-u", REMOTE, status.branch], { env, timeout: PUSH_TIMEOUT });
  if (done.code !== 0) throw pushError(done, hostOf(status.url));
  return remoteStatus(abs);
}

function pushError(result, host) {
  const text = result.stderr;
  if (result.timedOut) return new ProjectsError("invalid", `The push to ${host} took over 2 minutes and was stopped. Try again`);
  if (/\[rejected\]|non-fast-forward|fetch first/.test(text)) return new ProjectsError("stale", `${host} has commits this project doesn't. Push to an empty repo, or bring them in with git pull first`);
  if (/Repository not found|does not appear to be a git repository|not found/i.test(text)) return new ProjectsError("not-found", `No repo at that address on ${host}, or this computer can't see it`);
  if (/Authentication failed|could not read Username|terminal prompts disabled|Permission denied|403|401/i.test(text)) return new ProjectsError("forbidden", `git couldn't sign in to ${host}. Sign in once with git on this computer (or add an SSH key), then push again`);
  if (/Could not resolve host|unable to access|Connection refused|timed out/i.test(text)) return new ProjectsError("invalid", `Couldn't reach ${host}. Check the address and your connection`);
  const last = text.trim().split("\n").filter(Boolean).pop();
  return new ProjectsError("invalid", last ? `git: ${last}` : "The push failed");
}
