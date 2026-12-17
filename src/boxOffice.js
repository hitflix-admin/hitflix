// Status colors are the main site's palette (src/theme.js COLORS).
// The breakeven model behind the /box-office tracker, shared by the page
// (BoxOfficeTracker.jsx), the nightly data build (scripts/build-box-office.mjs)
// and the build-time report and SEO text (src/boxOfficeSeo.js). Import-free so
// Node can load it.
//
// The estimate is the industry rule of thumb: a film has to gross about 2.5×
// its production budget worldwide to break even in theaters. Theaters keep
// roughly half of ticket sales (more abroad, especially in China), and
// worldwide marketing usually costs somewhere between half and all of the
// production budget — so the studio's share has to cover both. It's an
// estimate: studios don't publish their real costs, and home video,
// streaming and TV money come later and aren't counted.

export const BREAKEVEN_MULTIPLIER = 2.5;
// How long a film counts as "still in theaters" when Wikipedia doesn't say.
export const THEATRICAL_RUN_DAYS = 70;

// "$150–200 million" → { low: 150e6, high: 200e6 }; "$250 million" → both
// 250e6. Ignores non-dollar figures (a budget given only in yuan or rupees
// can't be compared with a dollar gross).
export function parseBudgetUSD(cleaned) {
  if (!cleaned) return null;
  const m = cleaned.match(
    /(?:US)?\$\s*([\d,]+(?:\.\d+)?)(?:\s*(million|billion))?(?:\s*(?:[-–—]|to)\s*\$?\s*([\d,]+(?:\.\d+)?))?\s*(million|billion)?/i,
  );
  if (!m) return null;
  const unit = (m[2] || m[4] || "").toLowerCase();
  const scale = unit === "billion" ? 1e9 : unit === "million" ? 1e6 : 1;
  const low = parseFloat(m[1].replace(/,/g, "")) * scale;
  const high = m[3] ? parseFloat(m[3].replace(/,/g, "")) * scale : low;
  if (!(low >= 1e6)) return null; // "$95" means the parse went wrong
  return { low: Math.min(low, high), high: Math.max(low, high) };
}

export const budgetMid = (f) => (f.budgetLow && f.budgetHigh ? (f.budgetLow + f.budgetHigh) / 2 : null);
export const breakevenOf = (f) => (budgetMid(f) ? budgetMid(f) * BREAKEVEN_MULTIPLIER : null);

// Calendar-day math in UTC so DST never shifts a day.
const toUTC = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};
export const daysBetween = (a, b) => Math.round((toUTC(b) - toUTC(a)) / 864e5);

// Where a film stands on `today` (YYYY-MM-DD):
//   upcoming  — not out yet
//   unknown   — no budget reported, so no breakeven estimate
//   hit       — past 1.5× its breakeven
//   profit    — past its breakeven
//   climbing  — short of it but still in theaters
//   close     — run over, within 15% of breakeven
//   loss      — run over, well short
export function statusOf(film, today) {
  const breakeven = breakevenOf(film);
  const gross = film.worldwideGross || 0;
  const released = film.releaseDate ? film.releaseDate <= today : gross > 0;
  const days = film.releaseDate && released ? daysBetween(film.releaseDate, today) : null;
  const inTheaters = released && (film.playing || (days != null && days <= THEATRICAL_RUN_DAYS));
  const progress = breakeven ? gross / breakeven : null;
  let key;
  if (!released) key = "upcoming";
  else if (!breakeven) key = "unknown";
  else if (progress >= 1.5) key = "hit";
  else if (progress >= 1) key = "profit";
  else if (inTheaters) key = "climbing";
  else if (progress >= 0.85) key = "close";
  else key = "loss";
  return { key, breakeven, progress, inTheaters, released, days, ...STATUS[key] };
}

export const STATUS = {
  hit: { label: "Big hit", short: "Profitable", color: "#5CBF63" },
  profit: { label: "Broke even", short: "Profitable", color: "#5CBF63" },
  climbing: { label: "Still climbing", short: "In theaters", color: "#6E99D4" },
  close: { label: "Just short", short: "Near breakeven", color: "#BF945C" },
  loss: { label: "Likely lost money", short: "Short", color: "#BF5A62" },
  upcoming: { label: "Not out yet", short: "Upcoming", color: "#8D96A3" },
  unknown: { label: "Budget not reported", short: "No budget", color: "#8D96A3" },
};

// $1,234,567,890 → "$1.23B"; $86,400,000 → "$86.4M"
export function usd(n, digits) {
  if (n == null) return "—";
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(digits ?? (n >= 1e8 ? 0 : 1))}M`;
  return `$${Math.round(n).toLocaleString("en-US")}`;
}

// "$1.23 billion" — for sentences
export function usdWords(n) {
  if (n == null) return "an unknown amount";
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2).replace(/\.?0+$/, "")} billion`;
  return `$${(n / 1e6).toFixed(n >= 1e8 ? 0 : 1).replace(/\.0$/, "")} million`;
}

export function budgetLabel(f) {
  if (!f.budgetLow) return "Not reported";
  if (f.budgetLow === f.budgetHigh) return usd(f.budgetLow);
  return `${usd(f.budgetLow)}–${usd(f.budgetHigh).replace("$", "")}`;
}

// A timestamp's calendar day in US Eastern time, the site's "today"
export const easternDay = (iso) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(iso),
  );

export const pct = (p) => `${Math.round(p * 100)}%`;
