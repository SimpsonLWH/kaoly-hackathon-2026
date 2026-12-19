/**
 * The hue of each agent (OKLCH, from its mascot colour). Every tone is oklch(0.72 0.09 h): the same lightness
 * and chroma, only the hue changes, so the colours read equally bright side by side. No agent is neutral.
 */
const AGENT_HUE: Record<string, number> = {
  fox: 18,
  otter: 150,
  owl: 295,
  seal: 190,
  bean: 52,
  bird: 254,
  bear: 81,
  robot: 248,
};
export function agentTone(slug?: string): string {
  const h = slug ? AGENT_HUE[slug] : undefined;
  return h === undefined ? "oklch(0.72 0 0)" : `oklch(0.72 0.09 ${h})`;
}
