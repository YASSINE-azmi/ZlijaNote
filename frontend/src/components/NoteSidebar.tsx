import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { message, save } from "@tauri-apps/plugin-dialog";
import Banner from "./Banner";
import CreateNoteModal from "./CreateNote";
import TrashDialog from "./TrashDialog";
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
}

export default function NoteSidebar({
  project,
  activeNotePath,
  refreshKey,
  onOpenNote,
  onBack,
  onOpenSettings,
  onProjectChange,
}: NoteSidebarProps) {
  const [notes, setNotes] = useState<NoteResponse[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"recent" | "title">("recent");
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [trashCount, setTrashCount] = useState(0);
  const [isTrashOpen, setIsTrashOpen] = useState(false);
  const [backingUp, setBackingUp] = useState(false);

  // "Backup Project" (RFC-0009): the whole project folder as one ZIP, where the user chooses.
  const backup = async () => {
    const date = new Date().toISOString().slice(0, 10);
    const destinationPath = await save({
      title: "Backup Project",
      defaultPath: `${project.name}-backup-${date}.zip`,
      filters: [{ name: "ZIP archive", extensions: ["zip"] }],
    });
    if (!destinationPath) return;
    setBackingUp(true);
    try {
      const result = await invoke<{ path: string; files: number }>("backup_project", {
        request: { projectPath: project.path, destinationPath },
      });
      await message(`Backup saved (${result.files} files):\n${result.path}`, { title: "Backup Project" });
    } catch (err) {
      await message(String(err), { title: "Backup Project", kind: "error" });
    } finally {
      setBackingUp(false);
    }
  };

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
    invoke<ProjectResponse>("set_note_pinned", {
      request: { projectPath: project.path, noteId: note.id, pinned: !pinnedIds.includes(note.id) },
    })
      .then(onProjectChange)
      .catch((err) => setError(String(err)));
  };

  const card = (note: NoteResponse) => {
    const isPinned = pinnedIds.includes(note.id);
    return (
      <li key={note.id} className="relative">
        <button
          type="button"
          onClick={() => onOpenNote(note.path)}
          aria-current={note.path === activeNotePath}
          className={`flex min-h-[105px] w-full cursor-pointer flex-col rounded-lg border-2 px-[11px] py-[3px] text-left transition-colors hover:bg-hover ${
            note.path === activeNotePath ? "border-primary" : "border-panel dark:border-ink"
          }`}
        >
          <span className="flex items-center gap-[10px] pr-6">
            <img src="/assets/ui/note-star.svg" alt="" width={18} height={18} />
            <span className="truncate text-[16px] font-medium tracking-[-0.64px]">{note.title}</span>
          </span>
          <span className="mt-1 line-clamp-3 text-[12px] tracking-[-0.48px]">{note.description}</span>
          {note.tags.length > 0 && (
            <span className="mt-1 truncate text-[10px] text-muted">{note.tags.map((t) => `#${t}`).join(" ")}</span>
          )}
          <span className="mt-auto pb-1 text-[10px] tracking-[-0.4px]">HTML · Updated {timeAgo(note.updatedAt)}</span>
        </button>
        <button
          type="button"
          onClick={() => togglePin(note)}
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
      </li>
    );
  };

  return (
    <aside className="flex h-screen w-[270px] shrink-0 flex-col bg-panel font-mono text-ink">
      <img src="/assets/ui/sidebar-header.svg" alt="ZlijaNote" width={270} height={80} className="dark:hidden" />
      <img
        src="/assets/ui/sidebar-header-dark.svg"
        alt="ZlijaNote"
        width={270}
        height={80}
        className="hidden dark:block"
      />

      <button
        type="button"
        onClick={onBack}
        className="mx-[13px] mt-[17px] flex h-[35px] w-[247px] shrink-0 cursor-pointer items-center gap-[6px] rounded-lg bg-page pl-[7px] text-[24px] font-bold transition-colors hover:bg-hover"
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
        className="mx-[10px] mt-[13px] flex min-h-0 flex-1 flex-col rounded-lg border border-banner/50 bg-field p-[6.4px]"
      >
        <Banner project={project} />
        <h2 className="mt-1 truncate px-[10.6px] text-[20px] font-medium leading-[normal]">{project.name}</h2>
        {project.description && (
          <p className="line-clamp-2 px-[10.6px] text-[12px] leading-[normal] tracking-[-0.48px]">
            {project.description}
          </p>
        )}

        <div className="mt-[3px] flex items-center justify-between pl-[10.6px] pb-[6px]">
          <span className="text-[12px] tracking-[-0.48px]">notes · {notes.length}</span>
          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="flex h-6 w-[90px] cursor-pointer items-center gap-[6px] rounded-lg bg-primary pl-[5px] text-[12px] font-bold text-on-primary transition-colors hover:bg-primary-hover"
          >
            <img src="/assets/ui/plus-small.svg" alt="" width={15} height={15} />
            New Note
          </button>
        </div>

        <div className="flex items-center gap-2 pb-2 pl-[6px] pr-[2px]">
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search ..."
            aria-label="Search notes by title"
            className="h-[22px] min-w-0 flex-1 rounded-lg bg-neutral px-2 text-[12px] outline-none placeholder:text-ink-faint focus:ring-2 focus:ring-primary/30"
          />
          <button
            type="button"
            onClick={() => setSort(sort === "recent" ? "title" : "recent")}
            title={sort === "recent" ? "Sorted by last update — click for A–Z" : "Sorted A–Z — click for last update"}
            className="h-[22px] shrink-0 cursor-pointer rounded-lg px-2 text-[11px] font-bold transition-colors hover:bg-hover"
          >
            {sort === "recent" ? "Recent" : "A–Z"}
          </button>
        </div>

        {allTags.length > 0 && (
          <div role="group" aria-label="Filter by tag" className="flex flex-wrap gap-1 pb-2 pl-[6px]">
            {allTags.map((tag) => (
              <button
                key={tag}
                type="button"
                aria-pressed={tag === activeTag}
                onClick={() => setActiveTag(tag === activeTag ? null : tag)}
                className={`cursor-pointer rounded-full px-2 text-[11px] transition-colors ${
                  tag === activeTag ? "bg-primary text-on-primary" : "bg-neutral hover:bg-hover"
                }`}
              >
                #{tag}
              </button>
            ))}
          </div>
        )}

        <div className="mx-[-0.4px] border-t border-line" />

        {error && <p className="px-2 pt-2 text-xs text-red-600">Error: {error}</p>}

        <ul className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-[15.6px] py-[10px]">
          {notes.length === 0 && !error && (
            <li className="px-1 text-sm text-muted">No notes yet. Create one to start writing.</li>
          )}
          {notes.length > 0 && shown.length === 0 && <li className="px-1 text-sm text-muted">No matching notes.</li>}
          {pinned.length > 0 && <li className="-mb-3 text-[11px] font-bold text-muted">PINNED</li>}
          {pinned.map(card)}
          {pinned.length > 0 && others.length > 0 && <li className="-mb-3 text-[11px] font-bold text-muted">NOTES</li>}
          {others.map(card)}
        </ul>
      </section>

      <div className="m-5 flex shrink-0 items-center gap-1">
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
          className="h-[30px] cursor-pointer rounded-lg px-3 text-[14px] font-bold transition-colors hover:bg-hover disabled:cursor-wait disabled:opacity-50"
        >
          {backingUp ? "Backing up…" : "Backup…"}
        </button>
        <button
          type="button"
          onClick={() => setIsTrashOpen(true)}
          className="h-[30px] cursor-pointer rounded-lg px-3 text-[14px] font-bold transition-colors hover:bg-hover"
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
