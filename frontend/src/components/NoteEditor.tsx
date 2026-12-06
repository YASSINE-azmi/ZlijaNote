import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import CodeEditor from "./CodeEditor";
import type { NoteResponse } from "../notes";
import { timeAgo } from "../time";

interface NoteEditorProps {
  notePath: string;
  onDirtyChange: (dirty: boolean) => void;
  onSaved: (note: NoteResponse) => void;
}

interface OpenNoteResponse {
  note: NoteResponse;
  html: string;
  css: string;
}

type Tab = "Code" | "Preview" | "Visual";
type Language = "html" | "css";

const TABS: { label: Tab; hint: string }[] = [
  { label: "Code", hint: "" },
  { label: "Preview", hint: "" },
  { label: "Visual", hint: "The visual editor comes in milestone 7" },
];

/** Save this long after the last keystroke (RFC-0005). */
const AUTO_SAVE_DELAY_MS = 3_000;

/**
 * The Preview document. The iframe is sandboxed without scripts, and this CSP blocks every
 * network request, so a note can neither run code nor reach the internet. `<base
 * target="_blank">` sends links to a new window, which the sandbox refuses (links come in
 * milestone 8).
 */
function previewDocument(html: string, css: string) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">
<base target="_blank"><style>${css}</style></head><body>${html}</body></html>`;
}

export default function NoteEditor({ notePath, onDirtyChange, onSaved }: NoteEditorProps) {
  const [note, setNote] = useState<NoteResponse | null>(null);
  const [html, setHtml] = useState("");
  const [css, setCss] = useState("");
  const [saved, setSaved] = useState({ html: "", css: "" });
  const [tab, setTab] = useState<Tab>("Code");
  const [language, setLanguage] = useState<Language>("html");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [, setTick] = useState(0);

  const dirty = note !== null && (html !== saved.html || css !== saved.css);

  useEffect(() => {
    setNote(null);
    setError(null);
    invoke<OpenNoteResponse>("open_note", { request: { notePath } })
      .then((opened) => {
        setNote(opened.note);
        setHtml(opened.html);
        setCss(opened.css);
        setSaved({ html: opened.html, css: opened.css });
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
    const sent = { html, css };
    setBusy(true);
    setError(null);
    try {
      const savedNote = await invoke<NoteResponse>("save_note", { request: { notePath, ...sent } });
      setNote(savedNote);
      setSaved(sent);
      onSaved(savedNote);
    } catch (err) {
      // Invalid HTML/CSS: the file on disk is untouched and the text stays in the editor.
      setError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const saveRef = useRef(save);
  saveRef.current = save;

  // Auto-save once typing stops. A failed save is not retried until the text changes again.
  useEffect(() => {
    if (!dirty || busy) return;
    const id = window.setTimeout(() => saveRef.current(), AUTO_SAVE_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [html, css, dirty, busy]);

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

  const switchTo = (next: { tab?: Tab; language?: Language }) => {
    save();
    if (next.tab) setTab(next.tab);
    if (next.language) setLanguage(next.language);
  };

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
                : dirty && error
                  ? "Not saved · fix the problems below"
                  : dirty
                    ? "Unsaved changes"
                    : `Saved · ${timeAgo(note.updatedAt)}`}
          </p>
        </div>

        <div role="tablist" aria-label="Editor mode" className="flex h-[50px] shrink-0 items-center rounded-full bg-neutral">
          {TABS.map(({ label, hint }) => (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={tab === label}
              disabled={label === "Visual"}
              title={hint || undefined}
              onClick={() => switchTo({ tab: label })}
              className={`h-full rounded-full px-5 text-[20px] font-bold tracking-[-0.8px] ${
                tab === label
                  ? "bg-primary text-on-primary"
                  : "cursor-pointer enabled:hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50"
              }`}
            >
              {label}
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
        <p
          role="alert"
          className="mx-[10px] mb-2 max-h-32 overflow-y-auto whitespace-pre-line rounded-lg bg-red-100 px-4 py-2 text-sm text-red-800"
        >
          {error}
        </p>
      )}

      <div className="mb-[24px] ml-[10px] mr-[10px] flex min-h-0 flex-1 flex-col overflow-hidden rounded-[12px] bg-field">
        {tab === "Code" && note !== null && (
          <>
            <div role="tablist" aria-label="Code language" className="flex shrink-0 gap-1 px-[10px] pt-[8px]">
              {(["html", "css"] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  role="tab"
                  aria-selected={language === lang}
                  onClick={() => switchTo({ language: lang })}
                  className={`h-6 cursor-pointer rounded-lg px-3 text-[12px] font-bold ${
                    language === lang ? "bg-primary text-on-primary" : "bg-neutral hover:bg-hover"
                  }`}
                >
                  {lang.toUpperCase()}
                </button>
              ))}
            </div>
            <CodeEditor
              key={`${notePath}:${language}`}
              language={language}
              initialValue={language === "html" ? html : css}
              onChange={language === "html" ? setHtml : setCss}
            />
          </>
        )}
        {tab === "Preview" && note !== null && <Preview html={html} css={css} />}
      </div>
    </main>
  );
}

function Preview({ html, css }: { html: string; css: string }) {
  const [reloads, setReloads] = useState(0);
  const loads = useRef(0);

  return (
    <iframe
      key={reloads}
      title="Note preview"
      sandbox=""
      srcDoc={previewDocument(html, css)}
      // A second load means the frame navigated away (e.g. a link with target="_self"):
      // put the note back. shortcut: the other page is still fetched once (scripts stay
      // blocked by the sandbox); handle links properly in milestone 8.
      onLoad={() => {
        loads.current += 1;
        if (loads.current > 1) {
          loads.current = 0;
          setReloads((n) => n + 1);
        }
      }}
      className="h-full w-full flex-1 bg-white"
    />
  );
}
