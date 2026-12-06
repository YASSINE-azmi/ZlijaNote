import { useEffect, useMemo, useRef, useState } from "react";

/**
 * The Preview document (RFC-0005, RFC-0007, RFC-0008):
 * - the iframe is sandboxed with scripts but without same-origin, popups, forms, or top
 *   navigation, so it cannot reach the app;
 * - the CSP lets only our nonce-tagged script run (never a `<script>` in the note) and loads
 *   nothing from the network except the project's own images;
 * - `<base href>` makes `../assets/x.png` and `./other-note.html` resolve inside the project;
 * - our script turns every link click into a message to the app, which decides what to open.
 */
function previewDocument(html: string, css: string, baseUrl: string, nonce: string) {
  const assetsOrigin = baseUrl.split("/").slice(0, 3).join("/");
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data: ${assetsOrigin}; script-src 'nonce-${nonce}'">
<base href="${baseUrl}" target="_blank">
<script nonce="${nonce}">document.addEventListener("click", function (e) {
  var a = e.target.closest && e.target.closest("a[href]");
  if (!a) return;
  e.preventDefault();
  parent.postMessage({ zlijanoteLink: a.getAttribute("href") }, "*");
}, true);</script>
<style>${css}</style></head><body>${html}</body></html>`;
}

export default function Preview({
  html,
  css,
  baseUrl,
  onLink,
}: {
  html: string;
  css: string;
  baseUrl: string;
  onLink: (href: string) => void;
}) {
  const [reloads, setReloads] = useState(0);
  const loads = useRef(0);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const onLinkRef = useRef(onLink);
  onLinkRef.current = onLink;
  // A fresh nonce per document, so the note cannot guess it to run its own script.
  const nonce = useMemo(() => crypto.randomUUID(), [html, css, baseUrl, reloads]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      // Only messages from this frame, and only the shape our script sends.
      if (event.source !== frameRef.current?.contentWindow) return;
      const href = (event.data as { zlijanoteLink?: unknown } | null)?.zlijanoteLink;
      if (typeof href === "string") onLinkRef.current(href);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  return (
    <iframe
      ref={frameRef}
      key={reloads}
      title="Note preview"
      sandbox="allow-scripts"
      srcDoc={previewDocument(html, css, baseUrl, nonce)}
      // A second load means the frame navigated away anyway: put the note back.
      onLoad={() => {
        loads.current += 1;
        if (loads.current > 1) {
          loads.current = 0;
          setReloads((n) => n + 1);
        }
      }}
      className="h-full w-full flex-1 bg-white"
    />
  );
}
