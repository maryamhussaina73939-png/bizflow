export const API_ORIGIN: string = import.meta.env.VITE_API_URL ?? "";
export const BASE = `${API_ORIGIN}/api`;

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

// Server validation errors arrive as a JSON string of zod's flatten(); turn them into one readable line.
function readable(msg: unknown): string {
  if (typeof msg === "string") {
    if (msg.startsWith("{")) {
      try {
        const f = JSON.parse(msg).fieldErrors as Record<string, string[]> | undefined;
        const parts = Object.entries(f ?? {}).map(([k, v]) => `${k}: ${v[0]}`);
        if (parts.length) return parts.join(" · ");
      } catch { /* fall through */ }
      return "Please check the form fields";
    }
    return msg;
  }
  if (msg && typeof msg === "object") {
    const f = (msg as { fieldErrors?: Record<string, string[]> }).fieldErrors ?? {};
    const parts = Object.entries(f).map(([k, v]) => `${k}: ${v[0]}`);
    return parts.length ? parts.join(" · ") : "Please check the form fields";
  }
  return "Something went wrong";
}

export async function api<T>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      method: opts.method ?? "GET", credentials: "include",
      headers: opts.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch { throw new ApiError(0, "Can't reach the server. Is the API running?"); }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, readable(data?.error ?? res.statusText));
  return data as T;
}
