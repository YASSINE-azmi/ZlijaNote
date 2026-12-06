import { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { notify } from "../feedback";
import { backupProject } from "../backup";
import Banner from "./Banner";
import CreateNoteModal from "./CreateNote";
import TrashDialog from "./TrashDialog";
import ContextMenu, { type MenuItem } from "./ContextMenu";
import type { ProjectResponse } from "./ProjectList";
import type { NoteResponse } from "../notes";
import { timeAgo } from "../time";

interface NoteSidebarProps {
  project: ProjectResponse;
  activeNotePath: string | null;
  /** Changes whenever a note is saved, so the list re-reads titles and dates. */
  refreshKey: number;
  onOpenNote: (notePath: string) => void;
  onBack: () => void;
  onOpenSettings: () => void;
  /** The project changed on disk (e.g. a note was pinned). */
  onProjectChange: (project: ProjectResponse) => void;
  /** Move a note to the Trash; the app asks first if it is open with unsaved changes. */
  onTrashNote: (notePath: string) => void;
  /** A note's title, description, or tags changed from the sidebar. */
  onNoteDetailsChanged: (note: NoteResponse) => void;
  /** Changes when the main area asks for the New Note dialog ("Create your first note"). */
  newNoteSignal?: number;
}

export default function NoteSidebar({
  project,
  activeNotePath,
  refreshKey,
  onOpenNote,
  onBack,
  onOpenSettings,
  onProjectChange,
  onTrashNote,
  onNoteDetailsChanged,
  newNoteSignal,
}: NoteSidebarProps) {
  const [notes, setNotes] = useState<NoteResponse[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  // Only requests made while this sidebar is shown count, not one left from earlier.
  const seenNoteSignal = useRef(newNoteSignal);
  useEffect(() => {
    if (newNoteSignal !== seenNoteSignal.current) setIsCreateModalOpen(true);
    seenNoteSignal.current = newNoteSignal;
  }, [newNoteSignal]);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"recent" | "title">("recent");
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [trashCount, setTrashCount] = useState(0);
  // Collapsing the project header leaves more room for notes on short windows; remembered.
  const [headerOpen, setHeaderOpenState] = useState(() => localStorage.getItem("zn.projectHeader") !== "closed");
  const setHeaderOpen = (open: boolean) => {
    setHeaderOpenState(open);
    localStorage.setItem("zn.projectHeader", open ? "open" : "closed");
  };
  const [isTrashOpen, setIsTrashOpen] = useState(false);
  const [menu, setMenu] = useState<{ x: number; y: number; items: MenuItem[] } | null>(null);
  const closeMenu = useCallback(() => setMenu(null), []);
  const [detailsNote, setDetailsNote] = useState<NoteResponse | null>(null);
  const [backingUp, setBackingUp] = useState(false);

  const backup = () => backupProject(project, setBackingUp);

  const loadNotes = useCallback(() => {
    invoke<NoteResponse[]>("list_notes", {
      request: { projectPath: project.path },
    })
      .then((list) => {
        setNotes(list);
        setError(null);
      })
      .catch((err) => setError(String(err)));
  }, [project.path]);

  const loadTrashCount = useCallback(() => {
    invoke<NoteResponse[]>("list_trash", { request: { projectPath: project.path } })
      .then((trash) => setTrashCount(trash.length))
      .catch(() => setTrashCount(0));
  }, [project.path]);

  useEffect(loadNotes, [loadNotes, refreshKey]);
  useEffect(loadTrashCount, [loadTrashCount, refreshKey]);

  // Search covers titles only (docs/product-spec.md); "Recent" is the list's default order.
  const allTags = [...new Set(notes.flatMap((note) => note.tags))].sort((a, b) => a.localeCompare(b));
  const needle = query.trim().toLowerCase();
  const shown = notes
    .filter((note) => note.title.toLowerCase().includes(needle))
    .filter((note) => !activeTag || note.tags.includes(activeTag))
    .sort((a, b) => (sort === "title" ? a.title.localeCompare(b.title) : 0));
  const pinnedIds = project.pinnedNotes;
  const pinned = shown
    .filter((note) => pinnedIds.includes(note.id))
    .sort((a, b) => (sort === "title" ? 0 : pinnedIds.indexOf(b.id) - pinnedIds.indexOf(a.id)));
  const others = shown.filter((note) => !pinnedIds.includes(note.id));

  const togglePin = (note: NoteResponse) => {
    const pinned = !pinnedIds.includes(note.id);
    invoke<ProjectResponse>("set_note_pinned", {
      request: { projectPath: project.path, noteId: note.id, pinned },
    })
      .then((updated) => {
        onProjectChange(updated);
        notify(pinned ? `Pinned "${note.title}"` : `Unpinned "${note.title}"`);
      })
      .catch((err) => setError(String(err)));
  };

  const openMenu = (note: NoteResponse, x: number, y: number) => {
    const isPinned = pinnedIds.includes(note.id);
    setMenu({
      x,
      y,
      items: [
        { label: "Open", onSelect: () => onOpenNote(note.path) },
        { label: "Details…", onSelect: () => setDetailsNote(note) },
        { label: isPinned ? "Unpin" : "Pin to the top", onSelect: () => togglePin(note) },
        { label: "Move to Trash", onSelect: () => onTrashNote(note.path), danger: true },
      ],
    });
  };

  const card = (note: NoteResponse) => {
    const isPinned = pinnedIds.includes(note.id);
    return (
      <li
        key={note.id}
        className="group relative"
        onContextMenu={(event) => {
          event.preventDefault();
          openMenu(note, event.clientX, event.clientY);
        }}
      >
        <button
          type="button"
          onClick={() => onOpenNote(note.path)}
          aria-current={note.path === activeNotePath}
          className={`flex w-full cursor-pointer flex-col gap-1 rounded-lg border-2 px-[0.6875rem] py-[0.5rem] text-left transition-colors hover:bg-hover ${
            note.path === activeNotePath ? "border-primary" : "border-panel dark:border-ink"
          }`}
        >
          <span className="flex items-start gap-[0.5rem] pr-6">
            <img src="/assets/ui/note-star.svg" alt="" width={18} height={18} className="mt-0.5 shrink-0" />
            <span className="line-clamp-2 break-words text-[1rem] font-medium leading-snug tracking-[-0.04rem]" title={note.title}>
              {note.title}
            </span>
          </span>
          {note.description && (
            <span className="truncate text-[0.75rem] tracking-[-0.03rem]" title={note.description}>
              {note.description}
            </span>
          )}
          <span className="truncate text-[0.75rem] text-muted">
            {timeAgo(note.updatedAt)}
            {note.tags.length > 0 && ` · ${note.tags.map((t) => `#${t}`).join(" ")}`}
          </span>
        </button>
        <button
          type="button"
          onClick={(event) => {
            event.currentTarget.blur();
            togglePin(note);
          }}
          aria-pressed={isPinned}
          aria-label={isPinned ? `Unpin ${note.title}` : `Pin ${note.title}`}
          title={isPinned ? "Unpin" : "Pin to the top"}
          className={`absolute right-1 top-1 flex h-6 w-6 cursor-pointer items-center justify-center rounded transition-colors hover:bg-hover ${
            isPinned ? "text-primary" : "text-muted"
          }`}
        >
          <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill={isPinned ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2">
            <path d="M12 17v5M9 3h6l-1 6 3 4H7l3-4z" strokeLinejoin="round" />
          </svg>
        </button>
        <button
          type="button"
          aria-label={`More actions for ${note.title}`}
          aria-haspopup="menu"
          title="More actions"
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            openMenu(note, rect.left, rect.bottom + 4);
          }}
          className="absolute right-1 top-7 flex h-6 w-6 cursor-pointer items-center justify-center rounded text-muted opacity-0 transition-opacity hover:bg-hover focus-visible:opacity-100 group-hover:opacity-100"
        >
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="currentColor">
            <circle cx="5" cy="12" r="1.8" />
            <circle cx="12" cy="12" r="1.8" />
            <circle cx="19" cy="12" r="1.8" />
          </svg>
        </button>
      </li>
    );
  };

  return (
    <aside className="@container flex h-screen w-[clamp(14rem,19vw,16.875rem)] shrink-0 flex-col bg-panel font-mono text-ink">
      <img src="/assets/ui/sidebar-header.svg" alt="ZlijaNote" width={270} height={80} className="h-auto w-full dark:hidden" />
      <img
        src="/assets/ui/sidebar-header-dark.svg"
        alt="ZlijaNote"
        width={270}
        height={80}
        className="hidden h-auto w-full dark:block"
      />

      <button
        type="button"
        onClick={onBack}
        className="mx-[0.8125rem] mt-[1.0625rem] flex h-[2.1875rem] shrink-0 cursor-pointer items-center gap-[0.375rem] whitespace-nowrap rounded-lg bg-page pl-[0.4375rem] text-[1.5rem] font-bold transition-colors hover:bg-hover @max-[16rem]:text-[1.125rem]"
      >
        <img src="/assets/ui/back.svg" alt="" width={26} height={20} className="-scale-x-100 dark:hidden" />
        <img
          src="/assets/ui/back-dark.svg"
          alt=""
          width={26}
          height={20}
          className="hidden -scale-x-100 dark:block"
        />
        PROJECTS LIST
      </button>

      <section
        aria-label={`Project ${project.name}`}
        className="mx-[0.625rem] mt-[0.8125rem] flex min-h-0 flex-1 flex-col rounded-lg border border-banner/50 bg-field p-[0.4rem]"
      >
        {headerOpen && <Banner project={project} />}
        <div className="mt-1 flex items-center gap-1 px-[0.6625rem]">
          <h2 className="min-w-0 flex-1 truncate text-[1.25rem] font-medium leading-[normal]" title={project.name}>
            {project.name}
          </h2>
          <button
            type="button"
            onClick={() => setHeaderOpen(!headerOpen)}
            aria-expanded={headerOpen}
            aria-label={headerOpen ? "Hide project details" : "Show project details"}
            title={headerOpen ? "Hide project details" : "Show project details"}
            className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-muted transition-colors hover:bg-hover"
          >
            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d={headerOpen ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
        {headerOpen && project.description && (
          <p className="line-clamp-2 px-[0.6625rem] text-[0.75rem] leading-[normal] tracking-[-0.03rem]">
            {project.description}
          </p>
        )}

        <div className="mt-[0.1875rem] flex items-center justify-between pl-[0.6625rem] pb-[0.375rem]">
          <span className="text-[0.75rem] tracking-[-0.03rem]">notes · {notes.length}</span>
          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="flex h-6 w-[5.625rem] cursor-pointer items-center gap-[0.375rem] rounded-lg bg-primary pl-[0.3125rem] text-[0.75rem] font-bold text-on-primary transition-colors hover:bg-primary-hover"
          >
            <img src="/assets/ui/plus-small.svg" alt="" width={15} height={15} />
            New Note
          </button>
        </div>

        <div className="flex items-center gap-2 pb-2 pl-[0.375rem] pr-[0.125rem]">
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search ..."
            aria-label="Search notes by title"
            className="h-[1.375rem] min-w-0 flex-1 rounded-lg bg-neutral px-2 text-[0.75rem] outline-none placeholder:text-ink-faint focus:ring-2 focus:ring-primary/30"
          />
          <button
            type="button"
            onClick={() => setSort(sort === "recent" ? "title" : "recent")}
            title={sort === "recent" ? "Sorted by last update — click for A–Z" : "Sorted A–Z — click for last update"}
            className="h-[1.375rem] shrink-0 cursor-pointer rounded-lg px-2 text-[0.75rem] font-bold transition-colors hover:bg-hover"
          >
            {sort === "recent" ? "Recent" : "A–Z"}
          </button>
        </div>

        {allTags.length > 0 && (
          <div role="group" aria-label="Filter by tag" className="flex flex-wrap gap-1 pb-2 pl-[0.375rem]">
            {allTags.map((tag) => (
              <button
                key={tag}
                type="button"
                aria-pressed={tag === activeTag}
                onClick={() => setActiveTag(tag === activeTag ? null : tag)}
                className={`cursor-pointer rounded-full px-2 text-[0.75rem] transition-colors ${
                  tag === activeTag ? "bg-primary text-on-primary" : "bg-neutral hover:bg-hover"
                }`}
              >
                #{tag}
              </button>
            ))}
          </div>
        )}

        <div className="mx-[-0.025rem] border-t border-line" />

        {error && <p className="px-2 pt-2 text-xs text-red-600">Error: {error}</p>}

        <ul className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-1 py-[0.625rem]">
          {notes.length === 0 && !error && (
            <li className="px-1 text-sm text-muted">No notes yet. Create one to start writing.</li>
          )}
          {notes.length > 0 && shown.length === 0 && <li className="px-1 text-sm text-muted">No matching notes.</li>}
          {pinned.length > 0 && <li className="mt-1 text-[0.75rem] font-bold text-muted">PINNED</li>}
          {pinned.map(card)}
          {pinned.length > 0 && others.length > 0 && <li className="mt-2 text-[0.75rem] font-bold text-muted">NOTES</li>}
          {others.map(card)}
        </ul>
      </section>

      <div className="m-5 flex shrink-0 items-center gap-1 @max-[16rem]:mx-3">
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Settings"
          className="mr-auto w-fit cursor-pointer transition-opacity hover:opacity-70"
        >
          <img src="/assets/setting_light.svg" alt="" width={36} height={36} className="dark:hidden" />
          <img src="/assets/ui/settings-dark.svg" alt="" width={36} height={36} className="hidden dark:block" />
        </button>
        <button
          type="button"
          onClick={backup}
          disabled={backingUp}
          title="Save the whole project as a ZIP file"
          className="h-[1.875rem] cursor-pointer rounded-lg whitespace-nowrap px-3 text-[0.875rem] font-bold @max-[16rem]:px-2 transition-colors hover:bg-hover disabled:cursor-wait disabled:opacity-50"
        >
          {backingUp ? "Backing up…" : "Backup…"}
        </button>
        <button
          type="button"
          onClick={() => setIsTrashOpen(true)}
          className="h-[1.875rem] cursor-pointer rounded-lg whitespace-nowrap px-3 text-[0.875rem] font-bold @max-[16rem]:px-2 transition-colors hover:bg-hover"
        >
          Trash ({trashCount})
        </button>
      </div>

      {isTrashOpen && (
        <TrashDialog
          projectPath={project.path}
          onClose={() => setIsTrashOpen(false)}
          onChanged={() => {
            loadNotes();
            loadTrashCount();
          }}
        />
      )}

      {menu && <ContextMenu x={menu.x} y={menu.y} items={menu.items} onClose={closeMenu} />}

      {detailsNote && (
        <CreateNoteModal
          projectName={project.name}
          projectPath={project.path}
          existing={detailsNote}
          onClose={() => setDetailsNote(null)}
          onNoteCreated={(updated) => {
            setDetailsNote(null);
            loadNotes();
            onNoteDetailsChanged(updated);
          }}
        />
      )}

      {isCreateModalOpen && (
        <CreateNoteModal
          projectName={project.name}
          projectPath={project.path}
          onClose={() => setIsCreateModalOpen(false)}
          onNoteCreated={(note) => {
            setIsCreateModalOpen(false);
            loadNotes();
            onOpenNote(note.path);
          }}
        />
      )}
    </aside>
  );
}
