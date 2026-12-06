import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { message } from "@tauri-apps/plugin-dialog";
import { pickImage } from "../assets";
import type { ProjectResponse } from "./ProjectList";

interface CreateProjectModalProps {
  workspaceName: string;
  workspacePath: string;
  onClose: () => void;
  onProjectCreated: () => void;
}

export default function CreateProjectModal({
  workspaceName,
  workspacePath,
  onClose,
  onProjectCreated,
}: CreateProjectModalProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [bannerSource, setBannerSource] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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

  const handleCreate = async () => {
    if (!name.trim()) {
      setError("Please enter a project name.");
      return;
    }

    setBusy(true);
    setError(null);

    try {
      const project = await invoke<ProjectResponse>("create_project", {
        request: { workspacePath, name, description },
      });
      if (bannerSource) {
        try {
          await invoke("set_project_banner", { request: { projectPath: project.path, sourcePath: bannerSource } });
        } catch (err) {
          // The project exists; only the banner failed. Say so, then show the project.
          await message(`Project created, but the banner could not be added: ${err}`, { kind: "warning" });
        }
      }
      onProjectCreated();
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const submitOnEnter = (event: { key: string }) => {
    if (event.key === "Enter" && !busy) {
      handleCreate();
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
        aria-labelledby="create-project-title"
        className="max-h-full w-full max-w-[36.875rem] overflow-y-auto rounded-2xl bg-page p-5 font-mono text-ink shadow-2xl"
      >
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-[0.6875rem]">
            <img src="/assets/ui/dialog-logo.svg" alt="" width={36} height={36} />
            <h2
              id="create-project-title"
              className="text-[1.25rem] font-medium leading-[2]"
            >
              Create Project
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close create project dialog"
            className="cursor-pointer rounded transition-colors hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            <img src="/assets/ui/close.svg" alt="" width={36} height={36} className="dark:hidden" />
            <img src="/assets/ui/close-dark.svg" alt="" width={36} height={36} className="hidden dark:block" />
          </button>
        </header>

        <p className="mt-[1.625rem] text-[1rem] leading-[1.5]">
          Create a local project for related notes and assets.
        </p>

        <label htmlFor="project-name" className="mt-[0.625rem] block text-[1rem] leading-[2]">
          Project name
        </label>
        <input
          id="project-name"
          autoFocus
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={submitOnEnter}
          placeholder="Rust Learning"
          className="mt-[0.1875rem] h-[1.875rem] w-full max-w-[32.9375rem] rounded-lg border border-field-line bg-field px-[1.125rem] text-[1rem] outline-none placeholder:text-ink-faint focus:border-primary focus:ring-2 focus:ring-primary/15"
        />

        <label
          htmlFor="project-description"
          className="mt-[0.6875rem] block text-[1rem] leading-[2]"
        >
          Description — optional
        </label>
        <input
          id="project-description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          onKeyDown={submitOnEnter}
          placeholder="Notes, examples, and experiments for learning Rust."
          className="mt-[0.0625rem] h-[1.875rem] w-full max-w-[32.9375rem] rounded-lg border border-field-line bg-field px-[1.125rem] text-[1rem] outline-none placeholder:text-ink-faint focus:border-primary focus:ring-2 focus:ring-primary/15"
        />

        <p className="mt-[0.6875rem] text-[1rem] leading-[2]">Banner — optional</p>
        <div className="mt-[0.0625rem] flex max-w-[32.9375rem] items-center gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={async () => setBannerSource((await pickImage()) ?? bannerSource)}
            className="h-[1.875rem] shrink-0 cursor-pointer rounded-lg bg-neutral px-4 text-[0.875rem] font-bold transition-colors hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            Choose image…
          </button>
          <span className="truncate text-[0.875rem] text-ink-soft" title={bannerSource ?? undefined}>
            {bannerSource ? bannerSource.split(/[\\/]/).pop() : "No image"}
          </span>
          {bannerSource && (
            <button
              type="button"
              onClick={() => setBannerSource(null)}
              className="cursor-pointer text-[0.875rem] underline"
            >
              Remove
            </button>
          )}
        </div>

        <p className="mt-[0.6875rem] text-[0.875rem] leading-[2] text-ink-soft">
          This project will be created in:{" "}
          <span className="font-medium">{workspaceName}</span>
        </p>

        {error && <p className="mt-2 text-sm text-red-600">Error: {error}</p>}

        <footer className="mt-[1.5rem] flex items-center justify-between pl-[5.3125rem] pr-[3.1875rem]">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="h-[1.875rem] w-[6.25rem] cursor-pointer rounded-lg bg-neutral text-[1rem] font-bold transition-colors hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleCreate}
            disabled={busy || !name.trim()}
            className="h-[1.875rem] w-[12.5rem] cursor-pointer rounded-lg bg-primary text-[1rem] font-bold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Creating..." : "Create Project"}
          </button>
        </footer>
      </section>
    </div>
  );
}
