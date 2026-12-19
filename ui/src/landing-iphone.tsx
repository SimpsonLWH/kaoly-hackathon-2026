// The parts that make a phone demo read as an iPhone: the status bar (9:41, signal, Wi-Fi, battery), the Dynamic Island and
// the home indicator. Only a phone draws them (desktop shows the demos as they are); the frame itself is landing-phone.css.
// Decorative: hidden from assistive tech, and no part of the page's text.

import { usePhone } from "./landing-sequence";

export function IPhoneChrome() {
  const phone = usePhone();
  if (!phone) return null;
  return (
    <>
      <span className="lp-iphone-status" aria-hidden="true">
        <span className="lp-iphone-time">9:41</span>
        <span className="lp-iphone-island" />
        <span className="lp-iphone-icons">
          <svg viewBox="0 0 18 12" width="18" height="12" aria-hidden="true">
            <rect x="0" y="8" width="3" height="4" rx="1" />
            <rect x="5" y="5.5" width="3" height="6.5" rx="1" />
            <rect x="10" y="3" width="3" height="9" rx="1" />
            <rect x="15" y="0" width="3" height="12" rx="1" />
          </svg>
          <svg viewBox="0 0 16 12" width="16" height="12" aria-hidden="true">
            <path d="M8 2.2c2.3 0 4.4.9 6 2.4l1.3-1.4A10.5 10.5 0 0 0 8 .3 10.5 10.5 0 0 0 .7 3.2L2 4.6a8.6 8.6 0 0 1 6-2.4Z" />
            <path d="M8 5.9c1.3 0 2.5.5 3.4 1.3l1.3-1.4A6.8 6.8 0 0 0 8 4a6.8 6.8 0 0 0-4.7 1.8l1.3 1.4C5.5 6.4 6.7 5.9 8 5.9Z" />
            <path d="M8 9.4c-.6 0-1.1.2-1.5.6L8 11.7l1.5-1.7c-.4-.4-.9-.6-1.5-.6Z" />
          </svg>
          <svg viewBox="0 0 27 12" width="25" height="12" aria-hidden="true">
            <rect x="0.5" y="0.5" width="22" height="11" rx="3.4" fill="none" stroke="currentColor" opacity="0.4" />
            <rect x="2" y="2" width="19" height="8" rx="2" />
            <path d="M24.2 4v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2Z" opacity="0.4" />
          </svg>
        </span>
      </span>
      <span className="lp-iphone-home" aria-hidden="true" />
    </>
  );
}

/** On a phone, the window bar of a Mac app (traffic lights and the app's name), so a chat that happens on a Mac reads as a
 *  Mac screen rather than a phone. Desktop draws nothing. */
export function MacWindowBar({ title }: { title: string }) {
  const phone = usePhone();
  if (!phone) return null;
  return (
    <span className="lp-macbar" aria-hidden="true">
      <span className="lp-macbar-lights">
        <i />
        <i />
        <i />
      </span>
      <span className="lp-macbar-title">{title}</span>
    </span>
  );
}
