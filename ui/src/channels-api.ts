import { call } from "./api";

// The agent's channels (CHANNELS-CONTRACT.md): the email address, and the Slack link.

export interface ChannelCode {
  code: string;
  expiresAt: number;
}

export interface ChannelStatus {
  email: { enabled: boolean; address: string | null };
  slack: { enabled: boolean; linked: boolean; code: ChannelCode | null };
}

/** What the Reach dialog says (convex/reach.ts): a line is null where that channel is not set up on this deployment. */
export interface ReachStatus {
  email: { address: string; receives: boolean } | null;
  text: { number: string; connected: boolean; canConnect: boolean } | null;
}

export type ChannelKind = "slack";

/** Tom's real address: the Cloudflare email worker receives it and replies from the same domain. */
export const TOM_ADDRESS = "tom@brevane.pemblo.com";

export const channelsApi = {
  // Tom's mailbox (web/lib/email/worker): listed when /api/email/status says inbound mail is ready. No text-message line.
  reach: async (): Promise<ReachStatus> => {
    const res = await fetch("/api/email/status", { credentials: "include" });
    if (!res.ok) throw new Error("The email status did not load.");
    const s = (await res.json()) as { inbound_ready?: boolean };
    return { email: s.inbound_ready ? { address: TOM_ADDRESS, receives: true } : null, text: null };
  },
  status: () => call<ChannelStatus>("GET", "/v1/assistant/channels"),
  code: (kind: ChannelKind) => call<ChannelCode>("POST", `/v1/assistant/channels/${kind}/code`),
  unlink: (kind: ChannelKind) => call<{ ok: true }>("DELETE", `/v1/assistant/channels/${kind}`),
};
