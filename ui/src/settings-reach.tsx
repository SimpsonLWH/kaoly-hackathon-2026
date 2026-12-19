import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { type ChannelStatus, channelsApi } from "./channels-api";
import { emailDetail } from "./channels-model";
import { errorText, Group, Row } from "./settings-parts";

// Settings → Reach your agent: the agent's email address, and texting. Slack, an iPhone app and a Mac app
// are left out for now (owner, 3 Nov).

export function ReachSection() {
  const [status, setStatus] = useState<ChannelStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    channelsApi
      .status()
      .then((s) => {
        setStatus(s);
        setError(null);
      })
      .catch((err) => setError(errorText(err)));
  }, []);

  if (!status) return <p className="row-detail">{error ?? "Loading…"}</p>;

  return (
    <>
      <Group
        title="Email"
        foot="Your AI employee has its own address. Mail you send to it starts work. Mail from others that copies it becomes a draft for you to send."
      >
        <Info label={status.email.address ?? "Not set up yet"} detail={emailDetail(status.email.enabled)} />
      </Group>

      <Group title="Text Messaging" foot="Text your AI employee from your phone and get the same answers as here.">
        <Info label="Not set up yet" detail="Texting isn't available yet." />
      </Group>
    </>
  );
}

// A line with no control of its own. Row wants children, so this passes none.
function Info(props: { label: string; detail?: string }) {
  return (
    <Row label={props.label} detail={props.detail}>
      {null as ReactNode}
    </Row>
  );
}
