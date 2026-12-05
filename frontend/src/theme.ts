export type Theme = "light" | "dark" | "system";

const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");

/** Applies a theme to the page; returns a cleanup that stops following the OS. */
export function applyTheme(theme: Theme): () => void {
  const update = () => {
    const dark = theme === "dark" || (theme === "system" && darkQuery.matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  };

  update();
  if (theme !== "system") return () => {};

  darkQuery.addEventListener("change", update);
  return () => darkQuery.removeEventListener("change", update);
}
