import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { ask, message } from "@tauri-apps/plugin-dialog";
import { openUrl } from "@tauri-apps/plugin-opener";
import CodeEditor from "./CodeEditor";
import CreateNoteModal from "./CreateNote";
import HistoryDialog from "./HistoryDialog";
import Preview from "./Preview";
import type { ProjectResponse } from "./ProjectList";
import VisualEditor from "./VisualEditor";
import { notesBaseUrl, projectOfNote } from "../assets";
import { resolveLink } from "../links";
import type { NoteResponse } from "../notes";
import { timeAgo } from "../time";

interface NoteEditorProps {
  notePath: string;
  onDirtyChange: (dirty: boolean) => void;
  onSaved: (note: NoteResponse) => void;
  /** Open another note of this project (the app asks first if there are unsaved changes). */
  onOpenNote: (notePath: string) => void;
  /** The note moved to the Trash; the Project's pins may have changed. */
  onTrashed: (project: ProjectResponse) => void;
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

export default function NoteEditor({ notePath, onDirtyChange, onSaved, onOpenNote, onTrashed }: NoteEditorProps) {
  const [note, setNote] = useState<NoteResponse | null>(null);
  const [html, setHtml] = useState("");
  const [css, setCss] = useState("");
  const [saved, setSaved] = useState({ html: "", css: "" });
  const [tab, setTab] = useState<Tab>("Code");
  const [language, setLanguage] = useState<Language>("html");
  const [error, setError] = useState<string | null>(null);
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
      const ok = await ask(`Open this link in your browser?\n\n${target.url}`, {
        title: "Open link",
        kind: "warning",
        okLabel: "Open",
        cancelLabel: "Cancel",
      });
      if (ok) await openUrl(target.url).catch((err) => setError(String(err)));
    } else if (target.kind === "unsupported") {
      const text = `Only links to other notes (./note.html) and web pages can be opened.\n\n${target.href}`;
      await message(text, { title: "Link not opened" });
    }
  };

  const switchTo = (next: { tab?: Tab; language?: Language }) => {
    save();
    if (next.tab) setTab(next.tab);
    if (next.language) setLanguage(next.language);
  };

  return (
    <div className="flex h-screen min-w-0 flex-1 font-mono text-ink">
      <main className="flex h-screen min-w-0 flex-1 flex-col">
        <header className="flex h-[89px] shrink-0 items-center gap-6 pl-[33px] pr-[16px]">
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-3">
              <h1 className="truncate text-[32px] font-bold leading-tight">{note?.title ?? " "}</h1>
              {note && (
                <button
                  type="button"
                  onClick={() => setEditingDetails(true)}
                  className="h-[24px] shrink-0 cursor-pointer rounded-lg bg-neutral px-2 text-[12px] font-bold transition-colors hover:bg-hover"
                >
                  Details
                </button>
              )}
              {note && (
                <button
                  type="button"
                  onClick={() => setShowHistory(true)}
                  className="h-[24px] shrink-0 cursor-pointer rounded-lg bg-neutral px-2 text-[12px] font-bold transition-colors hover:bg-hover"
                >
                  History
                </button>
              )}
            </div>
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
            {TABS.map((label) => (
              <button
                key={label}
                type="button"
                role="tab"
                aria-selected={tab === label}
                onClick={() => switchTo({ tab: label })}
                className={`h-full rounded-full px-5 text-[20px] font-bold tracking-[-0.8px] ${
                  tab === label
                    ? "bg-primary text-on-primary"
                    : "cursor-pointer hover:bg-hover"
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
                key={`${notePath}:${language}:${loadCount}`}
                language={language}
                initialValue={language === "html" ? html : css}
                onChange={language === "html" ? setHtml : setCss}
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
        <aside aria-label="Components" className="flex h-screen w-[300px] shrink-0 flex-col bg-panel px-4">
          <h2 className="mx-auto mt-[18px] w-[240px] rounded-lg bg-page py-1 text-center text-[24px] font-bold">
            Components
          </h2>
          <div className="mt-[18px] mb-[24px] flex min-h-0 flex-1 flex-col rounded-[12px] bg-field">
            <div role="tablist" aria-label="Components panel" className="mx-auto mt-4 flex h-[30px] shrink-0 rounded-full bg-neutral">
              {(["Blocks", "Style"] as const).map((name) => (
                <button
                  key={name}
                  type="button"
                  role="tab"
                  aria-selected={panelTab === name}
                  onClick={() => setPanelTab(name)}
                  className={`cursor-pointer rounded-full px-3 text-[12px] font-bold ${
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
            if (dirty && !(await ask(lose, { title: "Move to Trash", kind: "warning" }))) return;
            onTrashed(await invoke<ProjectResponse>("trash_note", { request: { notePath } }));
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
