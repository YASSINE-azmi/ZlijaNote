import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { confirm, notify } from "../feedback";
import type { NoteResponse } from "../notes";
import { timeAgo } from "../time";

interface TrashDialogProps {
  projectPath: string;
  onClose: () => void;
  /** A note came back to `notes/` (or the Trash changed), so the sidebar re-reads its lists. */
  onChanged: () => void;
}

/** Notes in the project's `trash/`: restore them, or delete them forever (RFC-0009). */
export default function TrashDialog({ projectPath, onClose, onChanged }: TrashDialogProps) {
  const [notes, setNotes] = useState<NoteResponse[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () =>
    invoke<NoteResponse[]>("list_trash", { request: { projectPath } })
      .then(setNotes)
      .catch((err) => setError(String(err)));

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => void load(), [projectPath]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [busy, onClose]);

  const act = async (command: "restore_note" | "delete_note_forever", note: NoteResponse) => {
    if (command === "delete_note_forever") {
      const sure = await confirm({
        title: "Delete forever",
        message: `Delete "${note.title}" and all its saved versions forever? This cannot be undone.`,
        confirmLabel: "Delete forever",
        danger: true,
      });
      if (!sure) return;
    }
    setBusy(true);
    setError(null);
    try {
      await invoke(command, { request: { notePath: note.path } });
      await load();
      onChanged();
      notify(command === "restore_note" ? `Restored "${note.title}"` : `Deleted "${note.title}" forever`);
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 p-5 backdrop-blur-[0.0625rem]"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="trash-title"
        className="flex max-h-[80vh] w-full max-w-[36.875rem] flex-col rounded-2xl bg-page p-5 font-mono text-ink shadow-2xl"
      >
        <header className="flex items-center justify-between">
          <h2 id="trash-title" className="text-[1.25rem] font-medium">
            Trash
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close Trash"
            className="cursor-pointer rounded transition-colors hover:bg-hover"
          >
            <img src="/assets/ui/close.svg" alt="" width={36} height={36} className="dark:hidden" />
            <img src="/assets/ui/close-dark.svg" alt="" width={36} height={36} className="hidden dark:block" />
          </button>
        </header>
        <p className="mt-1 text-[0.875rem] text-ink-soft">Deleted notes stay here until you delete them forever.</p>

        {error && (
          <p role="alert" className="mt-2 rounded-lg bg-red-100 px-3 py-1 text-sm text-red-800">
            {error}
          </p>
        )}

        <ul className="mt-3 flex min-h-0 flex-col gap-2 overflow-y-auto">
          {notes?.length === 0 && <li className="text-sm text-muted">The Trash is empty.</li>}
          {notes?.map((note) => (
            <li key={note.path} className="flex items-center gap-3 rounded-lg border border-line px-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.9375rem] font-medium">{note.title}</span>
                <span className="text-[0.75rem] text-muted">Updated {timeAgo(note.updatedAt)}</span>
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={() => act("restore_note", note)}
                className="h-[1.625rem] shrink-0 cursor-pointer rounded-lg bg-primary px-3 text-[0.8125rem] font-bold text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-50"
              >
                Restore
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => act("delete_note_forever", note)}
                className="h-[1.625rem] shrink-0 cursor-pointer rounded-lg px-2 text-[0.8125rem] text-red-700 underline transition-colors hover:bg-hover disabled:opacity-50 dark:text-red-400"
              >
                Delete forever
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
