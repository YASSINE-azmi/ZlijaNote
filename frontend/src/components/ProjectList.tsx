import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import CreateProjectModal from "./CreateProject";

export interface ProjectResponse {
  id: string;
  name: string;
  description: string;
  bannerPath: string | null;
  path: string;
  createdAt: string;
  updatedAt: string;
}

interface ProjectListProps {
  workspace: { name: string; path: string };
  activeProjectPath: string | null;
  onOpenProject: (projectPath: string) => void;
  onSwitchWorkspace: () => void;
}

export default function ProjectList({
  workspace,
  activeProjectPath,
  onOpenProject,
  onSwitchWorkspace,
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
    <aside className="flex h-screen w-[270px] shrink-0 flex-col bg-[#eef1ee] font-mono text-[#17201b]">
      <img src="/assets/ui/sidebar-header.svg" alt="ZlijaNote" width={270} height={80} />

      <button
        type="button"
        onClick={onSwitchWorkspace}
        title={`${workspace.path} — switch workspace`}
        className="-mt-0.5 flex h-[60px] cursor-pointer items-center justify-between border border-[#d9e0da] px-4 text-left transition-colors hover:bg-[#e4e9e4]"
      >
        <span className="truncate text-[24px] font-bold uppercase tracking-[0.48px]">
          {workspace.name}
        </span>
        <img
          src="/assets/ui/chevron.svg"
          alt=""
          width={14}
          height={23}
          className="shrink-0 -rotate-90"
        />
      </button>

      <div className="flex items-center justify-between pl-4 pr-[7px] pt-[23px]">
        <h2 className="text-[24px] font-bold tracking-[0.48px]">PROJECTS</h2>
        <button
          type="button"
          onClick={() => setIsCreateModalOpen(true)}
          aria-label="Create project"
          className="cursor-pointer rounded p-0.5 transition-colors hover:bg-[#e4e9e4]"
        >
          <img src="/assets/ui/plus.svg" alt="" width={26} height={26} />
        </button>
      </div>

      {error && <p className="px-4 pt-2 text-xs text-red-600">Error: {error}</p>}

      <ul className="mt-[13px] flex min-h-0 flex-1 flex-col gap-[11px] overflow-y-auto px-[10px] pb-4">
        {projects.length === 0 && !error && (
          <li className="px-2 text-sm text-[#68736c]">No projects yet.</li>
        )}
        {projects.map((project) => (
          <li key={project.id}>
            <button
              type="button"
              onClick={() => onOpenProject(project.path)}
              aria-current={project.path === activeProjectPath}
              className={`flex h-[142px] w-full cursor-pointer flex-col rounded-lg border bg-white p-[6.4px] text-left transition-shadow hover:shadow-md ${
                project.path === activeProjectPath
                  ? "border-[#087a32] ring-1 ring-[#087a32]"
                  : "border-[#d9e0da]/50"
              }`}
            >
              <div className="h-16 w-full shrink-0 rounded-lg bg-[#d9e0da]" />
              <p className="mt-[4px] truncate px-[10.7px] text-[16px] font-medium text-black">
                {project.name}
              </p>
              <p className="truncate px-[10.7px] text-[10px] tracking-[-0.4px] text-black">
                {project.description}
              </p>
              <p className="mt-auto self-end px-1 text-[10px] font-medium text-[#68736c]">
                {/* RFC 3339 date → design's yyyy/mm/dd */}
                {project.updatedAt.slice(0, 10).replaceAll("-", "/")}
              </p>
            </button>
          </li>
        ))}
      </ul>

      <button
        type="button"
        aria-label="Settings"
        className="m-5 mt-auto w-fit cursor-pointer transition-opacity hover:opacity-70"
      >
        <img src="/assets/setting_light.svg" alt="" width={36} height={36} />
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
