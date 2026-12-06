import { useEffect, useState } from "react";

/** Every keyboard shortcut, shown in the shortcuts sheet and in Settings (RFC-0011, UX #15). */
export const SHORTCUTS: [keys: string, action: string][] = [
  ["Ctrl+S", "Save the note now (it also saves by itself)"],
  ["Ctrl+Z / Ctrl+Shift+Z", "Undo / redo in the Visual editor"],
  ["Delete or Backspace", "Delete the selected element (Visual)"],
  ["Ctrl+V", "Paste an image into the note (Visual)"],
  ["Double-click an image", "Choose a picture file (Visual)"],
  ["Ctrl+F", "Find and replace in the code editor"],
  ["← / →", "Switch between Code, Preview, Visual (or HTML, CSS) when a tab has focus"],
  ["Right-click a card", "Note or project actions (also the ⋯ button)"],
  ["Ctrl+= / Ctrl+− / Ctrl+0", "Zoom the whole app in, out, or back to 100%"],
  ["Esc", "Close a dialog or menu"],
  ["Ctrl+/", "Show this list"],
];

export function ShortcutsTable() {
  return (
    <table className="w-full border-collapse text-left text-[0.875rem]">
      <tbody>
        {SHORTCUTS.map(([keys, action]) => (
          <tr key={keys} className="border-b border-line last:border-b-0">
            <th scope="row" className="whitespace-nowrap py-1.5 pr-4 align-top font-bold">
              {keys}
            </th>
            <td className="py-1.5 text-ink-soft">{action}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The shortcuts sheet: Ctrl+/ anywhere opens it, Esc closes it. */
export function ShortcutsHost() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === "/") {
        event.preventDefault();
        setOpen((value) => !value);
      } else if (event.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/30 p-5"
      role="presentation"
      onMouseDown={(event) => event.target === event.currentTarget && setOpen(false)}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="zn-shortcuts-title"
        className="max-h-full w-full max-w-[36rem] overflow-y-auto rounded-2xl bg-page p-5 font-mono text-ink shadow-2xl"
      >
        <header className="mb-3 flex items-center justify-between">
          <h2 id="zn-shortcuts-title" className="text-[1.25rem] font-bold">
            Keyboard shortcuts
          </h2>
          <button
            type="button"
            autoFocus
            onClick={() => setOpen(false)}
            className="cursor-pointer rounded-lg bg-neutral px-3 py-1 text-[0.875rem] font-bold hover:bg-hover"
          >
            Close
          </button>
        </header>
        <ShortcutsTable />
      </section>
    </div>
  );
}
