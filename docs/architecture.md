# Architecture — ZlijaNote v0.1.0-alpha

How the Rust/Tauri shell, the editor UI, and the file layer fit together, and the
sandboxing model that keeps user content safe.

## Overview

ZlijaNote is a local-first desktop application. The Tauri shell owns the file
system and workspace management; the web UI embeds the GrapesJS visual editor.
Files on disk are the source of truth — GrapesJS is only an editor.

```
┌─────────────────────────────────────────────┐
│                  Tauri shell                │
│                                             │
│  ┌───────────────┐   ┌───────────────────┐  │
│  │  Rust core    │   │  File layer       │  │
│  │  (commands,   │◄──│  (workspace,      │  │
│  │   validation, │   │   projects,       │  │
│  │   history)    │   │   history, trash) │  │
│  └───────┬───────┘   └───────────────────┘  │
│          │ invoke (IPC)                     │
│  ┌───────▼────────────────────────────────┐ │
│  │  Web UI                                │ │
│  │  ├── GrapesJS canvas (design mode)     │ │
│  │  ├── HTML code editor                 │ │
│  │  ├── CSS code editor                  │ │
│  │  └── Sandboxed preview iframe         │ │
│  └────────────────────────────────────────┘ │
└─────────────────────────────────────────────┘
```

## Storage paths

Through Tauri's path APIs (not hardcoded): the XDG Base Directory specification
on Linux, the user's AppData folders on Windows.

| Purpose | Linux path | Windows path |
|---|---|---|
| Application configuration | `~/.config/com.yassineazmi.zlijanote/` | `%APPDATA%\com.yassineazmi.zlijanote\` |
| Application internal data | `~/.local/share/com.yassineazmi.zlijanote/` | `%APPDATA%\com.yassineazmi.zlijanote\` |
| User workspaces | Anywhere the user chooses (e.g. `~/Documents/ZlijaNote/`) | Anywhere the user chooses |

Notes never live inside the config directory — workspaces are user-visible,
copyable, and easy to back up.

### First-run onboarding

1. Onboarding explains what a Project and a Note are.
2. User chooses or creates a Workspace (suggesting `Documents/ZlijaNote`).
3. Every new Project is created inside that Workspace.

## The file layer (Rust)

- Owns all read/write access to the workspace (`docs/file-format.md`).
- Save path: on manual Save or real change (auto-save), write the new note file,
  move the previous version into `history/<note-id>/`, keep the last 30 versions
  per note (HTML only, no assets).
- Never rewrites user code: errors surface as clear messages with location hints;
  broken HTML is kept as-is to prevent data loss.
- Delete: notes go to Trash (recoverable); permanent deletion requires
  confirmation; section-sized deletions in the editor require confirmation.
- Backups: manual "Backup Project" ZIP; automatic safety copy of the last clean
  version before sensitive save operations (up to ~10 per note).

## Editor UI (web)

Four modes with a clear contract:

| Mode | Behavior |
|---|---|
| Design Mode | Drag-and-drop with official ZlijaNote components only |
| HTML Mode | Code editing restricted to the supported-tags whitelist |
| CSS Mode | Free CSS, saved exactly as written |
| Preview Mode | Sandboxed rendering of the final result |

There is no separate advanced "HTML preview": in v0.1 Preview serves that role.
Any HTML outside the supported elements shows as an error and is not saved until
the user fixes it.

### GrapesJS integration

- GrapesJS renders the canvas inside an iframe; its parser is configured to
  disallow `<script>` and dangerous event attributes (`onclick`, …) by default.
- Its Storage Manager is not used for persistence (default is `localStorage`):
  saving is bound to writing `.html` files through the Rust/Tauri layer.
- This prevents GrapesJS lock-in and keeps migrating to a custom ZlijaNote Core
  engine feasible later.

### Components (v0.1)

- **Text:** Heading, Paragraph, Quote, Divider
- **Layout:** Section, Container, Row, Column, Spacer
- **Content:** Image, Code Block, Table, Callout
- **Interaction:** Button, Functional Checklist
- **Organization:** Card, Badge/Tag
- **Advanced:** Custom HTML block, Custom CSS class

Not now: video, audio, charts, complex forms, embedded JavaScript, external
plugin components, AI writing.

Visual editing rules: dragging a component generates clean HTML/CSS; changing
padding or color edits a CSS class (never inline styles); manually added classes
are preserved; supported HTML stays visually editable; advanced/unsupported HTML
shows a warning and is not auto-converted; returning to Design Mode explains
which parts will be read-only.

### Delete and Undo

- Delete / Backspace removes the selected element — no confirmation dialog per
  element; a toast "Element deleted — Undo" appears; Ctrl+Z restores.
- Deleting a section with many children may show a confirmation.
- Undo is mandatory.

## Security model (see `docs/security.md` for full details)

- JavaScript inside a note: always rejected. `<script>` rejected. `onclick` /
  `onload` rejected.
- Local iframes: allowed only if the HTML is safe.
- External iframes: only via the dedicated Embed block, checked against a trusted
  domains list starting with YouTube, Google Maps, CodePen, GitHub Gist. More
  domains can be added later from Settings. Arbitrary manual iframes warn or are
  rejected.
- Preview runs inside a sandboxed iframe; device file access and Tauri API access
  are forbidden. `allow-scripts` and `allow-same-origin` are never combined for
  untrusted content.
- v0.1 Preview rule: HTML/CSS allowed, JavaScript forbidden, external resources
  forbidden by default, links open in the external browser after confirmation.

## Editor modes contract

The critical rule across all modes: never repair HTML automatically or write
over user code. The app may suggest a fix or offer Format, but it never changes
the source on its own.

## Tech stack

- Rust + Tauri (desktop shell, filesystem, workspace management)
- GrapesJS (visual editor, v0.1 only)
- Plain HTML/CSS files (storage format)
- Later: ZlijaNote Core, a custom editor engine built after product maturity

## Window and layout sizing

The UI adapts its layout to the window instead of scaling like a picture, the
way native desktop apps do:

- Sizes are in `rem`, so Windows/Linux display scaling and zoom (Ctrl + / Ctrl − /
  Ctrl 0) apply evenly.
- The window opens at 1280×800, centered, and cannot shrink below 960×600.
- Tauri's own file drag-and-drop handling is off (`dragDropEnabled: false`): on
  Windows it swallows HTML5 drag events, which the Visual editor's blocks need.
  Images come in through the file picker or paste instead.
- Panels flex between a minimum and the Figma width (`clamp()`); the note editor's
  header adapts to its own width with container queries: the title keeps
  priority, the file name hides first, and the mode tabs move to a second row
  on narrow windows.
- Below 1440px the Visual editor's Components panel becomes a drawer opened
  from the header, so the canvas keeps its space.
- Dialogs and the Welcome screen fit short windows and scroll when needed.

## Distribution

First release: v0.1.0-alpha as a Windows installer (NSIS `.exe`, per-user, not
code-signed yet) and a Linux AppImage (Arch first), both built in CI. After the
first version succeeds on Arch: AUR, then consider Flatpak, `.deb`, and `.rpm`
for other distributions. macOS later.
