import { useQuery } from "../backend/react";
import { useMemo } from "react";
import { type QuestionCardData, questionCard } from "../questions-model";
import { api } from "./backend";

/** The questions Split is waiting on in this thread, oldest first (convex/userInputs.ts `pending`), live. `unreadable` counts
 * any this page can't draw, so they are said out loud instead of leaving Split waiting with nothing on screen. */
export function useThreadQuestions(threadId: string): { cards: QuestionCardData[]; unreadable: number } {
  const rows = useQuery(api.userInputs.pending, {});
  return useMemo(() => {
    const mine = (rows ?? []).filter((r: any) => r.threadId === threadId);
    const cards = mine
      .map((r: any) => questionCard({ _id: r._id, threadId: r.threadId, tool: r.tool, input: r.input }))
      .filter((c: any): c is QuestionCardData => c !== null);
    return { cards, unreadable: mine.length - cards.length };
  }, [rows, threadId]);
}
