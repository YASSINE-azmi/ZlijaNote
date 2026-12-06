import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { attachConsole } from "@tauri-apps/plugin-log";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-mono/700.css";
import App from "./App";
import { FeedbackHost } from "./feedback";
import { ShortcutsHost } from "./shortcuts";
import "./index.css";

attachConsole();

createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    <App />
    <FeedbackHost />
    <ShortcutsHost />
  </StrictMode>,
);
