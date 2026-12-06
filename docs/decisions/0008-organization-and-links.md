# RFC-0008: Organization and Links

- **Feature Name:** `organization_and_links`
- **Start Date:** 2026-12-06
- **Author(s):** @YASSINE-azmi
- **RFC PR:** TBD
- **Status:** Draft

---

## 1. Summary

The project sidebar learns to find and order notes: title search, a Recent/A–Z
sort, tag filters, and pinned notes. A **Note details** dialog edits a note's
title, description, and tags, which live in its `<head>`. Links in Preview open
other notes in the app and external pages in the browser after confirmation.

Milestone 9 ships in two PRs: **(a)** organization (§3.1–3.5), **(b)** links
(§3.6).

## 2. Motivation

Scenario 16 ("Finds a note via title search") and scenario 17 ("Adds tags and
pins a note"). `docs/ui-flow.md` lists search, tags filter, pinned and recent
notes in the project view, and RFC-0006 promised a way to edit title,
description, and tags once the `<head>` stopped being editable in Code mode.
Links were moved here from milestone 8 (RFC-0007).

## 3. Detailed Design

### 3.1 Search and sort

- The search box above the list filters by **title only**
  (`docs/product-spec.md`), case-insensitive, as you type.
- The sort switch toggles **Recent** (last updated first, the default) and
  **A–Z**. "Recent notes" is this default order, not a second list.

### 3.2 Tags

- Tags are stored in `<meta name="zlijanote:tags" content="rust, generics">`
  (RFC-0004).
- Saved tags are trimmed, split on commas, empty ones dropped, and duplicates
  removed case-insensitively, keeping the first spelling.
- The sidebar shows every tag used in the project as a chip; clicking one shows
  only notes with that tag (click again to clear). Tags appear on note cards.

### 3.3 Pinned notes

- `project.zlija.json` gains `pinned_notes`: note **ids** (not file names), most
  recently pinned last. Older files without the field read as "nothing pinned".
- Each note card has a pin toggle. Pinned notes appear first under **Pinned**,
  most recently pinned on top (A–Z when sorted A–Z); search and tag filters
  apply to both sections.

### 3.4 Note details

- A **Details** button next to the note title opens a dialog (the New Note
  dialog in edit mode) with title, description, and tags.
- Saving rewrites only those three values in `<head>`, escaped. The body, the
  CSS, the other metadata, and the **file name** stay the same.
- It goes through the same path as a content save: a history copy first,
  `zlijanote:updated` set to now, atomic replace. An empty title is refused and
  the file is untouched.

### 3.5 Commands

| Command | Request | Returns |
|---|---|---|
| `set_note_pinned` | `projectPath`, `noteId`, `pinned` | `ProjectResponse` (now with `pinnedNotes`) |
| `update_note_details` | `notePath`, `title`, `description`, `tags` | `NoteResponse` |

### 3.6 Links in Preview (PR b)

A sandbox without scripts cannot report clicks, so Preview changes from
`sandbox=""` to `sandbox="allow-scripts"`, still **without** `allow-same-origin`,
`allow-popups`, `allow-forms`, or `allow-top-navigation`:

- The CSP adds `script-src 'nonce-<random>'` with a new random nonce for every
  render. Only the app's own ~5-line script carries it, so a `<script>` or an
  `onclick` in the note (possible in unsaved text) still never runs.
- That script catches every click on `a[href]`, cancels it, and posts the raw
  `href` to the app. The app accepts messages only from that frame's window and
  only with that shape.
- The frame keeps its opaque origin: no access to the app, Tauri, or files, and
  the CSP still blocks the network (except the project's images).

The app resolves the `href` against the note's `zlija://…/notes/` base:

| Link | Result |
|---|---|
| `./other.html`, `other.html#part` (a `.html` file in the same `notes/` folder) | Opens that note in the app; unsaved changes ask first, as when clicking the sidebar |
| `https://…`, `http://…`, `mailto:…` | "Open this link in your browser?" → the system browser, through Tauri's official `opener` plugin (only `http`, `https`, `mailto`, `tel` are allowed) |
| `#section` | Nothing |
| Anything else (`../assets/x.png`, another project, `file:`, `javascript:`) | A short message: only note and web links open |

Links in the Visual canvas are not followed (GrapesJS selects them for editing).
A missing target note shows the usual "Note not found" error in the editor.

## 4. Drawbacks & Trade-offs

- Search is title-only by decision; full-text search is out of scope for v0.1.
- Renaming a note does not rename its file (RFC-0004); links by file name keep
  working.
- Preview now allows scripts, limited by a per-render nonce to the app's own
  click handler; a CSP bug there would matter more than before.
- Pinned ids of deleted notes stay in `project.zlija.json` until milestone 10
  (Trash) cleans them up; they are ignored.

## 5. Alternatives

- **Pins inside each note's `<head>`.** Rejected: `docs/file-format.md` puts
  pinned notes in `project.zlija.json`, and pinning would otherwise rewrite the
  note and add a history entry.
- **A separate "Recent" list.** Rejected: the main list already sorts by last
  update; a second list repeats the same notes.
- **Tag editing inline on the card.** Rejected for now: one dialog for all
  three `<head>` values is simpler and matches the New Note dialog.

## 6. Breaking Changes

None. `pinned_notes` is optional in `project.zlija.json`.

## 7. Unresolved Questions

- Should tags be renamable project-wide?
- Should the sort choice be remembered per project?
