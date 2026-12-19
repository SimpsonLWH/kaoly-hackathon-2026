import { useAction } from "./backend/react";
import { useEffect, useState } from "react";
import { call } from "./api";
import { api } from "./data/backend";
import { plainError } from "./request";
import { errorText, Group, Switch } from "./settings-parts";
import { Button } from "./ui";
import "./foryou.css";

// The daily rhythm (RHYTHM-CONTRACT.md): For you, a briefing to read or listen to, and
// Settings → Briefings.

type Topic = "schedule" | "flags" | "help" | "team" | "jobs";
type Weekday = "sun" | "mon" | "tue" | "wed" | "thu" | "fri" | "sat";
export interface Prefs {
  daily: { on: boolean; time: string; topics: Topic[] };
  weekly: { on: boolean; day: Weekday; time: string };
  roles: string[];
}

export const rhythmApi = {
  prefs: () => call<{ prefs: Prefs; roles: { id: string; label: string }[] }>("GET", "/v1/assistant/rhythm/prefs"),
  savePrefs: (p: Partial<Prefs>) => call<{ prefs: Prefs }>("PUT", "/v1/assistant/rhythm/prefs", p),
};

const TOPICS: { id: Topic; label: string }[] = [
  { id: "schedule", label: "Your schedule" },
  { id: "flags", label: "Flags: deadlines and things to watch" },
  { id: "team", label: "What your AI employee shared, and requests" },
  { id: "jobs", label: "Jobs that finished" },
  { id: "help", label: "Ways I can help" },
];
const DAYS: { id: Weekday; label: string }[] = [
  { id: "mon", label: "Monday" },
  { id: "tue", label: "Tuesday" },
  { id: "wed", label: "Wednesday" },
  { id: "thu", label: "Thursday" },
  { id: "fri", label: "Friday" },
  { id: "sat", label: "Saturday" },
  { id: "sun", label: "Sunday" },
];

/** Settings → Briefings. */
export function BriefingSettings() {
  const briefNow = useAction(api.briefPage.now);
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [roles, setRoles] = useState<{ id: string; label: string }[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  useEffect(() => {
    rhythmApi
      .prefs()
      .then((r) => {
        setPrefs(r.prefs);
        setRoles(r.roles);
      })
      .catch((e: unknown) => setProblem(errorText(e)));
  }, []);

  const save = async (patch: Partial<Prefs>) => {
    setProblem(null);
    try {
      setPrefs((await rhythmApi.savePrefs(patch)).prefs);
    } catch (e) {
      setProblem(errorText(e));
    }
  };

  if (!prefs) return problem ? <p className="problem">{problem}</p> : <p className="empty">Loading…</p>;
  return (
    <>
      <p className="lead settings-lead">
        Your AI employee posts a briefing to your main thread each morning, and a longer one once a week.
      </p>
      <Group title="Morning briefing">
        <Switch
          label="Send me a morning briefing"
          on={prefs.daily.on}
          onChange={(on) => void save({ daily: { ...prefs.daily, on } })}
        />
        <label className="settings-row">
          <span className="settings-label">Time</span>
          <input
            type="time"
            value={prefs.daily.time}
            onChange={(e) => e.target.value && void save({ daily: { ...prefs.daily, time: e.target.value } })}
          />
        </label>
        {TOPICS.map((t) => (
          <Switch
            key={t.id}
            label={t.label}
            on={prefs.daily.topics.includes(t.id)}
            onChange={(on) =>
              void save({
                daily: {
                  ...prefs.daily,
                  topics: on ? [...prefs.daily.topics, t.id] : prefs.daily.topics.filter((x) => x !== t.id),
                },
              })
            }
          />
        ))}
      </Group>
      <Group title="Weekly briefing">
        <Switch
          label="Send me a weekly briefing"
          on={prefs.weekly.on}
          onChange={(on) => void save({ weekly: { ...prefs.weekly, on } })}
        />
        <label className="settings-row">
          <span className="settings-label">Day</span>
          <select
            value={prefs.weekly.day}
            onChange={(e) => void save({ weekly: { ...prefs.weekly, day: e.target.value as Weekday } })}
          >
            {DAYS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
        <label className="settings-row">
          <span className="settings-label">Time</span>
          <input
            type="time"
            value={prefs.weekly.time}
            onChange={(e) => e.target.value && void save({ weekly: { ...prefs.weekly, time: e.target.value } })}
          />
        </label>
      </Group>
      <Group title="Role packs" foot="Starter ideas in For you for the work you do.">
        {roles.map((r) => (
          <Switch
            key={r.id}
            label={r.label}
            on={prefs.roles.includes(r.id)}
            onChange={(on) => void save({ roles: on ? [...prefs.roles, r.id] : prefs.roles.filter((x) => x !== r.id) })}
          />
        ))}
      </Group>
      <div className="card-actions">
        <Button
          kind="glass"
          onClick={async () => {
            setProblem(null);
            try {
              await briefNow({ kind: "daily" });
              setSent("Posted to your main thread.");
            } catch (e) {
              setProblem(plainError(e));
            }
          }}
        >
          Brief me now
        </Button>
      </div>
      {sent && <p className="lead">{sent}</p>}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </>
  );
}
