import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { ask } from "@tauri-apps/plugin-dialog";
import WelcomeScreen from "./components/WelcomeScreen";
import ProjectList, { type ProjectResponse } from "./components/ProjectList";
import SettingsScreen from "./components/SettingsScreen";
import NoteSidebar from "./components/NoteSidebar";
import NoteEditor from "./components/NoteEditor";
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
  const [notePath, setNotePath] = useState<string | null>(null);
  const [noteDirty, setNoteDirty] = useState(false);
  const [notesVersion, setNotesVersion] = useState(0);
  const handleDirtyChange = useCallback((dirty: boolean) => setNoteDirty(dirty), []);

  /** Every navigation away from the open note goes through here so edits are never dropped silently. */
  async function confirmLeaveNote(): Promise<boolean> {
    if (!noteDirty) return true;
    const leave = await ask("This note has unsaved changes. Leave without saving?", {
      title: "Unsaved changes",
      kind: "warning",
      okLabel: "Leave without saving",
      cancelLabel: "Keep editing",
    });
    if (leave) setNoteDirty(false);
    return leave;
  }

  async function openSettings() {
    if (await confirmLeaveNote()) setShowSettings(true);
  }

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
      setNotePath(null);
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

  if (project) {
    return (
      <div className="flex min-h-screen bg-page text-ink">
        <NoteSidebar
          project={project}
          activeNotePath={notePath}
          refreshKey={notesVersion}
          onOpenSettings={openSettings}
          onProjectChange={setProject}
          onOpenNote={async (path) => {
            if (path !== notePath && (await confirmLeaveNote())) setNotePath(path);
          }}
          onBack={async () => {
            if (!(await confirmLeaveNote())) return;
            setNotePath(null);
            setProject(null);
          }}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          {errorBanner}
          {notePath ? (
            <NoteEditor
              key={notePath}
              notePath={notePath}
              onDirtyChange={handleDirtyChange}
              onSaved={() => setNotesVersion((v) => v + 1)}
              onOpenNote={async (path) => {
                if (path !== notePath && (await confirmLeaveNote())) setNotePath(path);
              }}
              onTrashed={(updated) => {
                handleDirtyChange(false);
                setProject(updated);
                setNotePath(null);
                setNotesVersion((v) => v + 1);
              }}
            />
          ) : (
            <p className="m-auto font-mono text-muted">Open a note or create a new one.</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-page text-ink">
      <ProjectList
        workspace={workspace}
        activeProjectPath={null}
        onOpenProject={handleOpenProject}
        onOpenSettings={() => setShowSettings(true)}
        onSwitchWorkspace={() => setWorkspace(null)}
      />

      <main className="flex flex-1 flex-col font-mono">
        {errorBanner}
        <p className="m-auto text-muted">Open a project or create a new one.</p>
      </main>
    </div>
  );
}
