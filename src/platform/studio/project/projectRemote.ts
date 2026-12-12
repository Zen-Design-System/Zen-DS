import { authorized } from "../api";

/*
 * Connect repo (user, 2026-12-12: "Làm Kết nối repo"): Project settings › General › Repo. Each project is a local git
 * repo (tools/studio/project-repos.mjs); here its admin pastes the address of a repo they made and pushes to it. The dev
 * server keeps the address as `origin` and pushes with this computer's own git credentials (tools/studio/project-remote.mjs):
 * no password or token passes through Studio. GET /projects/remote, POST /projects/remote and /projects/push.
 */

export type ProjectRemote = {
  /** false: this server saves projects without git (ZEN_STUDIO_GIT=0, no git on PATH). */
  git: boolean;
  branch: string | null;
  url: string | null;
  /** The branch has been pushed (it tracks the remote's). */
  pushed: boolean;
  /** Commits the remote hasn't had from here. */
  ahead: number;
  /** A save still waiting for its commit (Push commits it first). */
  pending: boolean;
  /** The repo folder. */
  dir: string;
};
export type RemoteAnswer = { remote: ProjectRemote } | { error: string };

/** A push talks to the server over the network: up to the dev server's own 2-minute stop, and a little more. */
const PUSH_TIMEOUT = 130_000;

function remoteOf(body: unknown): ProjectRemote | null {
  const row = body as Partial<ProjectRemote> | null;
  if (!row || typeof row.git !== "boolean" || typeof row.dir !== "string") return null;
  return {
    git: row.git,
    branch: typeof row.branch === "string" ? row.branch : null,
    url: typeof row.url === "string" ? row.url : null,
    pushed: row.pushed === true,
    ahead: typeof row.ahead === "number" ? row.ahead : 0,
    pending: row.pending === true,
    dir: row.dir,
  };
}

function answerOf(reply: Awaited<ReturnType<typeof authorized<unknown>>>): RemoteAnswer {
  const remote = reply?.status === 200 ? remoteOf(reply.body) : null;
  if (remote) return { remote };
  const error = (reply?.body as { error?: unknown } | null)?.error;
  return { error: typeof error === "string" ? error : "The dev server did not answer" };
}

export async function readRemote(project: string): Promise<ProjectRemote | null> {
  if (!import.meta.env.DEV) return null;
  const reply = await authorized<unknown>(`/projects/remote?project=${encodeURIComponent(project)}`).catch(() => null);
  return reply?.status === 200 ? remoteOf(reply.body) : null;
}

/** Keeps `url` as the project's remote; an empty one disconnects it. */
export async function connectRemote(project: string, url: string): Promise<RemoteAnswer> {
  return answerOf(await authorized<unknown>("/projects/remote", { project, url }).catch(() => null));
}

export async function pushProject(project: string): Promise<RemoteAnswer> {
  return answerOf(await authorized<unknown>("/projects/push", { project }, PUSH_TIMEOUT).catch(() => null));
}

/** "github.com" for https://github.com/you/acme.git or git@github.com:you/acme.git. */
export function remoteHost(url: string): string {
  const scp = /^[\w.-]+@([\w.-]+):/.exec(url);
  if (scp) return scp[1];
  try {
    return new URL(url).hostname || url;
  } catch {
    return url;
  }
}
