import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { documentDir } from "@tauri-apps/api/path";

interface WorkspaceResponse {
  name: string;
  path: string;
}

interface CreateWorkspaceModalProps {
  suggestDefaultName?: boolean;
  onClose: () => void;
  onWorkspaceCreated: (workspacePath: string) => void;
}

export default function CreateWorkspaceModal({
  suggestDefaultName = false,
  onClose,
  onWorkspaceCreated,
}: CreateWorkspaceModalProps) {
  const [workspaceName, setWorkspaceName] = useState(
    suggestDefaultName ? "ZlijaNote" : "",
  );
  const [parentPath, setParentPath] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Suggest Documents/ as the location; the user can still browse elsewhere.
    documentDir()
      .then((dir) => setParentPath((current) => current || dir))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [busy, onClose]);

  const handleBrowse = async () => {
    setError(null);

    try {
      const selectedPath = await open({
        directory: true,
        multiple: false,
        title: "Select Workspace Location",
      });

      if (typeof selectedPath === "string") {
        setParentPath(selectedPath);
      }
    } catch (err) {
      setError(String(err));
    }
  };

  const handleCreate = async () => {
    const name = workspaceName.trim();
    const location = parentPath.trim();

    if (!name) {
      setError("Please enter a workspace name.");
      return;
    }

    if (!location) {
      setError("Please select a location.");
      return;
    }

    setBusy(true);
    setError(null);

    try {
      const workspace = await invoke<WorkspaceResponse>("create_workspace", {
        request: {
          name,
          parentPath: location,
        },
      });

      onWorkspaceCreated(workspace.path);
      onClose();
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 p-5 backdrop-blur-[0.0625rem]"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) {
          onClose();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-workspace-title"
        className="max-h-full w-full max-w-[36.875rem] overflow-y-auto rounded-2xl border border-line bg-page p-5 text-ink shadow-2xl"
      >
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/assets/ui/dialog-logo.svg" alt="" width={36} height={36} />

            <h2
              id="create-workspace-title"
              className="font-mono text-[1.3125rem] font-bold"
            >
              Create Workspace
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close create workspace dialog"
            className="cursor-pointer rounded transition-colors hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            <img src="/assets/ui/close.svg" alt="" width={36} height={36} className="dark:hidden" />
            <img src="/assets/ui/close-dark.svg" alt="" width={36} height={36} className="hidden dark:block" />
          </button>
        </header>

        <p className="mt-7 max-w-[31.875rem] font-mono text-[1rem] leading-relaxed">
          Set up a local folder for your projects, notes, assets, and styles.
        </p>

        <div className="mt-7 flex flex-col gap-2">
          <label
            htmlFor="workspace-name"
            className="font-mono text-[1rem] font-medium"
          >
            Workspace name
          </label>

          <input
            id="workspace-name"
            autoFocus
            value={workspaceName}
            onChange={(event) => setWorkspaceName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !busy) {
                handleCreate();
              }
            }}
            placeholder="Personal Notes"
            className="h-8 w-full rounded-lg border border-field-line bg-field px-4 font-mono text-[1rem] outline-none placeholder:text-ink-faint focus:border-primary focus:ring-2 focus:ring-primary/15"
          />
        </div>

        <div className="mt-3 flex flex-col gap-2">
          <label
            htmlFor="workspace-location"
            className="font-mono text-[1rem] font-medium"
          >
            Location
          </label>

          <div className="flex gap-2">
            <input
              id="workspace-location"
              value={parentPath}
              readOnly
              placeholder="Select a folder..."
              className="h-9 min-w-0 flex-1 rounded-lg border border-field-line bg-field px-4 font-mono text-[1rem] text-muted outline-none placeholder:text-ink-faint"
            />

            <button
              type="button"
              onClick={handleBrowse}
              disabled={busy}
              className="h-12 shrink-0 cursor-pointer rounded-xl border border-field-line bg-field px-4 font-mono text-[1rem] transition-colors hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              Browse...
            </button>
          </div>
        </div>

        {error && (
          <p className="mt-3 font-mono text-sm text-red-600">Error: {error}</p>
        )}

        <footer className="mt-14 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="cursor-pointer rounded-lg bg-neutral px-5 py-1.5 font-mono text-[1rem] font-bold transition-colors hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleCreate}
            disabled={busy || !workspaceName.trim() || !parentPath.trim()}
            className="cursor-pointer rounded-xl bg-primary px-6 py-2 font-mono text-[1rem] font-bold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Creating..." : "Create Workspace"}
          </button>
        </footer>
      </section>
    </div>
  );
}
