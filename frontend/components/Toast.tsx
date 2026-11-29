"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { Icon } from "./Icon";

type Tone = "success" | "error" | "info";
interface ToastItem {
  id: number;
  title: string;
  description?: string;
  tone: Tone;
}

const ToastContext = createContext<{ push: (toast: Omit<ToastItem, "id">) => void } | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const counter = useRef(0);

  const dismiss = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const push = useCallback(
    (toast: Omit<ToastItem, "id">) => {
      const id = ++counter.current;
      setItems((current) => [...current.slice(-3), { ...toast, id }]);
      window.setTimeout(() => dismiss(id), 5200);
    },
    [dismiss],
  );

  const value = useMemo(() => ({ push }), [push]);
  const icons = { success: "check", error: "alert", info: "info" } as const;
  const tones: Record<Tone, string> = {
    success: "border-[var(--positive)] text-[var(--positive)]",
    error: "border-[var(--danger)] text-[var(--danger)]",
    info: "border-[var(--info)] text-[var(--info)]",
  };

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div aria-live="polite" aria-atomic="false" className="pointer-events-none fixed inset-x-3 bottom-3 z-[80] flex flex-col items-stretch gap-2 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-96">
        {items.map((item) => (
          <div
            key={item.id}
            role={item.tone === "error" ? "alert" : "status"}
            className={`fade-in pointer-events-auto flex items-start gap-2.5 rounded-xl border bg-[var(--surface)] p-3 shadow-[var(--shadow-pop)] ${tones[item.tone]}`}
          >
            <Icon name={icons[item.tone]} size={17} className="mt-0.5 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[var(--ink)]">{item.title}</p>
              {item.description ? <p className="mt-0.5 text-xs text-[var(--ink-muted)]">{item.description}</p> : null}
            </div>
            <button type="button" onClick={() => dismiss(item.id)} className="rounded-md p-1 text-[var(--ink-muted)] hover:bg-[var(--surface-2)]" aria-label="Dismiss notification">
              <Icon name="close" size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used within ToastProvider");
  return context;
}
