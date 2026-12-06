import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";

// Images live in the project's `assets/` folder and notes use `../assets/x.png` (RFC-0007).
// The app shows them through the read-only `zlija://` protocol served by Rust.

export const IMAGE_EXTENSIONS = ["png", "jpg", "jpeg", "gif", "webp", "svg"];

export interface ImageResponse {
  fileName: string;
  /** Relative to the note's `notes/` folder, e.g. `../assets/diagram.png`. */
  src: string;
}

/** `zlija://localhost/<project>` (`http://zlija.localhost/<project>` on Windows). */
export const projectUrl = (projectPath: string) => convertFileSrc(projectPath, "zlija");

/** Base URL for a note, so `../assets/x.png` resolves to the project's assets. */
export const notesBaseUrl = (projectPath: string) => `${projectUrl(projectPath)}/notes/`;

/** `.../Project/notes/a.html` → `.../Project`. */
export const projectOfNote = (notePath: string) => notePath.replace(/[\\/]notes[\\/][^\\/]+$/, "");

export const bannerUrl = (project: { path: string; bannerPath: string | null }) =>
  project.bannerPath ? `${projectUrl(project.path)}/${project.bannerPath.replace(/\\/g, "/")}` : null;

/** Opens the file picker for one image; null when cancelled. */
export async function pickImage(): Promise<string | null> {
  const picked = await open({
    multiple: false,
    directory: false,
    filters: [{ name: "Images", extensions: IMAGE_EXTENSIONS }],
  });
  return typeof picked === "string" ? picked : null;
}

export async function importImage(projectPath: string, sourcePath: string) {
  return invoke<ImageResponse>("import_image", { request: { projectPath, sourcePath } });
}

/** Saves a pasted image file into `assets/`. */
export async function savePastedImage(projectPath: string, file: File) {
  const extension = file.type.replace("image/", "").replace("svg+xml", "svg");
  const bytes = Array.from(new Uint8Array(await file.arrayBuffer()));
  return invoke<ImageResponse>("save_pasted_image", { request: { projectPath, extension, bytes } });
}
