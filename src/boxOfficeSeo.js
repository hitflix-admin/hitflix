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
// worldwide gross; the at-a-glance table above them lists every film tracked.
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

const REPORT_CSS = `
  *{box-sizing:border-box}
  body{margin:0;background:#141414;color:#E7E9EC;font:16px/1.65 Montserrat,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
  main{max-width:720px;margin:0 auto;padding:28px 20px 64px}
  a{color:#6E99D4}
  .crumbs{font-size:13px;color:#8D96A3;margin-bottom:22px}
  .crumbs a{color:#8D96A3}
  h1{font-size:30px;line-height:1.2;margin:0 0 8px;font-weight:800}
  .meta{color:#8D96A3;font-size:13.5px;margin:0 0 22px}
  h2{font-size:21px;line-height:1.3;margin:40px 0 10px;font-weight:700;scroll-margin-top:16px}
  h3{font-size:19px;line-height:1.3;margin:34px 0 8px;scroll-margin-top:16px}
  p{margin:0 0 12px}
  .answer{font-size:17px}
  dl{display:grid;grid-template-columns:max-content 1fr;gap:4px 16px;margin:12px 0 0;padding:14px 16px;background:#1E1E1E;border-radius:4px;font-size:14px}
  dt{color:#8D96A3}
  dd{margin:0;font-variant-numeric:tabular-nums}
  table{width:100%;border-collapse:collapse;font-size:14px;margin:12px 0;font-variant-numeric:tabular-nums}
  th,td{text-align:left;padding:8px 6px;border-bottom:1px solid rgba(231,233,236,.1);vertical-align:top}
  th{color:#8D96A3;font-weight:600;font-size:12.5px}
  td.n,th.n{text-align:right;white-space:nowrap}
  .wrap{overflow-x:auto}
  .note{color:#8D96A3;font-size:13.5px}
  footer{margin-top:48px;padding-top:18px;border-top:1px solid rgba(231,233,236,.1);color:#8D96A3;font-size:13px}
  @media (max-width:430px){.p{display:none}h1{font-size:25px}h2{font-size:19px}h3{font-size:17px}dl{grid-template-columns:1fr}dd{margin-bottom:6px}}
`;

const slug = (s) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-");

// The whole report page. `head` is the shared analytics/fonts markup from
// index.html, so the report counts visits like every other page.
export function reportHtml(data, today, head = "") {
  const year = data.year;
  const url = `${SITE}${reportPath(year)}`;
  const title = reportTitle(year);
  const sum = yearSummary(data, today);
  const updated = dateLabel(easternDay(data.generatedAt));
  const description = `Estimated breakeven points for the ${sum.tracked} biggest movies of ${year}, and whether each one made its money back at the box office. Updated daily.`;

  const sections = [];
  const faq = [];
  const biggest = sum.rows
    .filter((r) => r.s.released && r.film.worldwideGross)
    .sort((a, b) => b.film.worldwideGross - a.film.worldwideGross)
    .slice(0, REPORT_SECTIONS);
  const hasSection = new Set(biggest.map((r) => r.film.id));
  for (const { film, s } of biggest) {
    const question = filmQuestion(film, s);
    const answer = filmAnswer(film, s, today).filter(Boolean);
    faq.push({ question, answer: answer.join(" ") });
    sections.push(
      [
        `<section>`,
        `<h3 id="${slug(film.title)}">${esc(question)}</h3>`,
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

  const table = [
    `<div class="wrap"><table><thead><tr><th>Movie</th><th class="n">Worldwide gross</th><th class="n">Breakeven</th><th class="n p">Progress</th><th>Verdict</th></tr></thead><tbody>`,
    ...sum.rows.map(
      ({ film, s }) =>
        `<tr><td>${hasSection.has(film.id) ? `<a href="#${slug(film.title)}">${esc(film.title)}</a>` : esc(film.title)}</td><td class="n">${
          s.released ? usd(film.worldwideGross, 1) : "—"
        }</td><td class="n">${s.breakeven ? usd(s.breakeven, 1) : "—"}</td><td class="n p">${
          s.released && s.breakeven ? pct(s.progress) : "—"
        }</td><td>${esc(s.label)}</td></tr>`,
    ),
    `</tbody></table></div>`,
  ].join("\n");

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
        publisher: { "@id": `${SITE}/#org` },
        isPartOf: { "@id": `${SITE}/#website` },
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
    <meta name="theme-color" content="#141414" />
    ${head}
    <link rel="icon" type="image/png" href="/favicon.png" />
    <link rel="canonical" href="${url}" />
    <title>${esc(title)} | Hitflix</title>
    <meta name="description" content="${esc(description)}" />
    <meta name="robots" content="index, follow" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="Hitflix" />
    <meta property="og:url" content="${url}" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:image" content="${SITE}/hitflix-social.png" />
    <meta property="article:modified_time" content="${esc(data.generatedAt)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <script type="application/ld+json">
${JSON.stringify(ld, null, 2).replace(/</g, "\\u003c")}
    </script>
    <style>${REPORT_CSS}</style>
  </head>
  <body>
    <main>
      <nav class="crumbs"><a href="/">Hitflix</a> › <a href="${TRACKER_PATH}">Box Office Tracker</a></nav>
      <article>
        <h1>${esc(title)}</h1>
        <p class="meta">Updated <time datetime="${esc(data.generatedAt)}">${esc(updated)}</time> · Hitflix estimates, recalculated every day from the box office figures on Wikipedia</p>
        <p class="answer">${esc(summarySentence(data, sum))}</p>
        <p>Combined, the released films have grossed ${esc(usdWords(sum.total))} worldwide. Each movie's breakeven point is estimated at ${BREAKEVEN_MULTIPLIER}× its reported production budget. That's the film industry's rule of thumb for covering the theaters' cut of ticket sales plus marketing. Follow the numbers live on the <a href="${TRACKER_PATH}">Hitflix Box Office Tracker</a>.</p>
        <h2 id="at-a-glance">${esc(`The biggest movies of ${year} at a glance`)}</h2>
        ${table}
        <h2 id="the-ten-biggest">${esc(`The ${REPORT_SECTIONS} biggest movies of ${year}, one by one`)}</h2>
        <p>Ranked by worldwide gross so far.</p>
        ${sections.join("\n")}
        <h2 id="how-breakeven-is-estimated">How is a movie's breakeven point estimated?</h2>
        ${METHOD.map((p) => `<p>${esc(p)}</p>`).join("\n        ")}
      </article>
      <footer>
        <p>Figures as of ${esc(updated)}. Grosses and budgets are from Wikipedia, which cites Box Office Mojo, The Numbers and the trade press; breakeven points and verdicts are Hitflix's estimates, not studio figures. Hitflix is an independent movie site with no ads, and has no ties to any studio.</p>
        <p><a href="/">Hitflix</a> · <a href="${TRACKER_PATH}">Box Office Tracker</a></p>
      </footer>
    </main>
  </body>
</html>
`;
}

