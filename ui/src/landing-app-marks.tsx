import { BrandIcon, type BrandName } from "./brand-icon";
import "./landing-app-marks.css";

// The app a landing row acts through: its official mark at 20px in a 32px soft tile. Pay has no app to show, so it gets a
// neutral card glyph. Used only on the landing page, through the row-mark hooks in approvals-view and tool-permissions-view.
export function LandingAppTile({ app }: { app: BrandName | "card" }) {
  return (
    <span className="lp-app-tile" aria-hidden="true">
      {app === "card" ? (
        <svg
          width={20}
          height={20}
          viewBox="0 0 24 24"
          aria-hidden="true"
          focusable="false"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinejoin="round"
        >
          <rect x={2.5} y={5} width={19} height={14} rx={2.5} />
          <path d="M2.5 10h19M6 15h4" />
        </svg>
      ) : (
        <BrandIcon name={app} size={20} />
      )}
    </span>
  );
}
