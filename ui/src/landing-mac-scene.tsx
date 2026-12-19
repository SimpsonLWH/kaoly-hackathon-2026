// The Mac scene, by width: the sticky three-act scene on desktop, and the vertical three-card story on a phone (under 600px).

import { useEffect, useState } from "react";
import { DesktopMacScene } from "./landing-scene-mac";
import { PhoneMacStory } from "./landing-scene-mac-phone";

const PHONE = "(max-width: 599px)";

export function MacScene({ reduce }: { reduce: boolean }) {
  const [phone, setPhone] = useState(() => window.matchMedia(PHONE).matches);
  useEffect(() => {
    const mq = window.matchMedia(PHONE);
    const onChange = () => setPhone(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return phone ? <PhoneMacStory reduce={reduce} /> : <DesktopMacScene reduce={reduce} />;
}
