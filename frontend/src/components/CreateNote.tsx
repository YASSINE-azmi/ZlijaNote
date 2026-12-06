import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

import type { NoteResponse } from "../notes";

interface CreateNoteModalProps {
  projectName: string;
  projectPath: string;
  onClose: () => void;
  onNoteCreated: (note: NoteResponse) => void;
  /** Edit this note's title, description, and tags instead of creating one (RFC-0008). */
  existing?: NoteResponse;
  /** Edit mode only: moves the note to the Trash (RFC-0009). */
  onTrash?: () => Promise<void>;
}

export default function CreateNoteModal({
  projectName,
  projectPath,
  onClose,
  onNoteCreated,
  existing,
  onTrash,
}: CreateNoteModalProps) {
  const [name, setName] = useState(existing?.title ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [tags, setTags] = useState(existing?.tags.join(", ") ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [busy, onClose]);

  const handleCreate = async () => {
    if (!name.trim()) {
      setError("Please enter a note title.");
      return;
    }

    setBusy(true);
    setError(null);

    try {
      const note = existing
        ? await invoke<NoteResponse>("update_note_details", {
            request: { notePath: existing.path, title: name, description, tags: tags.split(",") },
          })
        : await invoke<NoteResponse>("create_note", {
            request: { projectPath, title: name, description },
          });
      onNoteCreated(note);
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const submitOnEnter = (event: { key: string }) => {
    if (event.key === "Enter" && !busy) {
      handleCreate();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 p-5 backdrop-blur-[0.0625rem]"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) {
          onClose();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-note-title"
        className="max-h-full w-full max-w-[36.875rem] overflow-y-auto rounded-2xl bg-page p-5 font-mono text-ink shadow-2xl"
      >
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-[0.6875rem]">
            <img src="/assets/ui/dialog-logo.svg" alt="" width={36} height={36} />
            <h2
              id="create-note-title"
              className="text-[1.25rem] font-medium leading-[2]"
            >
              {existing ? "Note details" : "New Note"}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close new note dialog"
            className="cursor-pointer rounded transition-colors hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            <img src="/assets/ui/close.svg" alt="" width={36} height={36} className="dark:hidden" />
            <img src="/assets/ui/close-dark.svg" alt="" width={36} height={36} className="hidden dark:block" />
          </button>
        </header>

        <p className="mt-[1.625rem] text-[1rem] leading-[1.5]">
          {existing
            ? "Title, description, and tags are saved in the note's <head>. The file name stays the same."
            : "Create a blank note, saved as a real .html file."}
        </p>

        <label htmlFor="note-title" className="mt-[0.625rem] block text-[1rem] leading-[2]">
          Title
        </label>
        <input
          id="note-title"
          autoFocus
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={submitOnEnter}
          placeholder="Rust Ownership"
          className="mt-[0.1875rem] h-[1.875rem] w-full max-w-[32.9375rem] rounded-lg border border-field-line bg-field px-[1.125rem] text-[1rem] outline-none placeholder:text-ink-faint focus:border-primary focus:ring-2 focus:ring-primary/15"
        />

        <label
          htmlFor="note-description"
          className="mt-[0.6875rem] block text-[1rem] leading-[2]"
        >
          Description — optional
        </label>
        <input
          id="note-description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          onKeyDown={submitOnEnter}
          placeholder="Moves, borrowing, and references."
          className="mt-[0.0625rem] h-[1.875rem] w-full max-w-[32.9375rem] rounded-lg border border-field-line bg-field px-[1.125rem] text-[1rem] outline-none placeholder:text-ink-faint focus:border-primary focus:ring-2 focus:ring-primary/15"
        />

        {existing ? (
          <>
            <label htmlFor="note-tags" className="mt-[0.6875rem] block text-[1rem] leading-[2]">
              Tags — separated by commas
            </label>
            <input
              id="note-tags"
              value={tags}
              onChange={(event) => setTags(event.target.value)}
              onKeyDown={submitOnEnter}
              placeholder="rust, ownership"
              className="mt-[0.0625rem] h-[1.875rem] w-full max-w-[32.9375rem] rounded-lg border border-field-line bg-field px-[1.125rem] text-[1rem] outline-none placeholder:text-ink-faint focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
          </>
        ) : (
          <p className="mt-[0.6875rem] text-[0.875rem] leading-[2] text-ink-soft">
            This note will be created in: <span className="font-medium">{projectName}</span>
          </p>
        )}

        {error && <p className="mt-2 text-sm text-red-600">Error: {error}</p>}

        {existing && onTrash && (
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onTrash();
              } catch (err) {
                setError(String(err));
                setBusy(false);
              }
            }}
            className="mt-3 cursor-pointer text-[0.875rem] text-red-700 underline disabled:cursor-not-allowed disabled:opacity-50 dark:text-red-400"
          >
            Move to Trash
          </button>
        )}

        <footer className="mt-[1.5rem] flex items-center justify-between pl-[5.3125rem] pr-[3.1875rem]">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="h-[1.875rem] w-[6.25rem] cursor-pointer rounded-lg bg-neutral text-[1rem] font-bold transition-colors hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleCreate}
            disabled={busy || !name.trim()}
            className="h-[1.875rem] w-[12.5rem] cursor-pointer rounded-lg bg-primary text-[1rem] font-bold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Saving..." : existing ? "Save Details" : "Create Note"}
          </button>
        </footer>
      </section>
    </div>
  );
}
