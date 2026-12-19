import { useState } from "react";
import { useAuthActions } from "./auth-actions";

// The test code field on the sign-in screen (ADR 0010): a one-time code, typed in. Loaded only in the local dev server
// the end-to-end harness starts (pages.tsx, vite.config.ts), so no other build holds this module. The backend refuses
// every code it isn't meant to take, with one fixed answer, and that answer is all this says.

type Props = {
  busy: string | null;
  run: (key: string, fn: () => Promise<void>) => Promise<void>;
  setProblem: (problem: string | null) => void;
};

export default function TestSignInField({ busy, run, setProblem }: Props) {
  const { signIn } = useAuthActions();
  const [code, setCode] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const typed = code.trim();
    if (!typed) return;
    void run("test", async () => {
      setProblem(null);
      try {
        await signIn("testSignIn", { code: typed });
      } catch {
        setProblem("That sign-in didn't work. Try again.");
      }
    });
  }

  return (
    <form onSubmit={submit} className="si-form">
      <input
        className="si-input"
        type="text"
        required
        autoComplete="off"
        placeholder="Test code"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        aria-label="Test code"
      />
      <button type="submit" className="si-button" disabled={busy !== null}>
        <span>{busy === "test" ? "Signing in…" : "Continue with test code"}</span>
      </button>
    </form>
  );
}
