import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import Banner from "./Banner";
import type { ProjectResponse } from "./ProjectList";
import type { NoteResponse } from "../notes";
import { timeAgo } from "../time";

interface DashboardProps {
  workspace: { name: string; path: string };
  /** Changes when projects are created, so the dashboard reloads. */
  refreshKey: number;
  onOpenProject: (projectPath: string) => void;
  onOpenNote: (projectPath: string, notePath: string) => void;
  onNewProject: () => void;
}

interface RecentNote {
  note: NoteResponse;
  project: ProjectResponse;
}

const RECENT_COUNT = 8;

/**
 * The workspace's main area (RFC-0011, UX #2): recently edited notes from every project,
 * the projects themselves, and a clear first step when there is nothing yet.
 */
export default function Dashboard({ workspace, refreshKey, onOpenProject, onOpenNote, onNewProject }: DashboardProps) {
  const [projects, setProjects] = useState<ProjectResponse[] | null>(null);
  const [recent, setRecent] = useState<RecentNote[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await invoke<ProjectResponse[]>("list_projects", { request: { workspacePath: workspace.path } });
        const perProject = await Promise.all(
          list
            .filter((project) => project.noteCount > 0)
            .map((project) =>
              invoke<NoteResponse[]>("list_notes", { request: { projectPath: project.path } })
                .then((notes) => notes.map((note) => ({ note, project })))
                .catch(() => []),
            ),
        );
        const latest = perProject
          .flat()
          .sort((a, b) => b.note.updatedAt.localeCompare(a.note.updatedAt))
          .slice(0, RECENT_COUNT);
        if (!cancelled) {
          setProjects(list);
          setRecent(latest);
        }
      } catch (err) {
        if (!cancelled) setError(String(err));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [workspace.path, refreshKey]);

  if (error) return <p className="m-auto font-mono text-sm text-red-700">Error: {error}</p>;
  if (projects === null) return <p className="m-auto font-mono text-muted">Loading…</p>;

  if (projects.length === 0) {
    return (
      <section className="m-auto flex max-w-[30rem] flex-col items-center gap-3 p-6 text-center font-mono">
        <h1 className="text-[1.75rem] font-bold">Your workspace is ready</h1>
        <p className="text-ink-soft">
          Projects group related notes, with their own images, history, and Trash. Start with one, for example
          "Rust" or "Work".
        </p>
        <button
          type="button"
          onClick={onNewProject}
          className="mt-2 h-[2.5rem] cursor-pointer rounded-lg bg-primary px-5 text-[1rem] font-bold text-on-primary transition-colors hover:bg-primary-hover"
        >
          Create your first project
        </button>
      </section>
    );
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex max-w-[64rem] flex-col gap-8 p-[clamp(1.25rem,3vw,2.5rem)] font-mono">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[0.75rem] font-bold text-muted">WORKSPACE</p>
            <h1 className="truncate text-[2rem] font-bold leading-tight">{workspace.name}</h1>
          </div>
          <button
            type="button"
            onClick={onNewProject}
            className="h-[2.25rem] shrink-0 cursor-pointer rounded-lg bg-primary px-4 text-[0.875rem] font-bold text-on-primary transition-colors hover:bg-primary-hover"
          >
            + New Project
          </button>
        </header>

        {recent.length > 0 && (
          <section aria-labelledby="recent-heading">
            <h2 id="recent-heading" className="mb-3 text-[1.125rem] font-bold">
              Recently edited
            </h2>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-3">
              {recent.map(({ note, project }) => (
                <li key={note.path}>
                  <button
                    type="button"
                    onClick={() => onOpenNote(project.path, note.path)}
                    className="flex h-full w-full cursor-pointer flex-col gap-1 rounded-lg border border-line bg-card p-3 text-left text-card-ink transition-shadow hover:shadow-md"
                  >
                    <span className="line-clamp-2 font-medium">{note.title}</span>
                    <span className="truncate text-[0.75rem] text-muted">
                      {project.name} · {timeAgo(note.updatedAt)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="projects-heading">
          <h2 id="projects-heading" className="mb-3 text-[1.125rem] font-bold">
            Projects
          </h2>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-3">
            {projects.map((project) => (
              <li key={project.path}>
                <button
                  type="button"
                  onClick={() => onOpenProject(project.path)}
                  className="flex h-full w-full cursor-pointer flex-col gap-1 rounded-lg border border-line bg-card p-3 text-left text-card-ink transition-shadow hover:shadow-md"
                >
                  <Banner project={project} />
                  <span className="mt-1 truncate font-medium">{project.name}</span>
                  {project.description && (
                    <span className="line-clamp-2 text-[0.75rem]">{project.description}</span>
                  )}
                  <span className="mt-auto truncate text-[0.75rem] text-muted">
                    {project.noteCount === 1 ? "1 note" : `${project.noteCount} notes`}
                    {project.lastEditedAt && ` · ${timeAgo(project.lastEditedAt)}`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
