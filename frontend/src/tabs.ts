import type { KeyboardEvent } from "react";

/**
 * Arrow keys, Home and End move between the tabs of a `role="tablist"` and select the
 * tab, as in the WAI-ARIA tabs pattern (RFC-0010). Put it on the tablist's onKeyDown.
 */
export function onTablistKeyDown(event: KeyboardEvent<HTMLElement>) {
  const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]:not([disabled])'));
  const current = tabs.indexOf(document.activeElement as HTMLElement);
  if (current === -1) return;

  const targets: Record<string, number> = {
    ArrowRight: current + 1,
    ArrowLeft: current - 1,
    Home: 0,
    End: tabs.length - 1,
  };
  const target = targets[event.key];
  if (target === undefined) return;

  event.preventDefault();
  const tab = tabs[(target + tabs.length) % tabs.length];
  tab.focus();
  tab.click();
}
