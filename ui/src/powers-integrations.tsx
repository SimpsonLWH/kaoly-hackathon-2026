import { Fragment, useEffect, useState } from "react";
import { AppMark } from "./brand-icon";
import { TIcon } from "./glyphs";
import { powers } from "./powers-api";
import {
  arrangeIntegrations,
  FILTER_LABELS,
  INTEGRATION_FILTERS,
  type IntegrationFilter,
  integrationAction,
  integrationNote,
  isHttpsUrl,
  pasteBody,
  pasteFieldsReady,
  pasteHeading,
} from "./powers-logic";
import { Empty, errorText, Problem, useLoad } from "./powers-parts";
import type { ApiKeyBlock, Integration, McpServer } from "./powers-types";
import { useSingleFlight } from "./single-flight";
import { Button } from "./ui";

// Integrations: the apps the agent can use. Most connect through their own sign-in page (the page
// opens in a new tab, so Split never sees the password). Paste-a-key apps take a key in a small
// form instead; the key is sent once and never shown again. MCP servers sit below them.

export function PowersIntegrations() {
  const list = useLoad(() => powers.integrations(), "integrations");
  const [filter, setFilter] = useState<IntegrationFilter>("all");
  const [query, setQuery] = useState("");
  // One connect, key or disconnect at a time; the pressed row shows busy, other presses do nothing.
  const { busy, run } = useSingleFlight();
  const [problem, setProblem] = useState<string | null>(null);
  // The paste-a-key form open on one row. Its secret values live in the form, so closing it drops them.
  const [pasting, setPasting] = useState<string | null>(null);
  const [pasteProblem, setPasteProblem] = useState<string | null>(null);
  const { reload } = list;

  // Back from an app's sign-in page in another tab: show what's connected now.
  useEffect(() => {
    const back = () => {
      if (document.visibilityState === "visible") reload();
    };
    document.addEventListener("visibilitychange", back);
    window.addEventListener("focus", back);
    return () => {
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("focus", back);
    };
  }, [reload]);

  function openRow(item: Integration) {
    if (item.apiKey) {
      setPasteProblem(null);
      setPasting(item.id);
      return;
    }
    void connect(item);
  }

  async function paste(item: Integration, values: Record<string, string>) {
    if (!item.apiKey) return;
    const body = pasteBody(item.app, item.apiKey.fields, values);
    return run(item.id, async () => {
      setPasteProblem(null);
      try {
        await powers.pasteKey(body.app, body.fields);
        setPasting(null);
        list.reload();
      } catch (err) {
        setPasteProblem(errorText(err));
      }
    });
  }

  function connect(item: Integration) {
    return run(item.id, async () => {
      setProblem(null);
      // A window is opened before the request, so the browser doesn't block it as a pop-up.
      const win = window.open("", "_blank");
      try {
        const { url } = await powers.connectIntegration(item.id);
        if (win) win.location.href = url;
        else location.assign(url);
      } catch (err) {
        win?.close();
        setProblem(errorText(err));
      } finally {
        list.reload();
      }
    });
  }

  function disconnect(item: Integration) {
    return run(item.id, async () => {
      setProblem(null);
      try {
        await powers.disconnectIntegration(item.id);
        list.reload();
      } catch (err) {
        setProblem(errorText(err));
      }
    });
  }

  const all = list.data?.integrations ?? [];
  const { ready, unavailable } = arrangeIntegrations(all, filter, query);
  const counts: Record<IntegrationFilter, number> = {
    all: all.length,
    popular: all.filter((i) => i.popular).length,
    connected: all.filter((i) => i.status === "connected").length,
  };

  return (
    <>
      <section className="powers-section" aria-labelledby="powers-apps-title">
        <h2 id="powers-apps-title" className="visually-hidden">
          Apps
        </h2>
        <div className="int-tools">
          <label className="int-search">
            <TIcon name="search" size={16} />
            <input
              type="search"
              aria-label="Search integrations"
              placeholder="Search integrations"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="int-add"
            onClick={() => document.getElementById("powers-mcp-title")?.scrollIntoView({ block: "center" })}
          >
            <TIcon name="plus" size={16} />
            Add integration
          </button>
        </div>
        <div className="int-chips" role="radiogroup" aria-label="Show">
          {INTEGRATION_FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              role="radio"
              aria-checked={f === filter}
              className={`int-chip${f === filter ? " on" : ""}`}
              onClick={() => setFilter(f)}
            >
              {FILTER_LABELS[f]}
              <span className="int-count">{counts[f]}</span>
            </button>
          ))}
        </div>
        <Problem text={list.error ?? problem} />
        {!list.data && !list.error && <p className="empty">Loading…</p>}
        {list.data && all.length === 0 && <Empty line="No apps are listed yet. Ask for one below." />}
        {list.data && all.length > 0 && ready.length === 0 && unavailable.length === 0 && (
          <Empty
            line="No apps match. Try another word, or show all of them."
            action="Show all"
            onAction={() => {
              setFilter("all");
              setQuery("");
            }}
          />
        )}
        {ready.length > 0 && (
          <ul className="powers-list int-grid">
            {ready.map((item) => (
              <Fragment key={item.id}>
                <IntegrationRow
                  item={item}
                  busy={busy === item.id}
                  onConnect={() => openRow(item)}
                  onDisconnect={() => void disconnect(item)}
                />
                {pasting === item.id && item.apiKey && (
                  <li>
                    <PasteKeyForm
                      item={item}
                      apiKey={item.apiKey}
                      busy={busy === item.id}
                      problem={pasteProblem}
                      onSubmit={(values) => void paste(item, values)}
                      onCancel={() => {
                        setPasting(null);
                        setPasteProblem(null);
                      }}
                    />
                  </li>
                )}
              </Fragment>
            ))}
          </ul>
        )}
        {unavailable.length > 0 && (
          <>
            <h3 className="powers-label">Not available yet</h3>
            <ul className="powers-list int-grid">
              {unavailable.map((item) => (
                <IntegrationRow key={item.id} item={item} busy={false} />
              ))}
            </ul>
          </>
        )}
      </section>

      <RequestBox />
      <McpServers />
    </>
  );
}

function IntegrationRow(props: {
  item: Integration;
  busy: boolean;
  onConnect?: () => void;
  onDisconnect?: () => void;
}) {
  const { item } = props;
  const action = integrationAction(item);
  const note = integrationNote(item);
  const face = (
    <>
      <span className="brand-tile" aria-hidden="true">
        <AppMark slug={item.app || item.id} name={item.name} size={28} />
      </span>
      <span className="powers-item-text">
        <span className="row-title">{item.name}</span>
        <span className="row-detail powers-item-line" title={item.description}>
          {action === "disconnect" ? "Connected" : (note ?? item.description)}
        </span>
      </span>
    </>
  );
  return (
    <li className="int-card">
      {action === "connect" || action === "paste" ? (
        <button
          type="button"
          className="int-main"
          disabled={props.busy}
          aria-label={`Connect ${item.name}`}
          onClick={props.onConnect}
        >
          {face}
        </button>
      ) : (
        <div className="int-main">{face}</div>
      )}
      {action === "disconnect" && (
        <button
          type="button"
          className="int-side"
          disabled={props.busy}
          aria-label={`Disconnect ${item.name}`}
          onClick={props.onDisconnect}
        >
          Disconnect
        </button>
      )}
    </li>
  );
}

/** Paste-a-key: one input per field. Secret fields are passwords and never autofilled or shown back. */
export function PasteKeyForm(props: {
  item: Integration;
  apiKey: ApiKeyBlock;
  busy: boolean;
  problem: string | null;
  onSubmit: (values: Record<string, string>) => void;
  onCancel: () => void;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const { apiKey } = props;
  const ready = pasteFieldsReady(apiKey.fields, values);
  return (
    <form
      className="powers-card powers-form"
      aria-label={pasteHeading(props.item)}
      onSubmit={(e) => {
        e.preventDefault();
        if (ready && !props.busy) props.onSubmit(values);
      }}
    >
      <h3 className="powers-label">{pasteHeading(props.item)}</h3>
      <p className="powers-help">
        <a href={apiKey.docsUrl} target="_blank" rel="noreferrer">
          Where to find it
        </a>
      </p>
      {apiKey.fields.map((field) => (
        <label key={field.name} className="powers-field">
          <span>{field.label}</span>
          <input
            type={field.secret ? "password" : "text"}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            value={values[field.name] ?? ""}
            onChange={(e) => setValues((v) => ({ ...v, [field.name]: e.target.value }))}
          />
        </label>
      ))}
      <Problem text={props.problem} />
      <div className="powers-actions">
        <Button kind="primary" type="submit" disabled={props.busy || !ready}>
          {props.busy ? "Connecting…" : "Connect"}
        </Button>
        <Button
          kind="glass"
          disabled={props.busy}
          onClick={() => {
            setValues({});
            props.onCancel();
          }}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}

function RequestBox() {
  const [text, setText] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function send() {
    const words = text.trim();
    if (!words) return;
    setBusy(true);
    setProblem(null);
    try {
      await powers.requestIntegration(words);
      setSent(true);
      setText("");
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="powers-section powers-card" aria-labelledby="powers-request-title">
      <h2 id="powers-request-title">Request an integration</h2>
      <p className="powers-help">Name the app and what you'd like it to do. The team reads every request.</p>
      <label className="powers-field">
        <span className="visually-hidden">Request</span>
        <textarea
          rows={3}
          maxLength={500}
          value={text}
          placeholder="An app for ..."
          onChange={(e) => {
            setText(e.target.value);
            setSent(false);
          }}
        />
      </label>
      <Problem text={problem} />
      {sent && (
        <p className="powers-notice" role="status">
          Thanks. The request is in.
        </p>
      )}
      <div className="powers-actions">
        <Button kind="glass" disabled={busy || !text.trim()} onClick={() => void send()}>
          {busy ? "Sending…" : "Send request"}
        </Button>
      </div>
    </section>
  );
}

function McpServers() {
  const list = useLoad(() => powers.mcpServers(), "mcp");
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function add() {
    if (!name.trim()) return setProblem("Give it a name.");
    if (!isHttpsUrl(url)) return setProblem("Use an address that starts with https://.");
    setBusy(true);
    setProblem(null);
    try {
      await powers.addMcpServer(name.trim(), url.trim());
      setName("");
      setUrl("");
      setAdding(false);
      list.reload();
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove(server: McpServer) {
    setBusy(true);
    setProblem(null);
    try {
      await powers.removeMcpServer(server.id);
      list.reload();
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const servers = list.data?.servers ?? [];
  return (
    <section className="powers-section" aria-labelledby="powers-mcp-title">
      <div className="powers-section-head">
        <h2 id="powers-mcp-title">MCP servers</h2>
        {!adding && (
          <Button kind="glass" onClick={() => setAdding(true)}>
            Add one
          </Button>
        )}
      </div>
      <p className="powers-help">Each one gives your AI employee more tools. Up to 10.</p>
      {adding && (
        <form
          className="powers-card powers-form"
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
        >
          <label className="powers-field">
            <span>Name</span>
            <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="powers-field">
            <span>Address</span>
            <input
              type="url"
              inputMode="url"
              placeholder="https://"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </label>
          <Problem text={problem} />
          <div className="powers-actions">
            <Button kind="primary" type="submit" disabled={busy}>
              {busy ? "Adding…" : "Add"}
            </Button>
            <Button kind="glass" disabled={busy} onClick={() => setAdding(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
      <Problem text={list.error ?? (adding ? null : problem)} />
      {!list.data && !list.error && <p className="empty">Loading…</p>}
      {list.data && servers.length === 0 && !adding && (
        <Empty
          line="None yet. Add one to give your AI employee more tools."
          action="Add one"
          onAction={() => setAdding(true)}
        />
      )}
      {servers.length > 0 && (
        <ul className="powers-list">
          {servers.map((s) => (
            <li key={s.id} className="powers-list-item">
              <span>
                <span className="row-title">{s.name}</span>
                <span className="row-detail powers-url">{s.url}</span>
              </span>
              <Button kind="text" disabled={busy} onClick={() => void remove(s)}>
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
