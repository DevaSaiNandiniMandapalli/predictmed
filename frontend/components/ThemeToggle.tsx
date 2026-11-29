"use client";

import { Icon, type IconName } from "./Icon";
import { useTheme, type ThemeMode } from "@/lib/theme";

const OPTIONS: { mode: ThemeMode; label: string; icon: IconName }[] = [
  { mode: "light", label: "Light theme", icon: "sun" },
  { mode: "dark", label: "Dark theme", icon: "moon" },
  { mode: "system", label: "System theme", icon: "monitor" },
];

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { mode, setMode } = useTheme();
  if (compact) {
    const next: ThemeMode = mode === "light" ? "dark" : mode === "dark" ? "system" : "light";
    const current = OPTIONS.find((option) => option.mode === mode) ?? OPTIONS[2];
    return (
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setMode(next)} aria-label={`${current.label}. Switch to ${next} theme`} title={current.label}>
        <Icon name={current.icon} size={16} />
      </button>
    );
  }
  return (
    <div role="group" aria-label="Colour theme" className="inline-flex items-center gap-0.5 rounded-lg border border-[var(--line)] bg-[var(--surface-2)] p-0.5">
      {OPTIONS.map((option) => {
        const selected = option.mode === mode;
        return (
          <button
            key={option.mode}
            type="button"
            onClick={() => setMode(option.mode)}
            aria-pressed={selected}
            aria-label={option.label}
            title={option.label}
            className={`grid h-7 w-7 place-items-center rounded-md transition-colors ${
              selected
                ? "bg-[var(--surface)] text-[var(--accent)] shadow-sm"
                : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
            }`}
          >
            <Icon name={option.icon} size={14} />
          </button>
        );
      })}
    </div>
  );
}
