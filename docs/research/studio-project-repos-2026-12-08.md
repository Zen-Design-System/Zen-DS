# Studio: one git repo per project (2026-12-08)

The user, 2026-12-08: "Mỗi dự án nên có repo riêng". Clarified the same day (AskUserQuestion): **Studio projects**
(not splitting Zen-DS), each in its own repo **outside Zen-DS**, **local git first** (no GitHub token, the user adds a
remote and pushes), holding the **Studio files plus a runnable Vite + `@zen-ds/react` app**.

## Before

- Pages sat flat in `Zen-DS/.zen-studio/pages/<id>.zen.tsx`; the header line names the project (`"project":"abc"`).
- `.zen-studio/projects/<id>/` held only `project.json`, `theme.css`, `fonts/`.
- All of `.zen-studio/` is gitignored inside Zen-DS: no history, and every Zen-DS checkout or worktree saw another set.

## After

The projects root is, first match wins:

1. `ZEN_STUDIO_PROJECTS_DIR` (relative to the Zen-DS root; the E2E server's own folder);
2. `projectsRoot` in `~/.zen-studio/settings.json` (Studio › Projects › Change folder writes it);
3. `~/Documents/Zen-Projects`.

Each project is one folder there and one git repo:

```
<root>/<project-id>/
  project.json  theme.css  fonts/          the project (unchanged formats)
  pages/<page>.zen.tsx                     its pages (+ .comments.json, .figma-base.json beside each)
  pages/assets/<photo>                     the uploaded photos its pages use
  package.json .npmrc index.html vite.config.ts tsconfig.json
  src/main.tsx src/App.tsx src/pages/*.tsx src/assets/*   the app, generated from the pages
  README.md .gitignore
  .trash/                                  pages and photos moved out (gitignored; git history keeps them too)
```

- **Drafts** (pages with no project, or a project the root lacks) stay in `Zen-DS/.zen-studio/pages/`.
- **HTTP API unchanged** (`/pages*`, `/projects*`): the server routes each page by its header's project. A page whose
  project changes moves (with its comments, Figma bases and photos) to the other folder. Page ids stay unique across
  drafts and every repo.
- **Photos:** uploads land in the drafts pool (`.zen-studio/pages/assets/`) as before; a page saved into a repo copies
  the photos it names (`zen-asset:<id>`) into `pages/assets/`. Reads look in the pool, then the repos.
- **Trash a project:** its pages go back to Drafts (as before), then the repo folder moves to `<root>/.trash/`.
- **Git:** a repo is created (`git init -b main`, `.gitignore`, first commit) when the project is. Saves are committed
  10 s after the last write to that project ("Studio: edit Home, Settings"), and on server close. The author is the
  user's git config, else "Zen Studio". Studio adds a remote and pushes only on the user's Connect and Push (below). `ZEN_STUDIO_GIT=0` turns commits off (the
  E2E server); no `git` on PATH → files only, one warning.
- **App:** before each commit the app files are regenerated from the pages (`compileReact`, the export's compiler):
  one component per page in `src/pages/`, `src/App.tsx` picks a page from the URL hash, `theme.css` is imported and the
  provider takes the project's modes. `src/main.tsx` is written once (the developer's to change). `.npmrc` points
  `@zen-ds` at `https://npm.dizai.studio/` (no key or token, AGENTS.consumer.md).
- **Move from `.zen-studio/projects/`:** on server start each old project without a repo at the root is copied there
  with its pages, comments, Figma bases and photos, committed "Import from Zen-DS .zen-studio", and the originals move
  to `.zen-studio/trash/moved-to-repos-<stamp>/` (nothing deleted). Runs once per project.

- **Connect repo (2026-12-12, user "Làm Kết nối repo"):** Project settings › General › Repo. An admin pastes the
  address of a repo they made (HTTPS or SSH; a password or token in it is refused) and Studio keeps it as `origin`;
  Push commits waiting saves and runs `git push -u origin <branch>` with the computer's own git credentials, never a
  prompt. The section shows "Not pushed yet", "N commits to push" or "Up to date with <host>"; a rejected push (the
  remote has other commits), a failed sign-in or an unreachable host each say what to do. Another address starts over;
  Disconnect removes `origin`. `project-remote.mjs`, `projectRemote.ts`.

## Not in scope

Creating GitHub repos, storing tokens, pull or sync from Studio; the cloud copy (collaboration GĐ 2, PocketBase) and the hosted Studio, which have
no dev server; Drafts as a repo.
