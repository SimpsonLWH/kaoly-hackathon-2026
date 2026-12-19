// Server runtime glue for the parts/dispatch route handlers.
import type { Store } from "../contract";
import { getStore as foundationStore } from "@/lib/store";
import { loadTables } from "./data";

export function store(): Store {
  return foundationStore() as Store;
}

export { loadTables };

/** Session id from header or body. null = shared/public. */
export function sessionFrom(req: Request, body?: { session_id?: unknown }): string | null {
  const h = req.headers.get("x-session-id");
  const cookie = /(?:^|;\s*)kaoly_sid=([A-Za-z0-9_-]{1,64})/.exec(req.headers.get("cookie") ?? "")?.[1];
  const v = typeof body?.session_id === "string" ? body.session_id : (h ?? cookie ?? null);
  return v && /^[A-Za-z0-9_-]{1,64}$/.test(v) ? v : null;
}

export async function jsonBody(req: Request): Promise<Record<string, unknown>> {
  try {
    const b = await req.json();
    return b && typeof b === "object" ? (b as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
