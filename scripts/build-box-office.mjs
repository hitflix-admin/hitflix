// Builds public/box-office/<year>.json — the /box-office tracker's data and
// the source of its profitability report — for this year and last year
// (December releases keep earning into January, so last year isn't settled
// until well into the new one).
//
// Which films count as "the biggest of the year", all from Wikipedia:
//   1. the year's 10 highest worldwide grossers ("{year} in film") that
//      are American films,
//   2. the year's 10 highest US domestic grossers ("List of American films
//      of {year}" → Box office), which also give each film's domestic gross,
//   3. every film on that page's release calendar, opening by the end of
//      the year, whose infobox budget is at least MIN_BUDGET — so expensive
//      flops show up too, not just the hits.
// Each film's budget and worldwide gross come from its own infobox.
// International films (no United States in the infobox's country) are left
// out: Ne Zha 2, Demon Slayer and the like.
//
// Runs in both deploy workflows right before `npm run build` (non-blocking:
// if Wikipedia hiccups, the committed copy ships instead). The breakeven math
// itself lives in src/boxOffice.js, shared with the page and the report.
//
// Usage: node scripts/build-box-office.mjs [year …]

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { parseYear, plainText, stripRefs } from "./wikiFilmCalendar.mjs";
import { cleanWikitext, parseBoxOfficeUSD, parseInfobox, parseUSReleaseDate } from "../src/movieData.js";
import { parseBudgetUSD } from "../src/boxOffice.js";

const UA = "HitflixDataBuild/1.0 (+https://hitflix.club)";
const MIN_BUDGET = 90e6; // calendar films at or above this budget join the tracker
const MAX_FILMS = 40;
const STREAMERS = /\b(Netflix|Apple TV|Prime Video|Hulu|Disney\+|Peacock|Paramount\+|Max)\b/i;
const OUT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "../public/box-office");

const daysSince = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url) {
  let status;
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": UA } });
    if (res.ok) return res.json();
    if (res.status === 404) return null;
    status = res.status;
    // Wikipedia rate-limits bursts; back off (longer when it says so)
    const wait = Number(res.headers.get("retry-after")) * 1000 || 2000 * 2 ** attempt;
    await sleep(Math.min(wait, 30000));
  }
  throw new Error(`Failed to fetch ${url} (HTTP ${status})`);
}

async function fetchWikitext(page) {
  const data = await getJson(
    `https://en.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(page)}&prop=wikitext&format=json&formatversion=2`,
  );
  return data?.parse?.wikitext || "";
}

const money = (s) => {
  const n = Number(String(s).replace(/[^\d.]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
};

// A ranked top-10 table → [{ rank, linkTarget, gross, playing }]. The gross
// is the last cell with a plain dollar figure; "playing" is the green
// "currently in theatrical release" shading Wikipedia keeps on these rows.
function parseTopTable(wikitext, sectionRe) {
  const section = wikitext.match(sectionRe);
  if (!section) return [];
  const table = section[1].match(/\{\|[^\n]*wikitable[\s\S]*?\n\|\}/);
  if (!table) return [];
  const out = [];
  for (const raw of table[0].split(/\n\|-/).slice(1)) {
    const row = stripRefs(raw).replace(/<!--[\s\S]*?-->/g, "");
    const rank = row.match(/^!(?:[^\n|]*\|)?\s*(\d{1,2})\s*$/m) || row.match(/^\|\s*(\d{1,2})\s*$/m);
    const link = row.match(/\[\[([^\]|#]+)(?:\|([^\]]+))?\]\]/);
    if (!rank || !link) continue;
    const grosses = [...row.matchAll(/^\|\s*\$([\d,]+)\s*$/gm)].map((m) => money(m[1]));
    out.push({
      rank: Number(rank[1]),
      linkTarget: link[1].trim(),
      gross: grosses.length ? grosses[grosses.length - 1] : null,
      playing: /b6fcb6|dagger|\{\{†/i.test(row),
    });
  }
  return out;
}

// Infobox, poster and canonical title for each linked page, 50 at a time.
async function fetchPages(titles) {
  const pages = new Map(); // link target (and canonical title) → page
  for (let i = 0; i < titles.length; i += 50) {
    const params = new URLSearchParams({
      action: "query",
      format: "json",
      formatversion: "2",
      redirects: "1",
      prop: "revisions|pageimages|description|info",
      rvprop: "content",
      rvslots: "main",
      rvsection: "0",
      piprop: "thumbnail",
      pithumbsize: "320",
      pilicense: "any",
      inprop: "url",
      titles: titles.slice(i, i + 50).join("|"),
    });
    // rvsection only works for one page at a time, so for batches the API
    // returns whole articles; the infobox parser only reads the top anyway.
    if (titles.slice(i, i + 50).length > 1) params.delete("rvsection");
    const data = await getJson(`https://en.wikipedia.org/w/api.php?${params}`);
    const q = data?.query || {};
    const alias = new Map();
    for (const n of q.normalized || []) alias.set(n.to, n.from);
    for (const r of q.redirects || []) alias.set(r.to, alias.get(r.from) || r.from);
    for (const p of q.pages || []) {
      if (p.missing) continue;
      pages.set(alias.get(p.title) || p.title, p);
      pages.set(p.title, p);
    }
    await sleep(300);
  }
  return pages;
}

// The US release date (or the first one listed) as YYYY-MM-DD. Only used for
// films missing from the US release calendar — the calendar's date wins.
function releaseDateFromInfobox(fields) {
  const label = parseUSReleaseDate(fields.released || fields.release_date);
  const d = label ? new Date(`${label} 12:00 UTC`) : null;
  return d && !isNaN(d) ? d.toISOString().slice(0, 10) : null;
}

async function buildYear(year, today) {
  const [world, american] = [await fetchWikitext(`${year} in film`), await fetchWikitext(`List of American films of ${year}`)];
  const worldTop = parseTopTable(world, /==\s*Highest-grossing films[^=]*==([\s\S]*?)(?:\n==[^=]|$)/i);
  const domesticTop = parseTopTable(american, /==\s*Box office\s*==([\s\S]*?)(?:\n==[^=]|$)/i);
  const calendar = parseYear(american, year).filter((f) => f.date <= `${year}-12-31`);
  console.log(`${year}: ${worldTop.length} worldwide, ${domesticTop.length} domestic, ${calendar.length} calendar films`);

  const targets = [...new Set([...worldTop, ...domesticTop, ...calendar].map((f) => f.linkTarget))];
  const pages = await fetchPages(targets);

  const films = new Map(); // pageid → film
  const add = (linkTarget, extra) => {
    const page = pages.get(linkTarget);
    if (!page || !/\bfilm\b/i.test(page.description || "")) return null;
    let film = films.get(page.pageid);
    if (!film) {
      const fields = parseInfobox(page.revisions?.[0]?.slots?.main?.content || "");
      const budget = parseBudgetUSD(cleanWikitext(fields.budget));
      film = {
        id: String(page.pageid),
        title: plainText(page.title.replace(/\s*\((?:\d{4} )?(?:[a-z ]+ )?film\)$/i, "")),
        pageTitle: page.title,
        pageUrl: page.fullurl || "",
        poster: page.thumbnail?.source || null,
        releaseDate: releaseDateFromInfobox(fields),
        distributor: cleanWikitext(fields.distributor).split(/[;,]/)[0].replace(/\s*\([^)]*\)/g, "").trim() || null,
        budgetLow: budget?.low ?? null,
        budgetHigh: budget?.high ?? null,
        budgetText: cleanWikitext(fields.budget) || null,
        country: cleanWikitext(fields.country) || null,
        worldwideGross: parseBoxOfficeUSD(cleanWikitext(fields.gross)),
        domesticGross: null,
        worldwideRank: null,
        domesticRank: null,
        playing: false,
        sources: [],
      };
      films.set(page.pageid, film);
    }
    Object.assign(film, extra);
    return film;
  };

  for (const f of worldTop) {
    const film = add(f.linkTarget, { worldwideRank: f.rank });
    if (!film) continue;
    // the yearly table is updated more often than each film's infobox
    if (f.gross && f.gross > (film.worldwideGross || 0)) film.worldwideGross = f.gross;
    if (f.playing) film.playing = true;
  }
  for (const f of domesticTop) {
    const film = add(f.linkTarget, { domesticRank: f.rank, domesticGross: f.gross });
    if (film && f.playing) film.playing = true;
  }
  for (const f of calendar) {
    const page = pages.get(f.linkTarget);
    if (!page) continue;
    const existing = films.get(page.pageid);
    const film = existing || add(f.linkTarget, {});
    if (!film) continue;
    // the calendar lists US openings, earliest first (limited before wide)
    if (!film.calendarDate) film.releaseDate = film.calendarDate = f.date;
    if (!film.distributor) film.distributor = f.studio || null;
    // A calendar film only stays if it's big-budget (or was already a top grosser).
    if (!existing && !(film.budgetHigh >= MIN_BUDGET)) films.delete(page.pageid);
  }

  // American films only. No country in the infobox: trust the American list.
  const onAmericanList = new Set(
    [...domesticTop, ...calendar].map((f) => pages.get(f.linkTarget)?.pageid).filter(Boolean),
  );
  for (const [id, f] of films) {
    const isUS = f.country ? /United States|\bU\.?S\.?A?\b|American/i.test(f.country) : onAmericanList.has(id);
    if (!isUS) films.delete(id);
  }
  // Streaming-first films have no theatrical breakeven to track.
  for (const [id, f] of films) if (STREAMERS.test(f.distributor || "")) films.delete(id);
  // A calendar row can link to an older film of the same name — only keep
  // films that actually opened (or open) in this year.
  const list = [...films.values()].filter((f) => !f.releaseDate || f.releaseDate.startsWith(String(year)));
  // A gross that's less than the domestic gross is a stale infobox.
  for (const f of list) if (f.domesticGross && !(f.worldwideGross >= f.domesticGross)) f.worldwideGross = f.domesticGross;
  // Films not out yet show as "opens …"; a gross on one is a typo.
  for (const f of list) if (f.releaseDate && f.releaseDate > today) f.worldwideGross = null;
  // Out for a week with no gross at all: a streaming release the distributor
  // check missed (the infobox lists a production company instead).
  const tracked = list.filter(
    (f) => f.worldwideGross || !f.releaseDate || f.releaseDate > today || daysSince(f.releaseDate, today) < 7,
  );

  const ranked = tracked
    .sort((a, b) => (b.worldwideGross || 0) - (a.worldwideGross || 0) || (b.budgetHigh || 0) - (a.budgetHigh || 0))
    .slice(0, MAX_FILMS);
  for (const f of ranked) {
    delete f.sources;
    delete f.calendarDate;
    delete f.country;
  }
  return ranked;
}

async function main() {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const thisYear = now.getUTCFullYear();
  const years = process.argv.slice(2).map(Number).filter(Boolean);
  if (!years.length) years.push(thisYear - 1, thisYear);

  mkdirSync(OUT_DIR, { recursive: true });
  for (const year of years) {
    const films = await buildYear(year, today);
    // A near-empty result means a page's format changed — keep the old file.
    if (films.filter((f) => f.worldwideGross).length < 5) {
      console.error(`${year}: only ${films.length} films — not overwriting`);
      process.exitCode = 1;
      continue;
    }
    const file = path.join(OUT_DIR, `${year}.json`);
    writeFileSync(file, JSON.stringify({ year, generatedAt: now.toISOString(), films }, null, 2) + "\n");
    console.log(`Wrote ${films.length} films to ${file}`);
    for (const f of films) {
      const b = f.budgetHigh ? `$${Math.round(((f.budgetLow + f.budgetHigh) / 2) / 1e6)}M budget` : "no budget";
      const g = f.worldwideGross ? `$${Math.round(f.worldwideGross / 1e6)}M` : "—";
      console.log(`  ${f.releaseDate || "????-??-??"}  ${f.title}  ${g}  (${b})${f.playing ? " †" : ""}`);
    }
    await sleep(300);
  }

  // keep the year list the page offers in step with the files on disk
  const index = path.join(OUT_DIR, "index.json");
  let known = [];
  try {
    known = JSON.parse(readFileSync(index, "utf8")).years || [];
  } catch (e) {
    // first run
  }
  const all = [...new Set([...known, ...years])].sort((a, b) => b - a);
  writeFileSync(index, JSON.stringify({ years: all }, null, 2) + "\n");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
