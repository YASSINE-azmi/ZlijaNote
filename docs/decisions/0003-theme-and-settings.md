# RFC-0003: Theme and Settings

- **Feature Name:** `theme_and_settings`
- **Start Date:** 2026-12-05
- **Author(s):** @YASSINE-azmi
- **RFC PR:** TBD
- **Status:** Draft

---

## 1. Summary

ZlijaNote gets a light and a dark theme in the eye-friendly zellige palette, a
Settings screen where the user picks **Light**, **Dark**, or **System**, and a
persisted `theme` field in the application configuration.

All screens style themselves through one set of shared design tokens (colors and
type), so every later feature is themed by default instead of hardcoding colors.

## 2. Motivation

The product spec promises "Light and Dark mode" with a calm zellige-inspired
palette, and `docs/ui-flow.md` places the choice in a limited Settings screen.
The Figma designs already contain a dark variant of every screen.

Without shared tokens, each screen hardcodes its own colors. That already
produced slightly different greens and grays across the Welcome screen and the
dialogs, and a dark theme would mean duplicating every color in every component.

Primary use cases:

- A user who works at night switches to Dark once and the app stays dark after
  restart.
- A user who never opens Settings gets whatever their operating system uses.
- A contributor adding a new screen uses token names (`bg-panel`, `text-ink`)
  and gets both themes for free.

## 3. Detailed Design

### 3.1 Configuration

`AppConfig` gains one field:

```json
{
  "schema_version": 1,
  "last_opened_workspace": "/home/user/Documents/ZlijaNote",
  "recent_workspaces": ["/home/user/Documents/ZlijaNote"],
  "theme": "system"
}
```

| Value      | Meaning                                                       |
| ---------- | ------------------------------------------------------------- |
| `"light"`  | Always light                                                  |
| `"dark"`   | Always dark                                                   |
| `"system"` | Follow the operating system, live, including changes while open |

The field is optional on read (`#[serde(default)]`) and defaults to `"system"`.
Unknown values make the configuration invalid, like any other malformed field.

`schema_version` stays `1`: an additive optional field does not change how
existing files are read, and files written by older builds load unchanged.

### 3.2 Commands

- `load_app_config` now also returns `theme`.
- New `set_theme` command:

```ts
await invoke("set_theme", { request: { theme: "dark" } });
```

It loads the configuration, replaces `theme`, saves it through
`AppConfigStore`, and returns the updated configuration. Other fields are
preserved.

### 3.3 Design tokens

`frontend/src/index.css` defines CSS custom properties for each token on
`:root` (light) and `[data-theme="dark"]`, and exposes them to Tailwind through
`@theme`. Components use semantic names only:

| Token        | Used for                               |
| ------------ | -------------------------------------- |
| `page`       | Window background                      |
| `panel`      | Sidebars and header bars               |
| `line`       | Borders and dividers                   |
| `ink`        | Primary text                           |
| `ink-soft`   | Secondary text                         |
| `ink-faint`  | Placeholders                           |
| `muted`      | Tertiary text, dates                   |
| `field`      | Input backgrounds                      |
| `field-line` | Input borders                          |
| `neutral`    | Secondary buttons                      |
| `hover`      | Hover backgrounds                      |
| `row`        | Settings menu rows                     |
| `primary`    | Primary actions (zellige green)        |
| `on-primary` | Text on primary actions                |
| `card`, `card-ink`, `banner` | Project cards              |

Values come from the light and dark Figma frames. Tailwind's `dark:` variant is
bound to `[data-theme="dark"]` so it follows the app setting, not only the OS.

Theme-specific images (logo, icons) ship as a light and a dark file and are
switched with `dark:hidden` / `hidden dark:block`.

IBM Plex Mono, the interface font in the designs, is bundled with the app
(`@fontsource/ibm-plex-mono`, weights 400/500/700) so the app works offline.

### 3.4 Applying the theme

On start the frontend reads `theme` from `load_app_config` and sets
`data-theme` on the root element. For `system` it listens to
`prefers-color-scheme` and updates live. Until the configuration is read, the
app follows the OS.

### 3.5 Settings screen

Reached from the gear icon on the Welcome screen and the project sidebar.
Layout follows the Figma "Setting" frame: header bar, left menu with a back
button and a **GENERAL** section. In v0.1 the menu shows only **Appearance**;
Editor, Workspace, Security, and About appear when they have settings.

## 4. Drawbacks & Trade-offs

- Every theme-specific image exists twice. Acceptable for a handful of icons;
  revisit with `currentColor` SVG components if the icon set grows.
- The bundled font adds about 340 KB of font files (all scripts and weights);
  only the Latin files (about 45 KB) are loaded for English text.
- Until the configuration loads, a user who chose a theme different from the OS
  may see a brief flash of the OS theme at startup.

## 5. Alternatives

- **Tailwind `dark:` classes on every color.** Rejected: doubles every color in
  every component and makes the palette impossible to change in one place.
- **Store the theme in browser `localStorage`.** Rejected: the app configuration
  is the single place for app preferences (`docs/architecture.md`), and
  WebView storage is not user-visible or backed up.
- **A gear that toggles light/dark directly, no Settings screen.** Rejected: the
  Figma design has a Settings screen, and later settings would need one anyway.
- **Bump `schema_version` to 2.** Rejected: nothing about reading older files
  changes; a version bump would force a migration for no benefit.

## 6. Breaking Changes

None. Configuration files without `theme` load as `"system"`. Older builds do
not reject a file containing `theme`: unknown fields are ignored by serde's
default behavior.

## 7. Unresolved Questions

- Should the theme be applied by the Rust side before the window shows, to
  remove the startup flash?
- Should project cards get dark-theme colors? The current dark designs keep
  them white.
