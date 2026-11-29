export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value.length <= 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "2-digit" });
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, {
    year: "numeric", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit",
  });
}

export function relativeTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value.length <= 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  const diff = Date.now() - date.getTime();
  const minutes = Math.round(diff / 60000);
  if (Math.abs(minutes) < 1) return "just now";
  if (Math.abs(minutes) < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 30) return `${days}d ago`;
  return formatDate(value);
}

export function formatNumber(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return value.toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function signed(value: number | null | undefined, digits = 1, suffix = ""): string {
  if (value === null || value === undefined) return "—";
  const text = `${value > 0 ? "+" : ""}${formatNumber(value, digits)}${suffix}`;
  return text;
}

export function titleCase(value: string): string {
  return value.replace(/[_-]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function duration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return "—";
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export const STATUS_TONE: Record<string, string> = {
  completed: "badge-positive",
  approved: "badge-positive",
  active: "badge-positive",
  ok: "badge-positive",
  ready: "badge-positive",
  good: "badge-positive",
  needs_review: "badge-warning",
  pending: "badge-warning",
  running: "badge-info",
  returned: "badge-warning",
  fair: "badge-warning",
  partial: "badge-warning",
  candidate: "badge-info",
  created: "badge-neutral",
  cancelled: "badge-neutral",
  archived: "badge-neutral",
  not_requested: "badge-neutral",
  planned: "badge-neutral",
  failed: "badge-danger",
  blocked: "badge-danger",
  rejected: "badge-danger",
  poor: "badge-danger",
  missing: "badge-danger",
  disabled: "badge-neutral",
  unavailable: "badge-danger",
  available: "badge-positive",
  implemented: "badge-positive",
};
