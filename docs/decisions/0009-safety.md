# RFC-0009: Safety — Trash, History, Backup

- **Feature Name:** `safety`
- **Start Date:** 2026-12-06
- **Author(s):** @YASSINE-azmi
- **RFC PR:** TBD
- **Status:** Draft

---

## 1. Summary

Nothing a user makes is lost by accident. Deleting a note moves it to the
project's `trash/`, where it can be restored or deleted forever. The last 30
versions of every note, already kept since RFC-0004, can be viewed and
restored. A project can be backed up to a ZIP file.

Milestone 10 ships in two PRs: **(a)** Trash and History (§3.1–3.3),
**(b)** Backup (§3.4).

## 2. Motivation

Scenarios 18 ("Deletes a note and restores it from Trash") and 19 ("Creates a
local Backup of the Project"). `docs/file-format.md` fixes the rules: deleting
only moves to `trash/`, permanent deletion needs confirmation, restoring a
version first saves the current one, history holds HTML only.

## 3. Detailed Design

### 3.1 Trash

- **Move to Trash** is in the Note details dialog (not the header, to avoid
  accidental clicks). No confirmation: it can be undone. If the editor has
  unsaved changes, it asks first, because those are not in the file.
- The file moves from `notes/x.html` to `trash/x.html` (`x-2.html` if taken).
  Its `history/<note-id>/` stays. The note is unpinned.
- **Trash (n)** at the bottom of the sidebar opens the list of deleted notes
  (title, last update):
  - **Restore** moves it back to `notes/` under its old name, or `x-2.html` if a
    new note took the name meanwhile. History comes back with it (same id).
  - **Delete forever** asks "This cannot be undone", then removes the file and
    its history folder. Only files already in `trash/` can be deleted, so
    nothing goes from `notes/` straight to nowhere.

### 3.2 History

- **History** next to Details lists the saved versions, newest first, with their
  date and "x minutes ago". The time comes from the history file name the app
  writes (`20261206T100000.000000000Z.html`); any other name is never read.
- Selecting a version shows it in the same sandboxed Preview frame (RFC-0008),
  with links disabled.
- **Restore this version** goes through the normal save path: the current file
  becomes a new history entry first, then the version replaces it (title and
  metadata included), with `zlijanote:updated` set to now. A version whose
  `zlijanote:id` differs from the note's is refused.
- With unsaved changes, Restore is disabled ("Save your changes first"), since
  they are not in any version yet.
- The limit stays 30 versions per note; HTML only, no assets.

### 3.3 Commands (PR a)

| Command | Request | Returns |
|---|---|---|
| `trash_note` | `notePath` | `ProjectResponse` (pins may change) |
| `list_trash` | `projectPath` | `NoteResponse[]` |
| `restore_note` | `notePath` (in `trash/`) | `NoteResponse` |
| `delete_note_forever` | `notePath` (in `trash/`) | — |
| `list_note_history` | `notePath` | `{ fileName, savedAt }[]` |
| `open_note_version` | `notePath`, `fileName` | `{ html, css }` |
| `restore_note_version` | `notePath`, `fileName` | `NoteResponse` |

### 3.4 Backup (PR b)

- **Backup…** at the bottom of the project sidebar opens the system save dialog
  with `<Project>-backup-<YYYY-MM-DD>.zip` suggested.
- Rust zips **every file** of the project folder (`notes/`, `assets/`,
  `history/`, `trash/`, `project.zlija.json`) under a top folder named after the
  project, with DEFLATE compression. The app's own half-written `*.tmp` files
  are skipped.
- The ZIP is written to `<chosen>.zip.tmp` and renamed at the end, so a failed
  backup never leaves a broken file under the chosen name. The save dialog
  already asks before replacing an existing file.
- Refused: a name not ending in `.zip`, and any place inside the project folder
  (the backup would contain itself next time).
- When done, a message shows the path and the number of files.

| Command | Request | Returns |
|---|---|---|
| `backup_project` | `projectPath`, `destinationPath` | `{ path, files }` |

New dependency: the `zip` crate with only the `deflate` feature, and the dialog
plugin's `allow-save` permission.

## 4. Drawbacks & Trade-offs

- The Trash is never emptied automatically; there is no "Empty Trash" button
  yet. Deleted notes keep using disk space until deleted forever.
- Versions can be compared only by looking at them one at a time.
- Backups are manual; nothing reminds the user to make one. Restoring a backup
  means unzipping it into the Workspace by hand.
- A note restored from the Trash may come back under a new file name, which
  breaks links to its old name (RFC-0008); the sidebar shows the new name.

## 5. Alternatives

- **Confirm every Move to Trash.** Rejected: it can be undone, and the spec
  avoids confirmation for reversible actions.
- **Keep deleted notes in `notes/` with a "deleted" flag.** Rejected:
  `docs/file-format.md` puts them in `trash/`, and the file would still show up
  in other tools as a live note.
- **Restore a version without saving the current one first.** Rejected by the
  spec: restore never destroys the current version.

## 6. Breaking Changes

None. The folders `trash/` and `history/` already exist in every project.

## 7. Unresolved Questions

- Should the Trash be emptied after a number of days?
- Should History show which version was a restore?
