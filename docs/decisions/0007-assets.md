# RFC-0007: Assets

- **Feature Name:** `assets`
- **Start Date:** 2026-12-06
- **Author(s):** @YASSINE-azmi
- **RFC PR:** TBD
- **Status:** Draft

---

## 1. Summary

Images belong to a Project and live in its shared `assets/` folder. Notes refer
to them with a relative path (`<img src="../assets/diagram.png">`), so a note
still shows its images when the `.html` file is opened in any browser. Inside
the app, a read-only `zlija://` protocol serves those files to the Visual canvas,
Preview, and the project banner. Images are added from the file picker or the
clipboard; a Project can get a banner image when it is created.

Links in Preview move to milestone 9 (RFC-0005 had planned them here).

## 2. Motivation

Scenario 14: "Adds an image from file picker or clipboard inside an Image block".
Scenario 3: "Creates a new Project with a name and optional banner". The folder
layout (`assets/`) and the `banner_path` field already exist but were unused, and
the Image block showed only a placeholder.

## 3. Detailed Design

### 3.1 Storage

- Adding an image copies it into `<project>/assets/`. The name keeps the
  original file name, reduced to letters, digits, `-`, and `_`
  (`My Diagram.PNG` → `My-Diagram.png`); an existing name is never overwritten
  (`My-Diagram-2.png`).
- Pasted images are saved as `pasted.png`, `pasted-2.png`, ….
- Accepted types: png, jpg, jpeg, gif, webp, svg. SVG is safe in `<img>`:
  browsers never run scripts in an image.
- History copies stay HTML only (`docs/file-format.md`); assets are not copied.
- Unused images are never deleted automatically.

### 3.2 References

A note always uses `../assets/<name>`, relative to its `notes/` folder. The HTML
stays portable: copying the Project folder, or opening the note in a browser,
keeps the images working.

### 3.3 Showing images in the app: `zlija://`

The canvas and Preview are `srcdoc` frames, which cannot read files from disk.
Rust registers a `zlija` URI scheme:

```
zlija://localhost/<url-encoded project path>/assets/<file name>
(http://zlija.localhost/... on Windows)
```

- Each frame gets `<base href="zlija://localhost/<project>/notes/">`, so
  `../assets/x.png` resolves there without rewriting the note's HTML.
- The handler serves only a plain file name (no `/`, `\`, `..`) with an image
  extension, inside the `assets/` folder of a folder that is a valid Project.
  Everything else is a 404. It never writes.
- Preview's CSP becomes `img-src data: <zlija origin>`: still nothing from the
  internet.

### 3.4 Adding images

- **File picker:** double-clicking an Image in the Visual canvas opens the
  system file picker (replacing GrapesJS's asset manager); the chosen file is
  imported and becomes the image's `src`.
- **Clipboard:** pasting an image in the canvas fills the selected Image, or
  adds a new Image after the selected element (at the end when nothing is
  selected).
- In Code mode, users write `<img src="../assets/name.png">` themselves.

### 3.5 Project banner

"Create Project" gets an optional **Banner** row with a file picker. After the
Project is created, `set_project_banner` copies the image into `assets/` and
records `bannerPath: "assets/<name>"` in `project.zlija.json`. If only the
banner fails, the Project is kept and a warning says so. The banner replaces the
colored strip on project cards and in the sidebar.

### 3.6 Commands

| Command | Request | Returns |
|---|---|---|
| `import_image` | `projectPath`, `sourcePath` | `{ fileName, src }` |
| `save_pasted_image` | `projectPath`, `extension`, `bytes` | `{ fileName, src }` |
| `set_project_banner` | `projectPath`, `sourcePath` | `ProjectResponse` |

## 4. Drawbacks & Trade-offs

- Pasted bytes travel as a JSON number array, about four times their size. Fine
  for screenshots; switch to a raw IPC body if large pastes feel slow.
- Deleting an image from a note leaves the file in `assets/`. A cleanup tool can
  come later; deleting automatically could break another note.
- No UI to change or remove a banner after creation yet.

## 5. Alternatives

- **Tauri's built-in `asset:` protocol.** Rejected: it encodes the whole path as
  one URL segment, so relative paths like `../assets/x.png` cannot resolve against
  a `<base>`, and its scope would have to be widened at runtime.
- **Rewrite `src` to `data:` URLs for display.** Rejected: GrapesJS would export
  the rewritten `src`, so every save would need to map it back.
- **Absolute file paths in notes.** Rejected: notes would break when the Project
  moves to another folder or computer.

## 6. Breaking Changes

None. Existing notes and projects are unchanged; `bannerPath` was already in the
schema.

## 7. Unresolved Questions

- Should Code mode get an "Insert image" button?
- Should the Project view offer "Change banner"?
