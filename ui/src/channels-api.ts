import { call } from "./api";
import { api as convexApi, convexClient } from "./data/backend";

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

export const channelsApi = {
  reach: (): Promise<ReachStatus> => convexClient().query(convexApi.reach.get, {}),
  status: () => call<ChannelStatus>("GET", "/v1/assistant/channels"),
  code: (kind: ChannelKind) => call<ChannelCode>("POST", `/v1/assistant/channels/${kind}/code`),
  unlink: (kind: ChannelKind) => call<{ ok: true }>("DELETE", `/v1/assistant/channels/${kind}`),
};
