"use client";
// Plain activity feed: every event shows who acted, who it went to, and its simulated/mode label.
import { useFeed } from "@/lib/hooks/useFeed";

export default function FeedPage() {
  const events = useFeed();
  return (
    <main>
      <h1>Activity feed</h1>
      <p><a href="/">Home</a> · <a href="/approvals">Approvals</a></p>
      <ul>
        {events.map((e) => (
          <li key={e.id}>
            {e.ts.slice(0, 19).replace("T", " ")} · {e.actor}{e.to.length ? ` → ${e.to.join(", ")}` : ""} · {e.kind} · {e.label}
            {" "}[{e.simulated ? "simulated" : "real"}, {e.mode}]
          </li>
        ))}
      </ul>
    </main>
  );
}
