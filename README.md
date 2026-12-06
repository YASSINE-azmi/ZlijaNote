# ZlijaNote

![ZlijaNote Full Logo](assets/ZlijaNote-logo/Zlijanote-full-logo.svg)

> ZlijaNote is a local-first visual note editor for developers. Create beautiful HTML/CSS notes with drag-and-drop or write the code yourself.

ZlijaNote turns every note into a real, portable `.html` file: your note is a genuine HTML document with its own `<style>` in the `<head>`, openable in any browser, never locked into a proprietary format. What you make is what you see — freedom of code with the ease of visual building.

**Status:** v0.1.0-alpha — the first alpha, for early testers. Not production-ready yet. See the [changelog](CHANGELOG.md) for what's in it and the [roadmap](ROADMAP.md) for what's next.

## Download

Get the files from the [latest release](https://github.com/YASSINE-azmi/ZlijaNote/releases).
`SHA256SUMS` lists the checksum of each file.

**Windows 10/11**

1. Download `ZlijaNote_<version>_x64-setup.exe` and run it. It installs for your
   user only; no administrator rights needed.
2. The installer is not code-signed yet, so Windows may say "Windows protected
   your PC". Click **More info → Run anyway**.

**Linux** (tested on Arch Linux first)

1. Download `ZlijaNote_<version>_amd64.AppImage`.
2. Make it executable and run it:

   ```sh
   chmod +x ZlijaNote_*_amd64.AppImage
   ./ZlijaNote_*_amd64.AppImage
   ```

   If it does not start, install FUSE 2 (`sudo pacman -S fuse2` on Arch).

To build it yourself, see [CONTRIBUTING.md](CONTRIBUTING.md).

## Philosophy

- **Local-first** — no account, no telemetry, everything stored in plain files on your machine.
- **Real HTML** — notes are complete HTML documents (not a subset), with per-note CSS and metadata in `<head>`.
- **No lock-in** — the `.html` file is the source of truth; the editor is just a tool.
- **User freedom** — the app never silently rewrites or "fixes" your code.
- **Always open source** — MIT OR Apache-2.0.

## Features (v0.1.0-alpha scope)

- Project management inside a user-chosen Workspace
- Notes as standalone `.html` files with embedded per-note CSS
- Visual editor (GrapesJS) with drag-and-drop components: headings, cards, callouts, code blocks, checklists, images, tables, and more
- HTML and CSS code modes with a supported-tags whitelist and clear errors (user code is never deleted)
- Sandboxed preview — no JavaScript execution in v0.1
- Local assets folder shared per project
- Search by title, tags, pinned notes, recent notes
- Trash with restore, manual ZIP backup, basic version history (last 30 versions per note)
- Eye-friendly light/dark theme inspired by Moroccan zellige colors
- English UI; note content supports all languages (RTL included)
- Desktop app for Windows (installer) and Linux (AppImage, Arch Linux first)

### Explicitly out of scope for v0.1

JavaScript in notes, encryption, cloud sync (OneDrive/Google Drive), real-time collaboration, video/audio elements, mobile support, macOS releases, plugins marketplace, AI writing, full-content search, custom editor engine (ZlijaNote Core comes after product maturity).

## Workspace layout

```
Workspace/
└── project-zlijanote/
    ├── project.zlija.json   # name, banner, created date, tags, pinned notes, settings
    ├── notes/
    │   ├── architecture.html
    │   ├── rust-roadmap.html
    │   └── ui-ideas.html
    ├── assets/              # images and files shared across the project
    ├── history/             # previous versions of each note
    └── trash/               # deleted notes, recoverable
```

Each note is a real HTML document:

```
HTML document
├── head
│   ├── ZlijaNote metadata
│   ├── title
│   ├── created date
│   ├── updated date
│   ├── tags
│   └── style
└── body
    └── user content, fully designable
```

## Editor modes

- **Design Mode** — visual editing with official ZlijaNote components only
- **HTML Mode** — code editing restricted to the supported-tags whitelist
- **CSS Mode** — free CSS, saved exactly as written
- **Preview Mode** — sandboxed rendering of the final result

## Tech stack

- **Rust + Tauri** — desktop shell, file system, and workspace management
- **GrapesJS** — visual editor for the first release (files stay the source of truth; a custom ZlijaNote Core engine is planned for later)
- **Plain HTML/CSS files** — the storage format

## Development

Prerequisites: [Rust](https://rustup.rs) (stable), [Node.js](https://nodejs.org) 24+, and the
[Tauri system dependencies](https://tauri.app/start/prerequisites/) for your OS.

```bash
git clone https://github.com/YASSINE-azmi/ZlijaNote.git
cd ZlijaNote/frontend
npm ci
npm run tauri dev
```

Before opening a pull request, run the same checks as CI from `frontend/src-tauri`:

```bash
cargo fmt --check
cargo clippy --all-targets --all-features -- -D clippy::all
cargo test
```

Project documentation lives in [`docs/`](docs/):

- `docs/product-spec.md` — product specification for v0.1.0-alpha
- `docs/file-format.md` — `project.zlija.json` and HTML metadata format
- `docs/architecture.md` — Rust/Tauri, editor UI, and file layer architecture
- `docs/security.md` — sandbox and iframe policies
- `docs/ui-flow.md` — main screens and navigation
- `docs/decisions/` — RFCs for significant design decisions

## UI/UX

[ZlijaNote UI/UX in Figma](https://www.figma.com/design/qI93IlWSswc4UgW0DcNwVF/Untitled?node-id=0-1&t=Q3vini1qLztxZcgI-1)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Design decisions follow an RFC process documented in `docs/decisions/0000-template.md`.

## License

Licensed under either of:

- Apache License, Version 2.0 ([LICENSE-APACHE](LICENSE-APACHE))
- MIT license ([LICENSE-MIT](LICENSE-MIT))

at your option.

## Trademark

Zlija™, the Zlija logo, the Zlija name, Zlija.app™, the Zlija.app logo, the Zlija.app name, ZlijaNote™, the ZlijaNote logo, and the ZlijaNote name are trademarks of Yassine Azmi.
See [TRADEMARKS.md](./TRADEMARKS.md) for permitted use.
