import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import CreateNoteModal from "./CreateNote";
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
}

export default function NoteSidebar({
  project,
  activeNotePath,
  refreshKey,
  onOpenNote,
  onBack,
  onOpenSettings,
}: NoteSidebarProps) {
  const [notes, setNotes] = useState<NoteResponse[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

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

  useEffect(loadNotes, [loadNotes, refreshKey]);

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
        <div className="h-16 w-full shrink-0 rounded-lg bg-banner" />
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

        <div className="mx-[-0.4px] border-t border-line" />

        {error && <p className="px-2 pt-2 text-xs text-red-600">Error: {error}</p>}

        <ul className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-[15.6px] py-[10px]">
          {notes.length === 0 && !error && (
            <li className="px-1 text-sm text-muted">No notes yet. Create one to start writing.</li>
          )}
          {notes.map((note) => (
            <li key={note.id}>
              <button
                type="button"
                onClick={() => onOpenNote(note.path)}
                aria-current={note.path === activeNotePath}
                className={`flex min-h-[105px] w-full cursor-pointer flex-col rounded-lg border-2 px-[11px] py-[3px] text-left transition-colors hover:bg-hover ${
                  note.path === activeNotePath ? "border-primary" : "border-panel dark:border-ink"
                }`}
              >
                <span className="flex items-center gap-[10px]">
                  <img src="/assets/ui/note-star.svg" alt="" width={18} height={18} />
                  <span className="truncate text-[16px] font-medium tracking-[-0.64px]">{note.title}</span>
                </span>
                <span className="mt-1 line-clamp-3 text-[12px] tracking-[-0.48px]">{note.description}</span>
                <span className="mt-auto pb-1 text-[10px] tracking-[-0.4px]">
                  HTML · Updated {timeAgo(note.updatedAt)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <button
        type="button"
        onClick={onOpenSettings}
        aria-label="Settings"
        className="m-5 w-fit shrink-0 cursor-pointer transition-opacity hover:opacity-70"
      >
        <img src="/assets/setting_light.svg" alt="" width={36} height={36} className="dark:hidden" />
        <img src="/assets/ui/settings-dark.svg" alt="" width={36} height={36} className="hidden dark:block" />
      </button>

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
