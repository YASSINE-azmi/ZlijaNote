// What a link clicked in Preview points to (RFC-0008 §3.6).

export type LinkTarget =
  | { kind: "note"; notePath: string }
  | { kind: "web"; url: string }
  | { kind: "same-page" }
  | { kind: "unsupported"; href: string };

const WEB_PROTOCOLS = ["http:", "https:", "mailto:"];

/**
 * `notesBase` is the note folder's `zlija://` URL (see `notesBaseUrl`); notes link to each
 * other with relative paths like `./other-note.html`.
 */
export function resolveLink(href: string, notesBase: string, projectPath: string): LinkTarget {
  if (href.trim().startsWith("#")) return { kind: "same-page" };

  let url: URL;
  try {
    url = new URL(href, notesBase);
  } catch {
    return { kind: "unsupported", href };
  }

  // Check notes first: on Windows the zlija:// base is itself an http:// URL.
  const base = new URL(notesBase);
  const inProject = url.href.startsWith(base.href.split("/").slice(0, 3).join("/") + "/");
  if (inProject) {
    const name = url.pathname.startsWith(base.pathname) ? url.pathname.slice(base.pathname.length) : "";
    if (/^[^/]+\.html$/i.test(name)) {
      const sep = projectPath.includes("\\") ? "\\" : "/";
      return { kind: "note", notePath: `${projectPath}${sep}notes${sep}${decodeURIComponent(name)}` };
    }
    return { kind: "unsupported", href };
  }

  return WEB_PROTOCOLS.includes(url.protocol) ? { kind: "web", url: url.href } : { kind: "unsupported", href };
}

if (import.meta.env.DEV) {
  const base = "http://zlija.localhost/C%3A%5CWS%5CRust/notes/";
  const project = "C:\\WS\\Rust";
  const check = (href: string) => JSON.stringify(resolveLink(href, base, project));
  console.assert(check("./my%20note.html") === JSON.stringify({ kind: "note", notePath: "C:\\WS\\Rust\\notes\\my note.html" }), "note link");
  console.assert(check("other.html#part") === JSON.stringify({ kind: "note", notePath: "C:\\WS\\Rust\\notes\\other.html" }), "note link with hash");
  console.assert(check("https://example.com/a") === JSON.stringify({ kind: "web", url: "https://example.com/a" }), "web link");
  console.assert(check("#top") === JSON.stringify({ kind: "same-page" }), "same page");
  for (const bad of ["../assets/x.png", "../../Other/notes/a.html", "file:///C:/x.html", "javascript:alert(1)"]) {
    console.assert(resolveLink(bad, base, project).kind === "unsupported", bad);
  }
}
