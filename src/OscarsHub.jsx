import { useEffect, useMemo, useState } from "react";
import "./oscars.css";
import logo from "./assets/hitflix-logo-transparent.png";
import MovieModal from "./MovieModal.jsx";
import { useGameReviews } from "./gameReviews.js";
import { supabase } from "./supabase.js";
import {
  CURRENT_YEAR,
  OSCAR_CATEGORIES,
  YEARS,
  getOscarYear,
  oscarsPath,
  seasonKey,
  seasonResults,
} from "./oscarsConfig.js";
import { dateText, oscarsFaq, updatedLabel } from "./oscarsSeo.js";

/* ---------------------------------------------------------
   /oscars — "The 2027 Academy Awards Central by Hitflix".
   Its own look (oscars.css), separate from the rest of the
   site. One page per ceremony, /oscars/<year>; /oscars forwards to the
   current year. Data: public/oscars/<year>.json, the current year rebuilt
   with every deploy by
   scripts/build-oscars-data.mjs (Kalshi odds, Wikipedia film
   matches, trade-press headlines). Fixed facts (categories,
   dates, season results) live in oscarsConfig.js.

   Until nominations (Jan 21) the contenders are browse-only:
   the market's frontrunners, each with a "Seen it" toggle for
   the watchlist. Ballots and Pick 'Em groups come with the nominees.
--------------------------------------------------------- */

const FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,opsz,wght@0,6..96,400;0,6..96,500;1,6..96,400;1,6..96,500&family=Jost:wght@300;400;500&display=swap";
const SEEN_KEY = "oscarsSeen";
const TZ = "America/New_York";
const filmKey = (title) => (title || "").trim().toLowerCase();

const BIG = OSCAR_CATEGORIES.filter((c) => c.big);
const MORE = OSCAR_CATEGORIES.filter((c) => !c.big);

// Typographic stand-in when a film has no Wikipedia poster.
const TILES = [
  ["#1E1B16", "#E9D9A8"],
  ["#C8202F", "#FBF8F1"],
  ["#5E6366", "#F1EDE4"],
  ["#E9DFC9", "#1E1B16"],
  ["#F7F2E8", "#C8202F"],
];

function todayNY() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date()
  );
}

const shortDate = (ymd) =>
  new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" });

function dateRange(d) {
  if (!d.until) return shortDate(d.at);
  const [a, b] = [shortDate(d.at), shortDate(d.until)];
  return a.slice(0, 3) === b.slice(0, 3) ? `${a}–${b.slice(4)}` : `${a} – ${b}`;
}

function timeUntil(iso, now) {
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return null;
  const days = Math.floor(ms / 864e5);
  const hours = Math.floor((ms % 864e5) / 36e5);
  return { days, hours };
}

function ago(iso, now) {
  const mins = Math.round((now - new Date(iso).getTime()) / 6e4);
  if (mins < 60) return `${Math.max(mins, 1)}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  if (hours < 48) return "Yesterday";
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

const fmtPct = (p) => (p >= 10 || Number.isInteger(p) ? Math.round(p) : p.toFixed(1));

function loadSeen() {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) || "{}") || {};
  } catch (e) {
    return {};
  }
}

/* ---------------- Art Deco sunburst ---------------- */

// Gold rays fanning up from below the frame (one circle whose huge stroke is
// dashed into wedges), faded out toward the edges, with stepped arches.
function Sunburst({ id, dark = false, wide = true }) {
  const bg = dark ? "#1E1B16" : "#FBF8F1";
  const vw = wide ? 1440 : 800;
  const vh = wide ? 640 : 420;
  const ox = wide ? 720 : 640;
  const oy = wide ? 720 : 470;
  const r = wide ? 780 : 560;
  return (
    <svg
      className="osc-hero-art"
      viewBox={`0 0 ${vw} ${vh}`}
      preserveAspectRatio={wide ? "xMidYMax slice" : "xMaxYMax slice"}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`${id}-fade`} cx={wide ? "50%" : "80%"} cy="100%" r={wide ? "75%" : "70%"}>
          <stop offset="0" stopColor={bg} stopOpacity="0" />
          <stop offset="0.7" stopColor={bg} stopOpacity="0.25" />
          <stop offset="1" stopColor={bg} stopOpacity="1" />
        </radialGradient>
      </defs>
      <circle
        cx={ox}
        cy={oy}
        r={r}
        fill="none"
        stroke={dark ? "#C9A24D" : "#E2CC92"}
        strokeOpacity={dark ? 0.22 : 1}
        strokeWidth={r * 2}
        strokeDasharray="5 39"
      />
      <rect width={vw} height={vh} fill={`url(#${id}-fade)`} />
      {wide && <ellipse cx="720" cy="330" rx="430" ry="300" fill={bg} opacity="0.92" />}
      <g fill="none" stroke="#C9A24D" strokeOpacity={dark ? 0.6 : 1}>
        {wide ? (
          <>
            <path d="M300 640 V 340 A 420 300 0 0 1 1140 340 V 640" strokeWidth="1.25" />
            <path d="M324 640 V 346 A 396 278 0 0 1 1116 346 V 640" strokeWidth="0.75" />
            <path d="M268 640 V 400 H 284 V 330 A 436 316 0 0 1 1156 330 V 400 H 1172 V 640" strokeWidth="0.75" />
          </>
        ) : (
          <>
            <path d="M440 420 V 250 A 200 170 0 0 1 840 250 V 420" strokeWidth="1" />
            <path d="M456 420 V 256 A 184 154 0 0 1 824 256 V 420" strokeWidth="0.6" />
          </>
        )}
      </g>
    </svg>
  );
}

/* ---------------- Page ---------------- */

// The year comes from the URL. /oscars, or a year with no page, forwards to
// the current ceremony.
const YEAR_IN_PATH = Number(window.location.pathname.match(/^\/oscars\/(\d{4})\/?$/)?.[1]);
const YR = getOscarYear(YEAR_IN_PATH);
if (!YR) window.location.replace(oscarsPath(CURRENT_YEAR) + window.location.hash);
const D = YR ? dateText(YR) : null;

export default function OscarsHub() {
  return YR ? <Hub /> : null;
}

function Hub() {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [catId, setCatId] = useState("picture");
  const [seen, setSeen] = useState(loadSeen);
  const [now, setNow] = useState(() => Date.now());
  const [signedIn, setSignedIn] = useState(null);
  const [modalMovie, setModalMovie] = useState(null);
  const { reviews, saveRating, saveDetails } = useGameReviews();

  // Own look: ivory page, display fonts. Restored if the page is ever
  // unmounted (it isn't today — every route is a full page load).
  useEffect(() => {
    const prevBg = document.body.style.background;
    document.body.style.background = "#FBF8F1";
    if (!document.querySelector(`link[href="${FONTS_HREF}"]`)) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = FONTS_HREF;
      document.head.appendChild(link);
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    const prevTheme = meta?.getAttribute("content");
    meta?.setAttribute("content", "#FBF8F1");
    return () => {
      document.body.style.background = prevBg;
      if (meta && prevTheme) meta.setAttribute("content", prevTheme);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch(`/oscars/${YR.year}.json`, { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => !cancelled && setData(d))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!supabase) return setSignedIn(false);
    supabase.auth.getSession().then(({ data: s }) => setSignedIn(!!s?.session));
  }, []);

  function toggleSeen(title) {
    const key = filmKey(title);
    const next = { ...seen };
    if (next[key]) delete next[key];
    else next[key] = true;
    setSeen(next);
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify(next));
    } catch (e) {}
  }

  const films = data?.films || {};
  const filmFor = (title) => films[filmKey(title)] || null;
  const cat = OSCAR_CATEGORIES.find((c) => c.id === catId) || OSCAR_CATEGORIES[0];
  const contenders = data?.markets?.[cat.id]?.contenders || [];
  const topPct = contenders.length ? contenders[0].pct : 0;

  // Watchlist: the Best Picture frontrunners.
  const watchFilms = useMemo(() => {
    const list = data?.markets?.picture?.contenders || [];
    return list.slice(0, 6).map((c) => c.film || c.name);
  }, [data]);
  const seenCount = watchFilms.filter((t) => seen[filmKey(t)]).length;

  const today = todayNY();
  const nextIdx = YR.keyDates.findIndex((d) => (d.until || d.at) >= today);
  const toNoms = timeUntil(YR.nominationsAt, now);
  const toShow = timeUntil(YR.startsAt, now);

  function openFilm(title) {
    const f = filmFor(title);
    if (!f) return;
    setModalMovie({ ...f, id: f.id });
  }

  // Answers fill in from the odds once they load; same text as the FAQ the
  // build writes into the page's HTML and structured data.
  const faq = useMemo(() => oscarsFaq(YR, data), [data]);

  const updated = data?.generatedAt
    ? new Date(data.generatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: TZ })
    : null;

  return (
    <div className="osc">
      <header className="osc-top">
        <div className="osc-wrap osc-top-row">
          <a className="osc-home" href="/" aria-label="Back to Hitflix">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
            <img className="osc-logo-dark" src={logo} alt="Hitflix" style={{ height: 22, opacity: 0.85 }} />
          </a>
          <nav className="osc-nav" aria-label="Sections">
            <a href="#contenders">Contenders</a>
            <a href="#pickem">Pick 'Em</a>
            <a href="#season">Awards Season</a>
            <a href="#watchlist">Watchlist</a>
            <a href="#news">News</a>
            <a href="#faq">FAQ</a>
          </nav>
          <div className="osc-top-end">
            {signedIn === false && (
              <a className="osc-signin" href="/?signin=1">
                Sign in
              </a>
            )}
          </div>
        </div>
      </header>

      <section className="osc-hero">
        <Sunburst id="hero" />
        <div className="osc-hero-inner">
          <div className="osc-eyebrow osc-hero-eyebrow">
            <span>The {YR.number}th Academy Awards</span>
            <span className="osc-dot"> · </span>
            <span>{YR.dateLabel}</span>
          </div>
          <h1 className="osc-h1">
            The {YR.year} Academy Awards <em>Central</em>
          </h1>
          <div className="osc-by">
            <span className="osc-by-rule" />
            <span>by</span>
            <img className="osc-logo-dark" src={logo} alt="Hitflix" style={{ height: 34 }} />
            <span className="osc-by-rule" />
          </div>
          <p className="osc-intro">
            Every category, every contender and the odds behind them. Track what you've seen, follow the race, and
            get ready to make your picks.
          </p>
          <div className="osc-count">
            <Countdown left={toNoms} label="to nominations" date={D.nomsCard} doneLabel="Nominations are out" />
            <Countdown left={toShow} label="to the ceremony" date={D.showCard} doneLabel="Oscar night" />
          </div>
          <div className="osc-ctas">
            <a className="osc-btn osc-btn-dark" href="#contenders">
              See the frontrunners
            </a>
            <a className="osc-btn" href="#pickem">
              Play Pick 'Em with friends
            </a>
          </div>
        </div>
      </section>

      <div className="osc-dates">
        <div className="osc-wrap osc-dates-row">
          {YR.keyDates.map((d, i) => {
            const past = (d.until || d.at) < today;
            const cls = ["osc-date", d.major && "is-major", i === nextIdx && "is-next", past && "is-past"]
              .filter(Boolean)
              .join(" ");
            return (
              <div key={d.at} className={cls}>
                <div className="osc-date-when">
                  {i === nextIdx ? "Next · " : ""}
                  {dateRange(d)}
                </div>
                <div className="osc-date-label">{d.label}</div>
              </div>
            );
          })}
        </div>
      </div>

      <section id="contenders" className="osc-wrap osc-section">
        <div className="osc-section-head">
          <div>
            <div className="osc-eyebrow">
              The race so far{data?.generatedAt ? ` · Updated ${updatedLabel(data)}` : ""}
            </div>
            <h2 className="osc-h2">Frontrunners</h2>
            <p className="osc-lede">
              Official nominees arrive {D.nomsShort}. Until then, these are the names the prediction markets favor. Tap
              a poster for the full story.
            </p>
          </div>
          <div className="osc-legend">
            <span />
            Chance to win · Kalshi market
          </div>
        </div>

        <div className="osc-race">
          <div className="osc-menu">
            <div className="osc-menu-label">The Big Eight</div>
            {BIG.map((c) => (
              <MenuItem key={c.id} cat={c} on={c.id === cat.id} data={data} onPick={setCatId} />
            ))}
            <div className="osc-menu-label osc-menu-more">Every other category</div>
            {MORE.map((c) => (
              <MenuItem key={c.id} cat={c} on={c.id === cat.id} data={data} onPick={setCatId} small />
            ))}
          </div>

          <div className="osc-cat">
            <div className="osc-chips" role="tablist" aria-label="Categories">
              {OSCAR_CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  role="tab"
                  aria-selected={c.id === cat.id}
                  className={`osc-chip${c.id === cat.id ? " is-on" : ""}`}
                  onClick={() => setCatId(c.id)}
                >
                  {c.short}
                </button>
              ))}
            </div>
            <div className="osc-cat-head">
              <h3 className="osc-cat-title">{cat.name}</h3>
              <div className="osc-cat-points">
                {cat.points} {cat.points === 1 ? "point" : "points"} in Pick 'Em
              </div>
            </div>

            {!data && !failed && <div className="osc-note">Loading the odds…</div>}
            {failed && <div className="osc-note">The odds couldn't load. Try refreshing in a moment.</div>}
            {data && contenders.length === 0 && (
              <div className="osc-empty">
                <div className="osc-empty-title">No market yet for this one</div>
                <div className="osc-lede">
                  Kalshi hasn't opened a market for {cat.name} yet. It shows up here as soon as one does, and every
                  category gets its five official nominees on {D.nomsShort}.
                </div>
              </div>
            )}
            {contenders.length > 0 && (
              <div className="osc-cards">
                {contenders.map((c, i) => (
                  <ContenderCard
                    key={c.name}
                    c={c}
                    i={i}
                    cat={cat}
                    fav={c.pct === topPct && topPct > 0}
                    film={filmFor(c.film || c.name)}
                    seen={!!seen[filmKey(c.film || c.name)]}
                    onSeen={() => toggleSeen(c.film || c.name)}
                    onOpen={() => openFilm(c.film || c.name)}
                  />
                ))}
              </div>
            )}
            {data && (
              <div className="osc-note">
                Chance to win is the price on{" "}
                <a href="https://kalshi.com/category/culture/oscars" target="_blank" rel="noopener noreferrer">
                  Kalshi
                </a>
                's winner markets{updated ? `, updated ${updated}` : ""}. The arrow is the change since the day before.
                Informational only, not betting advice.
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="osc-wrap osc-duo">
        <div id="pickem" className="osc-pickem">
          <Sunburst id="pickem" dark wide={false} />
          <div className="osc-eyebrow">Oscar Pick 'Em</div>
          <h2 className="osc-h2">Bring the group chat to the Oscars.</h2>
          <p>
            Start a Pick 'Em group, send the link, and everyone's picks line up side by side. No account needed to
            join. Best Picture is worth 5 points, Director and the acting awards 3, and every other category 1. The
            leaderboard moves live on Oscar night.
          </p>
          <div className="osc-pill">Pick 'Em opens with the nominations · {D.nomsShort}</div>
        </div>

        <div id="watchlist" className="osc-watch">
          <div className="osc-eyebrow">Your watchlist</div>
          <div className="osc-watch-title">
            You've seen{" "}
            <em>
              {seenCount} of {watchFilms.length || 0}
            </em>{" "}
            Best Picture frontrunners
          </div>
          <div className="osc-progress">
            <span style={{ width: watchFilms.length ? `${(seenCount / watchFilms.length) * 100}%` : 0 }} />
          </div>
          <div>
            {watchFilms.map((t) => {
              const on = !!seen[filmKey(t)];
              return (
                <button
                  key={t}
                  className={`osc-watch-row${on ? " is-on" : ""}`}
                  aria-pressed={on}
                  onClick={() => toggleSeen(t)}
                >
                  <span className="osc-check" aria-hidden="true">
                    {on && (
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 12l5 5 9-10" />
                      </svg>
                    )}
                  </span>
                  <span>{filmFor(t)?.title || t}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <section id="season" className="osc-season">
        <div className="osc-wrap osc-season-row">
          <div className="osc-season-intro">
            <div className="osc-eyebrow">Awards season</div>
            <h2 className="osc-h2">The road to March</h2>
            <p className="osc-lede">
              Critics groups and guild awards are the best early read on Oscar voters. Here's who's winning them.
            </p>
          </div>
          <div className="osc-season-list">
            {seasonResults(YR, data).map((r) => (
              <div key={seasonKey(r)} className="osc-result">
                <div className="osc-result-when">{shortDate(r.at)}</div>
                <div className="osc-result-award">{r.award}</div>
                <div className={`osc-result-win${r.result ? "" : " is-upcoming"}`}>
                  {r.result || (r.at <= today ? "Results soon" : "Upcoming")}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="news" className="osc-wrap osc-news">
        <div className="osc-section-head">
          <div>
            <div className="osc-eyebrow">From the trades</div>
            <h2 className="osc-h2">Oscar news</h2>
          </div>
          <div className="osc-note">Variety · Deadline · The Hollywood Reporter · IndieWire</div>
        </div>
        {data?.news?.length ? (
          <div className="osc-news-grid">
            {data.news.map((n) => (
              <a key={n.link} className="osc-story" href={n.link} target="_blank" rel="noopener noreferrer">
                <span className="osc-story-meta">
                  {n.source} · {ago(n.publishedAt, now)}
                </span>
                <span className="osc-story-title">{n.title}</span>
                <span className="osc-story-read">Read on {n.source} ↗</span>
              </a>
            ))}
          </div>
        ) : (
          <div className="osc-note">{data ? "No headlines right now." : "Loading headlines…"}</div>
        )}
      </section>

      <section id="faq" className="osc-wrap osc-faq">
        <div className="osc-faq-intro">
          <div className="osc-eyebrow">Good to know</div>
          <h2 className="osc-h2">Oscar questions, answered</h2>
        </div>
        <div className="osc-faq-list">
          {faq.map(({ q, a }) => (
            <details key={q} className="osc-qa">
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>

      <footer className="osc-foot">
        <div className="osc-wrap osc-foot-row">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <img className="osc-logo-dark" src={logo} alt="Hitflix" style={{ height: 20, opacity: 0.7 }} />
            <span>Academy Awards Central</span>
          </div>
          {YEARS.length > 1 && (
            <nav className="osc-years" aria-label="Every year">
              {YEARS.map((y) =>
                y === YR.year ? (
                  <span key={y} aria-current="page">
                    {y}
                  </span>
                ) : (
                  <a key={y} href={oscarsPath(y)}>
                    {y}
                  </a>
                )
              )}
            </nav>
          )}
          <div>
            An independent fan guide. Hitflix is not affiliated with or endorsed by the Academy of Motion Picture Arts
            and Sciences. "Oscar" and "Academy Awards" are trademarks of AMPAS. Market odds are informational, not
            betting advice.
          </div>
        </div>
      </footer>

      {modalMovie && (
        <MovieModal
          movie={{
            ...modalMovie,
            uid: modalMovie.id,
            rating: reviews[modalMovie.id]?.rating,
            details: reviews[modalMovie.id]?.details,
          }}
          onClose={() => setModalMovie(null)}
          onSaveRating={(rating) => saveRating(modalMovie, rating)}
          onDetails={(details) => saveDetails(modalMovie, details)}
          onSignIn={() => (window.location.href = "/?signin=1")}
        />
      )}
    </div>
  );
}

function Countdown({ left, label, date, doneLabel }) {
  return (
    <div>
      {left ? (
        <div className="osc-count-num">
          {left.days}
          {left.days < 2 && <small>{left.hours}h</small>}
        </div>
      ) : (
        <div className="osc-count-num">✓</div>
      )}
      <div className="osc-count-label">{left ? `${left.days === 1 ? "day" : "days"} ${label}` : doneLabel}</div>
      <div className="osc-count-date">{date}</div>
    </div>
  );
}

function MenuItem({ cat, on, data, onPick, small }) {
  const hasMarket = !!data?.markets?.[cat.id]?.contenders?.length;
  return (
    <button
      className={`osc-menu-item${on ? " is-on" : ""}${small ? " is-small" : ""}`}
      aria-pressed={on}
      onClick={() => onPick(cat.id)}
    >
      <span className="osc-menu-name">{cat.name}</span>
      {data && !hasMarket && <span className="osc-menu-tag">no odds yet</span>}
    </button>
  );
}

function ContenderCard({ c, i, cat, fav, film, seen, onSeen, onOpen }) {
  const [imgFailed, setImgFailed] = useState(false);
  const [bg, fg] = TILES[i % TILES.length];
  const title = cat.kind === "person" ? c.film || c.name : c.name;
  // a person with no film named yet has nothing to mark as seen
  const watchable = cat.kind !== "person" || !!c.film;
  const sub = cat.kind === "person" ? c.film : c.credit;
  const move = Math.round((c.pct - c.prevPct) * 10) / 10;
  const poster = film?.poster && !imgFailed ? film.poster : null;
  return (
    <div className="osc-card">
      <button
        className="osc-poster-btn"
        onClick={onOpen}
        disabled={!film}
        aria-label={film ? `About ${film.title}` : undefined}
      >
        <div className="osc-poster">
          {poster ? (
            <img src={poster} alt="" loading="lazy" onError={() => setImgFailed(true)} />
          ) : (
            <div className="osc-poster-fallback" style={{ background: bg, color: fg }}>
              <span>{cat.kind === "person" ? cat.name : "2026 · Feature"}</span>
              <span>{title}</span>
            </div>
          )}
        </div>
      </button>
      {fav && <div className="osc-fav">Favorite</div>}
      <div>
        <div className="osc-card-name">{c.name}</div>
        {sub && <div className="osc-card-sub">{sub}</div>}
      </div>
      <div className="osc-odds">
        <span className="osc-bar">
          <span style={{ width: `${Math.min(c.pct, 100)}%` }} />
        </span>
        <span className="osc-pct">{fmtPct(c.pct)}%</span>
        {Math.abs(move) >= 1 && (
          <span className={`osc-move ${move > 0 ? "up" : "down"}`}>
            {move > 0 ? "▲" : "▼"}
            {Math.round(Math.abs(move))}
          </span>
        )}
      </div>
      {watchable ? (
        <button className={`osc-seen${seen ? " is-on" : ""}`} aria-pressed={seen} onClick={onSeen}>
          {seen ? "Seen it ✓" : "Seen it?"}
        </button>
      ) : (
        <div className="osc-seen-none">Film to be confirmed</div>
      )}
    </div>
  );
}
