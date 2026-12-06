import { useEffect, useRef } from "react";
import grapesjs, { type BlockProperties } from "grapesjs";
import parserPostCss from "grapesjs-parser-postcss";
import "grapesjs/dist/css/grapes.min.css";
import { splitVisualCss, withVisualCss } from "../visualCss";

interface VisualEditorProps {
  /** Read once on mount; remount (React `key`) to load another note. */
  html: string;
  css: string;
  /** Where the Blocks list is drawn (the right-hand "Components" panel). */
  blocksPanel: HTMLElement;
  onChange: (html: string, css: string) => void;
  onSave: () => void;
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

export default function VisualEditor({ html, css, blocksPanel, onChange, onSave }: VisualEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const callbacks = useRef({ onChange, onSave });
  callbacks.current = { onChange, onSave };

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
      blockManager: { appendTo: blocksPanel, blocks: BLOCKS },
      // The user's own CSS is shown in the canvas but never parsed, so it is never rewritten.
      // A white sheet like Preview; the user CSS comes after, so it can change it.
      canvas: { frameStyle: `body { background: #fff; }
${userCss}` },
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
    editor.Keymaps.add("zn:save", "⌘+s, ctrl+s", () => callbacks.current.onSave(), { prevent: true });

    editor.on("update", () => {
      // Loading the note is not a change; only report real edits.
      if (editor.getDirtyCount() === 0) return;
      const nextHtml = editor.getWrapper()?.getInnerHTML() ?? "";
      const nextVisual = editor.getCss({ avoidProtected: true, keepUnusedStyles: true }) ?? "";
      callbacks.current.onChange(nextHtml, withVisualCss(css, nextVisual));
    });

    return () => editor.destroy();
    // Mounted once per note; html/css are only the starting content.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocksPanel]);

  return <div ref={containerRef} className="zn-visual h-full min-w-0 flex-1 overflow-hidden" />;
}
