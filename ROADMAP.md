# ZlijaNote Roadmap

This file answers one question: **what's next?**

It covers the road to the first release, **v0.1.0-alpha**, as defined in
[`docs/product-spec.md`](docs/product-spec.md). Milestones are listed in the
order they will be built. There are no dates: ZlijaNote is currently built by
one maintainer, and the order matters more than the calendar.

## Status at a glance

| | Milestone |
|---|---|
| **Now** | 11 — Release v0.1.0-alpha |
| **Next** | — |
| **Later** | After v0.1.0-alpha: see "Out of scope" in `docs/product-spec.md` |

## How progress is measured

v0.1 is done only when a brand-new user succeeds at the **22 scenarios** in the
[definition of done](docs/product-spec.md#10-definition-of-done). Each milestone
below lists the scenarios it completes, so the roadmap is finished exactly when
all 22 are covered.

Milestones that change the on-disk format or user-visible behavior start with an
RFC in [`docs/decisions/`](docs/decisions/), following the process in
[CONTRIBUTING.md](CONTRIBUTING.md).

## Milestones

### ✅ 1 — Workspace core

Choose or create a Workspace folder; the Rust file layer that every later
feature builds on.

- RFC: [0001 — Workspace and Project Core](docs/decisions/0001-workspace-and-project-core.md)
- Scenarios: 2

### ✅ 2 — Workspace lifecycle

Create and open Workspaces from the Welcome screen; remember recent Workspaces
between launches.

- Scenarios: 2

### ✅ 3 — Project lifecycle

Create, list, and open Projects inside a Workspace, with a versioned
`project.zlija.json`. Project sidebar and Create Project dialog from the Figma
designs.

- RFC: [0002 — Project Lifecycle](docs/decisions/0002-project-lifecycle.md)
- Scenarios: 3 (without banner — the banner comes in milestone 8)

### ✅ 4 — Foundations

Make the project easy to understand, build, and extend before the big features
arrive.

- RFC: [0003 — Theme and Settings](docs/decisions/0003-theme-and-settings.md)
- Fix the README: `docs/` paths, the real development setup (`npm run tauri dev`)
- Real package metadata in `Cargo.toml` (name, authors, license, repository)
- First-run onboarding: explain Project and Note, then choose or create a Workspace
- Light and dark theme in the eye-friendly zellige palette, defined once as
  shared design tokens (colors, spacing, type) and used by every screen
- Scenarios: 2 (completed as a first-run flow)

### ✅ 5 — Notes core

Notes as real, portable `.html` files — the heart of ZlijaNote.

- RFC: [0004 — Notes Core](docs/decisions/0004-notes-core.md)
- Create an empty note, list a project's notes, open, save, and reopen
- Automatic safety copy before each save, so a bad save never loses the last
  good version
- Scenarios: 4, 15, 20

### ✅ 6 — Code modes and Preview

Write HTML and CSS by hand, safely.

- RFC: [0005 — Code Modes and Preview](docs/decisions/0005-code-modes-and-preview.md)
- Auto-save (postponed from milestone 5 so history only records finished changes)
- HTML mode with the supported-tags whitelist: unsupported tags are refused with
  their line number, and the user's code is never deleted
- CSS mode: saved exactly as written; invalid CSS gets a clear error without
  losing the previous version
- Sandboxed Preview: HTML and CSS only, no JavaScript, no access to device files
  (see [`docs/security.md`](docs/security.md))
- Scenarios: 9, 10, 11, 12, 13, 21

### ✅ 7 — Visual editor

Design notes with drag-and-drop, on top of the safe file layer from milestones
5 and 6.

- RFC: [0006 — Visual Editor](docs/decisions/0006-visual-editor.md): GrapesJS integration
  and the official ZlijaNote components
- Components: Heading, Paragraph, Card, Image, Checklist, and the rest of the v0.1 set
- Drag-and-drop, reordering inside containers, selection breadcrumb
- Inspector: color, padding, border-radius — saved as a CSS class
- Scenarios: 5, 6, 7, 8

### ✅ 8 — Assets

Images and files that belong to a project.

- RFC: [0007 — Assets](docs/decisions/0007-assets.md)
- Shared `assets/` folder per project
- Add images from the file picker or the clipboard into an Image block
- Project banner
- Scenarios: 3 (banner), 14

### ✅ 9 — Organization

Find and order notes.

- RFC: [0008 — Organization and Links](docs/decisions/0008-organization-and-links.md)
- Search by note title
- Tags, pinned notes, recent notes
- Links in Preview: other notes open in the app, external URLs in the browser
  after confirmation (moved from milestone 8, see RFC-0007)
- Scenarios: 16, 17

### ✅ 10 — Safety

Nothing the user makes is ever lost by accident.

- RFC: [0009 — Safety](docs/decisions/0009-safety.md)
- Trash: deleted notes can be restored or permanently deleted
- Version history: the last 30 versions of each note, restorable
- Manual "Backup Project" to a ZIP file in a folder the user chooses
- Scenarios: 18, 19

### 11 — Release v0.1.0-alpha

Ship it to real people.

- Checklist: [`docs/release-checklist.md`](docs/release-checklist.md); notes in [`CHANGELOG.md`](CHANGELOG.md)
- Windows installer and Linux AppImage built in CI
- Tested on a fresh Windows and a fresh Arch Linux machine against all 22 scenarios
- Release notes and the `v0.1.0-alpha` tag
- Scenarios: 1, 22

## After v0.1

Not planned in detail yet. Taken from the product spec, roughly in the order
they are expected:

- AUR package, then Flatpak, `.deb`, and `.rpm`
- macOS release, and a code-signed Windows installer
- Custom font import
- ZlijaNote Core — the project's own editor engine, replacing GrapesJS

Explicitly **not** in v0.1: JavaScript in notes, encryption, cloud sync, real
collaboration, video and audio elements, mobile, plugins, AI writing, and full
content search. See [section 9 of the product spec](docs/product-spec.md#9-out-of-scope-for-v010-alpha).

## Keeping this file current

This roadmap is updated in the same pull request that finishes a milestone:
mark it ✅, move **Now** and **Next**, and adjust anything the work taught us.
Suggestions are welcome through a
[contribution proposal](.github/ISSUE_TEMPLATE/contribution-proposal.md).
