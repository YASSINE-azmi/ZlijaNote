// Line icons for the Visual editor's block tiles (RFC-0011, UX #6). They use
// currentColor, so they follow the light and dark themes.

const svg = (body: string) =>
  `<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const BLOCK_ICONS: Record<string, string> = {
  heading: svg('<path d="M5 5v14M13 5v14M5 12h8M17 9l2-1v11"/>'),
  paragraph: svg('<path d="M4 6h16M4 10h16M4 14h16M4 18h10"/>'),
  quote: svg('<path d="M6 7h4v5c0 3-2 5-4 5M14 7h4v5c0 3-2 5-4 5"/>'),
  divider: svg('<path d="M3 12h18M7 7h10M7 17h10" opacity="0.5"/><path d="M3 12h18"/>'),
  section: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/>'),
  container: svg('<rect x="4" y="5" width="16" height="14" rx="2" stroke-dasharray="3 2"/>'),
  row: svg('<rect x="3" y="5" width="8" height="14" rx="1.5"/><rect x="13" y="5" width="8" height="14" rx="1.5"/>'),
  spacer: svg('<path d="M12 4v16M8 8l4-4 4 4M8 16l4 4 4-4"/>'),
  image: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 18l5-5 4 4 3-3 4 4"/>'),
  code: svg('<path d="M9 7l-5 5 5 5M15 7l5 5-5 5"/>'),
  table: svg('<rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="M3 10h18M3 15h18M10 5v14"/>'),
  callout: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v14M10 10h7M10 14h5"/>'),
  button: svg('<rect x="3" y="8" width="18" height="8" rx="4"/><path d="M9 12h6"/>'),
  checklist: svg('<rect x="4" y="5" width="5" height="5" rx="1"/><path d="M5 7.5l1.2 1.2L8 6.5M12 7.5h8"/><rect x="4" y="14" width="5" height="5" rx="1"/><path d="M12 16.5h8"/>'),
  card: svg('<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M8 9h8M8 13h5"/>'),
  badge: svg('<rect x="3" y="8" width="18" height="8" rx="4"/><path d="M7 12h1"/>'),
};
