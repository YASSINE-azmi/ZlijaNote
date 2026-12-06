import { useEffect, useRef } from "react";
import { EditorView, basicSetup } from "codemirror";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { lintGutter, setDiagnostics, type Diagnostic } from "@codemirror/lint";

interface CodeEditorProps {
  language: "html" | "css";
  /** Read once when the editor mounts; remount (React `key`) to load other text. */
  initialValue: string;
  onChange: (value: string) => void;
  /** Problems from the last refused save, marked on their lines (1-based). */
  problems?: { line: number; message: string }[];
  /** Scroll to and select this line; `nonce` makes the same line jump again. */
  jumpTo?: { line: number; nonce: number } | null;
}

const theme = EditorView.theme({
  "&": { height: "100%", backgroundColor: "transparent", color: "var(--color-ink)", fontSize: "0.875rem" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { fontFamily: "inherit", lineHeight: "1.125rem" },
  ".cm-content": { caretColor: "var(--color-ink)" },
  ".cm-gutters": { backgroundColor: "transparent", border: "none", color: "var(--color-muted)", fontWeight: "700" },
  ".cm-activeLine, .cm-activeLineGutter": { backgroundColor: "var(--color-hover)" },
});

export default function CodeEditor({ language, initialValue, onChange, problems = [], jumpTo }: CodeEditorProps) {
  const parentRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const view = new EditorView({
      doc: initialValue,
      parent: parentRef.current!,
      extensions: [
        basicSetup,
        lintGutter(),
        language === "html" ? html({ autoCloseTags: true }) : css(),
        theme,
        EditorView.contentAttributes.of({ "aria-label": `Note ${language.toUpperCase()} source` }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) onChangeRef.current(update.state.doc.toString());
        }),
      ],
    });
    viewRef.current = view;
    return () => {
      viewRef.current = null;
      view.destroy();
    };
    // initialValue is only the starting text; the parent remounts with `key` to replace it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language]);

  // Mark each problem's whole line; lines beyond the current text are dropped.
  const problemsKey = JSON.stringify(problems);
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const doc = view.state.doc;
    const diagnostics: Diagnostic[] = problems
      .filter((p) => p.line >= 1 && p.line <= doc.lines)
      .map((p) => {
        const line = doc.line(p.line);
        return { from: line.from, to: line.to, severity: "error", message: p.message };
      });
    view.dispatch(setDiagnostics(view.state, diagnostics));
    // problemsKey stands for problems' content.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [problemsKey]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view || !jumpTo) return;
    const line = view.state.doc.line(Math.min(Math.max(jumpTo.line, 1), view.state.doc.lines));
    view.dispatch({ selection: { anchor: line.from, head: line.to }, scrollIntoView: true });
    view.focus();
  }, [jumpTo]);

  return <div ref={parentRef} className="h-full min-w-0 flex-1 overflow-hidden" />;
}
