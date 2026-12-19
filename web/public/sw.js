// Keeps Pemblo's own pictures, fonts and page frame for when the connection drops. It handles only the app's own
// public files, so no mail, file, message or account data is ever stored here: anything from another address
// (the data service, sign-in, error reports, Google pictures), any request that is not a plain GET, and any path
// outside the short list below goes straight to the network, untouched.
const VERSION = "v1";
const PREVIOUS = "v0";
const SHELL = `pemblo-shell-${VERSION}`;
const FILES = `pemblo-files-${VERSION}`;

const PEMBLES = ["bean", "bear", "bird", "fox", "otter", "owl", "robot", "seal"];

// Public, fixed files: the hashed build output, fonts, the Pemble pictures and app logos, and the icons.
const FILE_PATHS = [/^\/assets\//, /^\/fonts\//, /^\/mascots\//, /^\/apps\//, /^\/favicon/, /^\/apple-touch-icon/];

/** What this worker may store: a same-address GET for one of the public files. Nothing else. */
function storable(url, method, origin) {
  const u = new URL(url, origin);
  return method === "GET" && u.origin === origin && FILE_PATHS.some((p) => p.test(u.pathname));
}

/** A page visit (not a file, not a data call) from this address. */
function isPage(url, method, mode, origin) {
  const u = new URL(url, origin);
  return method === "GET" && mode === "navigate" && u.origin === origin && !FILE_PATHS.some((p) => p.test(u.pathname));
}

/** A plain answer from this address: not redirected, not an error, not a partial range. */
function plain(res) {
  return !!res && res.type === "basic" && res.status === 200 && !res.redirected;
}

/** A file answer worth keeping. The site answers a missing file with the page (status 200), so a page under a file address is refused. */
function keepFile(res) {
  return plain(res) && !/text\/html/i.test(res.headers.get("content-type") || "");
}

/** A page answer worth keeping: a plain HTML page that is not marked private and sets no cookie. */
function keepPage(res) {
  if (!plain(res) || !/text\/html/i.test(res.headers.get("content-type") || "")) return false;
  return !/no-store|private/i.test(res.headers.get("cache-control") || "") && !res.headers.has("set-cookie");
}

/** Files are kept by path only, so a query string never makes a second copy. */
function fileKey(url, origin) {
  return new URL(new URL(url, origin).pathname, origin).href;
}

if (typeof self !== "undefined") self.swRules = { storable, isPage, keepFile, keepPage, fileKey };

if (typeof self !== "undefined" && typeof self.addEventListener === "function") {
  // On install, keep the page frame and the files it names so the next visit works offline.
  self.addEventListener("install", (event) => {
    event.waitUntil(
      (async () => {
        const res = await fetch("/", { cache: "reload" });
        if (!keepPage(res)) return;
        const html = await res.clone().text();
        const shell = await caches.open(SHELL);
        await shell.put("/", res);
        const files = await caches.open(FILES);
        const found = [...html.matchAll(/(?:src|href)="(\/[^"#?]+)"/g)].map((m) => m[1]);
        // The Pemble pictures too, so they show offline even if this visit never needed one.
        for (const name of PEMBLES) found.push(`/mascots/${name}.png`);
        await Promise.all(
          found
            .filter((p) => storable(p, "GET", self.location.origin))
            .map(async (p) => {
              const r = await fetch(p).catch(() => undefined);
              if (r && keepFile(r)) await files.put(fileKey(p, self.location.origin), r);
            }),
        );
        await self.skipWaiting();
      })().catch(() => undefined),
    );
  });

  self.addEventListener("activate", (event) => {
    event.waitUntil(
      (async () => {
        // Keep the one version before this, so a tab that has not reloaded can still fetch its lazy files.
        const keep = new Set([SHELL, FILES, `pemblo-shell-${PREVIOUS}`, `pemblo-files-${PREVIOUS}`]);
        for (const name of await caches.keys()) {
          if (name.startsWith("pemblo-") && !keep.has(name)) await caches.delete(name);
        }
        await self.clients.claim();
      })(),
    );
  });

  self.addEventListener("fetch", (event) => {
    const { request } = event;
    const origin = self.location.origin;
    if (isPage(request.url, request.method, request.mode, origin)) {
      // Online first, so a new version shows at once; offline, the kept page frame.
      event.respondWith(
        fetch(request)
          .then((res) => {
            if (keepPage(res)) {
              const copy = res.clone();
              void caches.open(SHELL).then((c) => c.put("/", copy));
            }
            return res;
          })
          .catch(async () => (await caches.match("/")) || Response.error()),
      );
      return;
    }
    if (storable(request.url, request.method, origin) && !request.headers.has("range")) {
      const key = fileKey(request.url, origin);
      // Kept copy first (hashed files never change); it refreshes quietly in the background.
      event.respondWith(
        caches.match(key).then((hit) => {
          const net = fetch(request)
            .then((res) => {
              if (keepFile(res)) {
                const copy = res.clone();
                void caches.open(FILES).then((c) => c.put(key, copy));
              }
              return res;
            })
            .catch(() => hit || Response.error());
          return hit || net;
        }),
      );
    }
  });
}
