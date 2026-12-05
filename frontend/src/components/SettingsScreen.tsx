import type { Theme } from "../theme";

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
      <header className="h-[80px] shrink-0 overflow-hidden">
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
        <nav aria-label="Settings sections" className="w-[301px] shrink-0 bg-panel">
          <button
            type="button"
            onClick={onBack}
            className="mx-[13px] mt-[17px] flex h-[35px] w-[280px] cursor-pointer items-center gap-[6px] rounded-lg bg-page pl-[7px] text-[24px] font-bold tracking-[-0.72px] transition-colors hover:bg-hover"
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

          <h2 className="mt-[37px] pl-[46px] text-[32px] font-medium leading-[normal] tracking-[-0.96px]">GENERAL</h2>

          <ul className="mt-[9px] flex flex-col gap-1">
            <li>
              {/* Only Appearance has settings in v0.1; Editor, Workspace, Security and About come later. */}
              <span
                aria-current="page"
                className="flex h-[48px] items-center bg-row pl-[49px] text-[24px] font-medium tracking-[-0.72px]"
              >
                Appearance
              </span>
            </li>
          </ul>
        </nav>

        <main className="flex-1 overflow-y-auto p-10">
          <h1 className="text-[32px] font-medium tracking-[-0.96px]">Appearance</h1>

          <fieldset className="mt-6 flex flex-col gap-3">
            <legend className="mb-3 text-[20px] font-medium">Theme</legend>
            {THEME_OPTIONS.map(([value, label, hint]) => (
              <label
                key={value}
                className="flex w-full max-w-[420px] cursor-pointer items-center gap-3 rounded-lg border border-line px-4 py-3 transition-colors hover:bg-hover has-[:checked]:border-primary"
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
                  <span className="text-[16px] font-bold">{label}</span>
                  <span className="text-[14px] text-muted">{hint}</span>
                </span>
              </label>
            ))}
          </fieldset>
        </main>
      </div>
    </div>
  );
}
