import type { Theme } from "../theme";
import { ShortcutsTable } from "../shortcuts";

interface SettingsScreenProps {
  theme: Theme;
  backLabel: string;
  onThemeChange: (theme: Theme) => void;
  onBack: () => void;
}

const THEME_OPTIONS: [Theme, string, string][] = [
  ["light", "Light", "Bright zellige palette."],
  ["dark", "Dark", "Easy on the eyes at night."],
  ["system", "System", "Follow your operating system."],
];

export default function SettingsScreen({
  theme,
  backLabel,
  onThemeChange,
  onBack,
}: SettingsScreenProps) {
  return (
    <div className="flex h-screen flex-col bg-page font-mono text-ink">
      <header className="h-[5rem] shrink-0 overflow-hidden">
        <img
          src="/assets/ui/settings-header.svg"
          alt="ZlijaNote"
          width={1440}
          height={80}
          className="max-w-none dark:hidden"
        />
        <img
          src="/assets/ui/settings-header-dark.svg"
          alt="ZlijaNote"
          width={1440}
          height={80}
          className="hidden max-w-none dark:block"
        />
      </header>

      <div className="flex min-h-0 flex-1">
        <nav aria-label="Settings sections" className="@container w-[clamp(15rem,21vw,18.8125rem)] shrink-0 bg-panel">
          <button
            type="button"
            onClick={onBack}
            className="mx-[0.8125rem] mt-[1.0625rem] flex h-[2.1875rem] cursor-pointer items-center gap-[0.375rem] whitespace-nowrap rounded-lg bg-page pl-[0.4375rem] text-[1.5rem] font-bold tracking-[-0.045rem] transition-colors hover:bg-hover @max-[17rem]:text-[1.125rem]"
          >
            <img src="/assets/ui/back.svg" alt="" width={26} height={20} className="-scale-x-100 dark:hidden" />
            <img
              src="/assets/ui/back-dark.svg"
              alt=""
              width={26}
              height={20}
              className="hidden -scale-x-100 dark:block"
            />
            {backLabel}
          </button>

          <h2 className="mt-[2.3125rem] pl-[2.875rem] text-[2rem] font-medium leading-[normal] tracking-[-0.06rem] @max-[17rem]:pl-[1.5rem] @max-[17rem]:text-[1.5rem]">GENERAL</h2>

          <ul className="mt-[0.5625rem] flex flex-col gap-1">
            <li>
              {/* Only Appearance has settings in v0.1; Editor, Workspace, Security and About come later. */}
              <span
                aria-current="page"
                className="flex h-[3rem] items-center bg-row pl-[3.0625rem] text-[1.5rem] font-medium tracking-[-0.045rem] @max-[17rem]:pl-[1.5rem] @max-[17rem]:text-[1.25rem]"
              >
                Appearance
              </span>
            </li>
          </ul>
        </nav>

        <main className="flex-1 overflow-y-auto p-[clamp(1.25rem,3vw,2.5rem)]">
          <h1 className="text-[2rem] font-medium tracking-[-0.06rem]">Appearance</h1>

          <fieldset className="mt-6 flex flex-col gap-3">
            <legend className="mb-3 text-[1.25rem] font-medium">Theme</legend>
            {THEME_OPTIONS.map(([value, label, hint]) => (
              <label
                key={value}
                className="flex w-full max-w-[26.25rem] cursor-pointer items-center gap-3 rounded-lg border border-line px-4 py-3 transition-colors hover:bg-hover has-[:checked]:border-primary"
              >
                <input
                  type="radio"
                  name="theme"
                  value={value}
                  checked={theme === value}
                  onChange={() => onThemeChange(value)}
                  className="size-4 accent-primary"
                />
                <span className="flex flex-col">
                  <span className="text-[1rem] font-bold">{label}</span>
                  <span className="text-[0.875rem] text-muted">{hint}</span>
                </span>
              </label>
            ))}
          </fieldset>

          <section className="mt-10 max-w-[36rem]" aria-labelledby="shortcuts-heading">
            <h2 id="shortcuts-heading" className="mb-3 text-[1.25rem] font-medium">
              Keyboard shortcuts <span className="text-[0.875rem] text-muted">· Ctrl+/ shows them anywhere</span>
            </h2>
            <ShortcutsTable />
          </section>
        </main>
      </div>
    </div>
  );
}
