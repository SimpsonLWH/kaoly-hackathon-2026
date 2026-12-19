// A deploy replaces the build's files, so a tab opened before it can ask for a chunk that no longer exists and gets
// the page frame back instead ("Failed to load module script ... text/html"). One reload fetches the new build.
// The session key stops a chunk that is really missing from reloading in a loop.
const KEY = "chunk-reload-at";
const WINDOW_MS = 30_000;

const CHUNK_ERROR =
  /Failed to fetch dynamically imported module|Importing a module script failed|Failed to load module script|error loading dynamically imported module/i;

export function isChunkError(reason: unknown): boolean {
  const text = reason instanceof Error ? `${reason.name} ${reason.message}` : typeof reason === "string" ? reason : "";
  return CHUNK_ERROR.test(text);
}

/** Reloads once for a stale chunk. Returns whether it reloaded. */
export function reloadOnce(reload: () => void = () => location.reload(), now = Date.now()): boolean {
  try {
    const last = Number(sessionStorage.getItem(KEY) ?? 0);
    if (last && now - last < WINDOW_MS) return false;
    sessionStorage.setItem(KEY, String(now));
  } catch {
    // No storage: reloading could loop, so leave the error as it is.
    return false;
  }
  reload();
  return true;
}

export function installChunkReload(target: Window = window): void {
  // Vite raises this when a preload of a dynamic import fails.
  target.addEventListener("vite:preloadError", (event) => {
    if (reloadOnce()) event.preventDefault();
  });
  target.addEventListener("unhandledrejection", (event) => {
    if (isChunkError(event.reason)) reloadOnce();
  });
}
