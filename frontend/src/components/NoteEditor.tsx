import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { NoteResponse } from "../notes";
import { timeAgo } from "../time";

interface NoteEditorProps {
  notePath: string;
  onDirtyChange: (dirty: boolean) => void;
  onSaved: (note: NoteResponse) => void;
}

interface OpenNoteResponse {
  note: NoteResponse;
  content: string;
}

const TABS = [
  { label: "Code", enabled: true, hint: "" },
  { label: "Preview", enabled: false, hint: "Preview comes in milestone 6" },
  { label: "Visual", enabled: false, hint: "The visual editor comes in milestone 7" },
];

export default function NoteEditor({ notePath, onDirtyChange, onSaved }: NoteEditorProps) {
  const [note, setNote] = useState<NoteResponse | null>(null);
  const [content, setContent] = useState("");
  const [savedContent, setSavedContent] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [, setTick] = useState(0);
  const gutterRef = useRef<HTMLDivElement>(null);

  const dirty = note !== null && content !== savedContent;

  useEffect(() => {
    setNote(null);
    setError(null);
    invoke<OpenNoteResponse>("open_note", { request: { notePath } })
      .then((opened) => {
        setNote(opened.note);
        setContent(opened.content);
        setSavedContent(opened.content);
      })
      .catch((err) => setError(String(err)));
  }, [notePath]);

  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);

  // Re-render every 30 s so "Saved · 2 minutes ago" stays current.
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const save = async () => {
    if (!dirty || busy) return;
    setBusy(true);
    setError(null);
    try {
      await invoke<NoteResponse>("save_note", { request: { notePath, content } });
      // Re-read the file so the editor shows exactly what is on disk (new updated date).
      const reopened = await invoke<OpenNoteResponse>("open_note", { request: { notePath } });
      setNote(reopened.note);
      setContent(reopened.content);
      setSavedContent(reopened.content);
      onSaved(reopened.note);
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        saveRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const lineCount = content.split("\n").length;

  return (
    <main className="flex h-screen min-w-0 flex-1 flex-col font-mono text-ink">
      <header className="flex h-[89px] shrink-0 items-center gap-6 pl-[33px] pr-[16px]">
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[32px] font-bold leading-tight">{note?.title ?? " "}</h1>
          <p className="text-[14px]" aria-live="polite">
            {note === null
              ? "Opening…"
              : busy
                ? "Saving…"
                : dirty
                  ? "Unsaved changes"
                  : `Saved · ${timeAgo(note.updatedAt)}`}
          </p>
        </div>

        <div role="tablist" aria-label="Editor mode" className="flex h-[50px] shrink-0 items-center rounded-full bg-neutral">
          {TABS.map((tab) => (
            <button
              key={tab.label}
              type="button"
              role="tab"
              aria-selected={tab.label === "Code"}
              disabled={!tab.enabled}
              title={tab.hint || undefined}
              className={`h-full rounded-full px-5 text-[20px] font-bold tracking-[-0.8px] ${
                tab.label === "Code" ? "bg-primary text-on-primary" : "cursor-not-allowed opacity-50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex min-w-0 flex-1 items-center justify-end gap-4">
          <button
            type="button"
            onClick={save}
            disabled={!dirty || busy}
            className="h-[30px] shrink-0 cursor-pointer rounded-lg bg-primary px-4 text-[16px] font-bold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            Save
          </button>
          <span className="truncate text-[24px] font-bold tracking-[-0.96px]" title={notePath}>
            [ {note?.fileName ?? "…"} ]
          </span>
        </div>
      </header>

      {error && (
        <p role="alert" className="mx-[10px] mb-2 rounded-lg bg-red-100 px-4 py-2 text-sm text-red-800">
          {error}
        </p>
      )}

      <div className="mb-[24px] ml-[10px] mr-[10px] flex min-h-0 flex-1 overflow-hidden rounded-[12px] bg-field">
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="shrink-0 overflow-hidden py-[10px] pl-[14px] pr-3 text-right text-[14px] font-bold leading-[18px] tracking-[-0.56px] text-muted select-none"
        >
          {Array.from({ length: lineCount }, (_, i) => (
            <div key={i}>{i + 1}</div>
          ))}
        </div>
        <textarea
          aria-label="Note HTML source"
          value={content}
          onChange={(event) => setContent(event.target.value)}
          onScroll={(event) => {
            if (gutterRef.current) gutterRef.current.scrollTop = event.currentTarget.scrollTop;
          }}
          disabled={note === null}
          spellCheck={false}
          wrap="off"
          className="min-w-0 flex-1 resize-none bg-transparent py-[10px] pr-4 text-[14px] leading-[18px] text-ink outline-none"
        />
      </div>
    </main>
  );
}
