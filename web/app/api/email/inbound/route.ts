// POST /api/email/inbound: provider webhook for inbound mail. See web/lib/email/inbound.ts for the fixed check order.
import { NextResponse } from "next/server";
import { Webhook } from "svix";
import { emailStore, outboundConfig, outboundProviderFromEnv, providerFromEnv } from "@/lib/email/config";
import { MAX_WEBHOOK_BYTES } from "@/lib/email/guards";
import { handleInbound } from "@/lib/email/inbound";
import { defaultCreateCase } from "@/lib/email/binding";
import { bridgeRailEmail } from "@/lib/tom/emailBridge";
import { getTomDeps } from "@/lib/tom/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Official svix SDK verifier (Resend signs webhooks with Svix). It throws on a bad signature or stale timestamp.
// This svix version returns undefined from verify(), so the body is parsed here after the check passes.
const sdkVerifier = (secret: string) => async (body: string, headers: Record<string, string>) => {
  new Webhook(secret).verify(body, {
    "svix-id": headers["svix-id"] ?? "",
    "svix-timestamp": headers["svix-timestamp"] ?? "",
    "svix-signature": headers["svix-signature"] ?? "",
  });
  return JSON.parse(body) as unknown;
};

export async function POST(request: Request) {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_WEBHOOK_BYTES) return NextResponse.json({ ok: false }, { status: 413 });
  const body = await request.text();
  const headers: Record<string, string> = {};
  request.headers.forEach((v, k) => {
    headers[k.toLowerCase()] = v;
  });
  const env = process.env;
  const store = emailStore();
  const result = await handleInbound(
    { body, headers, ip: headers["x-forwarded-for"]?.split(",")[0]?.trim() },
    {
      store,
      provider: providerFromEnv(env, env.EMAIL_PROVIDER === "resend" || env.EMAIL_PROVIDER === "cloudflare" ? sdkVerifier : undefined),
      ownDomain: (env.EMAIL_DOMAIN ?? env.EMAIL_FROM?.split("@")[1])?.toLowerCase(),
      ownAddress: env.EMAIL_FROM?.trim().toLowerCase(),
      requireAuth: env.EMAIL_REQUIRE_AUTH !== "false",
      createCase: env.EMAIL_ALLOW_NEW_CASES === "true" ? defaultCreateCase(store) : undefined,
      // Accepted mail goes on the queue and straight into Tom's pipeline (text is data only).
      // The rail thread maps to one Tom case; Tom replies on the thread to participants only.
      enqueue: async (job) => {
        await store.push("email:queue", job);
        try {
          const r = await bridgeRailEmail(job, { tom: getTomDeps(), rail: { store, provider: outboundProviderFromEnv(env), config: outboundConfig(env) } });
          console.info(JSON.stringify({ event: "tom_bridge", case_id: job.case_id, tom_case_id: r.tom_case_id, reply: r.reply, send: r.send, pickup: job.pickup }));
        } catch (e) {
          console.error(JSON.stringify({ event: "tom_intake_failed", case_id: job.case_id, error: String(e).slice(0, 200) }));
        }
      },
      log: (event, detail) => console.info(JSON.stringify({ event, ...detail })),
    },
  );
  return NextResponse.json(result.body, { status: result.status });
}
