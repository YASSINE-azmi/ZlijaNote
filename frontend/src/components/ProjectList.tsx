import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import Banner from "./Banner";
import { timeAgo } from "../time";
import CreateProjectModal from "./CreateProject";

export interface ProjectResponse {
  id: string;
  name: string;
  description: string;
  bannerPath: string | null;
  /** Pinned note ids, most recently pinned last. */
  pinnedNotes: string[];
  /** Set by list_projects only (RFC-0010). */
  noteCount: number;
  lastEditedAt: string | null;
  path: string;
  createdAt: string;
  updatedAt: string;
}

interface ProjectListProps {
  workspace: { name: string; path: string };
  activeProjectPath: string | null;
  onOpenProject: (projectPath: string) => void;
  onSwitchWorkspace: () => void;
  onOpenSettings: () => void;
}

export default function ProjectList({
  workspace,
  activeProjectPath,
  onOpenProject,
  onSwitchWorkspace,
  onOpenSettings,
}: ProjectListProps) {
  const [projects, setProjects] = useState<ProjectResponse[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  const loadProjects = useCallback(() => {
    invoke<ProjectResponse[]>("list_projects", {
      request: { workspacePath: workspace.path },
    })
      .then((list) => {
        setProjects(list);
        setError(null);
      })
      .catch((err) => setError(String(err)));
  }, [workspace.path]);

  useEffect(loadProjects, [loadProjects]);

  return (
    <aside className="@container flex h-screen w-[clamp(14rem,19vw,16.875rem)] shrink-0 flex-col bg-panel font-mono text-ink">
      <img src="/assets/ui/sidebar-header.svg" alt="ZlijaNote" width={270} height={80} className="h-auto w-full dark:hidden" />
      <img src="/assets/ui/sidebar-header-dark.svg" alt="ZlijaNote" width={270} height={80} className="hidden h-auto w-full dark:block" />

      <button
        type="button"
        onClick={onSwitchWorkspace}
        title={`${workspace.path} — switch workspace`}
        className="-mt-0.5 flex h-[3.75rem] cursor-pointer items-center justify-between border border-line px-4 text-left transition-colors hover:bg-hover"
      >
        <span className="truncate text-[1.5rem] font-bold uppercase tracking-[0.03rem] @max-[16rem]:text-[1.25rem]">
          {workspace.name}
        </span>
        <img
          src="/assets/ui/chevron.svg"
          alt=""
          width={14}
          height={23}
          className="shrink-0 -rotate-90 dark:hidden"
        />
        <img
          src="/assets/ui/chevron-dark.svg"
          alt=""
          width={14}
          height={23}
          className="hidden shrink-0 -rotate-90 dark:block"
        />
      </button>

      <div className="flex items-center justify-between pl-4 pr-[0.4375rem] pt-[1.4375rem]">
        <h2 className="text-[1.5rem] font-bold tracking-[0.03rem] @max-[16rem]:text-[1.25rem]">PROJECTS</h2>
        <button
          type="button"
          onClick={() => setIsCreateModalOpen(true)}
          aria-label="Create project"
          className="cursor-pointer rounded p-0.5 transition-colors hover:bg-hover"
        >
          <img src="/assets/ui/plus.svg" alt="" width={26} height={26} className="dark:hidden" />
          <img src="/assets/ui/plus-dark.svg" alt="" width={26} height={26} className="hidden dark:block" />
        </button>
      </div>

      {error && <p className="px-4 pt-2 text-xs text-red-600">Error: {error}</p>}

      <ul className="mt-[0.8125rem] flex min-h-0 flex-1 flex-col gap-[0.6875rem] overflow-y-auto px-[0.625rem] pb-4">
        {projects.length === 0 && !error && (
          <li className="px-2 text-sm text-muted">No projects yet.</li>
        )}
        {projects.map((project) => (
          <li key={project.id}>
            <button
              type="button"
              onClick={() => onOpenProject(project.path)}
              aria-current={project.path === activeProjectPath}
              className={`flex w-full cursor-pointer flex-col gap-0.5 rounded-lg border bg-card p-[0.4rem] pb-2 text-card-ink text-left transition-shadow hover:shadow-md ${
                project.path === activeProjectPath
                  ? "border-primary ring-1 ring-primary"
                  : "border-banner/50"
              }`}
            >
              <Banner project={project} />
              <p className="mt-[0.25rem] truncate px-[0.6687rem] text-[1rem] font-medium" title={project.name}>
                {project.name}
              </p>
              {project.description && (
                <p className="truncate px-[0.6687rem] text-[0.75rem] tracking-[-0.025rem]" title={project.description}>
                  {project.description}
                </p>
              )}
              <p className="truncate px-[0.6687rem] text-[0.75rem] text-muted">
                {project.noteCount === 1 ? "1 note" : `${project.noteCount} notes`}
                {project.lastEditedAt && ` · ${timeAgo(project.lastEditedAt)}`}
              </p>
            </button>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={onOpenSettings}
        aria-label="Settings"
        className="m-5 mt-auto w-fit cursor-pointer transition-opacity hover:opacity-70"
      >
        <img src="/assets/setting_light.svg" alt="" width={36} height={36} className="dark:hidden" />
        <img src="/assets/ui/settings-dark.svg" alt="" width={36} height={36} className="hidden dark:block" />
      </button>

      {isCreateModalOpen && (
        <CreateProjectModal
          workspaceName={workspace.name}
          workspacePath={workspace.path}
          onClose={() => setIsCreateModalOpen(false)}
          onProjectCreated={() => {
            setIsCreateModalOpen(false);
            loadProjects();
          }}
        />
      )}
    </aside>
  );
}
