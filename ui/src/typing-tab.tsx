import { motion } from "motion/react";

// While the agent works on a reply: a soft tab tucked behind the composer's top edge, the agent peeking up from behind
// the box, then "<NAME> is typing..." (the reference's, measured 11 Nov from the owner's recording). The fill is the
// agent's own colour mixed into the page (threads-message.css), so it follows the colour as soon as it changes.
// It slides up from behind the box as it comes and back down as it leaves (measured frame by frame in the owner's
// recording, at the recording's full rate): in over 165ms, easing out as a quadratic; out at a steady 0.27px a millisecond,
// gone at about 90ms, before it has quite reached the box (the reference's drops out there).
const IN = { duration: 0.165, ease: [0.5, 1, 0.89, 1] } as const;
const OUT = { duration: 0.09, times: [0, 0.98, 1], ease: "linear" as const };

export function TypingTab({ agent, slug }: { agent: string; slug: string }) {
  return (
    <motion.div
      className="typing-tab"
      role="status"
      aria-label={`${agent} is typing`}
      initial={{ y: 31 }}
      animate={{ y: 0, transition: IN }}
      exit={{ y: [0, 24, 31], transition: OUT }}
    >
      <img className="typing-tab-mascot" src={`/mascots/typing/${slug}.png`} alt="" />
      <span className="typing-tab-line">
        <span className="typing-tab-who">{agent}</span> is typing
        <span aria-hidden="true">...</span>
      </span>
    </motion.div>
  );
}
