// Words about an /oscars/<year> page that both people and crawlers read,
// built from that year's config and public/oscars/<year>.json. Used by the
// page (the FAQ section) and by the build (vite.config.js), which writes the
// same content as plain HTML and structured data into
// dist/oscars/<year>/index.html — most AI crawlers don't run
// JavaScript, so without that the page would be empty to them. Keeping one
// source means the FAQ text on the page always matches the FAQ schema.
//
// Import-free apart from oscarsConfig.js so Node (the build) can load it.

import { OSCAR_CATEGORIES, oscarsPath, seasonResults } from "./oscarsConfig.js";
import { breadcrumbs } from "./siteSeo.js";

export const SITE = "https://hitflix.club";
export const OSCARS_IMAGE = `${SITE}/oscars-social.png`;
export const pageUrl = (yr) => `${SITE}${oscarsPath(yr.year)}`;

// The year's dates in words, all America/New_York.
export function dateText(yr) {
  const fmt = (iso, opts) => new Date(iso).toLocaleDateString("en-US", { timeZone: "America/New_York", ...opts });
  return {
    nomsLong: fmt(yr.nominationsAt, { weekday: "long", month: "long", day: "numeric", year: "numeric" }),
    nomsTime: new Date(yr.nominationsAt).toLocaleTimeString("en-US", {
      timeZone: "America/New_York",
      hour: "numeric",
      minute: "2-digit",
    }).replace("AM", "a.m.").replace("PM", "p.m."),
    nomsShort: fmt(yr.nominationsAt, { month: "long", day: "numeric" }),
    nomsCard: fmt(yr.nominationsAt, { weekday: "long", month: "short", day: "numeric" }),
    showShort: fmt(yr.startsAt, { month: "long", day: "numeric" }),
    showCard: `${fmt(yr.startsAt, { weekday: "long", month: "short", day: "numeric" })} · 7 ET`,
  };
}

const pct = (p) => `${Math.round(p)}%`;

function list(items) {
  if (items.length <= 1) return items.join("");
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

export function updatedLabel(data, { long = false } = {}) {
  if (!data?.generatedAt) return null;
  return new Date(data.generatedAt).toLocaleDateString("en-US", {
    timeZone: "America/New_York",
    month: long ? "long" : "short",
    day: "numeric",
    year: "numeric",
  });
}

function contenders(data, catId) {
  return data?.markets?.[catId]?.contenders || [];
}

// "The Odyssey (43%)" for films, "Julianne Moore for Ash (84%)" for people.
function describe(c, cat) {
  const who = cat.kind === "person" && c.film ? `${c.name} for ${c.film}` : c.name;
  return `${who} (${pct(c.pct)})`;
}

export function oscarsFaq(yr, data) {
  const d = dateText(yr);
  const asOf = updatedLabel(data, { long: true });
  const asOfText = asOf ? `As of ${asOf}` : "Right now";
  const faq = [
    {
      q: `When are the ${yr.year} Oscars?`,
      a: `The ${yr.number}th Academy Awards are on ${yr.dateLabel}, live on ${yr.network} at 7 p.m. ET (4 p.m. PT) from the ${yr.venue} in Hollywood. ${yr.host} hosts.`,
    },
    {
      q: `When are the ${yr.year} Oscar nominations announced?`,
      a: `Nominations are announced on ${d.nomsLong}, at ${d.nomsTime} ET. Academy members vote on the nominations from ${yr.nominationVoting}.`,
    },
  ];

  const picture = OSCAR_CATEGORIES.find((c) => c.id === "picture");
  const bp = contenders(data, "picture");
  if (bp.length) {
    const [lead, ...rest] = bp;
    faq.push({
      q: `Who is favored to win Best Picture at the ${yr.year} Oscars?`,
      a: `${asOfText}, prediction markets favor ${describe(lead, picture)} to win Best Picture, followed by ${list(
        rest.slice(0, 3).map((c) => describe(c, picture))
      )}. The official nominees are announced on ${d.nomsShort}.`,
    });
  }

  const leaders = ["director", "actor", "actress", "supporting-actor", "supporting-actress"]
    .map((id) => {
      const cat = OSCAR_CATEGORIES.find((c) => c.id === id);
      const top = contenders(data, id)[0];
      return top ? `${cat.name}: ${describe(top, cat)}` : null;
    })
    .filter(Boolean);
  if (leaders.length) {
    faq.push({
      q: `Who are the frontrunners for Best Director and the acting Oscars?`,
      a: `${asOfText}, the prediction-market favorites are: ${leaders.join("; ")}.`,
    });
  }

  faq.push(
    {
      q: "When does final Oscar voting happen?",
      a: `Final voting runs from ${yr.finalVoting}. Every Academy member can vote in every category in the final round, and the winners are revealed live at the ceremony on ${d.showShort}.`,
    },
    {
      q: "Where do the odds on this page come from?",
      a: `They are the prices on Kalshi's Oscar winner markets, a prediction market where a price of 43 cents means traders put the chance at about 43%. Hitflix refreshes them every day${
        asOf ? ` (last updated ${asOf})` : ""
      }. They are informational only, not betting advice.`,
    },
    {
      q: "What is Oscar Pick 'Em?",
      a: `A free game on Hitflix: pick a winner in each category, start a Pick 'Em group, and share the link with friends. It opens on ${d.nomsShort} when the nominees are announced. Best Picture is worth 5 points, Director and the acting awards 3, and every other category 1. Picks lock when the ceremony starts and the leaderboard updates live on Oscar night.`,
    }
  );
  return faq;
}

/* ---------------- Build-time output ---------------- */

const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const ymdLabel = (ymd) =>
  new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

// schema.org graph: the page, the ceremony as an Event, the FAQ, and the
// Best Picture frontrunners as a ranked list.
export function oscarsStructuredData(yr, data) {
  const OSCARS_URL = pageUrl(yr);
  const modified = data?.generatedAt || undefined;
  const bp = contenders(data, "picture");
  const films = data?.films || {};
  const graph = [
    {
      "@type": "WebPage",
      "@id": `${OSCARS_URL}#page`,
      url: OSCARS_URL,
      name: `The ${yr.year} Academy Awards Central by Hitflix`,
      description: `Frontrunners and prediction-market odds for every category of the ${yr.number}th Academy Awards, key dates, the awards-season race, Oscar news, and Oscar Pick 'Em.`,
      image: OSCARS_IMAGE,
      inLanguage: "en-US",
      dateModified: modified,
      isPartOf: { "@type": "WebSite", name: "Hitflix", url: `${SITE}/` },
      about: { "@id": `${OSCARS_URL}#ceremony` },
      mainEntity: { "@id": `${OSCARS_URL}#faq` },
    },
    {
      "@type": "Event",
      "@id": `${OSCARS_URL}#ceremony`,
      name: `The ${yr.number}th Academy Awards`,
      alternateName: `${yr.year} Oscars`,
      description: `The ${yr.number}th Academy Awards ceremony, honoring films of ${yr.year - 1}, hosted by ${yr.host} and broadcast live on ${yr.network}.`,
      startDate: yr.startsAtLocal,
      eventStatus: "https://schema.org/EventScheduled",
      eventAttendanceMode: "https://schema.org/MixedEventAttendanceMode",
      image: OSCARS_IMAGE,
      location: [
        {
          "@type": "Place",
          name: yr.venue,
          address: {
            "@type": "PostalAddress",
            streetAddress: "6801 Hollywood Blvd",
            addressLocality: "Los Angeles",
            addressRegion: "CA",
            postalCode: "90028",
            addressCountry: "US",
          },
        },
        { "@type": "VirtualLocation", name: `${yr.network} broadcast`, url: "https://abc.com/" },
      ],
      organizer: {
        "@type": "Organization",
        name: "Academy of Motion Picture Arts and Sciences",
        url: "https://www.oscars.org/",
      },
    },
    breadcrumbs([
      ["Hitflix", `${SITE}/`],
      [`${yr.year} Academy Awards Central`, OSCARS_URL],
    ]),
    {
      "@type": "FAQPage",
      "@id": `${OSCARS_URL}#faq`,
      mainEntity: oscarsFaq(yr, data).map(({ q, a }) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    },
  ];
  if (bp.length) {
    graph.push({
      "@type": "ItemList",
      "@id": `${OSCARS_URL}#best-picture`,
      name: `${yr.year} Oscars Best Picture frontrunners`,
      itemListOrder: "https://schema.org/ItemListOrderDescending",
      numberOfItems: bp.length,
      itemListElement: bp.map((c, i) => {
        const f = films[(c.film || c.name).trim().toLowerCase()];
        return {
          "@type": "ListItem",
          position: i + 1,
          item: {
            "@type": "Movie",
            name: f?.title || c.name,
            ...(f?.pageUrl ? { sameAs: f.pageUrl } : {}),
            ...(f?.poster ? { image: f.poster } : {}),
          },
        };
      }),
    });
  }
  return { "@context": "https://schema.org", "@graph": graph };
}

// The page's content as plain HTML, written inside #root. React replaces it
// as soon as the app loads; it's there for crawlers that don't run
// JavaScript, and it's hidden (by class, in the page's <head>) so visitors
// never see it flash before the real page appears.
export function oscarsStaticHtml(yr, data) {
  const d = dateText(yr);
  const updated = updatedLabel(data, { long: true });
  const out = [];
  out.push(`<main class="osc-static">`);
  out.push(`<h1>The ${yr.year} Academy Awards Central by Hitflix</h1>`);
  out.push(
    `<p>The ${yr.number}th Academy Awards are on ${esc(yr.dateLabel)}, live on ${yr.network} at 7 p.m. ET from the ${yr.venue}, hosted by ${esc(
      yr.host
    )}. Nominations are announced ${d.nomsLong}. This page tracks every category's frontrunners with prediction-market odds, the key dates, the awards-season race and Oscar news.${
      updated ? ` Updated ${updated}.` : ""
    }</p>`
  );

  out.push(`<h2>Frontrunners for the ${yr.year} Oscars</h2>`);
  out.push(
    `<p>Chance to win is the price on Kalshi's Oscar winner markets${updated ? ` as of ${updated}` : ""}. Official nominees arrive ${d.nomsShort}.</p>`
  );
  const noMarket = [];
  for (const cat of OSCAR_CATEGORIES) {
    const cs = contenders(data, cat.id);
    if (!cs.length) {
      noMarket.push(cat.name);
      continue;
    }
    out.push(`<section><h3>${esc(cat.name)}</h3><ol>`);
    for (const c of cs) {
      const who = cat.kind === "person" && c.film ? `${c.name}, ${c.film}` : c.name;
      out.push(`<li>${esc(who)}: ${pct(c.pct)} chance to win</li>`);
    }
    out.push(`</ol></section>`);
  }
  if (noMarket.length) {
    out.push(`<p>No prediction market is open yet for ${esc(list(noMarket))}.</p>`);
  }

  out.push(`<h2>Key dates</h2><ul>`);
  for (const k of yr.keyDates) {
    out.push(`<li>${esc(k.label)}: ${ymdLabel(k.at)}${k.until ? ` to ${ymdLabel(k.until)}` : ""}</li>`);
  }
  out.push(`</ul>`);

  out.push(`<h2>Awards season results</h2><ul>`);
  for (const r of seasonResults(yr, data)) {
    out.push(`<li>${esc(r.award)} (${ymdLabel(r.at)}): ${esc(r.result || "upcoming")}</li>`);
  }
  out.push(`</ul>`);

  out.push(`<h2>Oscar Pick 'Em</h2>`);
  out.push(
    `<p>Pick a winner in every category, start a Pick 'Em group and share the link with friends. No account needed to join. Opens ${d.nomsShort} with the nominations.</p>`
  );

  if (data?.news?.length) {
    out.push(`<h2>Oscar news</h2><ul>`);
    for (const n of data.news) {
      out.push(`<li><a href="${esc(n.link)}">${esc(n.title)}</a> (${esc(n.source)})</li>`);
    }
    out.push(`</ul>`);
  }

  out.push(`<h2>Frequently asked questions</h2>`);
  for (const { q, a } of oscarsFaq(yr, data)) out.push(`<h3>${esc(q)}</h3><p>${esc(a)}</p>`);

  out.push(
    `<p>An independent fan guide. Hitflix is not affiliated with or endorsed by the Academy of Motion Picture Arts and Sciences. "Oscar" and "Academy Awards" are trademarks of AMPAS. Market odds are informational, not betting advice.</p>`
  );
  out.push(`</main>`);
  return out.join("\n");
}
