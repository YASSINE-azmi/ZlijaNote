# RFC-0006: Visual Editor

- **Feature Name:** `visual_editor`
- **Start Date:** 2026-12-06
- **Author(s):** @YASSINE-azmi
- **RFC PR:** TBD
- **Status:** Draft

---

## 1. Summary

The **Visual** tab embeds GrapesJS as a drag-and-drop canvas for notes. Users drag
the official ZlijaNote components from a "Components" panel onto the note, move
them, and edit text in place. Saving goes through the same Rust path as Code mode
(RFC-0005), so the whitelist and history rules are unchanged.

The note's `<style>` is split into two zones: the user's hand-written CSS, which
the app never rewrites, and one app-owned zone for the CSS the Visual editor
writes.

Milestone 7 ships in two PRs: **(a)** canvas, blocks, drag-and-drop, and saving
(this RFC's first part), **(b)** the Style inspector, the selection breadcrumb,
and the "Element deleted — Undo" toast.

## 2. Motivation

ZlijaNote's promise is "code freedom combined with the ease of visual building"
(`docs/product-spec.md`). Scenarios 5–8 need a canvas. `docs/architecture.md`
already picks GrapesJS for v0.1 and says files on disk stay the source of truth.

The conflict this RFC settles: GrapesJS does not edit text in place. It parses
HTML and CSS into its own model and writes them back, so formatting, comments,
and some CSS would be rewritten — against "CSS is saved exactly as written" and
"the app never writes over user code".

## 3. Detailed Design

### 3.1 Two CSS zones

```css
/* the user's CSS — never parsed or rewritten by the Visual editor */
.note h1 { color: teal; }

/* zlijanote:visual */
.zn-card{padding:16px;border:1px solid #c9d3cb;border-radius:12px;}
/* end zlijanote:visual */
```

- The zone is created the first time a Visual edit adds CSS, at the end of the
  `<style>`. Afterwards only the text between the two markers is replaced.
- In the canvas, the user's CSS is applied as-is (GrapesJS `canvas.frameStyle`);
  only the zone is parsed into GrapesJS. The PostCSS parser plugin keeps
  declarations as written (`padding:16px` is not expanded into four longhands).
- The zone is plain CSS: it can be read and edited in CSS mode. Its formatting is
  rewritten on the next Visual edit.

### 3.2 HTML

- Opening a note in Visual changes nothing; only a real edit (drop, move, text
  change, delete) produces new HTML.
- After a Visual edit, the `<body>` is re-serialized by GrapesJS: content, tags,
  classes, and attributes are kept, but indentation and attribute order may
  change. Code mode remains the way to keep exact formatting.
- GrapesJS's HTML parser runs with scripts, `on*` attributes, and `javascript:`
  values disabled. Rust still validates every save (RFC-0005 §3.2).
- The rich-text toolbar writes `<strong>`, `<em>`, and `<a>` (whitelisted)
  instead of GrapesJS's default `<b>`, `<i>`, `<u>`, `<strike>`. `<br>` is added
  to the whitelist because pressing Enter inside text inserts it.

### 3.3 Components (blocks)

Every block uses whitelisted tags only, with `zn-` classes whose starting styles
land in the visual zone:

| Category | Blocks |
|---|---|
| Text | Heading, Paragraph, Quote, Divider |
| Layout | Section, Container, Row (2 columns), Spacer |
| Content | Image, Code Block, Table, Callout |
| Interaction | Button, Checklist |
| Organization | Card, Badge |

The Image block uses a placeholder picture until assets arrive in milestone 8.
Custom HTML block, Custom CSS class, and the Embed block are left for later
milestones.

### 3.4 Saving

Visual edits update the same `html`/`css` state as Code mode, so auto-save (3 s
after the last change), Ctrl+S (also inside the canvas), mode switches, refused
saves, and history all behave as in RFC-0005. GrapesJS's own storage is off.
Undo/redo (Ctrl+Z / Ctrl+Shift+Z) and Delete/Backspace use GrapesJS's built-in
undo manager.

### 3.5 UI

From the Figma "Project Dashboard — Visual" frame: the canvas fills the main
area, and a right-hand **Components** panel holds a **Blocks | Style** switch.
GrapesJS's default dark theme is overridden with the app's color tokens.

### 3.6 Style inspector (PR b)

The **Style** tab edits the selected element's text color, background, padding,
and border radius. Changes are never inline styles:

- each element gets its own class `zn-s-xxxxxx` on its first style change, so
  styling one card never changes the others;
- the rule lives in the visual zone, e.g. `.zn-s-3t91sg{padding:32px;border-radius:20px;}`;
- clearing a field removes that property from the rule.

Shared classes like `zn-card` keep their block defaults; the element class comes
later in the zone, so it wins.

### 3.7 Breadcrumb and delete

- Under the canvas, a breadcrumb shows the selected element's path
  (`section.zn-section › article.zn-card › h3`); clicking a part selects it.
- Delete/Backspace or the toolbar's trash icon removes the selected element with
  no confirmation, and a toast "Element deleted — Undo" appears for 5 seconds.
  Undo (or Ctrl+Z) restores it.

## 4. Drawbacks & Trade-offs

- HTML formatting is normalized after a Visual edit (accepted in review).
- The canvas runs inside the app's origin, not a sandbox like Preview. It only
  shows HTML that passed GrapesJS's parser (no scripts or event attributes).
- Adds `grapesjs` (~1 MB minified) and `grapesjs-parser-postcss` (BSD-3-Clause).
- Checkboxes in the canvas are not "functional" yet: ticking one is not saved.
- Undoing a delete may give the restored element a GrapesJS `id` attribute.
- No confirmation before deleting a section with many children (the spec says
  "may"); Undo covers it.

## 5. Alternatives

- **Let GrapesJS own the whole `<style>`.** Rejected: comments and formatting of
  hand-written CSS would be lost.
- **A custom editor on `contenteditable`.** Rejected for v0.1: the docs plan
  ZlijaNote Core after product maturity, and GrapesJS already provides
  drag-and-drop, selection, undo, and a style manager.
- **Keep Visual read-only on notes with hand-written HTML.** Rejected: most
  notes mix both; it would make Visual useless after the first manual edit.

## 6. Breaking Changes

None. The file format is unchanged; the visual zone is ordinary CSS.

## 7. Unresolved Questions

- Should ticking a checklist item in Visual or Preview save the `checked` state?
- Should `b`, `i`, `u`, `s` join the whitelist so Ctrl+B in the canvas works?
