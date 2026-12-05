import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import WelcomeScreen from "./components/WelcomeScreen";
import ProjectList, { type ProjectResponse } from "./components/ProjectList";
import SettingsScreen from "./components/SettingsScreen";
import { applyTheme, type Theme } from "./theme";

interface WorkspaceResponse {
  name: string;
  path: string;
}

export default function App() {
  const [workspace, setWorkspace] = useState<WorkspaceResponse | null>(null);
  const [project, setProject] = useState<ProjectResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [theme, setTheme] = useState<Theme>("system");
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    invoke<{ theme: Theme }>("load_app_config")
      .then((config) => setTheme(config.theme))
      .catch((err) => console.error("Failed to load theme:", err));
  }, []);

  useEffect(() => applyTheme(theme), [theme]);

  async function handleThemeChange(next: Theme) {
    setTheme(next);
    try {
      await invoke("set_theme", { request: { theme: next } });
    } catch (e) {
      setError(String(e));
    }
  }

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

  if (showSettings) {
    return (
      <div>
        {errorBanner}
        <SettingsScreen
          theme={theme}
          backLabel={workspace ? "Back to workspace" : "Back"}
          onThemeChange={handleThemeChange}
          onBack={() => setShowSettings(false)}
        />
      </div>
    );
  }

  if (!workspace) {
    return (
      <div>
        {errorBanner}
        <WelcomeScreen
          onWorkspaceSelect={handleSelectWorkspace}
          onOpenSettings={() => setShowSettings(true)}
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-page text-ink">
      <ProjectList
        workspace={workspace}
        activeProjectPath={project?.path ?? null}
        onOpenProject={handleOpenProject}
        onOpenSettings={() => setShowSettings(true)}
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
            <h1 className="text-3xl font-bold">{project.name}</h1>
            {project.description && <p>{project.description}</p>}
            <p className="text-sm text-muted">{project.path}</p>
          </section>
        )}
      </main>
    </div>
  );
}
