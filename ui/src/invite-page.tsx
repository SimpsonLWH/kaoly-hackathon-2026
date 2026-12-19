import { useEffect, useRef, useState } from "react";
import { friendlyDate } from "./content-helpers";
import { useReferrals } from "./data/referrals";
import { LoadBoundary } from "./load-boundary";
import { goIfNew } from "./router";
import { Group, Row } from "./settings-parts";
import { startJob } from "./store";
import { Button } from "./ui";
import "./invite-page.css";

// Invite: your link, how your invites are going, and a friend's address to invite (docs/specs/step-9/invites-referrals.md; parity rows 20.1,
// 20.2, 20.5, 20.6, 20.7). Inviting by address opens a chat where your AI employee writes the mail in your voice; nothing is sent until you say yes.

const STATE: Record<string, string> = {
  drafted: "Draft started",
  sent: "Invited",
  signedUp: "Signed up",
  active: "Using Kaoly",
};

// A refused or failed load says why in a line, with a Try again (LoadBoundary).
export function InvitePage() {
  return (
    <LoadBoundary>
      <Body />
    </LoadBoundary>
  );
}

// Which action a problem belongs to, so it shows next to that action and clears on the next success.
type Where = "link" | "invite";

function Body() {
  const { overview, suggestions, ensure, rotate, start } = useReferrals();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ where: Where; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  if (overview === undefined) return <p className="empty">Loading…</p>;
  if (!overview.enabled) return <p className="empty">Invites aren't switched on for you yet.</p>;

  async function invite(address: string) {
    if (busy || address.trim() === "") return;
    setBusy(true);
    setProblem(null);
    const result = await start(address.trim());
    if ("problem" in result) {
      setBusy(false);
      return setProblem({ where: "invite", text: result.problem });
    }
    const id = await startJob(result.prompt);
    setBusy(false);
    if (id) goIfNew({ name: "job", id });
    else setProblem({ where: "invite", text: "That didn't start. Try again." });
  }

  // Making or renewing the link: one at a time, and a new link means the old "Copied" no longer holds.
  async function change(run: () => Promise<string | null>) {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    const text = await run();
    setBusy(false);
    setCopied(false);
    if (text) setProblem({ where: "link", text });
  }

  async function copy(link: string) {
    if (busy) return;
    try {
      await navigator.clipboard.writeText(link);
      setProblem(null);
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setProblem({ where: "link", text: "Couldn't copy. Select the link and copy it." });
    }
  }

  const { link, counts, people } = overview;
  return (
    <div className="invite-page">
      <Group
        title="Your link"
        foot="People who open the link still need your OK to join. Making a new one stops the old one counting new arrivals."
      >
        {link ? (
          <Row label={link} stacked>
            <Button kind="text" className="invite-btn" disabled={busy} onClick={() => void copy(link)}>
              {copied ? "Copied" : "Copy link"}
            </Button>
            <Button kind="text" className="invite-btn" disabled={busy} onClick={() => void change(rotate)}>
              Make a new link
            </Button>
          </Row>
        ) : (
          <Row label="You don't have a link yet">
            <Button kind="text" className="invite-btn" disabled={busy} onClick={() => void change(ensure)}>
              Make my link
            </Button>
          </Row>
        )}
        <Problem at="link" problem={problem} />
      </Group>
      <Group
        title="Invite someone"
        foot="Your AI employee writes the invite in your voice and shows it to you. It goes out only when you say yes."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void invite(email);
          }}
          aria-label="Invite someone"
        >
          <Row label="Their email" stacked>
            <input
              className="settings-text invite-field"
              aria-label="Their email"
              type="email"
              autoComplete="off"
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Button kind="secondary" type="submit" className="invite-write" disabled={busy || email.trim() === ""}>
              {busy ? "Starting…" : "Write the invite"}
            </Button>
          </Row>
        </form>
        {(suggestions ?? []).map((s: any) => (
          <Row key={s.email} label={s.name ?? s.email} detail={s.name ? s.email : (s.relationship ?? undefined)}>
            <Button kind="text" className="invite-btn" disabled={busy} onClick={() => void invite(s.email)}>
              Invite
            </Button>
          </Row>
        ))}
        <Problem at="invite" problem={problem} />
      </Group>
      <Group title="How it's going">
        <Row label="Invited">{counts.invited}</Row>
        <Row label="Signed up">{counts.signedUp}</Row>
        <Row label="Using Kaoly">{counts.active}</Row>
        {people.map((p: any) => (
          <Row key={`${p.who}-${p.at}`} label={p.who} detail={STATE[p.state] ?? p.state}>
            {friendlyDate(p.at)}
          </Row>
        ))}
      </Group>
    </div>
  );
}

function Problem(props: { at: Where; problem: { where: Where; text: string } | null }) {
  if (props.problem?.where !== props.at) return null;
  return (
    <p className="problem" role="alert">
      {props.problem.text}
    </p>
  );
}
