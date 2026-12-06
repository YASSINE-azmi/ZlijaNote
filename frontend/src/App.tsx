import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { confirm, notify } from "./feedback";
import type { NoteResponse, TrashedNote } from "./notes";
import WelcomeScreen from "./components/WelcomeScreen";
import ProjectList, { type ProjectResponse } from "./components/ProjectList";
import SettingsScreen from "./components/SettingsScreen";
import NoteSidebar from "./components/NoteSidebar";
import NoteEditor from "./components/NoteEditor";
import Dashboard from "./components/Dashboard";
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
    const leave = await confirm({
      title: "Unsaved changes",
      message: "This note has unsaved changes. Leave without saving?",
      confirmLabel: "Leave without saving",
      cancelLabel: "Keep editing",
      danger: true,
    });
    if (leave) setNoteDirty(false);
    return leave;
  }

  // Ask the sidebars to open their New Note / New Project dialogs (empty states, dashboard).
  const [newNoteSignal, setNewNoteSignal] = useState(0);
  const [newProjectSignal, setNewProjectSignal] = useState(0);
  const [projectsVersion, setProjectsVersion] = useState(0);

  // Bumped when the open note's title, description, or tags change from the sidebar.
  const [metaVersion, setMetaVersion] = useState(0);

  /** After a note moved to the Trash (from the editor or a card menu): close it, offer Undo. */
  function handleTrashed(trashed: TrashedNote, wasOpen = true) {
    setProject(trashed.project);
    if (wasOpen) {
      handleDirtyChange(false);
      setNotePath(null);
    }
    setNotesVersion((v) => v + 1);
    notify("Moved to Trash", {
      action: {
        label: "Undo",
        onClick: () =>
          invoke<NoteResponse>("restore_note", { request: { notePath: trashed.trashPath } })
            .then((restored) => {
              if (wasOpen) setNotePath(restored.path);
              setNotesVersion((v) => v + 1);
            })
            .catch((err) => notify(String(err), { kind: "error" })),
      },
    });
  }

  /** "Move to Trash" from a card menu; an open note with unsaved changes asks first. */
  async function trashNote(path: string) {
    const isOpen = path === notePath;
    if (isOpen && !(await confirmLeaveNote())) return;
    try {
      handleTrashed(await invoke<TrashedNote>("trash_note", { request: { notePath: path } }), isOpen);
    } catch (err) {
      notify(String(err), { kind: "error" });
    }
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

  /** Opens a project with a note: the given one, or its most recently edited (UX #2). */
  async function handleOpenProject(projectPath: string, openNotePath?: string) {
    setError(null);
    try {
      const res = await invoke<ProjectResponse>("open_project", {
        request: { projectPath },
      });
      const notes = openNotePath
        ? []
        : await invoke<NoteResponse[]>("list_notes", { request: { projectPath } }).catch(() => []);
      setProject(res);
      setNotePath(openNotePath ?? notes[0]?.path ?? null);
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
          onTrashNote={trashNote}
          newNoteSignal={newNoteSignal}
          onNoteDetailsChanged={(note) => {
            if (note.path === notePath) setMetaVersion((v) => v + 1);
          }}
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
              onTrashed={handleTrashed}
              metaVersion={metaVersion}
            />
          ) : (
            <section className="m-auto flex max-w-[28rem] flex-col items-center gap-3 p-6 text-center font-mono">
              <h1 className="text-[1.5rem] font-bold">No note open</h1>
              <p className="text-ink-soft">
                Open a note from the list, or create one. Every note is a real .html file you can also open in
                any browser.
              </p>
              <button
                type="button"
                onClick={() => setNewNoteSignal((n) => n + 1)}
                className="mt-2 h-[2.5rem] cursor-pointer rounded-lg bg-primary px-5 text-[1rem] font-bold text-on-primary transition-colors hover:bg-primary-hover"
              >
                Create a note
              </button>
            </section>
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
        newProjectSignal={newProjectSignal}
        onProjectsChanged={() => setProjectsVersion((v) => v + 1)}
      />

      <main className="flex min-w-0 flex-1 flex-col">
        {errorBanner}
        <Dashboard
          workspace={workspace}
          refreshKey={projectsVersion}
          onOpenProject={handleOpenProject}
          onOpenNote={handleOpenProject}
          onNewProject={() => setNewProjectSignal((n) => n + 1)}
        />
      </main>
    </div>
  );
}
