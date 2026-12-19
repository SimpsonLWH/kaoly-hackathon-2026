import { continueRender, delayRender, staticFile } from "remotion";

// The app's typeface (ui/public/fonts), loaded before any frame renders.
const WEIGHTS = { Regular: "400", Medium: "500", Semibold: "600", Bold: "700" } as const;

const handle = delayRender("fonts");
Promise.all(
  Object.entries(WEIGHTS).map(async ([name, weight]) => {
    const f = new FontFace("Neue Regrade", `url(${staticFile(`fonts/NeueRegrade-${name}.woff2`)})`, { weight });
    (document.fonts as unknown as Set<FontFace>).add(await f.load());
  }),
).then(() => continueRender(handle));
