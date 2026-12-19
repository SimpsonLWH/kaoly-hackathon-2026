import "./not-found.css";
import { go } from "./router";

/** An address that is not one of the app's pages: a plain sentence and a way back. */
export function NotFound() {
  return (
    <main className="not-found">
      <p className="t-empty">There is no such page.</p>
      <button type="button" className="text-action" onClick={() => go({ name: "home" })}>
        Back to your threads
      </button>
    </main>
  );
}
