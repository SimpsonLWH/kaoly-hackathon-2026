// Speaking into the composer through our hosted speech to text (convex/dictation.ts, backend flag dictation.transcribe). On in the app;
// the backend flag decides who gets words back, and the hosted provider must be listed in the privacy text before it is switched on for
// anyone but the owner (docs/product/DECISIONS.md, owner, 29 Oct).
export const on = true;
