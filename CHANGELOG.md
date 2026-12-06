# Changelog

All notable changes to ZlijaNote are written here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [0.1.0-alpha] - Unreleased

The first public version: a local-first note editor where every note is a real,
portable `.html` file. For Windows (installer) and Linux (AppImage).

This is an **alpha**: expect rough edges, and keep backups of notes you care
about (the app can make them for you, see below).

### Workspaces and projects

- Choose or create a Workspace folder on first run; recent Workspaces are
  remembered.
- Projects are plain folders with `notes/`, `assets/`, `history/`, `trash/`, and
  a `project.zlija.json`.
- Optional project banner image.
- Light, dark, or system theme, inspired by Moroccan zellige colors.

### Notes

- Every note is a complete HTML document: content in `<body>`, its own CSS in
  `<style>`, and metadata (title, description, tags, dates, id) in `<head>`.
- Open a note in any browser and it looks the same, images included.
- Note details: edit title, description, and tags; the file name never changes.

### Editing

- **Visual** mode (GrapesJS): drag Heading, Paragraph, Quote, Divider, Section,
  Container, Row, Spacer, Image, Code Block, Table, Callout, Button, Checklist,
  Card, and Badge onto the note; reorder; edit text in place; undo/redo.
- **Style** inspector: text color, background, padding, border radius. Saved as a
  CSS class for that element, never as inline styles.
- Selection breadcrumb, and an "Element deleted — Undo" toast.
- **Code** mode with separate HTML and CSS editors (CodeMirror).
- Your own CSS is saved exactly as written; the Visual editor only rewrites its
  own marked CSS zone.
- Auto-save 3 seconds after typing stops, plus Save / Ctrl+S.

### Safety

- HTML is checked against the v0.1 whitelist and CSS for broken structure before
  every save. Problems are listed with line numbers; nothing is saved and nothing
  is deleted until they are fixed.
- **Preview** runs in a sandboxed frame: the note's own JavaScript never runs,
  and nothing is loaded from the internet.
- Links in Preview: other notes open in the app; web links open in your browser
  after you confirm.
- **History**: the last 30 versions of each note, viewable and restorable.
  Restoring first saves the current version.
- **Trash**: deleted notes can be restored, or deleted forever after a
  confirmation.
- **Backup Project…** saves the whole project as one ZIP file.

### Organization

- Search notes by title, sort by last update or A–Z, filter by tag, pin notes to
  the top.

### Images

- Add images from the file picker or by pasting them into the Visual editor.
  They are copied into the project's `assets/` folder and referenced as
  `../assets/name.png`.

### Known limitations

- The Windows installer is not code-signed yet: Windows SmartScreen shows
  "Windows protected your PC" the first time. Click **More info → Run anyway**.
- No macOS build yet.
- Ctrl+B in Visual text inserts `<b>`, which is not in the whitelist; use the
  toolbar's **B** button instead.
- Ticking a checklist box is not saved yet.
- There is no "Empty Trash" button and no automatic backup.
- Search covers titles only.

[0.1.0-alpha]: https://github.com/YASSINE-azmi/ZlijaNote/releases/tag/v0.1.0-alpha
