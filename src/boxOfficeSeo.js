// Words for the /box-office tracker and its yearly breakeven reports, for
// both people and crawlers:
//
//   - the tracker's "How it works" text and FAQ (BoxOfficeTracker.jsx), also
//     written into its HTML at build time (vite.config.js) with structured
//     data that has to match what's visible
//   - each year's report, /box-office/<year>/did-the-biggest-movies-break-even/:
//     a plain article built entirely at build time from
//     public/box-office/<year>.json, one section per film, each headed by the
//     question people actually ask ("Did The Odyssey break even?", "What is
//     the Avengers: Doomsday breakeven point?") and answered in its first
//     sentence. It's left out of the site's menus but listed in the sitemap
//     and llms.txt, so search engines and AI assistants can find and cite it.
//
// Import-free apart from the shared model, so Node (the build) can load it.

import { SITE, SITE_NAME, breadcrumbs } from "./siteSeo.js";
import { BREAKEVEN_MULTIPLIER, budgetLabel, easternDay, pct, statusOf, usd, usdWords } from "./boxOffice.js";

export const TRACKER_PATH = "/box-office/";
export const reportPath = (year) => `/box-office/${year}/did-the-biggest-movies-break-even/`;
export const reportTitle = (year) => `Did the biggest movies of ${year} break even?`;

export const TRACKER_PAGE = {
  path: TRACKER_PATH,
  title: "Box Office Tracker: Movie Breakeven Points | Hitflix",
  description:
    "Has it broken even yet? Estimated breakeven points for the year's biggest movies, and how close each one's worldwide box office has come. Updated daily.",
  image: "/hitflix-social.png",
  h1: "Box Office Tracker",
  intro:
    "How close is each of the year's biggest movies to making its money back? Hitflix estimates a breakeven point for every major release and tracks its worldwide box office against it, updated every day.",
};

export const METHOD = [
  `The breakeven point is an estimate: ${BREAKEVEN_MULTIPLIER}× the movie's reported production budget, the rule of thumb the film business uses for theatrical releases.`,
  "Why more than the budget? Theaters keep about half of what you pay for a ticket (more abroad, especially in China), and studios usually spend another half to a full budget on worldwide marketing. The studio's share of ticket sales has to cover both before a movie is in the black.",
  "Budgets and grosses come from Wikipedia, which cites Box Office Mojo, The Numbers and the trades. Where a budget is a range, the middle of the range is used. Money from streaming and home video comes later and isn't counted, so a movie that falls short in theaters can still turn a profit.",
];

export const TRACKER_FAQ = [
  {
    q: "How do you work out a movie's breakeven point?",
    a: `We multiply its reported production budget by ${BREAKEVEN_MULTIPLIER}. That rule of thumb covers the share of ticket sales theaters keep and a typical worldwide marketing spend, neither of which studios publish.`,
  },
  {
    q: "Which movies are included?",
    a: "American movies only: the year's biggest American releases worldwide and in the US, plus every wide release with a reported budget of $90 million or more, so expensive misses show up too. International films and streaming-first releases aren't included.",
  },
  {
    q: "How often is it updated?",
    a: "Every day. Grosses lag a few days behind the weekend reports while Wikipedia catches up.",
  },
  {
    q: "Does \"short of breakeven\" mean a movie lost money?",
    a: "Not necessarily. This only counts the theatrical run. Streaming and home video money can make up a shortfall later, and a studio's real costs can differ from the reported budget.",
  },
];

/* ---------------- shared helpers ---------------- */

const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const dateLabel = (ymd, opts = { month: "long", day: "numeric", year: "numeric" }) =>
  ymd ? new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", ...opts }) : "";

/* ---------------- per-film questions and answers ---------------- */

// "$132–186 million" (one unit when both ends share it)
function budgetRangeWords(f) {
  const lo = usdWords(f.budgetLow);
  const hi = usdWords(f.budgetHigh);
  const unit = (w) => w.split(" ")[1];
  return unit(lo) === unit(hi) ? `${lo.split(" ")[0]}–${hi.replace("$", "")}` : `${lo}–${hi.replace("$", "")}`;
}

// The report's per-film sections cover the year's 10 biggest movies by
// worldwide gross; the summary at the top counts every film tracked.
export const REPORT_SECTIONS = 10;

// The heading: the question people type into a search box or an assistant.
export function filmQuestion(film, s) {
  if (s.key === "upcoming" || s.key === "climbing") return `What is the ${film.title} breakeven point?`;
  return `Did ${film.title} break even?`;
}

// The answer, first sentence first. Plain text (no HTML).
export function filmAnswer(film, s, today) {
  const t = film.title;
  const gross = usdWords(film.worldwideGross);
  const be = usdWords(s.breakeven);
  const budget =
    film.budgetLow === film.budgetHigh
      ? `its reported ${usdWords(film.budgetLow)} production budget`
      : `the middle of its reported ${budgetRangeWords(film)} production budget`;
  const basis = `${BREAKEVEN_MULTIPLIER}× ${budget}`;
  const opened = film.releaseDate ? ` after opening on ${dateLabel(film.releaseDate)}` : "";
  switch (s.key) {
    case "upcoming":
      return [
        `The estimated breakeven point for ${t} is about ${be} worldwide: ${basis}.`,
        `${t} opens in US theaters on ${dateLabel(film.releaseDate)}, so it hasn't earned anything yet. This page will track it from opening weekend.`,
      ];
    case "climbing":
      return [
        `The estimated breakeven point for ${t} is about ${be} worldwide (${basis}), and it hasn't reached it yet: it has grossed ${gross}, ${pct(s.progress)} of the way there, and is still in theaters.`,
        `It needs about ${usdWords(s.breakeven - film.worldwideGross)} more to break even${opened ? `, ${s.days} days${opened}` : ""}.`,
      ];
    case "hit":
      return [
        `Yes. ${t} grossed ${gross} worldwide, about ${(film.worldwideGross / s.breakeven).toFixed(1)} times its estimated breakeven point of ${be} (${basis}), so it was a hit in theaters.`,
        s.inTheaters ? `It is still in theaters, so the total is still going up.` : null,
      ];
    case "profit":
      return [
        `Yes, most likely. ${t} grossed ${gross} worldwide, past its estimated breakeven point of ${be} (${basis}), so it should have made money in theaters${s.progress < 1.15 ? ", though not by much" : ""}.`,
        s.inTheaters ? `It is still in theaters, so the total is still going up.` : null,
      ];
    case "close":
      return [
        `Probably not quite. ${t} grossed ${gross} worldwide, ${pct(s.progress)} of its estimated breakeven point of ${be} (${basis}). It fell short in theaters, though later streaming and home video sales may cover the gap.`,
      ];
    case "loss":
      return [
        `No, probably not in theaters. ${t} grossed ${gross} worldwide, only ${pct(s.progress)} of its estimated breakeven point of ${be} (${basis}), about ${usdWords(s.breakeven - film.worldwideGross)} short.`,
      ];
    default:
      return [
        `We can't say. ${t} grossed ${gross} worldwide, but its production budget hasn't been reported, so there's no breakeven estimate for it.`,
      ];
  }
}

const filmFacts = (film, s) =>
  [
    ["Worldwide gross", s.released ? usd(film.worldwideGross) : "Not released yet"],
    ["Estimated breakeven point", s.breakeven ? usd(s.breakeven) : "Unknown"],
    ["Progress to breakeven", s.released && s.breakeven ? pct(s.progress) : "—"],
    ["Production budget", budgetLabel(film)],
    film.domesticGross ? ["US & Canada gross", usd(film.domesticGross)] : null,
    ["US release", dateLabel(film.releaseDate) || "—"],
    film.distributor ? ["Distributor", film.distributor] : null,
    ["Status", `${s.label}${s.inTheaters && s.key !== "climbing" ? " (still in theaters)" : ""}`],
  ].filter(Boolean);

/* ---------------- year summary ---------------- */

export function yearSummary(data, today) {
  const rows = data.films.map((f) => ({ film: f, s: statusOf(f, today) }));
  const count = (...keys) => rows.filter((r) => keys.includes(r.s.key)).length;
  const released = rows.filter((r) => r.s.released);
  const total = released.reduce((n, r) => n + (r.film.worldwideGross || 0), 0);
  return {
    rows,
    tracked: rows.length,
    released: released.length,
    profitable: count("hit", "profit"),
    climbing: count("climbing"),
    short: count("close", "loss"),
    upcoming: count("upcoming"),
    unknown: count("unknown"),
    total,
  };
}

function summarySentence(data, sum) {
  const n = (count, one, many) => `${count} ${count === 1 ? one : many}`;
  const out = [
    `Hitflix tracks ${sum.tracked} of the biggest movies of ${data.year}.`,
    `${sum.profitable} of the ${sum.released} released so far have passed their estimated breakeven point.`,
  ];
  const rest = [];
  if (sum.climbing) rest.push(`${n(sum.climbing, "is", "are")} still in theaters and short of it`);
  if (sum.short) rest.push(`${n(sum.short, "has", "have")} finished ${sum.short === 1 ? "its" : "their"} run without reaching it`);
  if (rest.length) out.push(`${rest.join(", and ")}.`);
  if (sum.unknown) out.push(`${n(sum.unknown, "has", "have")} no reported budget.`);
  if (sum.upcoming) out.push(`${n(sum.upcoming, "more opens", "more open")} before the end of the year.`);
  return out.join(" ");
}

/* ---------------- tracker page: crawler HTML + structured data ---------------- */

export function trackerStaticHtml(data, today, years = []) {
  const out = [`<main class="seo-static">`, `<h1>${esc(TRACKER_PAGE.h1)}</h1>`, `<p>${esc(TRACKER_PAGE.intro)}</p>`];
  if (data) {
    const sum = yearSummary(data, today);
    out.push(`<h2>The biggest movies of ${data.year}</h2>`, `<p>${esc(summarySentence(data, sum))}</p>`);
    out.push(
      `<table><thead><tr><th>Movie</th><th>Worldwide gross</th><th>Estimated breakeven</th><th>Progress</th><th>Status</th></tr></thead><tbody>`,
    );
    for (const { film, s } of sum.rows) {
      out.push(
        `<tr><td>${esc(film.title)}</td><td>${s.released ? usd(film.worldwideGross, 1) : "Opens " + esc(dateLabel(film.releaseDate))}</td><td>${
          s.breakeven ? usd(s.breakeven, 1) : "—"
        }</td><td>${s.released && s.breakeven ? pct(s.progress) : "—"}</td><td>${esc(s.label)}</td></tr>`,
      );
    }
    out.push(`</tbody></table>`);
  }
  out.push(`<h2>How the breakeven point is estimated</h2>`, ...METHOD.map((p) => `<p>${esc(p)}</p>`));
  out.push(`<h2>Questions</h2>`);
  for (const { q, a } of TRACKER_FAQ) out.push(`<h3>${esc(q)}</h3><p>${esc(a)}</p>`);
  if (years.length) {
    out.push(`<h2>Breakeven reports</h2><ul>`);
    for (const y of years) out.push(`<li><a href="${SITE}${reportPath(y)}">${esc(reportTitle(y))}</a></li>`);
    out.push(`</ul>`);
  }
  out.push(`<p><a href="${SITE}/">Hitflix</a>: rate movies, build movie lists and play daily movie games.</p></main>`);
  return out.join("\n");
}

export function trackerStructuredData(data) {
  const url = `${SITE}${TRACKER_PATH}`;
  const graph = [
    {
      "@type": "WebPage",
      "@id": `${url}#page`,
      name: TRACKER_PAGE.title,
      url,
      description: TRACKER_PAGE.description,
      dateModified: data?.generatedAt,
      isPartOf: { "@id": `${SITE}/#website` },
      publisher: { "@id": `${SITE}/#org` },
    },
    breadcrumbs([
      [SITE_NAME, `${SITE}/`],
      ["Box Office Tracker", url],
    ]),
    {
      "@type": "FAQPage",
      "@id": `${url}#faq`,
      mainEntity: TRACKER_FAQ.map(({ q, a }) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    },
  ];
  return { "@context": "https://schema.org", "@graph": graph };
}

/* ---------------- the yearly report ---------------- */

// The reports are published as "The Final Cut by Hitflix": a light
// newspaper look of their own (the way the Oscars hub has its own look),
// so they read as journalism rather than as part of the app. Newsreader
// headlines, Source Serif 4 text, Inter for labels and figures, one ochre
// accent. The Hitflix logo itself never changes; on the light page it's
// shown in black, as on the Oscars hub.
export const BLOG_NAME = "The Final Cut";
const ACCENT = "#8A6414";
const PAPER = "#FBF9F4";
const HEAD = `Newsreader,Georgia,"Times New Roman",serif`;
const SERIF = `"Source Serif 4",Georgia,"Times New Roman",serif`;
const SANS = `Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif`;
const REPORT_FONTS =
  "https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,500;6..72,700;6..72,800&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&family=Inter:wght@500;600;700&display=swap";

// Verdict tag under each film's question, by status
const VERDICT_TONE = { hit: "hit", profit: "hit", climbing: "climb", close: "close", loss: "loss" };

const REPORT_CSS = `
  *{box-sizing:border-box}
  body{margin:0;background:${PAPER};color:#1A1A1A;font:19px/1.7 ${SERIF}}
  main{max-width:700px;margin:0 auto;padding:0 22px 72px}
  a{color:${ACCENT}}
  .mast{border-bottom:3px double #1A1A1A;text-align:center;padding:14px 0 0;margin-bottom:34px}
  .mast-top{display:flex;justify-content:space-between;gap:12px;font:600 11.5px/1.3 ${SANS};letter-spacing:.06em;text-transform:uppercase;color:#555}
  .mast-top a{color:#555;text-decoration:none}
  .mast-name{display:block;font:800 52px/1.05 ${HEAD};letter-spacing:-.01em;color:#1A1A1A;text-decoration:none;margin:14px 0 4px}
  .mast-by{display:inline-flex;align-items:center;gap:7px;font:italic 15px/1 ${HEAD};color:#555;text-decoration:none;margin-bottom:12px}
  .mast-by img{height:22px;width:auto;filter:brightness(0) saturate(100%)}
  .mast-nav{display:flex;justify-content:center;gap:26px;border-top:1px solid #1A1A1A;padding:9px 0;font:600 12px/1 ${SANS};letter-spacing:.08em;text-transform:uppercase}
  .mast-nav a{color:#1A1A1A;text-decoration:none}
  .kicker{font:700 12px/1 ${SANS};letter-spacing:.12em;text-transform:uppercase;color:${ACCENT};margin:0 0 12px}
  h1{font:700 44px/1.1 ${HEAD};letter-spacing:-.015em;margin:0 0 16px}
  .byline{display:flex;flex-wrap:wrap;gap:4px 14px;font:500 13px/1.4 ${SANS};color:#555;padding:12px 0;border-top:1px solid #DDD6C8;border-bottom:1px solid #DDD6C8;margin-bottom:26px}
  .by{color:#1A1A1A;font-weight:700}
  p{margin:0 0 14px}
  .answer{font-size:20px}
  .byline + .answer::first-letter{float:left;font:700 66px/.8 ${HEAD};margin:8px 10px 0 0;color:${ACCENT}}
  h2{font:700 28px/1.2 ${HEAD};margin:46px 0 6px;padding-top:16px;border-top:2px solid #1A1A1A;scroll-margin-top:16px}
  h3{font:700 25px/1.25 ${HEAD};margin:44px 0 8px;scroll-margin-top:16px}
  .verdict{display:inline-block;font:700 11px/1 ${SANS};letter-spacing:.1em;text-transform:uppercase;padding:5px 8px;margin:0 0 12px;border:1px solid currentColor}
  .v-hit{color:#1E6B3A}.v-climb{color:#1F4E8C}.v-close{color:${ACCENT}}.v-loss{color:#9B2C2C}.v-none{color:#666}
  dl{display:grid;grid-template-columns:max-content 1fr;gap:6px 20px;margin:16px 0 0;padding:14px 0;border-top:1px solid #1A1A1A;border-bottom:1px solid #DDD6C8;font:14px/1.4 ${SANS}}
  dt{color:#666}
  dd{margin:0;font-weight:600;font-variant-numeric:tabular-nums}
  .note{font:13px/1.5 ${SANS};color:#777;margin-top:8px}
  .note a{color:#777}
  footer{margin-top:56px;padding-top:16px;border-top:3px double #1A1A1A;font:13.5px/1.6 ${SANS};color:#555}
  footer a{color:#555}
  @media (max-width:430px){main{padding:0 16px 56px}body{font-size:18px}.answer{font-size:19px}.mast-name{font-size:40px}.mast-nav{gap:18px}h1{font-size:33px}h2{font-size:24px}h3{font-size:22px}dl{grid-template-columns:1fr 1fr}}
`;

const slug = (s) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-");

// The whole report page. `head` is the shared analytics markup from
// index.html, so the report counts visits like every other page; `logo` is
// the built Hitflix logo's URL.
export function reportHtml(data, today, head = "", logo = "") {
  const year = data.year;
  const url = `${SITE}${reportPath(year)}`;
  const title = reportTitle(year);
  const sum = yearSummary(data, today);
  const updated = dateLabel(easternDay(data.generatedAt));
  const dateline = dateLabel(easternDay(data.generatedAt), { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  const description = `Estimated breakeven points for the ${sum.tracked} biggest movies of ${year}, and whether each one made its money back at the box office. Updated daily.`;

  const sections = [];
  const faq = [];
  const biggest = sum.rows
    .filter((r) => r.s.released && r.film.worldwideGross)
    .sort((a, b) => b.film.worldwideGross - a.film.worldwideGross)
    .slice(0, REPORT_SECTIONS);
  for (const { film, s } of biggest) {
    const question = filmQuestion(film, s);
    const answer = filmAnswer(film, s, today).filter(Boolean);
    faq.push({ question, answer: answer.join(" ") });
    sections.push(
      [
        `<section>`,
        `<h3 id="${slug(film.title)}">${esc(question)}</h3>`,
        `<p class="verdict v-${VERDICT_TONE[s.key] || "none"}">${esc(s.label)}</p>`,
        `<p class="answer">${esc(answer[0])}</p>`,
        ...answer.slice(1).map((p) => `<p>${esc(p)}</p>`),
        `<dl>${filmFacts(film, s)
          .map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`)
          .join("")}</dl>`,
        film.pageUrl ? `<p class="note">Source: <a href="${esc(film.pageUrl)}" rel="nofollow">${esc(film.pageTitle)} on Wikipedia</a></p>` : "",
        `</section>`,
      ].join("\n"),
    );
  }

  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": `${url}#article`,
        headline: title,
        description,
        url,
        datePublished: `${year}-01-01`,
        dateModified: data.generatedAt,
        author: { "@id": `${SITE}/#org` },
        isPartOf: { "@type": "Blog", name: `${BLOG_NAME} by ${SITE_NAME}`, publisher: { "@id": `${SITE}/#org` } },
        publisher: { "@id": `${SITE}/#org` },
        about: sum.rows.map(({ film }) => ({ "@type": "Movie", name: film.title, sameAs: film.pageUrl || undefined })),
      },
      {
        "@type": "FAQPage",
        "@id": `${url}#faq`,
        mainEntity: faq.map(({ question, answer }) => ({
          "@type": "Question",
          name: question,
          acceptedAnswer: { "@type": "Answer", text: answer },
        })),
      },
      breadcrumbs([
        [SITE_NAME, `${SITE}/`],
        ["Box Office Tracker", `${SITE}${TRACKER_PATH}`],
        [title, url],
      ]),
      { "@type": "Organization", "@id": `${SITE}/#org`, name: SITE_NAME, url: `${SITE}/`, logo: `${SITE}/favicon.png` },
      { "@type": "WebSite", "@id": `${SITE}/#website`, name: SITE_NAME, url: `${SITE}/` },
    ],
  };

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="${PAPER}" />
    ${head}
    <link rel="icon" type="image/png" href="/favicon.png" />
    <link rel="canonical" href="${url}" />
    <title>${esc(title)} | ${BLOG_NAME} by Hitflix</title>
    <meta name="description" content="${esc(description)}" />
    <meta name="robots" content="index, follow" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="${BLOG_NAME} by Hitflix" />
    <meta property="og:url" content="${url}" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:image" content="${SITE}/hitflix-social.png" />
    <meta property="article:modified_time" content="${esc(data.generatedAt)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <script type="application/ld+json">
${JSON.stringify(ld, null, 2).replace(/</g, "\\u003c")}
    </script>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link rel="stylesheet" href="${REPORT_FONTS}" />
    <style>${REPORT_CSS}</style>
  </head>
  <body>
    <main>
      <header class="mast">
        <div class="mast-top"><span>${esc(dateline)}</span><a href="${TRACKER_PATH}">Box Office Tracker</a></div>
        <a class="mast-name" href="${reportPath(year)}">${BLOG_NAME}</a>
        <a class="mast-by" href="/">by ${logo ? `<img src="${esc(logo)}" alt="Hitflix" />` : "Hitflix"}</a>
        <nav class="mast-nav"><a href="${TRACKER_PATH}">Box Office</a><a href="/oscars/">Oscars</a><a href="/">Hitflix</a></nav>
      </header>
      <article>
        <p class="kicker">Box office · Breakeven report</p>
        <h1>${esc(title)}</h1>
        <div class="byline"><span class="by">By Hitflix</span><span>Updated <time datetime="${esc(data.generatedAt)}">${esc(updated)}</time></span><span>Estimates recalculated daily from box office figures on Wikipedia</span></div>
        <p class="answer">${esc(summarySentence(data, sum))}</p>
        <p>Combined, the released films have grossed ${esc(usdWords(sum.total))} worldwide. Each movie's breakeven point is estimated at ${BREAKEVEN_MULTIPLIER}× its reported production budget. That's the film industry's rule of thumb for covering the theaters' cut of ticket sales plus marketing. Follow the numbers live on the <a href="${TRACKER_PATH}">Hitflix Box Office Tracker</a>.</p>
        <h2 id="the-ten-biggest">${esc(`The ${REPORT_SECTIONS} biggest movies of ${year}, one by one`)}</h2>
        <p>Ranked by worldwide gross so far.</p>
        ${sections.join("\n")}
        <h2 id="how-breakeven-is-estimated">How is a movie's breakeven point estimated?</h2>
        ${METHOD.map((p) => `<p>${esc(p)}</p>`).join("\n        ")}
      </article>
      <footer>
        <p>Figures as of ${esc(updated)}. Grosses and budgets are from Wikipedia, which cites Box Office Mojo, The Numbers and the trade press; breakeven points and verdicts are Hitflix's estimates, not studio figures. Hitflix is an independent movie site with no ads, and has no ties to any studio.</p>
        <p>${BLOG_NAME} by <a href="/">Hitflix</a> · <a href="${TRACKER_PATH}">Box Office Tracker</a></p>
      </footer>
    </main>
  </body>
</html>
`;
}

