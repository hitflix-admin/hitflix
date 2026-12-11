import { CURRENT_YEAR, getOscarYear, oscarsPath } from "./oscarsConfig.js";

const CEREMONY = getOscarYear(CURRENT_YEAR);

// The homepage's way into the current /oscars/<year> page: an ivory-and-gold card in the hub's own
// look, with a countdown to whichever comes next (nominations, then the
// ceremony). Hidden once the ceremony is over.
export default function OscarsBanner() {
  const now = Date.now();
  const noms = new Date(CEREMONY.nominationsAt).getTime();
  const show = new Date(CEREMONY.startsAt).getTime();
  if (now > show + 864e5) return null;
  const target = now < noms ? noms : show;
  // whole days left, counted the same way as the hub's countdown
  const days = Math.max(0, Math.floor((target - now) / 864e5));
  const what = now < noms ? "nominations" : "the ceremony";
  const countdown =
    now > show
      ? "See tonight's winners"
      : days === 0
        ? `Less than a day to ${what}`
        : `${days} ${days === 1 ? "day" : "days"} to ${what}`;
  return (
    <a href={oscarsPath(CURRENT_YEAR)} className="oscars-banner">
      <svg className="oscars-banner-art" viewBox="0 0 400 160" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
        <circle cx="330" cy="190" r="260" fill="none" stroke="#E2CC92" strokeWidth="520" strokeDasharray="4 30" />
        <rect width="400" height="160" fill="url(#oscars-banner-fade)" />
        <defs>
          <linearGradient id="oscars-banner-fade" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0.25" stopColor="#FBF8F1" stopOpacity="1" />
            <stop offset="0.85" stopColor="#FBF8F1" stopOpacity="0.2" />
          </linearGradient>
        </defs>
        <g fill="none" stroke="#C9A24D">
          <path d="M250 160 V 90 A 80 66 0 0 1 410 90 V 160" strokeWidth="1" />
          <path d="M262 160 V 94 A 68 56 0 0 1 398 94 V 160" strokeWidth="0.6" />
        </g>
      </svg>
      <span className="oscars-banner-text">
        <span className="oscars-banner-eyebrow">New · {CEREMONY.number}th Academy Awards</span>
        <span className="oscars-banner-title">
          The {CEREMONY.year} Academy Awards <em>Central</em>
        </span>
        <span className="oscars-banner-sub">Frontrunners, odds, news and a Pick 'Em to play with friends</span>
        <span className="oscars-banner-cta">
          {countdown} <span aria-hidden="true">→</span>
        </span>
      </span>
    </a>
  );
}
