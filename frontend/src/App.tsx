import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import WelcomeScreen from "./components/WelcomeScreen";
import ProjectList, { type ProjectResponse } from "./components/ProjectList";

interface WorkspaceResponse {
  name: string;
  path: string;
}

export default function App() {
  const [workspace, setWorkspace] = useState<WorkspaceResponse | null>(null);
  const [project, setProject] = useState<ProjectResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSelectWorkspace(folderPath: string) {
    setError(null);
    try {
      const res = await invoke<WorkspaceResponse>("open_workspace", {
        request: { workspacePath: folderPath },
      });
      setWorkspace(res);
    } catch (e) {
      setError(String(e));
    }
  }

  async function handleOpenProject(projectPath: string) {
    setError(null);
    try {
      const res = await invoke<ProjectResponse>("open_project", {
        request: { projectPath },
      });
      setProject(res);
    } catch (e) {
      setError(String(e));
    }
  }

  const errorBanner = error && (
    <div className="bg-red-100 px-4 py-3 text-center font-mono text-sm text-red-800">
      Error: {error}
    </div>
  );

  if (!workspace) {
    return (
      <div>
        {errorBanner}
        <WelcomeScreen onWorkspaceSelect={handleSelectWorkspace} />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#f7f8f6] text-slate-900">
      <ProjectList
        workspace={workspace}
        activeProjectPath={project?.path ?? null}
        onOpenProject={handleOpenProject}
        onSwitchWorkspace={() => {
          setProject(null);
          setWorkspace(null);
        }}
      />

      {/* shortcut: placeholder until the Project Dashboard milestone */}
      <main className="flex-1 font-mono">
        {errorBanner}
        {project && (
          <section className="flex flex-col gap-2 p-8">
            <h1 className="text-3xl font-bold text-black">{project.name}</h1>
            {project.description && <p>{project.description}</p>}
            <p className="text-sm text-[#68736c]">{project.path}</p>
          </section>
        )}
      </main>
    </div>
  );
}
