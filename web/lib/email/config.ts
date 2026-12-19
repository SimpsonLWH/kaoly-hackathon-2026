// Email rail configuration from environment variables. No secret value is ever returned by `emailStatus`.
//   EMAIL_PROVIDER          "resend" | "cloudflare" | "mock" (default "mock")
//   CF_EMAIL_WEBHOOK_SECRET "whsec_..." secret the Cloudflare Email Worker signs inbound events with (cloudflare mode)
//   CF_EMAIL_SEND_URL       Worker send endpoint, e.g. "https://brevane-email.<sub>.workers.dev/send" (cloudflare mode)
//   CF_EMAIL_SEND_TOKEN     Bearer token for the Worker send endpoint (cloudflare mode)
//   EMAIL_OPERATOR_CC       Fixed operator address copied on every thread reply (e.g. the owner). Optional
//   EMAIL_OUTBOUND_ALLOWLIST Comma-separated recipients that outbound may reach. Unset or "*" = thread participants only
//   RESEND_API_KEY          Resend API key (resend mode, or outbound when EMAIL_PROVIDER_OUTBOUND=resend)
//   EMAIL_PROVIDER_OUTBOUND "resend" to send through Resend while inbound stays on EMAIL_PROVIDER. Unset = EMAIL_PROVIDER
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
import { getStore } from "../store";
import type { OutboundConfig } from "./outbound";
import { mockProvider } from "./providers/mock";
import { resendProvider } from "./providers/resend";
import { cloudflareProvider } from "./providers/cloudflare";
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
    operatorCc: env.EMAIL_OPERATOR_CC?.trim().toLowerCase() || undefined,
    // "*" = no global fence: the per-thread participant list is the only recipient control.
    allowlist: env.EMAIL_OUTBOUND_ALLOWLIST?.split(",").map((s) => s.trim().toLowerCase()).filter((s) => s && s !== "*"),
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
  if (kind === "cloudflare") {
    if (!env.CF_EMAIL_WEBHOOK_SECRET || !env.CF_EMAIL_SEND_URL || !env.CF_EMAIL_SEND_TOKEN) return null;
    const verifier = sdkVerifier ? sdkVerifier(env.CF_EMAIL_WEBHOOK_SECRET) : webCryptoSvixVerifier(env.CF_EMAIL_WEBHOOK_SECRET);
    return cloudflareProvider({ verifier, sendUrl: env.CF_EMAIL_SEND_URL, sendToken: env.CF_EMAIL_SEND_TOKEN });
  }
  if (kind === "mock") return env.EMAIL_MOCK_SECRET ? mockProvider(env.EMAIL_MOCK_SECRET) : null;
  return null;
}

/** Provider used for outbound sends. EMAIL_PROVIDER_OUTBOUND=resend sends through Resend; inbound is unchanged. */
export function outboundProviderFromEnv(env: Env): EmailProvider | null {
  if (env.EMAIL_PROVIDER_OUTBOUND === "resend") {
    if (!env.RESEND_API_KEY) return null;
    // Outbound only: verify/toInbound are never called on this instance.
    return resendProvider({ apiKey: env.RESEND_API_KEY, verifier: async () => { throw new Error("outbound only"); } });
  }
  return providerFromEnv(env);
}

export function emailStatus(env: Env) {
  const out = outboundConfig(env);
  const provider = env.EMAIL_PROVIDER ?? "mock";
  const real = provider === "resend" || provider === "cloudflare";
  const inboundReady =
    provider === "resend" ? !!(env.RESEND_API_KEY && env.RESEND_WEBHOOK_SECRET)
    : provider === "cloudflare" ? !!(env.CF_EMAIL_WEBHOOK_SECRET && env.CF_EMAIL_SEND_URL && env.CF_EMAIL_SEND_TOKEN)
    : !!env.EMAIL_MOCK_SECRET;
  return {
    provider,
    outbound_provider: env.EMAIL_PROVIDER_OUTBOUND === "resend" ? "resend" : provider,
    inbound_ready: inboundReady,
    outbound_enabled: out.enabled && real && inboundReady && !!out.from && !!outboundProviderFromEnv(env),
    kill_switch: !out.enabled,
    domain_configured: !!out.domain,
    /** Live email is real only when a real provider, domain and switch are all set. */
    mode: real && inboundReady && out.domain ? "live_email" : "sandbox",
  } as const;
}

let current: Store | null = null;
/** Store used by the email routes: the shared foundation store unless a test injects one. */
export function emailStore(): Store {
  return current ?? getStore();
}
export function setEmailStore(store: Store | null): void {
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
