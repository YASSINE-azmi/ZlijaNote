# RFC-0004: Notes Core

- **Feature Name:** `notes_core`
- **Start Date:** 2026-12-05
- **Author(s):** @YASSINE-azmi
- **RFC PR:** TBD
- **Status:** Draft

---

## 1. Summary

Notes become real, portable `.html` files inside a Project's `notes/` folder.
This RFC fixes how note metadata is written in the `<head>`, how note files are
named, how notes are created, listed, opened, and saved, and how every save keeps
a copy of the previous version in `history/<note-id>/`.

The app gains a project view (notes sidebar) and a first editor: the **Code** tab
edits the raw note file. Preview and Visual arrive in milestones 6 and 7.

## 2. Motivation

`docs/file-format.md` decides that a note is a complete HTML document with its
CSS in `<head>` and its metadata in `<head>`, but not *how* the metadata is
written or how files are named. Every later milestone (code modes, the visual
editor, search, tags, trash, history) reads or writes this format, so it must be
fixed before they start.

Use cases:

- Create an empty note with a title and optional description (scenario 4).
- Edit, save, close the app, reopen, and find the note as it was (scenario 15).
- Open the `.html` file in any browser and see the content, with the note title
  in the browser tab (scenario 20).

## 3. Detailed Design

### 3.1 File naming

A note lives at `notes/<slug>.html`. The slug is derived from the title when the
note is created:

- lowercase; every run of characters that is not a letter or digit (any
  language, so Arabic titles keep their letters) becomes one `-`; leading and
  trailing `-` are removed;
- an empty slug becomes `note`;
- if the file exists, `-2`, `-3`, … is appended.

The file name never changes afterwards in this milestone; the title is metadata.
Renaming files is out of scope.

### 3.2 Metadata in `<head>`

A new note is written as:

```html
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Rust Ownership</title>
<meta name="description" content="Notes on moves and borrowing.">
<meta name="zlijanote:schema" content="1">
<meta name="zlijanote:id" content="550e8400-e29b-41d4-a716-446655440000">
<meta name="zlijanote:created" content="2026-12-05T21:30:00Z">
<meta name="zlijanote:updated" content="2026-12-05T21:30:00Z">
<meta name="zlijanote:tags" content="">
<style>
</style>
</head>
<body>
</body>
</html>
```

| Field | Where | Rule |
|---|---|---|
| Title | `<title>` | Required, trimmed, not empty. Shown in browser tabs. |
| Description | `<meta name="description">` | Optional, may be empty. |
| Schema | `zlijanote:schema` | `1`. Other values are rejected. |
| Id | `zlijanote:id` | UUID, generated at creation; names the history folder. |
| Created / Updated | `zlijanote:created` / `zlijanote:updated` | RFC 3339 UTC. |
| Tags | `zlijanote:tags` | Comma-separated, may be empty (used in milestone 9). |

Text values are HTML-escaped when written and unescaped when read. Standard tags
(`title`, `description`) are used where they exist so browsers and other tools
understand the file; ZlijaNote-only fields use the `zlijanote:` prefix.

### 3.3 Reading metadata

Rust reads the `<title>` and the `<meta name=… content=…>` tags inside `<head>`.
Attribute order, quote style (`"` or `'`), letter case of tag and attribute
names, and the common entities (`&amp;`, `&lt;`, `&gt;`, `&quot;`, `&#39;`) are
handled. A file without a valid `zlijanote:id`, `zlijanote:schema`, and title is
not a ZlijaNote note.

This is a focused reader, not a full HTML parser: ZlijaNote only needs these
tags, and the rest of the document is never parsed or rewritten.

### 3.4 Listing

`list_notes` reads every `*.html` file directly inside `notes/`, keeps the ones
with valid metadata, and skips everything else (like `list_projects` skips stray
folders). Order: most recently updated first.

### 3.5 Saving

`save_note(note_path, content)`:

1. Validate the path: a `.html` file inside the `notes/` folder of a valid
   Project. Any other path is rejected.
2. Read the metadata from the **new** content. If it is invalid, or its
   `zlijanote:id` differs from the file on disk, the save is refused with a
   clear error; the file on disk is not touched and the editor keeps the text.
3. Copy the current file to `history/<note-id>/<timestamp>.html`, then delete
   the oldest copies beyond **30**.
4. Set `zlijanote:updated` to now by replacing only that attribute value in the
   new content. Nothing else in the user's text is changed.
5. Write to a temporary file in `notes/` and rename it over the note, so a crash
   cannot leave a half-written note.

This is both the "safety copy before save" and the storage for version history;
milestone 10 adds the screen to browse and restore versions.

### 3.6 Commands

| Command | Request | Returns |
|---|---|---|
| `create_note` | `projectPath`, `title`, `description` | `NoteResponse` |
| `list_notes` | `projectPath` | `NoteResponse[]` |
| `open_note` | `notePath` | `{ note: NoteResponse, content: string }` |
| `save_note` | `notePath`, `content` | `NoteResponse` |

`NoteResponse`: `id`, `title`, `description`, `tags`, `path`, `fileName`,
`createdAt`, `updatedAt` (camelCase JSON, like the other DTOs).

### 3.7 UI

From the Figma "Project Dashboard" frames:

- Opening a Project switches the sidebar to the project view: "← Projects list",
  the project card, the note count, **New Note**, and note cards with title,
  description, and "Updated …".
- **New Note** opens a dialog with title and optional description.
- The main area shows the note title, save status ("Saved · 2 min ago" or
  "Unsaved changes"), the Code / Preview / Visual tabs (Preview and Visual
  disabled until their milestones), the file name, and a plain text editor with
  line numbers.
- Save with the button or Ctrl+S. Leaving a note with unsaved changes asks for
  confirmation.

## 4. Drawbacks & Trade-offs

- The Code tab edits the whole file in this milestone, so a user can break the
  metadata. Saves with broken metadata are refused, so the file on disk stays
  valid. Milestone 6 splits the editor into HTML (`<body>`) and CSS views.
- The metadata reader is intentionally small. Exotic but valid HTML in `<head>`
  (for example a `<meta>` inside a comment) may be read differently than a
  browser would.
- No auto-save yet; it comes with the real code editor in milestone 6.
- File names follow the first title. A renamed note keeps its old file name until
  renaming is designed.

## 5. Alternatives

- **Metadata in a JSON sidecar file or `project.zlija.json`.** Rejected: the note
  stops being self-contained, and copying one `.html` file would lose its title
  and dates.
- **One `<script type="application/json">` block for all metadata.** Rejected:
  v0.1 forbids `<script>` in notes, and validators would have to special-case it.
- **File names from the note id (UUID).** Rejected: unreadable in a file
  manager, against the "no lock-in" principle.
- **A full HTML parser crate.** Postponed: it is not needed to read a handful of
  tags, and adding a dependency tree for it is not justified yet. Re-evaluate in
  milestone 6, where the HTML whitelist needs a real parser anyway.

## 6. Breaking Changes

None. Notes did not exist before. `.html` files without ZlijaNote metadata in an
existing `notes/` folder are ignored, never modified.

## 7. Unresolved Questions

- Should renaming a note rename its file? (Design with milestone 9's
  organization work.)
- Should history copies be pruned by age as well as by count?
