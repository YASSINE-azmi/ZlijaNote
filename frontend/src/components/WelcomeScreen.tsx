import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import CreateWorkspaceModal from "./CreateWorkspace";

interface AppConfig {
  recentWorkspaces: string[];
}

interface WelcomeScreenProps {
  onWorkspaceSelect: (folderPath: string) => void;
  onOpenSettings: () => void;
}

const HOW_IT_WORKS = [
  ["Workspace", "a folder you choose. All your projects live inside it."],
  ["Project", "a folder for related notes, with its own assets, history, and trash."],
  ["Note", "a real .html file you can open in any browser, even without ZlijaNote."],
];

export default function WelcomeScreen({
  onWorkspaceSelect,
  onOpenSettings,
}: WelcomeScreenProps) {
  const [recentWorkspaces, setRecentWorkspaces] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  useEffect(() => {
    invoke<AppConfig>("load_app_config")
      .then((config) => {
        setRecentWorkspaces(config.recentWorkspaces);
      })
      .catch((err) => {
        console.error("Failed to load recent workspaces:", err);
        setRecentWorkspaces([]);
      });
  }, []);

  const isFirstRun = recentWorkspaces?.length === 0;

  const handleOpenFolder = async () => {
    setError(null);

    try {
      const selectedPath = await open({
        directory: true,
        multiple: false,
        title: "Select Workspace Folder",
      });

      if (typeof selectedPath === "string") {
        onWorkspaceSelect(selectedPath);
      }
    } catch (err) {
      setError(String(err));
    }
  };

  return (
    <div className="relative min-h-screen bg-page px-6 py-6 font-sans text-ink">
      <button
        onClick={onOpenSettings}
        className="absolute right-5 top-5 cursor-pointer transition-opacity hover:opacity-70"
        aria-label="Settings"
      >
        <img src="/assets/setting_light.svg" alt="" width={36} height={36} className="dark:hidden" />
        <img src="/assets/ui/settings-dark.svg" alt="" width={36} height={36} className="hidden dark:block" />
      </button>

      <main className="mx-auto flex w-full max-w-[944px] flex-col items-start pt-10 sm:pt-[188px]">
        <img
          src="/assets/ui/logo-full.svg"
          alt="ZlijaNote"
          width={943.662}
          height={187.2}
          className="h-auto w-full dark:hidden"
        />
        <img
          src="/assets/ui/logo-full-dark.svg"
          alt="ZlijaNote"
          width={943.662}
          height={187.2}
          className="hidden h-auto w-full dark:block"
        />

        <section className="mt-[38px] flex w-full flex-col">
          <h1 className="text-[32px] font-medium">Welcome to ZlijaNote.</h1>
          <p className="text-[24px] font-medium leading-[2]">
            A local-first workspace for your notes, projects, HTML, and CSS.
          </p>

          {error && <p className="font-mono text-sm text-red-600">Error: {error}</p>}

          <div className="mt-[22px] flex flex-col items-start gap-[22px] font-mono">
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="cursor-pointer rounded-2xl bg-primary px-4 py-2 text-[22px] font-bold text-on-primary transition-colors hover:bg-primary-hover"
            >
              Create Workspace
            </button>

            <button
              onClick={handleOpenFolder}
              className="cursor-pointer rounded-2xl border border-line bg-transparent px-4 py-2 text-[22px] font-bold transition-colors hover:bg-hover"
            >
              Open Workspace
            </button>
          </div>
        </section>

        {isFirstRun && (
          <section className="mt-10 flex w-full flex-col gap-3 font-mono" aria-labelledby="how-it-works">
            <h2 id="how-it-works" className="text-[24px] font-medium leading-[2] dark:text-muted">
              How ZlijaNote works
            </h2>
            <ul className="flex flex-col gap-2 text-[18px] text-muted">
              {HOW_IT_WORKS.map(([term, description]) => (
                <li key={term}>
                  <span className="font-bold text-ink">{term}</span> — {description}
                </li>
              ))}
            </ul>
            <p className="text-[16px] text-muted">
              Start by creating a Workspace. We suggest <code>Documents/ZlijaNote</code>.
            </p>
          </section>
        )}

        {recentWorkspaces && recentWorkspaces.length > 0 && (
          <section className="mt-10 flex w-full flex-col gap-3 font-mono">
            <h2 className="text-[24px] font-medium leading-[2] dark:text-muted">Recent workspaces</h2>
            <ul className="flex w-full flex-col gap-2">
              {recentWorkspaces.map((path) => (
                <li key={path}>
                  <button
                    onClick={() => onWorkspaceSelect(path)}
                    className="w-full cursor-pointer truncate rounded-lg px-3 py-2 text-left text-lg text-muted transition-colors hover:bg-hover hover:text-ink"
                  >
                    {path}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>

      {isCreateModalOpen && (
        <CreateWorkspaceModal
          suggestDefaultName={isFirstRun}
          onClose={() => setIsCreateModalOpen(false)}
          onWorkspaceCreated={(workspacePath) => {
            setIsCreateModalOpen(false);
            onWorkspaceSelect(workspacePath);
          }}
        />
      )}
    </div>
  );
}
