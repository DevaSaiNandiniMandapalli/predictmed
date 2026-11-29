"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { Icon, type IconName } from "./Icon";
import { ThemeToggle } from "./ThemeToggle";
import { titleCase } from "@/lib/format";

interface NavItem { href: string; label: string; icon: IconName; exact?: boolean }
interface NavGroup { label: string; items: NavItem[] }

const NAVIGATION: NavGroup[] = [
  { label: "Overview", items: [{ href: "/", label: "Dashboard", icon: "dashboard", exact: true }] },
  {
    label: "Patient Management",
    items: [
      { href: "/patients", label: "Patients", icon: "patients" },
      { href: "/patients/new", label: "Add Patient", icon: "user" },
      { href: "/labs", label: "Laboratory Records", icon: "lab" },
      { href: "/import", label: "Data Import", icon: "upload" },
    ],
  },
  {
    label: "Analytics",
    items: [
      { href: "/trends", label: "Trend Analysis", icon: "trend" },
      { href: "/explainability", label: "Explainability", icon: "explain" },
      { href: "/readiness", label: "Model Readiness", icon: "shield" },
      { href: "/governance", label: "Dataset Governance", icon: "database" },
    ],
  },
  {
    label: "Intelligent Workflows",
    items: [
      { href: "/workflows", label: "Workflows", icon: "workflow", exact: true },
      { href: "/workflows/new", label: "Create Workflow", icon: "spark" },
      { href: "/workflows/history", label: "Workflow History", icon: "list" },
    ],
  },
  {
    label: "Clinical Review",
    items: [
      { href: "/reviews", label: "Review Dashboard", icon: "check", exact: true },
      { href: "/reviews/queue", label: "Review Queue", icon: "clock" },
      { href: "/reviews/reviewed", label: "Reviewed Cases", icon: "file" },
    ],
  },
  {
    label: "System",
    items: [
      { href: "/audit", label: "Audit Logs", icon: "shield" },
      { href: "/health", label: "System Health", icon: "activity" },
      { href: "/settings", label: "Settings", icon: "settings" },
    ],
  },
];

function isActive(pathname: string, item: NavItem): boolean {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function Brand({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Link href="/" onClick={onNavigate} className="flex items-center gap-2.5 rounded-lg px-1 py-1">
      <span className="relative grid h-9 w-9 place-items-center rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] shadow-sm">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M3 13h3l2-6 3.5 12 2.5-9 2 3h5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="leading-tight">
        <span className="block text-sm font-semibold tracking-tight text-[var(--ink)]">PREDICTMED</span>
        <span className="block text-[0.65rem] font-medium uppercase tracking-[0.14em] text-[var(--ink-muted)]">Renal Intelligence</span>
      </span>
    </Link>
  );
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { permissions } = useAuth();
  return (
    <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-2 pb-4">
      {NAVIGATION.map((group) => {
        const items = group.items.filter((item) => (item.href === "/audit" ? permissions?.can_view_audit : true));
        if (items.length === 0) return null;
        return (
          <div key={group.label} className="mt-4 first:mt-2">
            <p className="px-2.5 pb-1.5 text-[0.63rem] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">{group.label}</p>
            <ul className="space-y-0.5">
              {items.map((item) => {
                const active = isActive(pathname, item);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={`nav-link group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[0.83rem] font-medium transition-colors ${
                        active
                          ? "bg-[var(--accent-soft)] text-[var(--accent-strong)]"
                          : "text-[var(--ink-soft)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
                      }`}
                    >
                      <Icon name={item.icon} size={16} className={active ? "opacity-100" : "opacity-70 group-hover:opacity-100"} />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  if (!user) return null;
  const initials = user.full_name.split(" ").map((part) => part[0]).slice(0, 2).join("");

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] py-1 pl-1 pr-2.5 text-left transition-colors hover:border-[var(--line-strong)]"
      >
        <span className="grid h-7 w-7 place-items-center rounded-full bg-[var(--accent-soft)] text-[0.7rem] font-semibold text-[var(--accent-strong)]">{initials}</span>
        <span className="hidden leading-tight sm:block">
          <span className="block max-w-[10rem] truncate text-xs font-semibold text-[var(--ink)]">{user.full_name}</span>
          <span className="block text-[0.65rem] uppercase tracking-wide text-[var(--ink-muted)]">{titleCase(user.role)}</span>
        </span>
        <Icon name="chevronDown" size={13} className="text-[var(--ink-muted)]" />
      </button>
      {open ? (
        <div role="menu" className="absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-[var(--shadow-pop)]">
          <div className="border-b border-[var(--line)] px-3 py-2.5">
            <p className="truncate text-sm font-semibold text-[var(--ink)]">{user.full_name}</p>
            <p className="truncate text-xs text-[var(--ink-muted)]">{user.email}</p>
            <p className="mt-1 text-[0.68rem] uppercase tracking-wide text-[var(--ink-muted)]">Role: {titleCase(user.role)}</p>
          </div>
          <Link href="/settings" role="menuitem" onClick={() => setOpen(false)} className="flex items-center gap-2 px-3 py-2 text-sm text-[var(--ink-soft)] hover:bg-[var(--surface-2)]">
            <Icon name="settings" size={15} /> Account &amp; settings
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={async () => {
              setOpen(false);
              await logout();
              router.replace("/login");
            }}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-[var(--ink-soft)] hover:bg-[var(--surface-2)]"
          >
            <Icon name="logout" size={15} /> Sign out
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [drawer, setDrawer] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  useEffect(() => {
    document.body.style.overflow = drawer ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [drawer]);

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-[var(--bg)]">
        <div className="flex items-center gap-3 text-sm text-[var(--ink-muted)]">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-[var(--line-strong)] border-t-[var(--accent)]" />
          Loading your workspace…
        </div>
      </div>
    );
  }
  if (!user) return null;

  return (
    <div className="relative isolate min-h-screen bg-[var(--bg)]">
      <div className="app-ambient" aria-hidden="true">
        <span className="blob-a" />
        <span className="blob-b" />
        <span className="blob-c" />
      </div>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-[90] focus:rounded-lg focus:bg-[var(--surface)] focus:px-3 focus:py-2 focus:text-sm focus:shadow-lg">
        Skip to content
      </a>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[var(--line)] bg-[color-mix(in_srgb,var(--surface)_92%,transparent)] backdrop-blur-xl lg:flex">
        <div className="flex h-16 items-center border-b border-[var(--line)] px-3">
          <Brand />
        </div>
        <NavList />
        <div className="border-t border-[var(--line)] px-3 py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-[var(--ink)]">{user.full_name}</p>
              <p className="text-[0.65rem] uppercase tracking-wide text-[var(--ink-muted)]">{titleCase(user.role)} · v1.0.0</p>
            </div>
            <ThemeToggle />
          </div>
        </div>
      </aside>

      {drawer ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setDrawer(false)} aria-hidden="true" />
          <div role="dialog" aria-modal="true" aria-label="Navigation" className="fade-in absolute inset-y-0 left-0 flex w-[86%] max-w-xs flex-col border-r border-[var(--line)] bg-[var(--surface)]">
            <div className="flex h-16 items-center justify-between border-b border-[var(--line)] px-3">
              <Brand onNavigate={() => setDrawer(false)} />
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDrawer(false)} aria-label="Close navigation">
                <Icon name="close" size={18} />
              </button>
            </div>
            <NavList onNavigate={() => setDrawer(false)} />
            <div className="flex items-center justify-between border-t border-[var(--line)] px-3 py-3">
              <span className="text-xs text-[var(--ink-muted)]">Appearance</span>
              <ThemeToggle />
            </div>
          </div>
        </div>
      ) : null}

      <div className="relative z-10 lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-[var(--line)] bg-[color-mix(in_srgb,var(--bg)_80%,transparent)] px-3 backdrop-blur-xl sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <button type="button" className="btn btn-ghost btn-sm lg:hidden" onClick={() => setDrawer(true)} aria-label="Open navigation">
              <Icon name="menu" size={20} />
            </button>
            <div className="lg:hidden">
              <Brand />
            </div>
            <div className="hidden items-center gap-2 text-xs text-[var(--ink-muted)] lg:flex">
              <span className="badge badge-neutral">
                <Icon name="shield" size={12} /> Human-in-the-loop
              </span>
              <span className="badge badge-neutral">Synthetic demo data</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle compact />
            <UserMenu />
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-[1500px] px-3 py-5 sm:px-5 sm:py-6 lg:px-7 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
