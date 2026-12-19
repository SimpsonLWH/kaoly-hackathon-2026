// Email rail configuration from environment variables. No secret value is ever returned by `emailStatus`.
//   EMAIL_PROVIDER          "resend" | "mock" (default "mock")
//   RESEND_API_KEY          Resend API key (resend mode)
//   RESEND_WEBHOOK_SECRET   "whsec_..." signing secret of the Resend webhook (resend mode)
//   EMAIL_MOCK_SECRET       HMAC secret for signed mock webhooks (mock mode). Unset = mock inbound off.
//   EMAIL_FROM              Rail sender, e.g. "tom@<verified domain>"
//   EMAIL_FROM_NAME         Display name, default "Tom at Brévane (demo)"
//   EMAIL_DOMAIN            Verified sending/receiving domain. Default: domain of EMAIL_FROM
//   OUTBOUND_ENABLED        "true" to send real mail. Anything else = kill switch on (sandbox send only)
//   EMAIL_REQUIRE_AUTH      "false" to accept senders without DMARC/DKIM pass (default: required)
//   EMAIL_ALLOW_NEW_CASES   "true" to open a new case for mail with no code and no thread
//   EMAIL_OPERATOR_TOKEN    Bearer token for the operator routes (send, code)
import type { Store } from "../contract";
import { memoryStore } from "./memoryStore";
import type { OutboundConfig } from "./outbound";
import { mockProvider } from "./providers/mock";
import { resendProvider } from "./providers/resend";
import { type SvixVerifier, webCryptoSvixVerifier } from "./providers/svixVerify";
import type { EmailProvider } from "./types";

export type Env = Record<string, string | undefined>;

export function outboundConfig(env: Env): OutboundConfig {
  const from = env.EMAIL_FROM?.trim() ?? "";
  return {
    enabled: env.OUTBOUND_ENABLED === "true",
    from,
    fromName: env.EMAIL_FROM_NAME ?? "Tom at Brévane (demo)",
    domain: (env.EMAIL_DOMAIN ?? from.split("@")[1] ?? "").toLowerCase(),
  };
}

/** Build the provider the environment names. `sdkVerifier` is the official svix SDK verifier when the route can pass it. */
export function providerFromEnv(env: Env, sdkVerifier?: (secret: string) => SvixVerifier): EmailProvider | null {
  const kind = env.EMAIL_PROVIDER ?? "mock";
  if (kind === "resend") {
    if (!env.RESEND_API_KEY || !env.RESEND_WEBHOOK_SECRET) return null;
    const verifier = sdkVerifier ? sdkVerifier(env.RESEND_WEBHOOK_SECRET) : webCryptoSvixVerifier(env.RESEND_WEBHOOK_SECRET);
    return resendProvider({ apiKey: env.RESEND_API_KEY, verifier });
  }
  if (kind === "mock") return env.EMAIL_MOCK_SECRET ? mockProvider(env.EMAIL_MOCK_SECRET) : null;
  return null;
}

export function emailStatus(env: Env) {
  const out = outboundConfig(env);
  const provider = env.EMAIL_PROVIDER ?? "mock";
  const inboundReady = provider === "resend" ? !!(env.RESEND_API_KEY && env.RESEND_WEBHOOK_SECRET) : !!env.EMAIL_MOCK_SECRET;
  return {
    provider,
    inbound_ready: inboundReady,
    outbound_enabled: out.enabled && provider === "resend" && inboundReady && !!out.from,
    kill_switch: !out.enabled,
    domain_configured: !!out.domain,
    /** Live email is real only when a real provider, domain and switch are all set. */
    mode: provider === "resend" && inboundReady && out.domain ? "live_email" : "sandbox",
  } as const;
}

let current: Store | null = null;
/** Store used by the email routes. The integrator calls setEmailStore(foundationStore) at startup. */
export function emailStore(): Store {
  current ??= memoryStore();
  return current;
}
export function setEmailStore(store: Store): void {
  current = store;
}

/** Constant-time bearer token check for operator routes. */
export function operatorAuthorized(header: string | null, env: Env): boolean {
  const token = env.EMAIL_OPERATOR_TOKEN;
  if (!token || !header?.startsWith("Bearer ")) return false;
  const given = header.slice(7);
  if (given.length !== token.length) return false;
  let diff = 0;
  for (let i = 0; i < token.length; i++) diff |= given.charCodeAt(i) ^ token.charCodeAt(i);
  return diff === 0;
}
