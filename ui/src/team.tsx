import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { call } from "./api";
import { askConfirm } from "./dialogs";
import { errorText, Group, RemoveButton } from "./settings-parts";
import { Button, SPRING } from "./ui";
import "./team.css";
import { friendlyDate } from "./content-helpers";

// Agents working together (TEAM-CONTRACT.md): "Can I share this with Ash?" and questions your
// agent couldn't answer, plus Settings → Sharing: what the team sees about you, your sharing
// rules, and what your agent told whom (with Retract).

interface Waiting {
  id: string;
  askerName: string;
  question: string;
  answer: string;
  status: "pending" | "question";
  categoryLabel: string | null;
  at: number;
}

interface Topic {
  key: string;
  kind: "project" | "client" | "person" | "topic";
  label: string;
  weight: number;
  explicit: boolean;
  hidden: boolean;
}

interface Shared {
  id: string;
  askerName: string;
  question: string;
  answer: string;
  status: "shared" | "pending" | "question" | "declined" | "retracted";
  categoryLabel: string | null;
  at: number;
}

interface Rules {
  extra: { name: string; words: string[] }[];
  askMeAbout: string[];
  allowed: { askerId: string; category: string; askerName: string; categoryLabel: string }[];
}

const teamApi = {
  waiting: () => call<{ waiting: Waiting[] }>("GET", "/v1/assistant/team/waiting"),
  decide: (id: string, d: { allow: boolean; text?: string; always?: boolean }) =>
    call<unknown>("POST", `/v1/assistant/team/waiting/${encodeURIComponent(id)}`, d),
  topics: () => call<{ topics: Topic[] }>("GET", "/v1/assistant/team/topics"),
  refresh: () => call<{ published: number }>("POST", "/v1/assistant/team/topics/refresh"),
  hide: (key: string, hidden: boolean) => call<unknown>("PATCH", "/v1/assistant/team/topics", { key, hidden }),
  remove: (key: string) => call<unknown>("POST", "/v1/assistant/team/topics/remove", { key }),
  rules: () => call<{ rules: Rules; builtIn: { id: string; label: string }[] }>("GET", "/v1/assistant/team/rules"),
  saveRules: (
    r: Partial<Pick<Rules, "extra" | "askMeAbout">> & { allowed?: { askerId: string; category: string }[] },
  ) => call<{ rules: Rules }>("PUT", "/v1/assistant/team/rules", r),
  shares: () => call<{ shares: Shared[] }>("GET", "/v1/assistant/team/shares"),
  retract: (id: string) => call<unknown>("POST", `/v1/assistant/team/shares/${encodeURIComponent(id)}/retract`),
};

const KIND: Record<Topic["kind"], string> = { project: "Project", client: "Company", person: "Person", topic: "Topic" };

/** "Can I share this with Ash?" cards, and questions your agent couldn't answer. Hidden when there are none. */
export function TeamRequests() {
  const [items, setItems] = useState<Waiting[]>([]);
  useEffect(() => {
    let live = true;
    const load = () =>
      teamApi
        .waiting()
        .then((r) => live && setItems(r.waiting))
        .catch(() => undefined);
    // Hidden tabs don't poll; coming back to one reads it at once.
    const tick = () => {
      if (document.visibilityState === "visible") void load();
    };
    void load();
    const t = setInterval(tick, 20_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      live = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  if (!items.length) return null;
  return (
    <section className="team-requests" aria-label="Your AI employee is asking">
      <AnimatePresence initial={false}>
        {items.map((w) => (
          <RequestCard key={w.id} item={w} onDone={() => setItems((list) => list.filter((x) => x.id !== w.id))} />
        ))}
      </AnimatePresence>
    </section>
  );
}

function RequestCard({ item, onDone }: { item: Waiting; onDone: () => void }) {
  const [text, setText] = useState(item.answer);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const question = item.status === "question";
  const act = async (d: { allow: boolean; text?: string; always?: boolean }) => {
    setBusy(true);
    setProblem(null);
    try {
      await teamApi.decide(item.id, d);
      onDone();
    } catch (err) {
      setProblem(errorText(err));
      setBusy(false);
    }
  };
  return (
    <motion.div
      className="card needs-you team-card"
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0 }}
      transition={SPRING}
    >
      <h3>
        {question
          ? `${item.askerName} asked your AI employee something it doesn't know`
          : `Can I share this with ${item.askerName}?`}
      </h3>
      <p className="card-detail">“{item.question}”</p>
      {item.categoryLabel && (
        <p className="card-note">It touches {item.categoryLabel.toLowerCase()}, so your AI employee asked first.</p>
      )}
      <textarea
        className="team-answer"
        aria-label={question ? "Your answer" : "What your AI employee would say"}
        placeholder={question ? "Your answer" : ""}
        maxLength={8000}
        rows={3}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="card-actions">
        <Button kind="primary" disabled={busy || !text.trim()} onClick={() => void act({ allow: true, text })}>
          {question ? "Answer" : "Share"}
        </Button>
        {!question && item.categoryLabel && (
          <Button
            kind="secondary"
            disabled={busy || !text.trim()}
            onClick={() => void act({ allow: true, text, always: true })}
          >
            Always share with {item.askerName}
          </Button>
        )}
        <Button kind="secondary" disabled={busy} onClick={() => void act({ allow: false })}>
          {question ? "Skip" : "Don't share"}
        </Button>
      </div>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </motion.div>
  );
}

/** Settings → Sharing. */
export function SharingSettings() {
  const [topics, setTopics] = useState<Topic[] | null>(null);
  const [rules, setRules] = useState<Rules | null>(null);
  const [builtIn, setBuiltIn] = useState<{ id: string; label: string }[]>([]);
  const [shares, setShares] = useState<Shared[] | null>(null);
  const [askAbout, setAskAbout] = useState("");
  const [catName, setCatName] = useState("");
  const [catWords, setCatWords] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    teamApi
      .topics()
      .then((r) => setTopics(r.topics))
      .catch((e: unknown) => setProblem(errorText(e)));
    teamApi
      .rules()
      .then((r) => {
        setRules(r.rules);
        setBuiltIn(r.builtIn);
      })
      .catch((e: unknown) => setProblem(errorText(e)));
    teamApi
      .shares()
      .then((r) => setShares(r.shares))
      .catch((e: unknown) => setProblem(errorText(e)));
  }, []);

  const guard = async (f: () => Promise<void>) => {
    setProblem(null);
    try {
      await f();
    } catch (e) {
      setProblem(errorText(e));
    }
  };

  const saveRules = (patch: Parameters<typeof teamApi.saveRules>[0]) =>
    guard(async () => {
      const r = await teamApi.saveRules(patch);
      setRules((old) =>
        old
          ? {
              ...old,
              ...r.rules,
              allowed: old.allowed.filter((a) =>
                r.rules.allowed.some((b) => b.askerId === a.askerId && b.category === a.category),
              ),
            }
          : old,
      );
    });

  const visible = topics?.filter((t) => !t.hidden) ?? [];
  const hidden = topics?.filter((t) => t.hidden) ?? [];

  return (
    <>
      <p className="lead settings-lead">
        When a teammate asks something nobody was named in, Kaoly asks the people whose AI employees know the topic. Your
        AI employee shares work answers on its own, asks you first about sensitive things, and only ever publishes topic
        names about you, never what your notes say.
      </p>

      <Group
        title="What the team sees about you"
        foot="Topics your AI employee publishes from your story and your work, with how strongly. Hide one and it's never used to route questions to you."
      >
        {topics === null && !problem && <p className="empty">Loading…</p>}
        {topics?.length === 0 && (
          <p className="empty">Nothing yet. Your AI employee publishes topics after it learns about your work.</p>
        )}
        {visible.map((t) => (
          <div className="topic-row" key={t.key}>
            <div className="settings-row-text">
              <span className="settings-label">{t.label}</span>
              <span className="row-detail">
                {KIND[t.kind]}
                {t.explicit ? " · you said to ask you" : ""}
              </span>
            </div>
            <span className="topic-weight" role="img" aria-label={`Strength ${Math.round(t.weight * 100)} percent`}>
              <span style={{ width: `${Math.round(t.weight * 100)}%` }} />
            </span>
            <button
              type="button"
              className="text-button"
              onClick={() =>
                void guard(async () => {
                  await teamApi.hide(t.key, true);
                  setTopics((l) => l?.map((x) => (x.key === t.key ? { ...x, hidden: true } : x)) ?? l);
                })
              }
            >
              Hide
            </button>
          </div>
        ))}
        {hidden.length > 0 && (
          <details className="topic-hidden">
            <summary>Hidden ({hidden.length})</summary>
            {hidden.map((t) => (
              <div className="topic-row" key={t.key}>
                <span className="settings-label">{t.label}</span>
                <button
                  type="button"
                  className="text-button"
                  onClick={() =>
                    void guard(async () => {
                      await teamApi.hide(t.key, false);
                      setTopics((l) => l?.map((x) => (x.key === t.key ? { ...x, hidden: false } : x)) ?? l);
                    })
                  }
                >
                  Show
                </button>
                <RemoveButton
                  label={`Remove ${t.label}`}
                  onClick={() =>
                    void guard(async () => {
                      await teamApi.remove(t.key);
                      setTopics((l) => l?.filter((x) => x.key !== t.key) ?? l);
                    })
                  }
                />
              </div>
            ))}
          </details>
        )}
        <Button
          kind="glass"
          disabled={refreshing}
          onClick={() =>
            void guard(async () => {
              setRefreshing(true);
              try {
                await teamApi.refresh();
                setTopics((await teamApi.topics()).topics);
              } finally {
                setRefreshing(false);
              }
            })
          }
        >
          {refreshing ? "Updating…" : "Update now"}
        </Button>
      </Group>

      {rules && (
        <>
          <Group title="Ask me about" foot="Topics you own. Questions about them come to your AI employee first.">
            <div className="chip-list">
              {rules.askMeAbout.map((t) => (
                <span className="chip" key={t}>
                  {t}
                  <button
                    type="button"
                    aria-label={`Remove ${t}`}
                    onClick={() => void saveRules({ askMeAbout: rules.askMeAbout.filter((x) => x !== t) })}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <form
              className="inline-add"
              onSubmit={(e) => {
                e.preventDefault();
                const t = askAbout.trim();
                if (!t) return;
                void saveRules({ askMeAbout: [...rules.askMeAbout, t] });
                setAskAbout("");
              }}
            >
              <input
                aria-label="A topic you own"
                placeholder="For example Pricing, SOC 2, the Acme account"
                maxLength={60}
                value={askAbout}
                onChange={(e) => setAskAbout(e.target.value)}
              />
              <Button kind="glass" type="submit">
                Add
              </Button>
            </form>
          </Group>

          <Group title="Ask me first" foot="Your AI employee always checks with you before sharing anything on these.">
            <p className="row-detail">{builtIn.map((b) => b.label).join(", ")}, and:</p>
            {rules.extra.map((c) => (
              <div className="topic-row" key={c.name}>
                <div className="settings-row-text">
                  <span className="settings-label">{c.name}</span>
                  <span className="row-detail">{c.words.join(", ")}</span>
                </div>
                <RemoveButton
                  label={`Remove ${c.name}`}
                  onClick={() => void saveRules({ extra: rules.extra.filter((x) => x.name !== c.name) })}
                />
              </div>
            ))}
            <form
              className="inline-add"
              onSubmit={(e) => {
                e.preventDefault();
                const name = catName.trim();
                const words = catWords
                  .split(",")
                  .map((w) => w.trim())
                  .filter(Boolean);
                if (!name || !words.length) return;
                void saveRules({ extra: [...rules.extra.filter((x) => x.name !== name), { name, words }] });
                setCatName("");
                setCatWords("");
              }}
            >
              <input
                aria-label="Name"
                placeholder="Name, for example Fundraising"
                maxLength={40}
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
              />
              <input
                aria-label="Words"
                placeholder="Words, comma separated"
                maxLength={400}
                value={catWords}
                onChange={(e) => setCatWords(e.target.value)}
              />
              <Button kind="glass" type="submit">
                Add
              </Button>
            </form>
          </Group>

          {rules.allowed.length > 0 && (
            <Group title="Always shared" foot="People you let your AI employee tell about a sensitive topic without asking.">
              {rules.allowed.map((a) => (
                <div className="topic-row" key={`${a.askerId}|${a.category}`}>
                  <span className="settings-label">
                    {a.categoryLabel} with {a.askerName}
                  </span>
                  <RemoveButton
                    label={`Stop always sharing ${a.categoryLabel} with ${a.askerName}`}
                    onClick={() =>
                      void saveRules({
                        allowed: rules.allowed
                          .filter((x) => x !== a)
                          .map(({ askerId, category }) => ({ askerId, category })),
                      })
                    }
                  />
                </div>
              ))}
            </Group>
          )}
        </>
      )}

      <Group title="What your AI employee told people" foot="Take any answer back and the job it was posted in says so.">
        {shares === null && !problem && <p className="empty">Loading…</p>}
        {shares?.length === 0 && <p className="empty">Nothing shared yet.</p>}
        {shares?.slice(0, 100).map((s) => (
          <div className="share-row" key={s.id}>
            <div className="settings-row-text">
              <span className="settings-label">
                {s.askerName}: “{s.question}”
              </span>
              <span className="row-detail">
                {STATUS[s.status]}
                {s.categoryLabel ? ` · ${s.categoryLabel}` : ""} · {friendlyDate(s.at)}
              </span>
              {s.status === "shared" && <span className="share-answer">{s.answer}</span>}
            </div>
            {s.status === "shared" && (
              <button
                type="button"
                className="text-button"
                onClick={() =>
                  void guard(async () => {
                    if (
                      !(await askConfirm({
                        title: "Retract this answer?",
                        body: "Your team won't see it any more.",
                        confirmLabel: "Retract",
                        danger: true,
                      }))
                    )
                      return;
                    await teamApi.retract(s.id);
                    setShares((l) => l?.map((x) => (x.id === s.id ? { ...x, status: "retracted" } : x)) ?? l);
                  })
                }
              >
                Retract
              </button>
            )}
          </div>
        ))}
      </Group>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </>
  );
}

const STATUS: Record<Shared["status"], string> = {
  shared: "Shared",
  pending: "Waiting for you",
  question: "Asked you",
  declined: "Not shared",
  retracted: "Taken back",
};
