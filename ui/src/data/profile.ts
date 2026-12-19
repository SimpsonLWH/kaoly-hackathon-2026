import { useConvex, useMutation, useQuery } from "../backend/react";
import { useCallback, useMemo, useState } from "react";
import type { ProfileSection, Revealed } from "../profile-model";
import { plainError } from "../request";
import { settingChanged } from "./analytics";
import { api } from "./backend";

// The "You" page's data (convex/memoryProfile.ts), live. Each answer is bound to the field version that was on screen; one that
// changed since is refused in plain words, and the live page shows the new value.

type Section = "basics" | "contact" | "places" | "work" | "booking" | "activities" | "style" | "preferences";

export function useProfile() {
  const sections = useQuery(api.memoryProfile.page, {}) as ProfileSection[] | undefined;
  const client = useConvex();
  const lookRight = useMutation(api.memoryProfile.lookRight);
  const lookRightSection = useMutation(api.memoryProfile.lookRightSection);
  const ignore = useMutation(api.memoryProfile.ignoreSuggestion);
  const renew = useMutation(api.memoryProfile.stillRight);
  const correct = useMutation(api.memoryProfile.correctField);
  const remove = useMutation(api.memoryProfile.removeField);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const [revealed, setRevealed] = useState<Record<string, Revealed>>({});

  /** Runs one answer; false when it did not go through (the reason is in `problem`). */
  const run = useCallback(async (id: string, go: () => Promise<unknown>, forget = false): Promise<boolean> => {
    setProblem(null);
    setBusy((b) => new Set(b).add(id));
    try {
      await go();
      settingChanged("profile");
      return true;
    } catch (err) {
      setProblem(plainError(err));
      return false;
    } finally {
      // A value that was asked for is not kept once the field has been answered; it is asked for again if wanted.
      if (forget) setRevealed(({ [id]: _gone, ...rest }) => rest);
      setBusy((b) => {
        const next = new Set(b);
        next.delete(id);
        return next;
      });
    }
  }, []);

  // Only reveals that still match the page's field version are kept (a changed field drops its old text).
  const current = useMemo(() => {
    const live: Record<string, Revealed> = {};
    for (const s of sections ?? [])
      for (const f of s.fields) {
        const r = revealed[`${s.section}/${f.key}`];
        if (r && r.version === f.fieldVersion) live[`${s.section}/${f.key}`] = r;
      }
    return live;
  }, [sections, revealed]);

  return {
    sections,
    problem,
    busy,
    revealed: current,
    confirm: (section: string, key: string, fieldVersion: number, seen = false) =>
      run(
        `${section}/${key}`,
        () => lookRight({ section: section as Section, key, fieldVersion, ...(seen ? { revealed: true } : {}) }),
        true,
      ),
    confirmSection: (section: string, fields: { key: string; fieldVersion: number }[]) =>
      run(section, () => lookRightSection({ section: section as Section, fields })),
    ignore: (section: string, key: string, fieldVersion: number) =>
      run(`${section}/${key}`, () => ignore({ section: section as Section, key, fieldVersion }), true),
    stillRight: (section: string, key: string, fieldVersion: number) =>
      run(`${section}/${key}`, () => renew({ section: section as Section, key, fieldVersion })),
    // Correcting or removing works on a private value without showing it; either way the old text is forgotten here too.
    correct: (section: string, key: string, fieldVersion: number, text: string) =>
      run(`${section}/${key}`, () => correct({ section: section as Section, key, fieldVersion, text }), true),
    remove: (section: string, key: string, fieldVersion: number) =>
      run(`${section}/${key}`, () => remove({ section: section as Section, key, fieldVersion }), true),
    reveal: (section: string, key: string, fieldVersion: number) =>
      run(`${section}/${key}`, async () => {
        const got = await client.query(api.memoryProfile.reveal, { section: section as Section, key });
        setRevealed((r) => ({ ...r, [`${section}/${key}`]: { version: fieldVersion, ...got } }));
      }),
  };
}
