import { useEffect, useRef, useState } from "react";

// In-app confirmations and toasts, replacing the system dialogs (RFC-0011, UX #7).
// `confirm()` and `notify()` work from anywhere once <FeedbackHost /> is mounted.

interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Red confirm button, for actions that cannot be undone. */
  danger?: boolean;
}

interface Toast {
  id: number;
  message: string;
  kind: "info" | "error";
  action?: { label: string; onClick: () => void };
}

interface Host {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  notify: (toast: Omit<Toast, "id">) => void;
}

let host: Host | null = null;

/** Asks a yes/no question in an in-app dialog; resolves true when confirmed. */
export function confirm(options: ConfirmOptions): Promise<boolean> {
  return host ? host.confirm(options) : Promise.resolve(window.confirm(options.message));
}

/** Shows a short message at the bottom of the window, optionally with one action. */
export function notify(message: string, extra: { kind?: Toast["kind"]; action?: Toast["action"] } = {}) {
  host?.notify({ message, kind: extra.kind ?? "info", action: extra.action });
}

const TOAST_MS = 5_000;

export function FeedbackHost() {
  const [dialog, setDialog] = useState<(ConfirmOptions & { resolve: (ok: boolean) => void }) | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const nextId = useRef(0);

  useEffect(() => {
    host = {
      confirm: (options) => new Promise((resolve) => setDialog({ ...options, resolve })),
      notify: (toast) => {
        const id = ++nextId.current;
        setToasts((list) => [...list.slice(-2), { ...toast, id }]);
        window.setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), TOAST_MS);
      },
    };
    return () => {
      host = null;
    };
  }, []);

  useEffect(() => {
    if (!dialog) return;
    const previous = document.activeElement as HTMLElement | null;
    confirmRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopImmediatePropagation();
        close(false);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      previous?.focus();
    };
    // close only depends on dialog, which is this effect's dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dialog]);

  const close = (ok: boolean) => {
    dialog?.resolve(ok);
    setDialog(null);
  };

  return (
    <>
      {dialog && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/30 p-5"
          role="presentation"
          onMouseDown={(event) => event.target === event.currentTarget && close(false)}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="zn-confirm-title"
            aria-describedby="zn-confirm-message"
            className="w-full max-w-[28rem] rounded-2xl bg-page p-5 font-mono text-ink shadow-2xl"
          >
            <h2 id="zn-confirm-title" className="text-[1.125rem] font-bold">
              {dialog.title}
            </h2>
            <p id="zn-confirm-message" className="mt-2 whitespace-pre-line break-words text-[0.875rem] text-ink-soft">
              {dialog.message}
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => close(false)}
                className="h-[2rem] cursor-pointer rounded-lg bg-neutral px-4 text-[0.875rem] font-bold transition-colors hover:bg-hover"
              >
                {dialog.cancelLabel ?? "Cancel"}
              </button>
              <button
                ref={confirmRef}
                type="button"
                onClick={() => close(true)}
                className={`h-[2rem] cursor-pointer rounded-lg px-4 text-[0.875rem] font-bold text-white transition-colors ${
                  dialog.danger ? "bg-red-700 hover:bg-red-800" : "bg-primary hover:bg-primary-hover"
                }`}
              >
                {dialog.confirmLabel ?? "OK"}
              </button>
            </div>
          </section>
        </div>
      )}

      <div aria-live="polite" className="pointer-events-none fixed bottom-5 left-1/2 z-[70] flex -translate-x-1/2 flex-col items-center gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.kind === "error" ? "alert" : "status"}
            className={`pointer-events-auto flex max-w-[32rem] items-center gap-4 rounded-lg px-4 py-2 font-mono text-[0.875rem] shadow-lg ${
              toast.kind === "error" ? "bg-red-800 text-white" : "bg-ink text-page"
            }`}
          >
            <span className="whitespace-pre-line break-words">{toast.message}</span>
            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  toast.action?.onClick();
                  setToasts((list) => list.filter((t) => t.id !== toast.id));
                }}
                className="shrink-0 cursor-pointer font-bold underline"
              >
                {toast.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
