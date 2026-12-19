import { loadDraft, NEW_THREAD_DRAFT, saveDraft } from "./drafts";
import { go } from "./router";

/** Opens the chat with a sentence ready to send ("Tell your AI employee ..."). It never overwrites something already typed there. */
export function tellPemble(starter: string): void {
  if (loadDraft(NEW_THREAD_DRAFT) === "") saveDraft(NEW_THREAD_DRAFT, starter);
  go({ name: "home" });
}
