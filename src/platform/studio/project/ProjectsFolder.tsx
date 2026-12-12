import { useEffect, useState } from "react";
import { Button } from "../../../components/Button";
import { Dialog } from "../../../components/Dialog";
import { InputField } from "../../../components/Input";
import { Text } from "../../../components/Text";
import { authorized } from "../api";

/*
 * Where the projects are (docs/research/studio-project-repos-2026-12-08.md, user 2026-12-08): each one is its own git
 * repo in a folder outside Zen-DS, which an admin can change. GET/POST /__zen-studio/projects/root on the dev server.
 */
type Root = { dir: string; fixed: boolean };

async function readRoot(): Promise<Root | null> {
  if (!import.meta.env.DEV) return null;
  const reply = await authorized<{ dir?: unknown; fixed?: unknown }>("/projects/root").catch(() => null);
  return reply?.status === 200 && typeof reply.body?.dir === "string" ? { dir: reply.body.dir, fixed: reply.body.fixed === true } : null;
}

/** "~/Documents/Zen-Projects" for a folder under the home folder (its path starts /Users/<name>/ or /home/<name>/). */
const short = (dir: string) => dir.replace(/^\/(?:Users|home)\/[^/]+(?=\/|$)/, "~");

export function ProjectsFolder({ admin }: { admin: boolean }) {
  const [root, setRoot] = useState<Root | null>(null);
  const [editing, setEditing] = useState(false);
  useEffect(() => { void readRoot().then(setRoot); }, []);
  if (!root) return null;
  return (
    <div className="studio-projects__folder">
      <Text as="p" textStyle="Caption/Regular" tone="light">
        Each project is its own git repo in <code>{short(root.dir)}</code>. Studio commits your saves there; Push in a project's settings sends them to its repo.
      </Text>
      {admin && !root.fixed ? <Button level="tertiary" size="sm" onClick={() => setEditing(true)}>Change folder</Button> : null}
      {editing ? <ChangeFolderDialog dir={root.dir} onClose={() => setEditing(false)} /> : null}
    </div>
  );
}

function ChangeFolderDialog({ dir, onClose }: { dir: string; onClose: () => void }) {
  const [value, setValue] = useState(dir);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const change = async () => {
    const next = value.trim();
    if (!next || next === dir) { onClose(); return; }
    setBusy(true);
    const reply = await authorized<{ ok?: unknown; error?: unknown }>("/projects/root", { dir: next }).catch(() => null);
    setBusy(false);
    if (reply?.status === 200 && reply.body?.ok !== false) {
      // Projects and pages come from the new folder: start over from it.
      window.location.reload();
      return;
    }
    setError(typeof reply?.body?.error === "string" ? reply.body.error : "The dev server did not answer");
  };
  return (
    <Dialog
      open
      onOpenChange={(next) => { if (!next) onClose(); }}
      title="Projects folder"
      description="Studio opens the projects in this folder. Projects stay where they are: move a project's folder yourself to take it along."
      primaryAction={{ label: busy ? "Changing…" : "Change folder", disabled: busy, onClick: () => { void change(); } }}
      secondaryAction={{ label: "Cancel" }}
    >
      <InputField label="Folder" value={value} error={error ?? undefined} autoFocus onChange={(event) => { setValue(event.target.value); setError(null); }} />
    </Dialog>
  );
}
