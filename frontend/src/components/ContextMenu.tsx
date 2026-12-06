import { useEffect, useRef } from "react";

export interface MenuItem {
  label: string;
  onSelect: () => void;
  danger?: boolean;
}

interface ContextMenuProps {
  /** Window coordinates of the click or the ⋯ button. */
  x: number;
  y: number;
  items: MenuItem[];
  onClose: () => void;
}

/**
 * A small menu for note and project cards (RFC-0011, UX #4), opened by right-click or a
 * ⋯ button. Arrow keys move, Enter selects, Escape or a click outside closes.
 */
export default function ContextMenu({ x, y, items, onClose }: ContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const menu = ref.current;
    if (!menu) return;
    // Keep the menu inside the window.
    const rect = menu.getBoundingClientRect();
    menu.style.left = `${Math.min(x, window.innerWidth - rect.width - 8)}px`;
    menu.style.top = `${Math.min(y, window.innerHeight - rect.height - 8)}px`;
    menu.querySelector<HTMLElement>('[role="menuitem"]')?.focus();

    const onPointer = (event: MouseEvent) => {
      if (!menu.contains(event.target as Node)) onClose();
    };
    const onKey = (event: KeyboardEvent) => {
      const entries = Array.from(menu.querySelectorAll<HTMLElement>('[role="menuitem"]'));
      const current = entries.indexOf(document.activeElement as HTMLElement);
      if (event.key === "Escape") {
        event.stopImmediatePropagation();
        onClose();
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const step = event.key === "ArrowDown" ? 1 : -1;
        entries[(current + step + entries.length) % entries.length]?.focus();
      }
    };
    window.addEventListener("mousedown", onPointer, true);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("blur", onClose);
    return () => {
      window.removeEventListener("mousedown", onPointer, true);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("blur", onClose);
    };
  }, [x, y, onClose]);

  return (
    <div
      ref={ref}
      role="menu"
      style={{ left: x, top: y }}
      className="fixed z-[55] min-w-[11rem] rounded-lg border border-line bg-page py-1 font-mono text-[0.875rem] text-ink shadow-xl"
    >
      {items.map((item) => (
        <button
          key={item.label}
          type="button"
          role="menuitem"
          onClick={() => {
            onClose();
            item.onSelect();
          }}
          className={`block w-full cursor-pointer px-3 py-1.5 text-left hover:bg-hover focus:bg-hover focus:outline-none ${
            item.danger ? "text-red-700 dark:text-red-400" : ""
          }`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
