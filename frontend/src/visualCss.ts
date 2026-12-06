// The note's <style> holds the user's hand-written CSS and one app-owned zone for the
// classes the Visual editor writes (RFC-0006). Only the zone is ever rewritten.

const START = "/* zlijanote:visual */";
const END = "/* end zlijanote:visual */";

function zone(css: string) {
  const start = css.indexOf(START);
  const end = start === -1 ? -1 : css.indexOf(END, start);
  return end === -1 ? null : { start, end: end + END.length, inner: css.slice(start + START.length, end) };
}

/** The visual zone's CSS, and the user's CSS without it. */
export function splitVisualCss(css: string): { userCss: string; visualCss: string } {
  const z = zone(css);
  if (!z) return { userCss: css, visualCss: "" };
  return { userCss: css.slice(0, z.start) + css.slice(z.end), visualCss: z.inner.trim() };
}

/** `css` with only the visual zone replaced (or appended when it does not exist yet). */
export function withVisualCss(css: string, visualCss: string): string {
  const z = zone(css);
  const block = `${START}\n${visualCss.trim()}\n${END}`;
  if (z) return css.slice(0, z.start) + block + css.slice(z.end);
  if (!visualCss.trim()) return css;
  return `${css}${css.endsWith("\n") || css === "" ? "" : "\n"}${block}\n`;
}

if (import.meta.env.DEV) {
  const user = "\n/* mine */ p{color:red}\n";
  const once = withVisualCss(user, ".a{color:blue}");
  const twice = withVisualCss(once, ".b{color:green}");
  console.assert(once === `${user}${START}\n.a{color:blue}\n${END}\n`, "visual zone appended");
  console.assert(splitVisualCss(twice).userCss === `${user}\n`, "user CSS kept byte for byte");
  console.assert(splitVisualCss(twice).visualCss === ".b{color:green}", "zone replaced in place");
  console.assert(withVisualCss(user, "") === user, "no empty zone added");
}
