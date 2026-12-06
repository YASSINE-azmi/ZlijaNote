import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import Preview from "./Preview";
import type { NoteResponse } from "../notes";
import { timeAgo } from "../time";

interface NoteVersion {
  fileName: string;
  savedAt: string;
}

interface HistoryDialogProps {
  notePath: string;
  /** The note folder's zlija:// URL, so versions show their images. */
  baseUrl: string;
  /** Unsaved changes would be replaced by the restored version, so restoring waits. */
  dirty: boolean;
  onClose: () => void;
  onRestored: (note: NoteResponse) => void;
}

/** The last 30 versions of a note: look at one, restore it (RFC-0009). */
export default function HistoryDialog({ notePath, baseUrl, dirty, onClose, onRestored }: HistoryDialogProps) {
  const [versions, setVersions] = useState<NoteVersion[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [parts, setParts] = useState<{ html: string; css: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    invoke<NoteVersion[]>("list_note_history", { request: { notePath } })
      .then((list) => {
        setVersions(list);
        setSelected(list[0]?.fileName ?? null);
      })
      .catch((err) => setError(String(err)));
  }, [notePath]);

  useEffect(() => {
    if (!selected) return;
    setParts(null);
    invoke<{ html: string; css: string }>("open_note_version", { request: { notePath, fileName: selected } })
      .then(setParts)
      .catch((err) => setError(String(err)));
  }, [notePath, selected]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [busy, onClose]);

  const restore = async () => {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      onRestored(await invoke<NoteResponse>("restore_note_version", { request: { notePath, fileName: selected } }));
    } catch (err) {
      setError(String(err));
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
        aria-labelledby="history-title"
        className="flex h-[min(80vh,100%)] w-full max-w-[62.5rem] flex-col rounded-2xl bg-page p-5 font-mono text-ink shadow-2xl"
      >
        <header className="flex items-center justify-between">
          <h2 id="history-title" className="text-[1.25rem] font-medium">
            History
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close history"
            className="cursor-pointer rounded transition-colors hover:bg-hover"
          >
            <img src="/assets/ui/close.svg" alt="" width={36} height={36} className="dark:hidden" />
            <img src="/assets/ui/close-dark.svg" alt="" width={36} height={36} className="hidden dark:block" />
          </button>
        </header>
        <p className="mt-1 text-[0.875rem] text-ink-soft">
          The last 30 saved versions. Restoring keeps the current note as a new version first.
        </p>

        {error && (
          <p role="alert" className="mt-2 rounded-lg bg-red-100 px-3 py-1 text-sm text-red-800">
            {error}
          </p>
        )}

        <div className="mt-3 flex min-h-0 flex-1 gap-4">
          <ul aria-label="Saved versions" className="w-[13.75rem] shrink-0 overflow-y-auto">
            {versions?.length === 0 && <li className="text-sm text-muted">No saved versions yet.</li>}
            {versions?.map((version) => (
              <li key={version.fileName}>
                <button
                  type="button"
                  aria-current={version.fileName === selected}
                  onClick={() => setSelected(version.fileName)}
                  className={`w-full cursor-pointer rounded-lg px-3 py-2 text-left text-[0.8125rem] transition-colors hover:bg-hover ${
                    version.fileName === selected ? "bg-neutral font-bold" : ""
                  }`}
                >
                  {new Date(version.savedAt).toLocaleString()}
                  <span className="block text-[0.6875rem] font-normal text-muted">{timeAgo(version.savedAt)}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="flex min-w-0 flex-1 overflow-hidden rounded-[0.75rem] border border-line">
            {parts && <Preview html={parts.html} css={parts.css} baseUrl={baseUrl} onLink={() => {}} />}
          </div>
        </div>

        <footer className="mt-4 flex items-center justify-end gap-4">
          {dirty && <span className="text-[0.8125rem] text-ink-soft">Save your changes first to restore a version.</span>}
          <button
            type="button"
            onClick={restore}
            disabled={!selected || dirty || busy}
            className="h-[1.875rem] cursor-pointer rounded-lg bg-primary px-4 text-[1rem] font-bold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Restoring…" : "Restore this version"}
          </button>
        </footer>
      </section>
    </div>
  );
}
