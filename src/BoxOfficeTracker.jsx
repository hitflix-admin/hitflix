import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ChevronDown, ExternalLink } from "lucide-react";
import logo from "./assets/hitflix-logo-transparent.png";
import { COLORS, iconBtn } from "./theme.js";
import { PosterArt } from "./movieUI.jsx";
import { budgetLabel, easternDay, pct, statusOf, usd } from "./boxOffice.js";
import { METHOD, TRACKER_FAQ, TRACKER_PAGE } from "./boxOfficeSeo.js";

// /box-office: the year's biggest movies against their estimated breakeven
// points (see src/boxOffice.js for the model), from
// public/box-office/<year>.json, rebuilt daily by scripts/build-box-office.mjs.
// The words (how it works, FAQ) are shared with the page's crawler HTML and
// the yearly report in src/boxOfficeSeo.js.

const FILTERS = [
  { id: "all", label: "All", keys: null },
  { id: "profit", label: "Profitable", keys: ["hit", "profit"], color: COLORS.fern },
  { id: "climbing", label: "In theaters", keys: ["climbing"], color: COLORS.cobalt },
  { id: "short", label: "Short", keys: ["close", "loss"], color: COLORS.scarlet },
  { id: "upcoming", label: "Upcoming", keys: ["upcoming"], color: COLORS.mute },
];

const SORTS = {
  gross: { label: "Biggest gross", fn: (a, b) => (b.film.worldwideGross || 0) - (a.film.worldwideGross || 0) },
  progress: { label: "Furthest past breakeven", fn: (a, b) => (b.s.progress ?? -1) - (a.s.progress ?? -1) },
  newest: { label: "Newest", fn: (a, b) => (b.film.releaseDate || "").localeCompare(a.film.releaseDate || "") },
  budget: { label: "Biggest budget", fn: (a, b) => (b.film.budgetHigh || 0) - (a.film.budgetHigh || 0) },
};

// the same reset zone as the daily games, so "today" flips for everyone at once
function todayString() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

const dateLabel = (ymd, opts = { month: "short", day: "numeric" }) =>
  ymd ? new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", ...opts }) : "";

export default function BoxOfficeTracker() {
  const today = todayString();
  const [years, setYears] = useState(null);
  const [year, setYear] = useState(null);
  const [data, setData] = useState({}); // year → file
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("gross");
  const [open, setOpen] = useState(null);

  useEffect(() => {
    document.body.style.background = COLORS.ink;
    fetch("/box-office/index.json", { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((idx) => {
        const list = idx.years.slice().sort((a, b) => b - a);
        setYears(list);
        // this year once it has a real slate of releases; last year until then
        const fromUrl = Number(new URLSearchParams(window.location.search).get("year"));
        setYear(list.includes(fromUrl) ? fromUrl : list[0]);
      })
      .catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    if (!year || data[year]) return;
    fetch(`/box-office/${year}.json`, { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setData((prev) => ({ ...prev, [year]: d })))
      .catch(() => setFailed(true));
  }, [year, data]);

  const file = data[year];
  const rows = useMemo(
    () => (file ? file.films.map((film) => ({ film, s: statusOf(film, today) })) : []),
    [file, today],
  );
  const counts = useMemo(() => {
    const c = {};
    for (const f of FILTERS) c[f.id] = f.keys ? rows.filter((r) => f.keys.includes(r.s.key)).length : rows.length;
    return c;
  }, [rows]);
  const shown = useMemo(() => {
    const keys = FILTERS.find((f) => f.id === filter)?.keys;
    const list = keys ? rows.filter((r) => keys.includes(r.s.key)) : rows.slice();
    // films not out yet always sit at the end, soonest first
    return list.sort((a, b) => {
      if (a.s.released !== b.s.released) return a.s.released ? -1 : 1;
      if (!a.s.released) return (a.film.releaseDate || "").localeCompare(b.film.releaseDate || "");
      return SORTS[sort].fn(a, b);
    });
  }, [rows, filter, sort]);

  function pickYear(y) {
    setYear(y);
    setFilter("all");
    setOpen(null);
    const url = new URL(window.location.href);
    if (y === years[0]) url.searchParams.delete("year");
    else url.searchParams.set("year", y);
    window.history.replaceState(null, "", url.pathname + url.search);
  }

  return (
    <main className="bo">
      <div className="bo-wrap">
        <div className="bo-top">
          <a href="/" style={iconBtn} aria-label="Back to Hitflix">
            <ArrowLeft size={19} strokeWidth={1.8} />
          </a>
          <img src={logo} alt="Hitflix" style={{ height: 28, width: "auto" }} />
        </div>

        <h1 className="bo-h1">{TRACKER_PAGE.h1}</h1>
        <p className="bo-sub">
          Has it made its money back yet? Estimated breakeven points for the biggest movies of {year || "the year"}
          {file ? `, updated ${dateLabel(easternDay(file.generatedAt), { month: "long", day: "numeric" })}.` : "."}
        </p>

        {years && years.length > 1 && (
          <div className="bo-years" role="tablist" aria-label="Year">
            {years.map((y) => (
              <button
                key={y}
                type="button"
                role="tab"
                aria-selected={y === year}
                className={`bo-year${y === year ? " is-on" : ""}`}
                onClick={() => pickYear(y)}
              >
                {y}
              </button>
            ))}
          </div>
        )}

        {failed && !file && <div className="bo-empty">The box office numbers didn't load. Try again in a moment.</div>}
        {!failed && !file && <div className="bo-empty">Loading the numbers…</div>}

        {file && (
          <>
            <div className="bo-filters" role="group" aria-label="Show">
              {FILTERS.filter((f) => f.id === "all" || counts[f.id] > 0).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={filter === f.id}
                  className={`bo-filter${filter === f.id ? " is-on" : ""}`}
                  onClick={() => setFilter(f.id)}
                >
                  {f.color && <span className="bo-dot" style={{ background: f.color }} />}
                  {f.label}
                  <span className="bo-count">{counts[f.id]}</span>
                </button>
              ))}
            </div>

            <div className="bo-sortrow">
              <label className="bo-sort">
                <span>Sort</span>
                <select value={sort} onChange={(e) => setSort(e.target.value)}>
                  {Object.entries(SORTS).map(([id, s]) => (
                    <option key={id} value={id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
              <span className="bo-legend">
                <span className="bo-legend-tick" /> = breakeven
              </span>
            </div>

            <ol className="bo-list">
              {shown.map(({ film, s }) => (
                <FilmRow
                  key={film.id}
                  film={film}
                  s={s}
                  open={open === film.id}
                  onToggle={() => setOpen(open === film.id ? null : film.id)}
                />
              ))}
            </ol>
          </>
        )}

        <section className="bo-about" aria-labelledby="bo-about-h">
          <h2 id="bo-about-h">How the breakeven point is estimated</h2>
          {METHOD.map((p) => (
            <p key={p}>{p}</p>
          ))}
          {TRACKER_FAQ.map(({ q, a }) => (
            <details key={q} className="bo-faq">
              <summary>
                <h3>{q}</h3>
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </section>
      </div>
      <style>{CSS}</style>
    </main>
  );
}

function FilmRow({ film, s, open, onToggle }) {
  const fill = s.released && s.breakeven ? Math.min(s.progress, 1) : 0;
  const past = s.released && s.breakeven && s.progress > 1;
  let line;
  if (!s.released) line = `Opens ${dateLabel(film.releaseDate, { weekday: "short", month: "short", day: "numeric" })}`;
  else if (!s.breakeven) line = `${usd(film.worldwideGross)} worldwide`;
  else line = `${usd(film.worldwideGross)} of ${usd(s.breakeven)}`;

  return (
    <li className={`bo-row${open ? " is-open" : ""}`}>
      <button type="button" className="bo-row-main" onClick={onToggle} aria-expanded={open}>
        <PosterArt poster={film.poster} title={film.title} size="thumb" />
        <div className="bo-row-body">
          <div className="bo-row-head">
            <span className="bo-title">{film.title}</span>
            <span className="bo-pill" style={{ color: s.color, borderColor: s.color }}>
              {s.short}
            </span>
          </div>
          <div className="bo-meta">
            {[s.released ? dateLabel(film.releaseDate) : null, film.distributor].filter(Boolean).join(" · ")}
          </div>
          <div className="bo-bar" aria-hidden="true">
            <div className="bo-bar-fill" style={{ width: `${fill * 100}%`, background: s.color }} />
          </div>
          <div className="bo-nums">
            <span>{line}</span>
            <span className="bo-pct" style={{ color: s.released && s.breakeven ? s.color : COLORS.mute }}>
              {!s.released && s.breakeven
                ? `Needs ${usd(s.breakeven)}`
                : past
                  ? `${s.progress.toFixed(1)}×`
                  : s.released && s.breakeven
                    ? pct(s.progress)
                    : ""}
            </span>
          </div>
        </div>
        <ChevronDown size={16} className="bo-chev" aria-hidden="true" />
      </button>
      {open && (
        <div className="bo-detail">
          <dl>
            <dt>Status</dt>
            <dd>
              {s.label}
              {s.inTheaters && s.key !== "climbing" ? " · still in theaters" : ""}
            </dd>
            <dt>Worldwide gross</dt>
            <dd>{s.released ? usd(film.worldwideGross, 1) : "Not out yet"}</dd>
            {film.domesticGross && (
              <>
                <dt>US &amp; Canada</dt>
                <dd>{usd(film.domesticGross, 1)}</dd>
              </>
            )}
            <dt>Budget</dt>
            <dd>{budgetLabel(film)}</dd>
            <dt>Est. breakeven</dt>
            <dd>{s.breakeven ? usd(s.breakeven, 1) : "Unknown"}</dd>
            {s.released && s.breakeven && (
              <>
                <dt>{past ? "Past breakeven by" : "Still needs"}</dt>
                <dd>{usd(Math.abs(film.worldwideGross - s.breakeven), 1)}</dd>
              </>
            )}
            {s.days != null && (
              <>
                <dt>In release</dt>
                <dd>
                  {s.days} day{s.days === 1 ? "" : "s"}
                </dd>
              </>
            )}
          </dl>
          {film.pageUrl && (
            <a className="bo-wiki" href={film.pageUrl} target="_blank" rel="noopener noreferrer">
              Wikipedia <ExternalLink size={12} />
            </a>
          )}
        </div>
      )}
    </li>
  );
}

const CSS = `
  .bo { min-height: 100vh; background: ${COLORS.ink}; color: ${COLORS.paper}; font-family: 'Montserrat', sans-serif; }
  .bo-wrap { max-width: 640px; margin: 0 auto; padding: 20px 18px 48px; }
  .bo-top { display: flex; align-items: center; gap: 10px; margin-bottom: 18px; }
  .bo-h1 { margin: 0; font-weight: 800; text-transform: uppercase; font-size: 22px; letter-spacing: 0.4px; }
  .bo-sub { margin: 4px 0 16px; color: ${COLORS.mute}; font-size: 13px; line-height: 1.5; }

  .bo-years { display: flex; gap: 6px; margin-bottom: 14px; }
  .bo-year { background: transparent; border: 1px solid rgba(231,233,236,0.18); color: ${COLORS.mute}; border-radius: 3px; padding: 6px 14px; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; }
  .bo-year.is-on { border-color: ${COLORS.cobalt}; color: ${COLORS.paper}; background: rgba(110,153,212,0.12); }

  .bo-filters { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
  .bo-filter { display: inline-flex; align-items: center; gap: 6px; background: transparent; border: 1px solid rgba(231,233,236,0.18); color: ${COLORS.paper}; border-radius: 20px; padding: 6px 11px; font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; white-space: nowrap; }
  .bo-filter.is-on { border-color: ${COLORS.paper}; background: rgba(231,233,236,0.08); }
  .bo-dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
  .bo-count { color: ${COLORS.mute}; font-weight: 500; font-variant-numeric: tabular-nums; }

  .bo-sortrow { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 8px; }
  .bo-sort { display: inline-flex; align-items: center; gap: 8px; color: ${COLORS.mute}; font-size: 12.5px; }
  .bo-sort select { background: ${COLORS.surface}; color: ${COLORS.paper}; border: 1px solid rgba(231,233,236,0.14); border-radius: 3px; padding: 5px 8px; font: inherit; font-size: 12.5px; }
  .bo-legend { display: inline-flex; align-items: center; gap: 5px; color: ${COLORS.mute}; font-size: 11.5px; }
  .bo-legend-tick { width: 2px; height: 10px; background: ${COLORS.paper}; opacity: 0.7; }

  .bo-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
  .bo-row { background: ${COLORS.surface}; border: 1px solid rgba(231,233,236,0.08); border-radius: 4px; }
  .bo-row-main { display: flex; gap: 12px; align-items: center; width: 100%; padding: 10px 12px; background: none; border: 0; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .bo-row-body { flex: 1; min-width: 0; }
  .bo-row-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
  .bo-title { font-size: 14.5px; font-weight: 600; line-height: 1.3; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
  .bo-pill { flex-shrink: 0; border: 1px solid; border-radius: 20px; padding: 1px 8px; font-size: 10.5px; font-weight: 700; letter-spacing: 0.02em; white-space: nowrap; margin-top: 1px; }
  .bo-meta { color: ${COLORS.mute}; font-size: 12px; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-height: 15px; }
  .bo-bar { position: relative; height: 6px; margin: 8px 0 5px; background: rgba(231,233,236,0.1); border-radius: 3px; overflow: hidden; }
  .bo-bar::after { content: ""; position: absolute; right: 0; top: 0; bottom: 0; width: 2px; background: ${COLORS.paper}; opacity: 0.7; }
  .bo-bar-fill { height: 100%; border-radius: 3px 0 0 3px; }
  .bo-nums { display: flex; justify-content: space-between; gap: 8px; font-size: 12.5px; color: ${COLORS.paper}; font-variant-numeric: tabular-nums; }
  .bo-pct { font-weight: 700; white-space: nowrap; }
  .bo-chev { color: ${COLORS.mute}; flex-shrink: 0; transition: transform .15s; }
  .bo-row.is-open .bo-chev { transform: rotate(180deg); }

  .bo-detail { padding: 0 12px 12px 76px; }
  .bo-detail dl { display: grid; grid-template-columns: max-content 1fr; gap: 3px 14px; margin: 0; font-size: 12.5px; }
  .bo-detail dt { color: ${COLORS.mute}; }
  .bo-detail dd { margin: 0; font-variant-numeric: tabular-nums; }
  .bo-wiki { display: inline-flex; align-items: center; gap: 4px; margin-top: 8px; color: ${COLORS.cobalt}; font-size: 12.5px; text-decoration: none; }

  .bo-empty { padding: 36px 16px; text-align: center; color: ${COLORS.mute}; font-size: 13.5px; border: 1px dashed rgba(231,233,236,0.18); border-radius: 4px; }

  .bo-about { margin-top: 40px; padding-top: 22px; border-top: 1px solid rgba(231,233,236,0.1); }
  .bo-about h2 { margin: 0 0 6px; font-family: 'Montserrat', sans-serif; font-weight: 800; text-transform: uppercase; font-size: 17px; letter-spacing: 0.5px; }
  .bo-about > p { margin: 0 0 10px; color: ${COLORS.mute}; font-size: 13px; line-height: 1.55; }
  .bo-faq { border-bottom: 1px solid rgba(231,233,236,0.08); }
  .bo-faq summary { list-style: none; cursor: pointer; display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 12px 0; }
  .bo-faq summary::-webkit-details-marker { display: none; }
  .bo-faq summary::after { content: "+"; color: ${COLORS.mute}; font-size: 18px; line-height: 1; flex-shrink: 0; }
  .bo-faq[open] summary::after { content: "\\2212"; }
  .bo-faq h3 { margin: 0; font-size: 13.5px; font-weight: 600; }
  .bo-faq p { margin: 0 0 12px; color: ${COLORS.mute}; font-size: 13px; line-height: 1.55; }

  @media (max-width: 430px) {
    .bo-wrap { padding: 16px 12px 40px; }
    .bo-row-main { gap: 10px; padding: 10px; }
    .bo-detail { padding: 0 10px 12px 10px; }
    .bo-legend { display: none; }
  }
`;
