// Server glue for Tom's routes. Integrator: swap getTomStore() for the foundation store and wire an EmailAdapter.
import type { Store } from "../contract";
import { loadTomData } from "./data";
import { defaultLlm } from "./llm";
import type { CaseView, EmailAdapter, TomDeps } from "./machine";
import { getStore } from "@/lib/store";
import { emailStore, outboundConfig, outboundProviderFromEnv } from "@/lib/email/config";
import { railEmailAdapter } from "./emailBridge";

/** Quote sends go to the email thread when outbound email is on and a provider is configured. */
function railAdapter(): EmailAdapter | undefined {
  const env = process.env;
  const cfg = outboundConfig(env);
  if (!cfg.enabled || !outboundProviderFromEnv(env)) return undefined;
  return railEmailAdapter(() => ({ store: emailStore(), provider: outboundProviderFromEnv(env), config: outboundConfig(env) }));
}

const g = globalThis as unknown as { __tomStore?: Store; __tomEmail?: EmailAdapter };

export function getTomStore(): Store {
  return g.__tomStore ?? getStore();
}
/** Inject a real email adapter (for example from the email rail worker). Without one, every send is a sandbox send. */
export function setTomEmailAdapter(a: EmailAdapter | undefined) {
  g.__tomEmail = a;
}
export function getTomDeps(): TomDeps {
  return { store: getTomStore(), data: loadTomData(), llm: defaultLlm(), email: g.__tomEmail ?? railAdapter(), mailDomain: process.env.EMAIL_DOMAIN ?? process.env.EMAIL_FROM?.split("@")[1] };
}

export const SESSION_COOKIE = "kaoly_sid";

export function readSession(req: Request): string | null {
  const header = req.headers.get("x-session-id");
  if (header && /^[A-Za-z0-9_-]{8,80}$/.test(header)) return header;
  const m = (req.headers.get("cookie") ?? "").match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([A-Za-z0-9_-]{8,80})`));
  return m ? m[1] : null;
}
export function newSessionId(): string {
  return crypto.randomUUID(); // same format as the foundation kaoly_sid cookie
}
export function sessionCookie(sid: string): string {
  return `${SESSION_COOKIE}=${sid}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
}

/** A visitor sees only their own case. An operator key (server env) sees all, for the stage presenter. */
export function canView(view: CaseView, req: Request): boolean {
  const op = process.env.TOM_OPERATOR_KEY;
  if (op && req.headers.get("x-operator-key") === op) return true;
  return readSession(req) === view.case.session_id;
}

/** Read access: the case's own session, or any visitor for an email case (email cases are on the shared feed). */
export function canRead(view: CaseView, req: Request): boolean {
  return view.case.origin === "email" || canView(view, req);
}
