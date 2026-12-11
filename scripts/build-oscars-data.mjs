// Builds public/oscars/<CURRENT_YEAR>.json — the data behind that year's
// /oscars/<year> page — from these
// free, public sources:
//
//   1. Kalshi's public market-data API (no key needed): every open "Oscar
//      Winner: <category>" event for the ceremony year. A contender's price
//      (mid of bid/ask, else the last trade) is what the market thinks its
//      chance of winning is, e.g. $0.42 → 42%. Categories are found by
//      scanning Kalshi's Oscar series rather than hard-coding tickers, so a
//      market that opens later in the season shows up on the next build.
//   2. Wikipedia, for "The road to March": each precursor ceremony's page
//      (Critics Choice, Golden Globes, the guilds, BAFTA, the Actor Awards)
//      is read once its date has come, and the winner of the listed category
//      taken from it — see scripts/wikiAwardWinner.mjs.
//   3. The Oscars RSS feeds of Variety, Deadline, The Hollywood Reporter and
//      IndieWire, for the news section. Only headline, link, source and time
//      are kept; the page links out to read the story.
//
// Each contender's film is matched to its Wikipedia article (findFilmArticle,
// the same lookup the daily games use) for a poster and the movie popup.
//
// Runs in both deploy workflows right before `npm run build`, non-blocking:
// if Kalshi or a feed hiccups, the committed data file ships
// instead, like public/upcoming.json.
//
// Usage: node scripts/build-oscars-data.mjs

import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { findFilmArticle } from "../src/movieData.js";
import { OSCAR_CATEGORIES, CURRENT_YEAR, getOscarYear, seasonKey } from "../src/oscarsConfig.js";

// Only the current ceremony is refreshed; past years' files are the record.
const CEREMONY = getOscarYear(CURRENT_YEAR);
import { winnerFromWikitext } from "./wikiAwardWinner.mjs";

const KALSHI = "https://api.elections.kalshi.com/trade-api/v2";
const UA = "HitflixDataBuild/1.0 (https://hitflix.club)";
const EVENT_SUFFIX = `-${String(CEREMONY.year).slice(2)}`; // "-27"
const MAX_CONTENDERS = 8;
const MIN_SHOWN = 5; // always show at least this many, even long shots
const NEWS_KEEP = 12;
const FILM_YEAR = CEREMONY.year - 1; // the 2027 ceremony honors 2026 films

const FEEDS = [
  { source: "Variety", url: "https://variety.com/v/film/awards/feed/" },
  { source: "Deadline", url: "https://deadline.com/tag/oscars/feed/" },
  { source: "The Hollywood Reporter", url: "https://www.hollywoodreporter.com/t/oscars/feed/" },
  { source: "IndieWire", url: "https://www.indiewire.com/t/oscars/feed/" },
];

const outPath = path.join(path.dirname(fileURLToPath(import.meta.url)), `../public/oscars/${CURRENT_YEAR}.json`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" } });
      if (res.ok) return res.json();
      if (res.status === 404) return null;
    } catch (e) {}
    await sleep(800 * (attempt + 1));
  }
  throw new Error(`Failed to fetch ${url}`);
}

/* ---------------- Kalshi ---------------- */

const dollars = (v) => (v == null || v === "" ? 0 : Number(v));

// Percent chance from a market's prices: the bid/ask midpoint when both
// sides are quoted, otherwise the last trade.
function marketPct(m) {
  const bid = dollars(m.yes_bid_dollars);
  const ask = dollars(m.yes_ask_dollars);
  const p = bid > 0 && ask > 0 ? (bid + ask) / 2 : dollars(m.last_price_dollars);
  return Math.round(p * 1000) / 10; // one decimal, e.g. 42.5
}

// Kalshi labels a market "Name" with a subtitle "Name:: Film" (people) or
// "Film:: credits" (films). Returns the bit after "::", trimmed.
function subtitleDetail(m) {
  const sub = m.subtitle || "";
  const i = sub.indexOf("::");
  return i === -1 ? "" : sub.slice(i + 2).trim();
}

function categoryForEventTitle(title) {
  const t = title.toLowerCase();
  if (!/^oscar winner/.test(t)) return null; // skip nomination/count/novelty markets
  return OSCAR_CATEGORIES.find((c) => c.match.some((re) => re.test(t))) || null;
}

async function loadKalshi() {
  const all = await getJson(`${KALSHI}/series?category=Entertainment`);
  const series = (all?.series || []).filter(
    (s) => /oscar/i.test(`${s.ticker} ${s.title}`) && !/NOM|COUNT|SAG|AWARD|VIEW|GUEST|MENTION|DEI|WIN$/.test(s.ticker)
  );
  const byCategory = {};
  for (const s of series) {
    const data = await getJson(
      `${KALSHI}/events?series_ticker=${encodeURIComponent(s.ticker)}&status=open&with_nested_markets=true`
    );
    await sleep(150);
    for (const e of data?.events || []) {
      if (!e.event_ticker.endsWith(EVENT_SUFFIX)) continue;
      const cat = categoryForEventTitle(e.title || "");
      if (!cat || byCategory[cat.id]) continue;
      const contenders = (e.markets || [])
        .map((m) => {
          const detail = subtitleDetail(m);
          const name = (m.yes_sub_title || "").trim();
          const isPerson = cat.kind === "person";
          return {
            name,
            // people: the film they're in; films: the credited names
            film: isPerson ? detail : name,
            credit: isPerson ? "" : detail,
            pct: marketPct(m),
            prevPct: Math.round(dollars(m.previous_price_dollars) * 1000) / 10,
            volume24h: Math.round(dollars(m.volume_24h_fp)),
          };
        })
        .filter((c) => c.name)
        .sort((a, b) => b.pct - a.pct);
      const shown = contenders.filter((c, i) => i < MIN_SHOWN || c.pct >= 1).slice(0, MAX_CONTENDERS);
      byCategory[cat.id] = { eventTicker: e.event_ticker, contenders: shown };
    }
  }
  return byCategory;
}

/* ---------------- Wikipedia (posters + popup) ---------------- */

// Keyed by lower-cased title: Kalshi spells the same film differently from
// one category to the next ("La bola negra" / "La Bola Negra").
export const filmKey = (title) => title.trim().toLowerCase();

async function resolveFilms(titles, previous) {
  const films = {};
  for (const title of titles) {
    const key = filmKey(title);
    if (films[key]) continue;
    // Reuse last build's match when the film hasn't changed — keeps the
    // nightly run quick and polite to Wikipedia.
    if (previous[key]) {
      films[key] = previous[key];
      continue;
    }
    try {
      const f = await findFilmArticle(title, FILM_YEAR);
      if (f) {
        films[key] = {
          id: f.id,
          title: f.title,
          pageTitle: f.pageTitle,
          year: f.year || String(FILM_YEAR),
          description: f.description,
          extract: f.extract,
          poster: f.poster,
          pageUrl: f.pageUrl,
        };
      }
    } catch (e) {}
    await sleep(120);
  }
  return films;
}

/* ---------------- News ---------------- */

function decodeEntities(s) {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/<[^>]+>/g, "")
    .trim();
}

async function loadNews() {
  const items = [];
  for (const feed of FEEDS) {
    try {
      const res = await fetch(feed.url, { headers: { "User-Agent": UA } });
      if (!res.ok) continue;
      const xml = await res.text();
      for (const raw of xml.match(/<item>[\s\S]*?<\/item>/g) || []) {
        const tag = (name) => decodeEntities((raw.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`)) || [])[1] || "");
        const title = tag("title");
        const link = tag("link");
        const date = new Date(tag("pubDate"));
        if (!title || !/^https:\/\//.test(link) || isNaN(date)) continue;
        items.push({ title, link, source: feed.source, publishedAt: date.toISOString() });
      }
    } catch (e) {}
  }
  const seen = new Set();
  return items
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .filter((i) => !seen.has(i.link) && seen.add(i.link))
    .slice(0, NEWS_KEEP);
}

/* ---------------- Awards season (Wikipedia) ---------------- */

function todayNY() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

// Results for entries with a `wiki` source whose day has come. A result read
// before keeps showing if the page can't be fetched this time.
async function loadSeason(previous) {
  const today = todayNY();
  const out = { ...(previous || {}) };
  const pages = new Map();
  for (const r of CEREMONY.season) {
    if (!r.wiki || r.result || r.at > today) continue;
    const key = seasonKey(r);
    try {
      if (!pages.has(r.wiki.page)) {
        const url = `https://en.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(
          r.wiki.page
        )}&prop=wikitext&format=json&formatversion=2&redirects=1`;
        const d = await getJson(url);
        pages.set(r.wiki.page, d?.parse?.wikitext || null);
        await sleep(400);
      }
      const result = winnerFromWikitext(pages.get(r.wiki.page), r.wiki.category, r.wiki.kind);
      if (result) out[key] = { result, page: r.wiki.page };
    } catch (e) {
      console.warn(`season: couldn't read ${r.wiki.page}: ${e.message}`);
    }
  }
  return out;
}

/* ---------------- main ---------------- */

async function main() {
  const previous = existsSync(outPath) ? JSON.parse(readFileSync(outPath, "utf8")) : {};
  const [markets, news, season] = await Promise.all([loadKalshi(), loadNews(), loadSeason(previous.season)]);

  const titles = new Set();
  for (const { contenders } of Object.values(markets)) {
    for (const c of contenders) if (c.film) titles.add(c.film);
  }
  const films = await resolveFilms([...titles], previous.films || {});

  const out = {
    generatedAt: new Date().toISOString(),
    marketsSource: "Kalshi",
    markets,
    films,
    // keep yesterday's headlines if every feed failed
    news: news.length ? news : previous.news || [],
    season,
  };
  writeFileSync(outPath, JSON.stringify(out, null, 2) + "\n");
  const cats = Object.keys(markets).length;
  console.log(`oscars/${CURRENT_YEAR}.json: ${cats} categories with markets, ${Object.keys(films).length} films, ${out.news.length} headlines, ${Object.keys(season).length} season results`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
