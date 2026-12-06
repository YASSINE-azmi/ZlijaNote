import { useEffect, useRef } from "react";
import { EditorView, basicSetup } from "codemirror";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";

interface CodeEditorProps {
  language: "html" | "css";
  /** Read once when the editor mounts; remount (React `key`) to load other text. */
  initialValue: string;
  onChange: (value: string) => void;
}

const theme = EditorView.theme({
  "&": { height: "100%", backgroundColor: "transparent", color: "var(--color-ink)", fontSize: "0.875rem" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { fontFamily: "inherit", lineHeight: "1.125rem" },
  ".cm-content": { caretColor: "var(--color-ink)" },
  ".cm-gutters": { backgroundColor: "transparent", border: "none", color: "var(--color-muted)", fontWeight: "700" },
  ".cm-activeLine, .cm-activeLineGutter": { backgroundColor: "var(--color-hover)" },
});

export default function CodeEditor({ language, initialValue, onChange }: CodeEditorProps) {
  const parentRef = useRef<HTMLDivElement>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const view = new EditorView({
      doc: initialValue,
      parent: parentRef.current!,
      extensions: [
        basicSetup,
        language === "html" ? html({ autoCloseTags: true }) : css(),
        theme,
        EditorView.contentAttributes.of({ "aria-label": `Note ${language.toUpperCase()} source` }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) onChangeRef.current(update.state.doc.toString());
        }),
      ],
    });
    return () => view.destroy();
    // initialValue is only the starting text; the parent remounts with `key` to replace it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language]);

  return <div ref={parentRef} className="h-full min-w-0 flex-1 overflow-hidden" />;
}
