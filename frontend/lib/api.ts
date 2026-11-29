export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function csrfToken(): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(/(?:^|;\s*)pm_csrf=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : "";
}

type Options = Omit<RequestInit, "body"> & { body?: unknown; raw?: BodyInit | null };

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const { body, raw, headers, ...rest } = options;
  const method = (rest.method ?? "GET").toUpperCase();
  const init: RequestInit = { ...rest, method, credentials: "same-origin", headers: { ...headers } };
  if (method !== "GET" && method !== "HEAD") {
    (init.headers as Record<string, string>)["X-CSRF-Token"] = csrfToken();
  }
  if (raw !== undefined) {
    init.body = raw;
  } else if (body !== undefined) {
    (init.headers as Record<string, string>)["Content-Type"] = "application/json";
    init.body = JSON.stringify(body);
  }
  const response = await fetch(path, init);
  const text = await response.text();
  let payload: unknown = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = text;
  }
  if (!response.ok) {
    const data = payload as { detail?: unknown } | null;
    let message = "Something went wrong. Please try again.";
    if (typeof data?.detail === "string") message = data.detail;
    else if (Array.isArray(data?.detail)) {
      const first = data.detail[0] as { loc?: string[]; msg?: string } | undefined;
      message = first?.msg ? `${first.loc?.slice(1).join(".") ?? "input"}: ${first.msg}` : message;
    }
    throw new ApiError(response.status, message);
  }
  return payload as T;
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return "Your session has expired. Please sign in again.";
    if (error.status === 403) return error.message || "You do not have permission to do this.";
    if (error.status === 404) return "The requested record could not be found.";
    if (error.status >= 500) return "The server could not complete the request. Please retry.";
    return error.message;
  }
  if (error instanceof TypeError) return "Network error: the API is unreachable.";
  return error instanceof Error ? error.message : "Unexpected error.";
}
