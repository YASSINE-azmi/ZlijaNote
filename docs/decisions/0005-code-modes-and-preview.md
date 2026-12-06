# RFC-0005: Code Modes and Preview

- **Feature Name:** `code_modes_and_preview`
- **Start Date:** 2026-12-05
- **Author(s):** @YASSINE-azmi
- **RFC PR:** TBD
- **Status:** Draft

---

## 1. Summary

The Code tab becomes a real code editor with two modes: **HTML** edits the inside
of the note's `<body>`, **CSS** edits the inside of its `<style>`. The rest of the
file (doctype, metadata) is owned by the app. Saves check the HTML against the
v0.1 whitelist and the CSS for broken structure, and are refused with line
numbers when something is wrong. Notes save automatically 3 seconds after typing
stops. The **Preview** tab shows the note in a sandboxed frame that cannot run
JavaScript or load anything from the network.

## 2. Motivation

Milestone 5 let the user edit the whole file, so a typo in `<head>` could break
the metadata, and nothing stopped `<script>` from being saved. This milestone
delivers scenarios 9–13 and 21 of `docs/product-spec.md`: write HTML and CSS by
hand, see the result, get clear errors, never lose work, and never run code.

## 3. Detailed Design

### 3.1 Parts of a note

`open_note` returns `{ note, html, css }`:

- `html`: the text between `<body …>` and the last `</body>`;
- `css`: the text between the first `<style …>` in `<head>` and its `</style>`.

`save_note(notePath, html, css)` reads the file on disk, replaces only those two
ranges, then follows RFC-0004 §3.5 (history copy, `zlijanote:updated`, atomic
write). Everything outside the two parts stays byte for byte. A file without a
`<style>` in `<head>` or without `<body>` cannot be opened in Code mode
(`Note has no <style> in its <head> or no <body>`).

### 3.2 HTML rules

The HTML is read with the `html5ever` tokenizer (already in the dependency tree
through Tauri). Every problem is reported with its line, for example
`HTML line 3: <script> is not allowed`:

- start and end tags must be in the whitelist of `docs/file-format.md`;
  `iframe` is refused until the Embed block exists (milestone 7);
- attributes starting with `on` (event handlers) are refused;
- attribute values starting with `javascript:` are refused;
- `input` must be `type="checkbox"`.

Comments and text are free. HTML is not re-indented or "fixed".

### 3.3 CSS rules

The CSS is saved exactly as written. A save is refused when braces do not match,
a comment or a quoted string is never closed, or the CSS contains `</style`
(which would end the style block early). Property names and values are not
checked: browsers ignore what they don't understand, and a stricter check would
refuse valid modern CSS.

### 3.4 Saving

- Manual: the **Save** button or Ctrl+S.
- Automatic: 3 seconds after the last change, and when switching HTML ↔ CSS or
  Code ↔ Preview.
- A refused save leaves the file and its history untouched, keeps the text in
  the editor, shows the problems, and shows "Not saved · fix the problems below".
  It is retried automatically once the text changes again.
- One history copy per successful save, so the history records finished
  changes, not keystrokes (limit stays 30).

### 3.5 Preview

The Preview renders the current editor text (saved or not) in an
`<iframe sandbox="" srcdoc=…>`: no scripts, no forms, no popups, no access to
the app or its origin. The document carries a CSP
(`default-src 'none'; style-src 'unsafe-inline'; img-src data:`), so nothing is
loaded from the network. Links are inert until milestone 8: `<base
target="_blank">` sends them to a popup the sandbox refuses, and if the frame
still navigates (a `target="_self"` link) the Preview reloads the note.

### 3.6 UI

From the Figma "Project Dashboard" frames: Code / Preview / Visual tabs (Visual
disabled until milestone 7), and in Code mode a small HTML | CSS switch above a
CodeMirror 6 editor with line numbers, syntax highlighting, bracket matching,
and search. The editor follows the app theme through the existing color tokens.

## 4. Drawbacks & Trade-offs

- The `<head>` can no longer be edited in the app. Title, description, and tags
  get their own UI in milestone 9.
- Problems are shown in a list above the editor, not as marks in the gutter.
- A `target="_self"` link in Preview still fetches the other page once before the
  Preview resets (without scripts). Milestone 8 handles links properly.
- The metadata reader from RFC-0004 stays a focused reader; it is now only run on
  heads the app writes.

## 5. Alternatives

- **Validate in the frontend.** Rejected: the backend is the trust boundary; the
  frontend could be bypassed.
- **A full DOM parser (`kuchikiki`, `scraper`) for validation.** Not needed: the
  tokenizer gives tags, attributes, and line numbers, which is all the rules use.
- **Remove unsupported tags on save.** Rejected: the app never silently changes
  user code (`docs/security.md` §6).
- **Allow saving invalid HTML with a warning.** Rejected: `docs/file-format.md`
  says unsupported HTML is not saved until fixed.

## 6. Breaking Changes

`open_note` returns `html` and `css` instead of `content`, and `save_note` takes
`html` and `css` instead of `content`. The only caller is the app's editor.
Notes on disk do not change format.

## 7. Unresolved Questions

- Should the whitelist grow (`br`, `sup`, `sub`, `details`)? Decide from real use
  before v0.1.0-alpha.
- Should auto-save be configurable in Settings?
