// Tom's writing style, live from the Brévane API (web/app/api/voice). The choice is kept per visitor session
// (kaoly_sid cookie) on the server, and Tom's quote cover notes and chases use it.
//
// GET  /api/voice/presets        the three sources (custom, samples, staff) and the staff members with enough messages
// GET  /api/voice/<employeeId>   the current profile
// POST /api/voice/<employeeId>   { source: "custom", description } | { source: "staff", staff_id } | { source: "samples", samples }
// POST /api/voice/preview        { employeeId, text_kind } -> one sample text in the current style

import { useCallback, useEffect, useState } from "react";

export type VoiceSource = "custom" | "samples" | "staff";

export interface VoiceStaff {
  id: string;
  label: string;
  role: string;
  branch: string;
  message_count: number;
}

export interface VoicePresets {
  min_messages: number;
  sources: { source: VoiceSource; label: string; input: string }[];
  staff: VoiceStaff[];
}

export interface VoiceProfile {
  id: string;
  label: string;
  source: VoiceSource;
  style_notes: string;
  sample_count: number;
  greeting: string | null;
  signoff: string | null;
  via: "default" | "rules" | "model";
  updated_at: string | null;
}

export type VoiceInput =
  | { source: "custom"; description: string }
  | { source: "staff"; staff_id: string }
  | { source: "samples"; samples: string[] };

export interface VoicePreview {
  text: string;
  voice: { label: string; via: string };
  facts: { machine_type: string; total_excl_vat: string | null; from: string };
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method: body === undefined ? "GET" : "POST",
    credentials: "include",
    headers: { accept: "application/json", ...(body === undefined ? {} : { "content-type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof json?.error === "string" ? json.error : `${path}: ${res.status}`);
  return json as T;
}

/** The presets, the current profile, and the calls that change and preview it. */
export function useVoice(employeeId: string) {
  const [presets, setPresets] = useState<VoicePresets | null>(null);
  const [profile, setProfile] = useState<VoiceProfile | null>(null);
  const [preview, setPreview] = useState<VoicePreview | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const path = `/api/voice/${encodeURIComponent(employeeId)}`;

  const runPreview = useCallback(async () => {
    setPreviewing(true);
    try {
      setPreview(await call<VoicePreview>("/api/voice/preview", { employeeId, text_kind: "cover_note" }));
    } catch (err) {
      setProblem(`Preview failed: ${(err as Error).message}`);
    } finally {
      setPreviewing(false);
    }
  }, [employeeId]);

  useEffect(() => {
    let live = true;
    Promise.all([call<VoicePresets>("/api/voice/presets"), call<{ profile: VoiceProfile }>(path)])
      .then(([p, v]) => {
        if (!live) return;
        setPresets(p);
        setProfile(v.profile);
      })
      .catch((err) => live && setProblem(`Could not load the writing style: ${(err as Error).message}`));
    return () => {
      live = false;
    };
  }, [path]);

  /** True when the server saved it. */
  const save = useCallback(
    async (input: VoiceInput): Promise<boolean> => {
      setProblem(null);
      try {
        const r = await call<{ profile: VoiceProfile }>(path, input);
        setProfile(r.profile);
        void runPreview();
        return true;
      } catch (err) {
        setProblem((err as Error).message);
        return false;
      }
    },
    [path, runPreview],
  );

  return { presets, profile, preview, previewing, problem, save, runPreview };
}

// ---- What the AI employees did on their own (Settings > Your AI employee) ----

const AI_NAME: Record<string, string> = {
  emp_tom_01: "Tom",
  emp_billing_01: "Billing chaser",
  emp_dispatch_01: "Dispatch",
  emp_parts_01: "Parts coordinator",
};

/** This session's AI actions from /api/feed, newest first, as the "What I did on my own this week" rows. */
export async function onItsOwn(): Promise<unknown[]> {
  const res = await fetch("/api/feed?limit=50", { credentials: "include", headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`/api/feed: ${res.status}`);
  const events: { ts: string; actor: string; kind: string; label: string; simulated: boolean }[] =
    (await res.json()).events ?? [];
  return events
    .filter((e) => e.actor in AI_NAME)
    .map((e) => ({
      at: Date.parse(e.ts) || Date.now(),
      tool: e.kind,
      title: e.label,
      authorisedBy: "",
      lists: [],
      touched: [AI_NAME[e.actor]],
      about: e.simulated ? "Simulated, nothing left the system" : "",
      status: "done",
      undoable: false,
    }))
    .sort((a, b) => b.at - a.at);
}
