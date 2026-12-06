# RFC-0010: Look and Accessibility

- **Feature Name:** `look_and_accessibility`
- **Start Date:** 2026-12-06
- **Author(s):** @YASSINE-azmi
- **RFC PR:** TBD
- **Status:** Draft

---

## 1. Summary

Milestone 13 of the road to v0.1.0: notes and the app look good and are readable
for everyone. New notes start with a small readable style; text contrast and
size meet WCAG AA; keyboard focus is clear and tab groups work with the arrow
keys; the sidebar shows more notes; project cards say what is inside.

It fixes UX review findings #1, #5, #8, #9, #11, and #14
([`docs/ux-review-v0.1.md`](../ux-review-v0.1.md)).

## 2. Motivation

The UX review found that every new note rendered in the browser's default serif
font from edge to edge, that helper text, muted text, and placeholders were
below the contrast standard in light mode, that keyboard focus was the browser's
faint default, and that only about two notes fit in the sidebar at 720p.

## 3. Detailed Design

### 3.1 Starter style for new notes (UX #1)

`render_new_note` writes a short stylesheet into the new note's `<style>`
(`DEFAULT_NOTE_CSS` in `note_html.rs`):

- body: centered, at most 46rem wide (about 70 characters per line), system
  UI font stack including Noto Sans Arabic, 17px, line-height 1.65, dark
  text on white;
- headings, paragraphs, lists, quotes, code blocks, tables, images, and
  horizontal rules get sensible spacing and colors.

Choices:

- It sits in the **user's zone**, before any `/* zlijanote:visual */` zone, and
  starts with a comment saying it can be changed or deleted. It is plain CSS:
  the note looks the same in any browser, and the app never rewrites it.
- Only **new** notes get it. Existing notes are never changed.
- A test checks that it passes the app's own CSS check (RFC-0005).

### 3.2 Contrast and text size (UX #5)

Theme tokens now meet WCAG 2.2 AA on every surface they are used on (page,
panels, fields, hover):

| Token | Light before → after | Dark before → after |
|---|---|---|
| `ink-soft` (helper text) | 50% black, 3.9:1 → 58%, ≥ 4.5:1 | unchanged (4.7:1) |
| `muted` | `#68736c`, 4.3:1 → `#5d6861`, ≥ 4.5:1 | unchanged (6.5:1) |
| `ink-faint` (placeholders) | 31% black, 2.1:1 → 46%, ≥ 3:1 | 31% → 38% white, ≥ 3:1 |

Placeholders are hints, not content, so they use the 3:1 non-text level. No
text is smaller than 12px (the 10px and 11px sizes are gone).

### 3.3 Focus and keyboard (UX #9)

- One global `:focus-visible` ring: 2px in the primary color, 2px offset. It is
  in the base layer, so inputs that draw their own focus border keep it.
- The three tab groups (Code / Preview / Visual, HTML / CSS, Blocks / Style)
  follow the WAI-ARIA tabs pattern: Left / Right move and select, Home / End
  jump, and the selection wraps around (`src/tabs.ts`).

### 3.4 Sidebar density (UX #8)

- Note cards: title on up to two lines (never cut to "Traits a…"),
  description on one line, then "3 minutes ago · #tags" on one meta line. No
  fixed minimum height; less padding around the list.
- The project header can be collapsed with a chevron next to its name; the
  banner and description hide, name, count, New Note, search, and tags stay.
  The choice is remembered on the device.

### 3.5 Project cards (UX #11)

- `list_projects` now returns `noteCount` and `lastEditedAt` (the newest
  note's update time) for each project. Other commands return `0` / `null`.
- Cards show "4 notes · 3 minutes ago" instead of the creation date in
  `yyyy/mm/dd`, and no fixed height.
- Without a banner image, the 64px grey box becomes a slim colored strip.

### 3.6 Dark mode (UX #14)

- The banner color has a dark value, so the strip no longer glares.
- **Decision:** the note page stays light in dark mode, like paper on a desk.
  A note's look is defined by its own CSS so it renders the same in any
  browser; darkening it inside the app would show users something the file
  doesn't contain. Users who want dark notes can style their own `<body>`.

## 4. Drawbacks & Trade-offs

- New notes are a bit longer (about 1 KB of CSS).
- Notes created before this change keep the browser defaults; there is no
  "apply starter style" action yet.
- Counting notes per project reads every project's notes when listing projects;
  fine for personal workspaces, worth caching if workspaces grow very large.

## 5. Alternatives

- **Style notes only inside the app (an app stylesheet around the note).**
  Rejected: the note would look different in a browser, breaking "what you make
  is what you see" and portability.
- **A theme picker for notes.** Postponed: one good default first; themes can
  build on it later.
- **Fluid scaling for small text instead of a 12px floor.** Rejected for the
  same reason as the adaptive layout (docs/architecture.md): desktop apps keep
  text at its physical size.

## 6. Breaking Changes

None. Existing notes are untouched; `noteCount` and `lastEditedAt` are new fields.

## 7. Unresolved Questions

- Should there be an "Apply starter style" action for older notes?
- Should the starter style offer an RTL-aware variant (e.g. Arabic notes)?
