import { useState } from "react";
import type { Id } from "./backend/data-model";
import { useGoogleAccounts } from "./data/connections";
import {
  type DocSharedWithMe,
  type Grant,
  type GuestLink,
  type SharedDoc,
  useDocActions,
  useGuestLinkActions,
  useGuestLinks,
  useMyDocs,
  useOpenLink,
  useSharedWithMe,
} from "./data/doc-sharing";
import { type MyTeam, useMyTeams } from "./data/teams";
import { askConfirm } from "./dialogs";
import { docIdFrom, guestLink } from "./guest-doc-model";
import { errorText, Group, RemoveButton } from "./settings-parts";
import { Button, Segmented } from "./ui";

// Settings → Shared documents (convex/docSharing.ts): share one Google Doc with people or by a secret link, and ask your AI employee
// about a document someone shared with you. Shared documents are read live, so removing someone stops them at once.

type Actions = ReturnType<typeof useDocActions>;

function useRun() {
  const [problem, setProblem] = useState<string | null>(null);
  async function run<T>(go: () => Promise<T>): Promise<T | null> {
    setProblem(null);
    try {
      return await go();
    } catch (err) {
      setProblem(errorText(err));
      return null;
    }
  }
  return { problem, run };
}

const grantLabel = (g: Grant, teams: MyTeam[]) =>
  g.kind === "email" ? (g.email ?? "") : (teams.find((t) => t.teamId === g.teamId)?.name ?? "A team");

// One question and its answer. Nothing is kept: the answer comes from that one document and nothing else.
function AskBox({
  ask,
}: {
  ask: (question: string) => Promise<{ ok: true; text: string } | { ok: false; message: string }>;
}) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const q = question.trim();
    if (!q || busy) return;
    setBusy(true);
    setAnswer(null);
    try {
      const r = await ask(q);
      setAnswer(r.ok ? r.text : r.message);
    } catch (err) {
      setAnswer(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <form className="email-form team-invite" onSubmit={submit} aria-label="Ask about this document">
        <input
          aria-label="Your question"
          placeholder="Ask about this document"
          maxLength={500}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
        <Button kind="glass" type="submit" disabled={busy || !question.trim()}>
          {busy ? "Asking…" : "Ask"}
        </Button>
      </form>
      {answer && (
        <span className="share-answer" role="status">
          {answer}
        </span>
      )}
    </>
  );
}

function DocBlock({
  doc,
  actions,
  onProblem,
}: {
  doc: SharedDoc;
  actions: Actions;
  onProblem: (p: string | null) => void;
}) {
  const teams = useMyTeams() ?? [];
  const [email, setEmail] = useState("");
  const [secret, setSecret] = useState<string | null>(null);
  async function call<T>(go: () => Promise<T>): Promise<T | null> {
    onProblem(null);
    try {
      return await go();
    } catch (err) {
      onProblem(errorText(err));
      return null;
    }
  }
  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    const added = await call(async () => {
      await actions.addPerson(doc.id, email.trim());
      return true;
    });
    if (added) setEmail("");
  }

  const free = teams.filter((t) => !doc.grants.some((g) => g.kind === "team" && g.teamId === t.teamId));

  async function addTeam(id: Id<"teams">) {
    await call(() => actions.addTeam(doc.id, id));
  }

  async function newLink() {
    if (doc.linkOn) {
      const ok = await askConfirm({
        title: "Make a new link?",
        body: "The old link stops working at once. Anyone you gave it to will need the new one.",
        confirmLabel: "Make new link",
      });
      if (!ok) return;
    }
    const made = await call(() => actions.makeLink(doc.id));
    if (made) setSecret(made.secret);
  }

  async function turnOffLink() {
    const ok = await askConfirm({
      title: "Turn off the link?",
      body: "It stops working at once.",
      confirmLabel: "Turn off link",
      danger: true,
    });
    if (!ok) return;
    setSecret(null);
    await call(() => actions.revokeLink(doc.id));
  }

  async function stop() {
    const ok = await askConfirm({
      title: `Stop sharing ${doc.fileName}?`,
      body: "Everyone you shared it with, and the link, lose it at once.",
      confirmLabel: "Stop sharing",
      danger: true,
    });
    if (ok) await call(() => actions.unshare(doc.id));
  }

  return (
    <div className="team-member">
      <div className="team-member-head">
        <div className="settings-row-text">
          <span className="settings-label">{doc.fileName}</span>
          <span className="row-detail">
            {doc.grants.length === 0 && !doc.linkOn
              ? "Only you can open it."
              : `Shared with ${doc.grants.length} ${doc.grants.length === 1 ? "person or team" : "people or teams"}${doc.linkOn ? " and by link" : ""}.`}
          </span>
        </div>
        <RemoveButton label={`Stop sharing ${doc.fileName}`} onClick={() => void stop()} />
      </div>
      {doc.grants.map((g) => (
        <div className="team-member-head" key={g.id}>
          <div className="settings-row-text">
            <span className="row-detail">{grantLabel(g, teams)}</span>
          </div>
          <RemoveButton
            label={`Remove ${grantLabel(g, teams)}`}
            onClick={() => void call(() => actions.removeGrant(g.id))}
          />
        </div>
      ))}
      <form className="email-form team-invite" onSubmit={add} aria-label={`Share ${doc.fileName} with someone`}>
        <input
          aria-label="Their email address"
          placeholder="Their email address"
          type="email"
          maxLength={254}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Button kind="glass" type="submit" disabled={!email.trim()}>
          Share
        </Button>
      </form>
      {free.length > 0 && (
        <div className="team-member-head" role="group" aria-label={`Share ${doc.fileName} with a team`}>
          {free.map((t) => (
            <Button key={t.teamId} kind="text" onClick={() => void addTeam(t.teamId)}>
              {`Share with ${t.name}`}
            </Button>
          ))}
        </div>
      )}
      <div className="team-member-head">
        <div className="settings-row-text">
          <span className="row-detail">
            {doc.linkOn
              ? "A secret link is on. It can't be shown again."
              : "No link. Anyone signed in with the link can ask about it."}
          </span>
        </div>
        <Button kind="text" onClick={() => void newLink()}>
          {doc.linkOn ? "New link" : "Make a link"}
        </Button>
        {doc.linkOn && (
          <Button kind="text" onClick={() => void turnOffLink()}>
            Turn off
          </Button>
        )}
      </div>
      {secret && (
        <span className="share-answer" role="status">
          {`Your link: ${secret}\nCopy it now. It isn't shown again.`}
        </span>
      )}
    </div>
  );
}

function YourDocs({ actions }: { actions: Actions }) {
  const docs = useMyDocs();
  const accounts = useGoogleAccounts();
  const [link, setLink] = useState("");
  const [account, setAccount] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const usable = (accounts ?? []).filter((a) => a.status === "active");
  const chosen = account || usable[0]?._id || "";

  async function share(e: React.FormEvent) {
    e.preventDefault();
    if (!link.trim() || !chosen || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      await actions.share(chosen, link.trim());
      setLink("");
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  if (docs === undefined) return null;
  return (
    <Group
      title="Your shared documents"
      foot="Paste the link to a Google Doc. People you share it with can ask their AI employee about it. It's read from Google each time, so changes you make show up and removing someone stops them at once."
    >
      {docs.length === 0 && <p className="empty">You haven't shared a document yet.</p>}
      {docs.map((d) => (
        <DocBlock key={d.id} doc={d} actions={actions} onProblem={setProblem} />
      ))}
      <form className="email-form team-invite" onSubmit={share} aria-label="Share a document">
        <input
          aria-label="Link to a Google Doc"
          placeholder="Link to a Google Doc"
          maxLength={500}
          value={link}
          onChange={(e) => setLink(e.target.value)}
        />
        <Button kind="glass" type="submit" disabled={busy || !link.trim() || !chosen}>
          {busy ? "Sharing…" : "Share"}
        </Button>
      </form>
      {usable.length > 1 && (
        <Segmented
          id="doc-account"
          label="Google account"
          value={chosen}
          options={usable.map((a) => ({ value: a._id, label: a.accountEmail }))}
          onChange={setAccount}
        />
      )}
      {accounts !== undefined && usable.length === 0 && (
        <p className="empty">Connect a Google account first, in Connected accounts.</p>
      )}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </Group>
  );
}

function SharedWithYou({ actions }: { actions: Actions }) {
  const docs = useSharedWithMe();
  const [open, setOpen] = useState<DocSharedWithMe["id"] | null>(null);
  if (docs === undefined) return null;
  return (
    <Group title="Shared with you">
      {docs.length === 0 && <p className="empty">Nothing has been shared with you.</p>}
      {docs.map((d) => (
        <div className="team-member" key={d.id}>
          <div className="team-member-head">
            <div className="settings-row-text">
              <span className="settings-label">{d.fileName}</span>
              <span className="row-detail">{d.viaTeam ? `${d.sharedBy}, with your team` : d.sharedBy}</span>
            </div>
            <Button kind="text" onClick={() => setOpen(open === d.id ? null : d.id)}>
              {open === d.id ? "Close" : "Ask about it"}
            </Button>
          </div>
          {open === d.id && <AskBox ask={(q) => actions.askDoc(d.id, q)} />}
        </div>
      ))}
    </Group>
  );
}

function HaveALink({ actions }: { actions: Actions }) {
  const [code, setCode] = useState("");
  const [opened, setOpened] = useState<{ secret: string; fileName: string } | null>(null);
  const openLink = useOpenLink();
  const { problem, run } = useRun();

  async function open(e: React.FormEvent) {
    e.preventDefault();
    const secret = code.trim();
    if (!secret) return;
    setOpened(null);
    const r = await run(() => openLink(secret));
    if (r) setOpened({ secret, fileName: r.fileName });
  }

  return (
    <Group title="Have a link?" foot="Paste the link someone gave you to ask about their document.">
      <form className="email-form team-invite" onSubmit={open} aria-label="Open a link">
        <input
          aria-label="The link"
          placeholder="Paste the link"
          maxLength={120}
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
        <Button kind="glass" type="submit" disabled={!code.trim()}>
          Open
        </Button>
      </form>
      {opened && (
        <div className="team-member">
          <div className="team-member-head">
            <div className="settings-row-text">
              <span className="settings-label">{opened.fileName}</span>
            </div>
          </div>
          <AskBox ask={(q) => actions.askLink(opened.secret, q)} />
        </div>
      )}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </Group>
  );
}

const day = (ms: number) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(new Date(ms));

// Links for anyone: a Google Doc anyone holding the link can ask questions about, with no sign-in. Read-only, answered from that document only,
// and it ends on its own after 30 days or when you turn it off. The link is shown once, when it is made.
function PublicLinks() {
  const links = useGuestLinks();
  const actions = useGuestLinkActions();
  const accounts = useGoogleAccounts();
  const [doc, setDoc] = useState("");
  const [made, setMade] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const usable = (accounts ?? []).filter((a) => a.status === "active");
  const account = usable[0]?._id;
  const fileId = docIdFrom(doc);

  async function make(e: React.FormEvent) {
    e.preventDefault();
    if (!fileId || !account || busy) return;
    setBusy(true);
    setProblem(null);
    setMade(null);
    try {
      const r = await actions.create(account, fileId);
      setMade(guestLink(location.origin, r.secret));
      setDoc("");
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!made) return;
    try {
      await navigator.clipboard.writeText(made);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  async function turnOff(id: GuestLink["id"], name: string) {
    const ok = await askConfirm({
      title: `Turn off the link to ${name}?`,
      body: "It stops working at once.",
      confirmLabel: "Turn off link",
      danger: true,
    });
    if (!ok) return;
    setProblem(null);
    try {
      await actions.revoke(id);
    } catch (err) {
      setProblem(errorText(err));
    }
  }

  if (links === undefined) return null;
  const live = links.filter((l) => !l.revoked && l.expiresAt > Date.now());
  return (
    <Group
      title="Links for anyone"
      foot="Paste the link to a Google Doc. Anyone with the link can ask questions about that document, without signing in. They can't see anything else, and a link ends after 30 days."
    >
      {live.length === 0 && <p className="empty">You have no open links.</p>}
      {live.map((l) => (
        <div className="team-member-head" key={l.id}>
          <div className="settings-row-text">
            <span className="settings-label">{l.fileName}</span>
            <span className="row-detail">{`Open until ${day(l.expiresAt)}. Asked ${l.asked} ${l.asked === 1 ? "time" : "times"}.`}</span>
          </div>
          <RemoveButton label={`Turn off the link to ${l.fileName}`} onClick={() => void turnOff(l.id, l.fileName)} />
        </div>
      ))}
      <form className="email-form team-invite" onSubmit={make} aria-label="Make a link for anyone">
        <input
          aria-label="Link to a Google Doc for anyone"
          placeholder="Link to a Google Doc"
          maxLength={500}
          value={doc}
          onChange={(e) => setDoc(e.target.value)}
        />
        <Button kind="glass" type="submit" disabled={busy || !fileId || !account}>
          {busy ? "Making…" : "Make a link"}
        </Button>
      </form>
      {made && (
        <div className="team-member-head" role="status">
          <div className="settings-row-text">
            <span className="share-answer">{`Your link: ${made}\nCopy it now. It isn't shown again.`}</span>
          </div>
          <Button kind="text" onClick={() => void copy()}>
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>
      )}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </Group>
  );
}

export function TeamFiles() {
  const actions = useDocActions();
  return (
    <>
      <YourDocs actions={actions} />
      <SharedWithYou actions={actions} />
      <HaveALink actions={actions} />
      <PublicLinks />
    </>
  );
}
