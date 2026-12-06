# UX review — v0.1.0-alpha

- **Date:** 2026-12-06
- **Build:** `main` after the adaptive layout (#22)
- **Purpose:** decide the UX part of the v0.1.0 polish
- **Decision:** every finding below is in v0.1.0 — see milestones 12–14 in
  [`ROADMAP.md`](../ROADMAP.md#road-to-v010-stable)

## How it was done

Every screen and dialog was walked through in light and dark mode at 1280×720
(a 1080p laptop at 150% scaling), with a mocked backend and realistic data:
first run, Create Workspace, workspace and project views, the note editor in
Code / Preview / Visual, a refused save, the Details / History / Trash dialogs,
and Settings. Each finding is rated against
[Nielsen's 10 usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/).
Contrast was computed from the theme tokens (WCAG 2.2 AA asks for 4.5:1 for
normal text). Keyboard use was checked with real Tab presses.

**Limits:** it ran in a browser, not in WebView2, and nobody but the reviewer
used the app. A short test with 3–5 real people (watching them create a project
and a styled note without help) would catch what a review cannot.

## Summary

ZlijaNote's core flows work and the safety model is strong. The biggest UX gaps
are about **first impressions** and **guidance**: new notes look unstyled, large
parts of the screen stay empty with nothing to do, errors read like compiler
output, and important actions are hidden.

**Severity:** 3 = major, fix before v0.1.0 · 2 = minor, fix if cheap ·
1 = cosmetic. **Effort:** S = hours, M = a day or two.

## Findings

### Severity 3 — major

**1. New notes look unstyled.** *Aesthetic and minimalist design.* Effort M.
- Preview and Visual render notes in the browser's default serif font, edge to
  edge, with tight spacing.
- That contradicts the product promise "make notes beautiful", and every user
  sees it on their very first note.
- **Fix:** give new notes a small default style in their own `<style>`, in the
  user's zone so it stays editable and portable: a readable font stack, about
  70 characters per line, line-height around 1.6, and spacing for headings,
  lists and code.

**2. Large empty areas with nothing to do.** *Recognition rather than recall.*
Effort M.
- **Workspace view:** about 85% of the window is empty except "Open a project or
  create a new one."
- **Project view:** "Open a note or create a new one."
- **Fix:**
  - The workspace view shows a dashboard: project cards with note counts, the
    most recently edited notes, and a **New Project** button.
  - Entering a project opens its most recent note.
  - An empty project shows a clear **Create your first note** button.

**3. Save errors read like compiler output.** *Help users recognize, diagnose,
and recover from errors.* Effort M.
- The message reads `Failed to save note: HTML line 3: <b> is not allowed` and
  `HTML line 3: </b> is not allowed`.
- It repeats itself for the closing tag, doesn't say what to do, and nothing
  marks the line in the editor.
- **Fix:**
  - Use plain language with a suggested fix, e.g. "`<b>` isn't supported — use
    `<strong>` for bold".
  - Report one item per element.
  - Mark the lines in the code editor's gutter, and click a message to jump to
    its line.
  - Make Ctrl+B and Ctrl+I in Visual produce `<strong>` and `<em>`, so the most
    common cause disappears.

**4. Important actions are hidden.** *Visibility, user control and freedom.*
Effort S–M.
- Deleting and renaming a note are only inside the Details dialog.
- Pinning is a 14 px icon.
- There's no context menu anywhere.
- **Fix:** add a **⋯** menu and a right-click menu on note cards: Open, Details
  (rename and tags), Pin / Unpin, Move to Trash. Do the same for project cards.

**5. Contrast and tiny text in light mode.** *Accessibility.* Effort S.
- Helper text (`ink-soft`) is **3.9:1**.
- Muted text on the side panels is **4.3:1**.
- Placeholders are **2.1:1**.
- Four places use 10 px text and six use 11 px (note cards, tag chips, project
  dates).
- Dark mode passes, except placeholders at 2.8:1.
- **Fix:** darken those tokens to at least 4.5:1 (placeholders at least 3:1,
  since they are hints) and use 12 px as the minimum text size.

### Severity 2 — minor

**6. The Visual editor doesn't teach itself.** *Recognition, help.* Effort M.
- Block tiles are tiny, text-only labels.
- An empty canvas gives no hint to drag blocks onto it.
- Double-clicking an image to choose a file is never mentioned.
- Below 1440 px the blocks are behind a **Components** button with no hint.
- **Fix:**
  - Add icons and larger labels to the block tiles.
  - Show "Drag a block here" on an empty canvas.
  - Add a tooltip on images.
  - Open the drawer automatically the first time Visual is used on a narrow
    window.

**7. Feedback is inconsistent.** *Consistency and standards, visibility of
status.* Effort M.
- Confirmations and messages (Move to Trash with unsaved changes, Delete
  forever, Backup done, links) use Windows system dialogs; everything else uses
  in-app dialogs.
- Pin, restore and backup give no in-app feedback.
- **Fix:** one in-app confirm dialog component and a toast system, reusing the
  existing "Element deleted — Undo" toast.

**8. The notes sidebar shows too little.** *Flexibility and efficiency.*
Effort S–M.
- At 720 px height only about two notes are visible: cards are 105 px or taller,
  and the project card plus filters take half the sidebar.
- Titles are cut at 1280 px ("Traits a…") while descriptions get three lines.
- **Fix:**
  - Use compact cards: title on up to two lines, description on one line, and
    one meta line.
  - Let the project card collapse into a slim header.

**9. Keyboard focus is faint and inconsistent.** *Accessibility.* Effort S.
- Focus uses the browser's thin default ring (0.8 px).
- The Code / Preview / Visual and HTML / CSS tabs are announced as tabs but
  don't respond to arrow keys.
- **Fix:**
  - Add one global `:focus-visible` ring (2 px, primary color, offset).
  - Make the arrow keys move between tabs (the standard tabs pattern).

**10. Long lines scroll sideways in Code mode.** *Efficiency.* Effort S.
- **Fix:** soft-wrap lines by default, with a toggle.

### Severity 1 — cosmetic

**11. Project cards.** Effort S.
- An empty grey banner block takes most of each card.
- The date reads `2026/12/01` and there's no note count.
- **Fix:** without a banner, show a slim zellige-tinted strip. Show
  "3 notes · updated 2 days ago".

**12. The workspace switcher is ambiguous.** Effort S.
- A name with a down chevron doesn't say "switch workspace".
- **Fix:** a "Switch workspace" tooltip, or a visible label on hover.

**13. Create Workspace hides the final folder.** Effort S.
- **Fix:** add a line saying "Will create: C:\Users\…\Documents\ZlijaNote".
- **Hardening:** the dialog crashes if the system's Documents-folder lookup
  returns nothing. That never happens in the real app, but it should be
  guarded.

**14. Dark mode details.** Effort S.
- The light-grey banner placeholder glares.
- The note page stays white. That fits a "paper" metaphor, but it should be a
  deliberate choice.

**15. Shortcuts can't be discovered.** Effort S.
- Ctrl+S, Ctrl+Z, Delete and Ctrl + / − are never shown.
- **Fix:** a shortcuts sheet (Ctrl+/) and shortcuts shown in button tooltips.

## Not in v0.1.0 (ideas for v0.2)

- Quick open (Ctrl+K) to jump to any note by title.
- Code and Preview side by side.
- A sample project on first run.

## What works well

- Safety: auto-save, history, Trash, refused saves that never lose text.
- The adaptive layout: title priority and the Components drawer.
- Clear first-run explanation of Workspace, Project and Note.
- Consistent zellige look and a polished dark mode.
