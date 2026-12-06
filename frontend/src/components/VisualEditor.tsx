import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import grapesjs, { type BlockProperties, type Component, type Editor } from "grapesjs";
import parserPostCss from "grapesjs-parser-postcss";
import "grapesjs/dist/css/grapes.min.css";
import { importImage, notesBaseUrl, pickImage, savePastedImage } from "../assets";
import { splitVisualCss, withVisualCss } from "../visualCss";
import { BLOCK_ICONS } from "../blockIcons";

interface VisualEditorProps {
  /** The project folder; images are added to its `assets/`. */
  projectPath: string;
  /** Read once on mount; remount (React `key`) to load another note. */
  html: string;
  css: string;
  /** Where the Blocks list and the Style inspector are drawn (the "Components" panel). */
  blocksPanel: HTMLElement;
  stylePanel: HTMLElement;
  onChange: (html: string, css: string) => void;
  onSave: () => void;
  onError: (message: string) => void;
}

// Official ZlijaNote components (docs/architecture.md). Every block uses whitelisted tags
// only; their starting styles land in the visual CSS zone.
const BLOCKS: (BlockProperties & { id: string })[] = [
  { id: "heading", label: "Heading", category: "Text", content: "<h2>Heading</h2>" },
  { id: "paragraph", label: "Paragraph", category: "Text", content: "<p>Write something…</p>" },
  { id: "quote", label: "Quote", category: "Text", content: "<blockquote>A quote</blockquote>" },
  { id: "divider", label: "Divider", category: "Text", content: "<hr>" },
  {
    id: "section",
    label: "Section",
    category: "Layout",
    content: `<section class="zn-section"></section><style>.zn-section{padding:24px 0;min-height:60px}</style>`,
  },
  {
    id: "container",
    label: "Container",
    category: "Layout",
    content: `<div class="zn-container"></div><style>.zn-container{padding:12px;min-height:60px}</style>`,
  },
  {
    id: "row",
    label: "Row (2 columns)",
    category: "Layout",
    content: `<div class="zn-row"><div class="zn-column"></div><div class="zn-column"></div></div>
<style>.zn-row{display:flex;gap:16px}.zn-column{flex:1;min-height:60px;padding:8px}</style>`,
  },
  {
    id: "spacer",
    label: "Spacer",
    category: "Layout",
    content: `<div class="zn-spacer"></div><style>.zn-spacer{height:32px}</style>`,
  },
  { id: "image", label: "Image", category: "Content", content: { type: "image", attributes: { alt: "" } }, activate: false },
  {
    id: "code",
    label: "Code Block",
    category: "Content",
    content: `<pre class="zn-code"><code>code here</code></pre>
<style>.zn-code{padding:12px 16px;border-radius:8px;background:#1f2421;color:#e8efe9;overflow:auto}</style>`,
  },
  {
    id: "table",
    label: "Table",
    category: "Content",
    content: `<table class="zn-table"><thead><tr><th>Column</th><th>Column</th></tr></thead>
<tbody><tr><td>Cell</td><td>Cell</td></tr></tbody></table>
<style>.zn-table{border-collapse:collapse;width:100%}.zn-table th,.zn-table td{border:1px solid #c9d3cb;padding:6px 10px;text-align:left}</style>`,
  },
  {
    id: "callout",
    label: "Callout",
    category: "Content",
    content: `<div class="zn-callout"><p>Something worth noticing.</p></div>
<style>.zn-callout{padding:12px 16px;border-left:4px solid #0f7a3a;border-radius:8px;background:#eaf4ec}</style>`,
  },
  {
    id: "button",
    label: "Button",
    category: "Interaction",
    content: `<button class="zn-button">Button</button>
<style>.zn-button{padding:6px 16px;border:none;border-radius:8px;background:#0f7a3a;color:#fff;font-weight:700}</style>`,
  },
  {
    id: "checklist",
    label: "Checklist",
    category: "Interaction",
    content: `<ul class="zn-checklist"><li><label><input type="checkbox"> First task</label></li>
<li><label><input type="checkbox"> Second task</label></li></ul>
<style>.zn-checklist{list-style:none;padding-left:0}</style>`,
  },
  {
    id: "card",
    label: "Card",
    category: "Organization",
    content: `<article class="zn-card"><h3>Card title</h3><p>Card text.</p></article>
<style>.zn-card{padding:16px;border:1px solid #c9d3cb;border-radius:12px}</style>`,
  },
  {
    id: "badge",
    label: "Badge",
    category: "Organization",
    content: `<span class="zn-badge">tag</span>
<style>.zn-badge{display:inline-block;padding:2px 10px;border-radius:999px;background:#e3ece5;font-size:12px}</style>`,
  },
];


/** How long the "Element deleted — Undo" toast stays. */
const TOAST_MS = 5_000;

export default function VisualEditor({
  projectPath,
  html,
  css,
  blocksPanel,
  stylePanel,
  onChange,
  onSave,
  onError,
}: VisualEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const callbacks = useRef({ onChange, onSave, onError });
  callbacks.current = { onChange, onSave, onError };
  const [editor, setEditor] = useState<Editor | null>(null);
  const [selected, setSelected] = useState<Component | null>(null);
  const [version, setVersion] = useState(0);
  const [toast, setToast] = useState(false);
  // An empty page gets a hint to drag the first block onto it.
  const [isEmpty, setIsEmpty] = useState(false);

  useEffect(() => {
    const { userCss, visualCss } = splitVisualCss(css);
    const editor = grapesjs.init({
      container: containerRef.current!,
      height: "100%",
      width: "auto",
      components: html,
      style: visualCss,
      // Files on disk are the source of truth; saving goes through Rust (RFC-0006).
      storageManager: false,
      // Keeps CSS as written (`padding:16px`), where the browser parser would expand it.
      plugins: [parserPostCss],
      panels: { defaults: [] },
      blockManager: { appendTo: blocksPanel, blocks: BLOCKS.map((b) => ({ ...b, media: BLOCK_ICONS[b.id] })) },
      // The user's own CSS is shown in the canvas but never parsed, so it is never rewritten.
      // A white sheet like Preview comes first, so the user CSS can change it.
      canvas: { frameStyle: `body { background: #fff; }\n${userCss}` },
      protectedCss: "",
      keepUnusedStyles: true,
      undoManager: { trackSelection: false },
      parser: { optionsHtml: { allowScripts: false, allowUnsafeAttr: false, allowUnsafeAttrValue: false } },
      // Only whitelisted tags: <strong>/<em>/<a> instead of the default <b>/<i>/<u>/<strike>.
      richTextEditor: { actions: ["link"] },
    });

    editor.RichTextEditor.add("strong", {
      name: "strong",
      icon: "<b>B</b>",
      result: (rte) => rte.insertHTML(`<strong>${rte.selection()}</strong>`),
    });
    editor.RichTextEditor.add("em", {
      name: "em",
      icon: "<i>I</i>",
      result: (rte) => rte.insertHTML(`<em>${rte.selection()}</em>`),
    });
    // `../assets/x.png` in the note resolves to the project's images (RFC-0007).
    editor.on("canvas:frame:load:head", ({ window }: { window: Window }) => {
      const base = window.document.createElement("base");
      base.href = notesBaseUrl(projectPath);
      window.document.head.prepend(base);
    });

    // Double-clicking an Image opens the file picker instead of GrapesJS's asset manager.
    const pickInto = async (target?: Component) => {
      try {
        const source = await pickImage();
        if (source && target) target.set("src", (await importImage(projectPath, source)).src);
      } catch (err) {
        callbacks.current.onError(String(err));
      }
    };
    // The typings expect the built-in asset manager's return value; ours returns nothing.
    editor.Commands.add("open-assets", {
      run: (_editor: Editor, _sender: unknown, opts: { target?: Component }) => void pickInto(opts.target),
    } as never);

    // Pasting an image: fills the selected Image, or adds a new Image after the selection.
    editor.on("canvas:frame:load", ({ window }: { window: Window }) => {
      window.document.addEventListener(
        "paste",
        async (event) => {
          const file = Array.from(event.clipboardData?.files ?? []).find((f) => f.type.startsWith("image/"));
          if (!file) return;
          event.preventDefault();
          event.stopPropagation();
          try {
            const { src } = await savePastedImage(projectPath, file);
            const target = editor.getSelected();
            if (target?.is("image")) {
              target.set("src", src);
            } else {
              const image = { type: "image", src, attributes: { alt: "" } };
              const parent = target?.parent();
              const added = parent
                ? parent.append(image, { at: target!.index() + 1 })
                : editor.addComponents(image);
              editor.select(added[0]);
            }
          } catch (err) {
            callbacks.current.onError(String(err));
          }
        },
        true,
      );
    });

    editor.Keymaps.add("zn:save", "⌘+s, ctrl+s", () => callbacks.current.onSave(), { prevent: true });

    editor.on("update", () => {
      setVersion((v) => v + 1);
      // Loading the note is not a change; only report real edits.
      if (editor.getDirtyCount() === 0) return;
      const nextHtml = editor.getWrapper()?.getInnerHTML({ attributes: withoutAutoId }) ?? "";
      const nextVisual = editor.getCss({ avoidProtected: true, keepUnusedStyles: true }) ?? "";
      callbacks.current.onChange(nextHtml, withVisualCss(css, nextVisual));
    });
    editor.on("component:toggled", () => setSelected(editor.getSelected() ?? null));
    const checkEmpty = () => setIsEmpty((editor.getWrapper()?.components().length ?? 0) === 0);
    editor.on("load", checkEmpty);
    editor.on("component:add component:remove", checkEmpty);

    let toastTimer = 0;
    // Both the Delete key and the toolbar's trash icon run this command.
    editor.on("command:run:core:component-delete", () => {
      setToast(true);
      window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => setToast(false), TOAST_MS);
    });

    setEditor(editor);
    return () => {
      window.clearTimeout(toastTimer);
      editor.destroy();
    };
    // Mounted once per note; html/css are only the starting content.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocksPanel]);

  return (
    <div className="relative flex h-full min-w-0 flex-1 flex-col">
      <div ref={containerRef} className="zn-visual min-h-0 min-w-0 flex-1 overflow-hidden" />
      {isEmpty && (
        <p className="pointer-events-none absolute inset-x-0 top-1/3 z-10 mx-auto max-w-[22rem] rounded-xl border-2 border-dashed border-line bg-page/90 p-5 text-center font-mono text-[0.9375rem] text-ink-soft">
          This page is empty. Drag a block from <strong>Components</strong> onto it, or type HTML in{" "}
          <strong>Code</strong>.
        </p>
      )}
      {editor && <Breadcrumb editor={editor} selected={selected} />}
      {toast && editor && (
        <div
          role="status"
          className="absolute bottom-12 left-1/2 z-50 flex -translate-x-1/2 items-center gap-4 rounded-lg bg-ink px-4 py-2 text-[0.875rem] text-page shadow-lg"
        >
          Element deleted
          <button
            type="button"
            onClick={() => {
              editor.UndoManager.undo();
              setToast(false);
            }}
            className="cursor-pointer font-bold underline"
          >
            Undo
          </button>
        </div>
      )}
      {editor && createPortal(<Inspector editor={editor} selected={selected} version={version} />, stylePanel)}
    </div>
  );
}

/**
 * GrapesJS gives elements an `id` (e.g. `id="iehp"`) when they are selected or restored by
 * undo. Keep only ids the note itself has; all Visual styling uses classes (RFC-0006).
 */
function withoutAutoId(component: Component, attrs: Record<string, unknown>) {
  if (!attrs.id || component.get("attributes")?.id) return attrs;
  const { id: _auto, ...rest } = attrs;
  return rest;
}

function label(component: Component) {
  const firstClass = component.getClasses()[0];
  return `${component.get("tagName") ?? component.getName()}${firstClass ? `.${firstClass}` : ""}`;
}

/** body › article.zn-card › h3 — click a parent to select it. */
function Breadcrumb({ editor, selected }: { editor: Editor; selected: Component | null }) {
  const path: Component[] = [];
  for (let c = selected; c && c.get("type") !== "wrapper"; c = c.parent() ?? null) path.unshift(c);

  return (
    <nav aria-label="Selected element" className="flex h-8 shrink-0 items-center gap-1 overflow-x-auto px-3 text-[0.75rem]">
      {path.length === 0 && (
        <span className="text-muted">Click an element to select it · drag blocks from Components to add more</span>
      )}
      {path.map((c, i) => (
        <span key={c.getId()} className="flex shrink-0 items-center gap-1">
          {i > 0 && <span aria-hidden="true">›</span>}
          <button
            type="button"
            aria-current={c === selected || undefined}
            onClick={() => editor.select(c)}
            className={`cursor-pointer rounded px-1 hover:bg-hover ${c === selected ? "font-bold" : ""}`}
          >
            {label(c)}
          </button>
        </span>
      ))}
      {selected?.is("image") && (
        <span className="ml-3 shrink-0 text-muted">Double-click to choose a picture, or paste one with Ctrl+V</span>
      )}
    </nav>
  );
}

const STYLE_PREFIX = "zn-s-";

const FIELDS = [
  { prop: "color", label: "Text color", color: true, placeholder: "#1f2421" },
  { prop: "background-color", label: "Background", color: true, placeholder: "#eaf4ec" },
  { prop: "padding", label: "Padding", color: false, placeholder: "16px" },
  { prop: "border-radius", label: "Border radius", color: false, placeholder: "8px" },
] as const;

/**
 * Edits one class per element (`zn-s-xxxxxx`), created on the first change, so styling one
 * card never changes the others and nothing is written inline (RFC-0006 §3.6).
 */
// `version` changes on every editor update, so the fields re-read the rule after undo/redo.
function Inspector({ editor, selected }: { editor: Editor; selected: Component | null; version: number }) {
  if (!selected) {
    return <p className="p-4 text-center text-[0.75rem] text-muted">Select an element in the canvas to style it.</p>;
  }

  const current = () => {
    const cls: string | undefined = selected.getClasses().find((c: string) => c.startsWith(STYLE_PREFIX));
    return { cls, style: (cls && editor.Css.getRule(`.${cls}`)?.getStyle()) || {} };
  };
  const { cls: styleClass, style } = current();

  // Reads the class again on every call: Enter and the following blur both apply.
  const apply = (prop: string, value: string) => {
    let { cls, style } = current();
    if ((style[prop] ?? "") === value.trim()) return;
    if (!cls) {
      cls = `${STYLE_PREFIX}${Math.random().toString(36).slice(2, 8)}`;
      selected.addClass(cls);
    }
    const next = { ...style, [prop]: value.trim() };
    if (!value.trim()) delete next[prop];
    editor.Css.setRule(`.${cls}`, next);
  };

  return (
    <form
      key={selected.getId()}
      aria-label={`Style of ${label(selected)}`}
      onSubmit={(event) => event.preventDefault()}
      className="flex flex-col gap-4 p-4 text-[0.75rem]"
    >
      <p className="truncate font-bold">{label(selected)}</p>
      {FIELDS.map((field) => {
        const value = String(style[field.prop] ?? "");
        return (
          <label key={field.prop} className="flex flex-col gap-1">
            <span className="font-bold">{field.label}</span>
            <span className="flex gap-2">
              {field.color && (
                <input
                  type="color"
                  aria-label={`${field.label} picker`}
                  value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#000000"}
                  onChange={(event) => apply(field.prop, event.target.value)}
                  className="h-7 w-9 shrink-0 cursor-pointer rounded border border-field-line bg-transparent"
                />
              )}
              <input
                // Remount when the value changes outside this field (undo, the color picker).
                key={value}
                type="text"
                defaultValue={value}
                placeholder={field.placeholder}
                spellCheck={false}
                onBlur={(event) => apply(field.prop, event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") apply(field.prop, event.currentTarget.value);
                }}
                className="h-7 min-w-0 flex-1 rounded border border-field-line bg-page px-2 outline-none focus:border-primary"
              />
            </span>
          </label>
        );
      })}
      {styleClass && <p className="text-muted">Saved as CSS class .{styleClass}</p>}
    </form>
  );
}
