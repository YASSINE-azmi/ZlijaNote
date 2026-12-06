# RFC-0011: Guidance and Feedback

- **Feature Name:** `guidance_and_feedback`
- **Start Date:** 2026-12-06
- **Author(s):** @YASSINE-azmi
- **RFC PR:** TBD
- **Status:** Draft

---

## 1. Summary

Milestone 14 of the road to v0.1.0: the app always shows what to do next and what
just happened. It ships in two PRs:

- **(a) Feedback and discoverability** (this part): in-app confirmations and
  toasts instead of system dialogs (UX #7), ⋯ and right-click menus on note and
  project cards (UX #4), a clear workspace switcher (UX #12), and a keyboard
  shortcuts sheet (UX #15).
- **(b) Guidance:** a workspace dashboard and empty states (UX #2), plain-language
  save errors marked in the editor (UX #3), and Visual editor onboarding (UX #6).

## 2. Motivation

The UX review ([`docs/ux-review-v0.1.md`](../ux-review-v0.1.md)) found that
confirmations used Windows system dialogs while everything else was in-app, that
pinning, restoring, and backing up gave no feedback, that deleting and renaming
were hidden in the Details dialog, and that no shortcut was discoverable.

## 3. Detailed Design (part a)

### 3.1 Confirmations and toasts (UX #7)

`src/feedback.tsx` provides two functions usable anywhere, backed by one host
component mounted next to the app:

- `confirm({ title, message, confirmLabel, danger })` → `Promise<boolean>`: an
  in-app `alertdialog`. The confirm button has focus; Esc or a click outside
  cancels; destructive actions use a red button. Esc closes only the topmost
  layer (a confirmation over the Trash dialog leaves the Trash open).
- `notify(message, { kind, action })`: a toast at the bottom center for 5
  seconds, at most three at once, with an optional action button. Errors use
  `role="alert"`, others `role="status"`.

Every system `ask`/`message` dialog is replaced: leaving a note with unsaved
changes, opening a web link, a link that cannot open, moving an unsaved note to
the Trash, deleting forever, backup results, and a failed banner. The system file
pickers stay (they are the right tool for choosing files).

New feedback: "Pinned …" / "Unpinned …", "Restored …", "Deleted … forever",
"Backup saved …", and **"Moved to Trash · Undo"**. `trash_note` now returns the
note's path in `trash/` with the project, so Undo restores it and reopens it if it
was open.

### 3.2 Card menus (UX #4)

`ContextMenu` opens at the pointer on right-click, or under a **⋯** button that
appears on hover and keyboard focus. Arrow keys move, Enter selects, Esc or a
click outside closes.

- **Note cards:** Open, Details…, Pin to the top / Unpin, Move to Trash (red).
  Details opens the existing dialog from the sidebar; if that note is open in the
  editor, its header refreshes without touching the text being edited. Moving the
  open note to the Trash asks first only when it has unsaved changes.
- **Project cards:** Open, Backup… (the backup flow moved to `src/backup.ts`,
  shared with the sidebar button).

### 3.3 Workspace switcher (UX #12)

The workspace button shows a small "WORKSPACE · SWITCH" label above the name and
has the accessible name "Switch workspace (current: …)".

### 3.4 Shortcuts (UX #15)

`src/shortcuts.tsx` lists every shortcut once. **Ctrl+/** opens the list as a
sheet anywhere; Settings shows the same table; the Save button's tooltip names
Ctrl+S.

## 4. Drawbacks & Trade-offs

- Toasts disappear after 5 seconds; Undo is not available after that (the
  Trash still is).
- A note restored by Undo is no longer pinned (moving to the Trash unpins).
- The project menu has only Open and Backup for now; project rename and delete
  are not designed yet.

## 5. Alternatives

- **Keep system dialogs for destructive actions.** Rejected: mixing styles was
  the finding, and the in-app dialog is equally modal and keyboard-friendly.
- **A permanent menu bar.** Rejected: the app has few actions; card menus keep
  them where the user is looking.

## 6. Breaking Changes

`trash_note` returns `{ project, trashPath }` instead of the project alone. The
only caller is the app.

## 7. Unresolved Questions

- Should toasts stay longer when they carry an action?
- Should project rename and delete join the project menu (needs a design)?
