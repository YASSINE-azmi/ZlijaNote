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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 p-5 backdrop-blur-[1px]"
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
        className="w-full max-w-[590px] rounded-2xl bg-page p-5 font-mono text-ink shadow-2xl"
      >
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-[11px]">
            <img src="/assets/ui/dialog-logo.svg" alt="" width={36} height={36} />
            <h2
              id="create-project-title"
              className="text-[20px] font-medium leading-[2]"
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

        <p className="mt-[26px] text-[16px] leading-[1.5]">
          Create a local project for related notes and assets.
        </p>

        <label htmlFor="project-name" className="mt-[10px] block text-[16px] leading-[2]">
          Project name
        </label>
        <input
          id="project-name"
          autoFocus
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={submitOnEnter}
          placeholder="Rust Learning"
          className="mt-[3px] h-[30px] w-full max-w-[527px] rounded-lg border border-field-line bg-field px-[18px] text-[16px] outline-none placeholder:text-ink-faint focus:border-primary focus:ring-2 focus:ring-primary/15"
        />

        <label
          htmlFor="project-description"
          className="mt-[11px] block text-[16px] leading-[2]"
        >
          Description — optional
        </label>
        <input
          id="project-description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          onKeyDown={submitOnEnter}
          placeholder="Notes, examples, and experiments for learning Rust."
          className="mt-[1px] h-[30px] w-full max-w-[527px] rounded-lg border border-field-line bg-field px-[18px] text-[16px] outline-none placeholder:text-ink-faint focus:border-primary focus:ring-2 focus:ring-primary/15"
        />

        <p className="mt-[11px] text-[16px] leading-[2]">Banner — optional</p>
        <div className="mt-[1px] flex max-w-[527px] items-center gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={async () => setBannerSource((await pickImage()) ?? bannerSource)}
            className="h-[30px] shrink-0 cursor-pointer rounded-lg bg-neutral px-4 text-[14px] font-bold transition-colors hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            Choose image…
          </button>
          <span className="truncate text-[14px] text-ink-soft" title={bannerSource ?? undefined}>
            {bannerSource ? bannerSource.split(/[\\/]/).pop() : "No image"}
          </span>
          {bannerSource && (
            <button
              type="button"
              onClick={() => setBannerSource(null)}
              className="cursor-pointer text-[14px] underline"
            >
              Remove
            </button>
          )}
        </div>

        <p className="mt-[11px] text-[14px] leading-[2] text-ink-soft">
          This project will be created in:{" "}
          <span className="font-medium">{workspaceName}</span>
        </p>

        {error && <p className="mt-2 text-sm text-red-600">Error: {error}</p>}

        <footer className="mt-[24px] flex items-center justify-between pl-[85px] pr-[51px]">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="h-[30px] w-[100px] cursor-pointer rounded-lg bg-neutral text-[16px] font-bold transition-colors hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleCreate}
            disabled={busy || !name.trim()}
            className="h-[30px] w-[200px] cursor-pointer rounded-lg bg-primary text-[16px] font-bold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Creating..." : "Create Project"}
          </button>
        </footer>
      </section>
    </div>
  );
}
