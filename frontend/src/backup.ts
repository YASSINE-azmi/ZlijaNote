import { invoke } from "@tauri-apps/api/core";
import { save } from "@tauri-apps/plugin-dialog";
import { notify } from "./feedback";

/**
 * "Backup Project" (RFC-0009): asks where to save, zips the whole project folder, and says
 * how it went. `onBusy` follows the work, for a button label. Shared by the sidebar and the
 * project card menu.
 */
export async function backupProject(project: { name: string; path: string }, onBusy?: (busy: boolean) => void) {
  const date = new Date().toISOString().slice(0, 10);
  const destinationPath = await save({
    title: "Backup Project",
    defaultPath: `${project.name}-backup-${date}.zip`,
    filters: [{ name: "ZIP archive", extensions: ["zip"] }],
  });
  if (!destinationPath) return;
  onBusy?.(true);
  try {
    const result = await invoke<{ path: string; files: number }>("backup_project", {
      request: { projectPath: project.path, destinationPath },
    });
    notify(`Backup saved (${result.files} files):\n${result.path}`);
  } catch (err) {
    notify(String(err), { kind: "error" });
  } finally {
    onBusy?.(false);
  }
}
