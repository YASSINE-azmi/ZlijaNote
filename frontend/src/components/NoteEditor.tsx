import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { confirm, notify } from "../feedback";
import { openUrl } from "@tauri-apps/plugin-opener";
import CodeEditor from "./CodeEditor";
import CreateNoteModal from "./CreateNote";
import HistoryDialog from "./HistoryDialog";
import Preview from "./Preview";
import VisualEditor from "./VisualEditor";
import { notesBaseUrl, projectOfNote } from "../assets";
import { resolveLink } from "../links";
import { onTablistKeyDown } from "../tabs";
import type { NoteResponse, TrashedNote } from "../notes";
import { timeAgo } from "../time";

interface NoteEditorProps {
  notePath: string;
  onDirtyChange: (dirty: boolean) => void;
  onSaved: (note: NoteResponse) => void;
  /** Open another note of this project (the app asks first if there are unsaved changes). */
  onOpenNote: (notePath: string) => void;
  /** The note moved to the Trash; the Project's pins may have changed. */
  onTrashed: (trashed: TrashedNote) => void;
  /** Changes when this note's details were edited elsewhere (the sidebar menu). */
  metaVersion?: number;
}

interface OpenNoteResponse {
  note: NoteResponse;
  html: string;
  css: string;
}

type Tab = "Code" | "Preview" | "Visual";
type Language = "html" | "css";

const TABS: Tab[] = ["Code", "Preview", "Visual"];

/** Save this long after the last keystroke (RFC-0005). */
const AUTO_SAVE_DELAY_MS = 3_000;

export default function NoteEditor({
  notePath,
  onDirtyChange,
  onSaved,
  onOpenNote,
  onTrashed,
  metaVersion = 0,
}: NoteEditorProps) {
  const [note, setNote] = useState<NoteResponse | null>(null);
  const [html, setHtml] = useState("");
  const [css, setCss] = useState("");
  const [saved, setSaved] = useState({ html: "", css: "" });
  const [tab, setTab] = useState<Tab>("Code");
  const [language, setLanguage] = useState<Language>("html");
  const [error, setError] = useState<string | null>(null);
  // Problems of a refused save, read from its message (RFC-0011, UX #3).
  const problems = parseProblems(error);
  const [jump, setJump] = useState<{ line: number; nonce: number } | null>(null);
  const [editingDetails, setEditingDetails] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  // Bumped after a version is restored: re-reads the file.
  const [reloadKey, setReloadKey] = useState(0);
  // Bumped each time the file has been read; the editors remount on it, so they start from
  // the text just read (they only take their text when they mount).
  const [loadCount, setLoadCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [, setTick] = useState(0);
  const [blocksPanel, setBlocksPanel] = useState<HTMLDivElement | null>(null);
  const [stylePanel, setStylePanel] = useState<HTMLDivElement | null>(null);
  const [panelTab, setPanelTab] = useState<"Blocks" | "Style">("Blocks");
  // Below 1440px the Components panel is a drawer over the canvas, opened on demand.
  const [componentsOpen, setComponentsOpen] = useState(false);
  useEffect(() => {
    if (tab !== "Visual" || localStorage.getItem("zn.componentsSeen")) return;
    localStorage.setItem("zn.componentsSeen", "1");
    if (window.matchMedia("(max-width: 89.99rem)").matches) setComponentsOpen(true);
  }, [tab]);

  const projectPath = projectOfNote(notePath);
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
        setLoadCount((n) => n + 1);
      })
      .catch((err) => setError(String(err)));
  }, [notePath, reloadKey]);

  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);

  // Details edited from the sidebar: refresh the header only; the text being edited stays.
  useEffect(() => {
    if (metaVersion === 0) return;
    invoke<OpenNoteResponse>("open_note", { request: { notePath } })
      .then((opened) => setNote(opened.note))
      .catch(() => {});
  }, [metaVersion, notePath]);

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

  const openLink = async (href: string) => {
    const target = resolveLink(href, notesBaseUrl(projectPath), projectPath);
    if (target.kind === "note") onOpenNote(target.notePath);
    else if (target.kind === "web") {
      const ok = await confirm({
        title: "Open link",
        message: `Open this link in your browser?\n\n${target.url}`,
        confirmLabel: "Open in browser",
      });
      if (ok) await openUrl(target.url).catch((err) => setError(String(err)));
    } else if (target.kind === "unsupported") {
      notify(`Link not opened: only links to other notes (./note.html) and web pages open.\n${target.href}`, {
        kind: "error",
      });
    }
  };

  const switchTo = (next: { tab?: Tab; language?: Language }) => {
    save();
    if (next.tab) setTab(next.tab);
    if (next.language) setLanguage(next.language);
  };

  return (
    <div className="flex h-screen min-w-0 flex-1 font-mono text-ink">
      <main className="@container flex h-screen min-w-0 flex-1 flex-col">
        <header className="flex min-h-[5.5625rem] shrink-0 flex-wrap items-center gap-x-6 gap-y-2 py-3 pl-[2.0625rem] pr-[1rem] @max-4xl:pl-[1rem]">
          <div className="min-w-[22rem] flex-1 @max-4xl:basis-full">
            <div className="flex min-w-0 items-center gap-3">
              <h1
                className="truncate text-[2rem] font-bold leading-tight @max-6xl:text-[1.75rem] @max-4xl:text-[1.5rem]"
                title={note ? `${note.title} — ${note.fileName}` : undefined}
              >
                {note?.title ?? " "}
              </h1>
              {note && (
                <button
                  type="button"
                  onClick={() => setEditingDetails(true)}
                  className="h-[1.5rem] shrink-0 cursor-pointer rounded-lg bg-neutral px-2 text-[0.75rem] font-bold transition-colors hover:bg-hover"
                >
                  Details
                </button>
              )}
              {note && (
                <button
                  type="button"
                  onClick={() => setShowHistory(true)}
                  className="h-[1.5rem] shrink-0 cursor-pointer rounded-lg bg-neutral px-2 text-[0.75rem] font-bold transition-colors hover:bg-hover"
                >
                  History
                </button>
              )}
            </div>
            <p className="text-[0.875rem]" aria-live="polite">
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

          <div role="tablist" aria-label="Editor mode" onKeyDown={onTablistKeyDown} className="flex h-[3.125rem] shrink-0 items-center rounded-full bg-neutral @max-4xl:h-[2.5rem]">
            {TABS.map((label) => (
              <button
                key={label}
                type="button"
                role="tab"
                aria-selected={tab === label}
                onClick={() => switchTo({ tab: label })}
                className={`h-full rounded-full px-5 text-[1.25rem] font-bold tracking-[-0.05rem] @max-4xl:px-4 @max-4xl:text-[1rem] ${
                  tab === label
                    ? "bg-primary text-on-primary"
                    : "cursor-pointer hover:bg-hover"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex shrink-0 items-center justify-end gap-4 @max-4xl:ml-auto">
            {tab === "Visual" && (
              <button
                type="button"
                onClick={() => setComponentsOpen((open) => !open)}
                aria-expanded={componentsOpen}
                className="hidden h-[1.875rem] shrink-0 cursor-pointer rounded-lg bg-neutral px-3 text-[1rem] font-bold transition-colors hover:bg-hover max-[90rem]:block"
              >
                Components
              </button>
            )}
            <button
              type="button"
              onClick={save}
              title="Save now (Ctrl+S) · notes also save by themselves"
              disabled={!dirty || busy}
              className="h-[1.875rem] shrink-0 cursor-pointer rounded-lg bg-primary px-4 text-[1rem] font-bold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              Save
            </button>
            <span className="truncate text-[1.5rem] font-bold tracking-[-0.06rem] @max-7xl:hidden" title={notePath}>
              [ {note?.fileName ?? "…"} ]
            </span>
          </div>
        </header>

        {error && problems.length > 0 && (
          <div
            role="alert"
            className="mx-[0.625rem] mb-2 max-h-40 overflow-y-auto rounded-lg bg-red-100 px-4 py-2 text-sm text-red-900"
          >
            <p className="font-bold">Not saved yet. Fix these and the note saves by itself:</p>
            <ul className="mt-1 flex flex-col gap-0.5">
              {problems.map((problem, i) => (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => {
                      setTab("Code");
                      setLanguage(problem.language);
                      setJump({ line: problem.line, nonce: Date.now() });
                    }}
                    className="cursor-pointer text-left hover:underline"
                    title="Show this line in the code"
                  >
                    <span className="font-bold">
                      {problem.language.toUpperCase()} line {problem.line}
                    </span>{" "}
                    — {problem.message}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {error && problems.length === 0 && (
          <p
            role="alert"
            className="mx-[0.625rem] mb-2 max-h-32 overflow-y-auto whitespace-pre-line rounded-lg bg-red-100 px-4 py-2 text-sm text-red-900"
          >
            {error}
          </p>
        )}

        <div className="mb-[1.5rem] ml-[0.625rem] mr-[0.625rem] flex min-h-0 flex-1 flex-col overflow-hidden rounded-[0.75rem] bg-field">
          {tab === "Code" && note !== null && (
            <>
              <div role="tablist" aria-label="Code language" onKeyDown={onTablistKeyDown} className="flex shrink-0 gap-1 px-[0.625rem] pt-[0.5rem]">
                {(["html", "css"] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    role="tab"
                    aria-selected={language === lang}
                    onClick={() => switchTo({ language: lang })}
                    className={`h-6 cursor-pointer rounded-lg px-3 text-[0.75rem] font-bold ${
                      language === lang ? "bg-primary text-on-primary" : "bg-neutral hover:bg-hover"
                    }`}
                  >
                    {lang.toUpperCase()}
                  </button>
                ))}
              </div>
              <CodeEditor
                key={`${notePath}:${language}:${loadCount}`}
                language={language}
                initialValue={language === "html" ? html : css}
                onChange={language === "html" ? setHtml : setCss}
                problems={problems.filter((p) => p.language === language)}
                jumpTo={jump}
              />
            </>
          )}
          {tab === "Preview" && note !== null && <Preview html={html} css={css} baseUrl={notesBaseUrl(projectPath)} onLink={openLink} />}
          {tab === "Visual" && note !== null && blocksPanel && stylePanel && (
            <VisualEditor
              key={`${notePath}:${loadCount}`}
              projectPath={projectPath}
              html={html}
              css={css}
              blocksPanel={blocksPanel}
              stylePanel={stylePanel}
              onChange={(nextHtml, nextCss) => {
                setHtml(nextHtml);
                setCss(nextCss);
              }}
              onSave={() => saveRef.current()}
              onError={setError}
            />
          )}
        </div>
      </main>

      {tab === "Visual" && (
        <aside
          aria-label="Components"
          className={`flex h-screen w-[18.75rem] shrink-0 flex-col bg-panel px-4 max-[90rem]:fixed max-[90rem]:inset-y-0 max-[90rem]:right-0 max-[90rem]:z-40 max-[90rem]:shadow-2xl ${
            componentsOpen ? "" : "max-[90rem]:hidden"
          }`}
        >
          <div className="mt-[1.125rem] flex items-center gap-2">
            <h2 className="mx-auto w-full max-w-[15rem] rounded-lg bg-page py-1 text-center text-[1.5rem] font-bold">
              Components
            </h2>
            <button
              type="button"
              onClick={() => setComponentsOpen(false)}
              aria-label="Close Components"
              className="hidden shrink-0 cursor-pointer rounded-lg px-2 text-[1.25rem] font-bold hover:bg-hover max-[90rem]:block"
            >
              ×
            </button>
          </div>
          <div className="mt-[1.125rem] mb-[1.5rem] flex min-h-0 flex-1 flex-col rounded-[0.75rem] bg-field">
            <div role="tablist" aria-label="Components panel" onKeyDown={onTablistKeyDown} className="mx-auto mt-4 flex h-[1.875rem] shrink-0 rounded-full bg-neutral">
              {(["Blocks", "Style"] as const).map((name) => (
                <button
                  key={name}
                  type="button"
                  role="tab"
                  aria-selected={panelTab === name}
                  onClick={() => setPanelTab(name)}
                  className={`cursor-pointer rounded-full px-3 text-[0.75rem] font-bold ${
                    panelTab === name ? "bg-primary text-on-primary" : "hover:bg-hover"
                  }`}
                >
                  {name}
                </button>
              ))}
            </div>
            {/* Both stay mounted: GrapesJS draws the blocks into the first one once. */}
            <div
              ref={setBlocksPanel}
              className={`zn-blocks min-h-0 flex-1 overflow-y-auto p-2 ${panelTab === "Blocks" ? "" : "hidden"}`}
            />
            <div ref={setStylePanel} className={`min-h-0 flex-1 overflow-y-auto ${panelTab === "Style" ? "" : "hidden"}`} />
          </div>
        </aside>
      )}
      {editingDetails && note && (
        <CreateNoteModal
          projectName=""
          projectPath={projectPath}
          existing={note}
          onClose={() => setEditingDetails(false)}
          onNoteCreated={(updated) => {
            setEditingDetails(false);
            setNote(updated);
            onSaved(updated);
          }}
          onTrash={async () => {
            const lose = "This note has unsaved changes. Move it to the Trash without them?";
            if (dirty && !(await confirm({ title: "Move to Trash", message: lose, confirmLabel: "Move to Trash", danger: true })))
              return;
            onTrashed(await invoke<TrashedNote>("trash_note", { request: { notePath } }));
          }}
        />
      )}
      {showHistory && note && (
        <HistoryDialog
          notePath={notePath}
          baseUrl={notesBaseUrl(projectPath)}
          dirty={dirty}
          onClose={() => setShowHistory(false)}
          onRestored={(restored) => {
            setShowHistory(false);
            setReloadKey((k) => k + 1);
            onSaved(restored);
          }}
        />
      )}
    </div>
  );
}

/** "Failed to save note: HTML line 3: <b> isn't supported: …" → one entry per line. */
function parseProblems(error: string | null): { language: Language; line: number; message: string }[] {
  if (!error) return [];
  return error
    .replace(/^Failed to save note: /, "")
    .split("\n")
    .map((text) => text.match(/^(HTML|CSS) line (\d+): (.*)$/))
    .filter((match): match is RegExpMatchArray => match !== null)
    .map(([, kind, line, message]) => ({
      language: kind.toLowerCase() as Language,
      line: Number(line),
      message,
    }));
}
