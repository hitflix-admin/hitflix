import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";
import { OSCARS_IMAGE, oscarsStaticHtml, oscarsStructuredData } from "./src/oscarsSeo.js";
import { CURRENT_YEAR, OSCAR_YEARS, oscarsPath } from "./src/oscarsConfig.js";

// Every client-side route in main.jsx's ROUTES map, with its own title and
// description — keep this in sync with that map when adding a game.
const ROUTE_META = [
  {
    path: "/games/daily",
    title: "Daily Movie — Guess the Featured Movie | Hitflix",
    description:
      "Guess the featured Oscar-nominated movie in 5 tries. Its genre is revealed upfront as a clue, and each guess is scored on year, director, country, cast, runtime, and Oscar nominations. A new movie every day.",
    entry: "src/DailyGame.jsx",
  },
  {
    path: "/games/daily-oscar-edition",
    title: "Daily Movie (Oscar Edition) — Guess the Oscar Winner | Hitflix",
    description:
      "Guess the Oscar-winning movie in 5 tries. Its genre and the category it won are revealed upfront as clues. A new movie every day.",
    entry: "src/OscarWinnerGame.jsx",
  },
  {
    path: "/games/faceoff",
    title: "Faceoff — Box Office Head-to-Head Game | Hitflix",
    description:
      "Pick which of two similar movies made more at the worldwide box office across 5 head-to-head rounds. New matchups every day.",
    entry: "src/Faceoff.jsx",
  },
  {
    path: "/games/faceoff-oscar-edition",
    title: "Faceoff (Oscar Edition) — Oscar Nominations Head-to-Head | Hitflix",
    description:
      "Pick which of two similar movies earned more Oscar nominations across 5 head-to-head rounds. New matchups every day.",
    entry: "src/NominationsFaceoff.jsx",
  },
  {
    path: "/games/who-am-i",
    title: "Who am I? — Guess the Movie from a Quote | Hitflix",
    description:
      "Name the movie from one line of its dialogue in 5 tries. Every wrong guess swaps in a more recognizable line, ending on the movie's most iconic quote. A new movie every day.",
    entry: "src/WhoAmIGame.jsx",
  },
  // one page per ceremony (see src/oscarsConfig.js)
  ...Object.values(OSCAR_YEARS).map((yr) => ({
    path: oscarsPath(yr.year),
    oscarsYear: yr,
    title: `The ${yr.year} Academy Awards Central — Oscar Odds, Frontrunners & News | Hitflix`,
    description: `Everything about the ${yr.number}th Academy Awards on ${yr.dateLabel.replace(/^\w+, /, "")}: every category's frontrunners with live prediction-market odds, key dates, the awards-season race, Oscar news, and an Oscar Pick 'Em to play with friends.`,
    entry: "src/OscarsHub.jsx",
  })),
];
const HOME_ENTRY = "src/App.jsx";

// The games used to live at these flat paths, before moving under /games/ —
// redirect each to its new home so anything already shared or indexed under
// the old URL still lands correctly.
const OLD_PATH_REDIRECTS = {
  "/daily": "/games/daily",
  "/oscar-winner": "/games/daily-oscar-edition",
  "/faceoff": "/games/faceoff",
  "/nominations-faceoff": "/games/faceoff-oscar-edition",
  // Briefly deployed under the plural slug before this was made consistent
  // with the singular "Oscar Edition" used everywhere else in the app.
  "/games/faceoff-oscars-edition": "/games/faceoff-oscar-edition",
  // always the current ceremony's page
  "/oscars": oscarsPath(CURRENT_YEAR),
};

function redirectHtml(toPath) {
  const url = `https://hitflix.club${toPath}`;
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="refresh" content="0; url=${url}" />
    <link rel="canonical" href="${url}" />
    <title>Redirecting… | Hitflix</title>
  </head>
  <body>
    <p>This page has moved. <a href="${url}">Continue to ${url}</a>.</p>
  </body>
</html>
`;
}

// GitHub Pages has no server-side routing. The old fix (copy index.html to
// 404.html) makes an unknown path still load the app, but GitHub Pages
// returns that response with an HTTP 404 status — search engines treat a 404
// status as "this page doesn't exist" regardless of what's rendered
// client-side, and every page also shared the homepage's own canonical/og:url,
// which told them to fold /games/daily etc. into the homepage instead of
// indexing them separately. Generating a real <route>/index.html for each
// known route (which GitHub Pages serves as a normal 200) with its own title,
// meta description, canonical link, and og:url fixes both problems — the
// client bundle is identical either way, main.jsx picks the page from the
// real URL.
// The built stylesheet is tiny (under 1 KB) but as a separate <link
// rel="stylesheet"> it still blocks first render on its own network
// round-trip. Inlining it into a <style> tag removes that request entirely.
function inlineStylesheet(html, outDir) {
  return html.replace(
    /<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/,
    (match, href) => {
      const cssPath = path.join(outDir, href.replace(/^\//, ""));
      const css = fs.readFileSync(cssPath, "utf8");
      return `<style>${css}</style>`;
    },
  );
}

// main.jsx picks its route component via React.lazy(() => import(...)), so the
// browser doesn't even start fetching that route's JS chunk until the shared
// entry chunk has downloaded AND executed AND reached that import() call —
// an extra sequential round-trip that a throttled mobile connection feels
// much more than a fast one. Since every route already gets its own
// pre-rendered HTML file (below, for SEO), that's also the right place to
// tell the browser about the exact chunk that page needs, via
// <link rel="modulepreload">, so it starts fetching in parallel with the
// entry chunk instead of waiting to discover it at runtime. oscarAwards.json
// (366KB) deliberately isn't part of any route's synchronous import graph —
// see movieData.js — so it's never preloaded here either.
function collectChunkKeys(manifest, key, seen = new Set()) {
  if (seen.has(key)) return seen;
  seen.add(key);
  for (const dep of manifest[key]?.imports || []) {
    if (dep !== "index.html") collectChunkKeys(manifest, dep, seen);
  }
  return seen;
}

function modulePreloadTags(manifest, entryKey) {
  const keys = collectChunkKeys(manifest, entryKey);
  return [...keys]
    .map((k) => manifest[k]?.file)
    .filter(Boolean)
    .map((file) => `<link rel="modulepreload" href="/${file}" />`)
    .join("\n    ");
}

// Each /oscars/<year> page gets more than a title: most AI crawlers don't run
// JavaScript, so the page's content (frontrunners, odds, dates, FAQ,
// headlines) is written into the HTML from dist/oscars/<year>.json, along
// with its own structured data, share image and ivory background. See
// src/oscarsSeo.js.
function oscarsPage(html, outDir, yr) {
  let data = null;
  try {
    data = JSON.parse(fs.readFileSync(path.join(outDir, "oscars", `${yr.year}.json`), "utf8"));
  } catch (e) {
    // no data file: the page still gets its own structured data and FAQ
  }
  const ld = JSON.stringify(oscarsStructuredData(yr, data), null, 2).replace(/</g, "\\u003c");
  html = html.replace(
    /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
    `<script type="application/ld+json">\n${ld}\n    </script>`,
  );
  html = html.split("https://hitflix.club/hitflix-social.png").join(OSCARS_IMAGE);
  html = html.replace('name="theme-color" content="#141414"', 'name="theme-color" content="#FBF8F1"');
  html = html.replace(
    "</head>",
    `    <style>body{background:#FBF8F1}.osc-static{display:none}</style>\n  </head>`,
  );
  html = html.replace('<div id="root"></div>', `<div id="root">\n${oscarsStaticHtml(yr, data)}\n</div>`);

  // Every year's page is in the sitemap, dated the day its data was last
  // built — so crawlers revisit the current year, and past years show as
  // settled.
  const sitemapPath = path.join(outDir, "sitemap.xml");
  const loc = `https://hitflix.club${oscarsPath(yr.year)}`;
  const day = (data?.generatedAt || new Date().toISOString()).slice(0, 10);
  let sitemap = fs.readFileSync(sitemapPath, "utf8");
  const entry = new RegExp(`(<loc>${loc.replace(/[.]/g, "\\.")}</loc>\\s*<lastmod>)[^<]*(</lastmod>)`);
  sitemap = entry.test(sitemap)
    ? sitemap.replace(entry, `$1${day}$2`)
    : sitemap.replace(
        "</urlset>",
        `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${day}</lastmod>\n    <changefreq>${
          yr.year === CURRENT_YEAR ? "daily" : "yearly"
        }</changefreq>\n    <priority>${yr.year === CURRENT_YEAR ? "0.9" : "0.6"}</priority>\n  </url>\n</urlset>`,
      );
  fs.writeFileSync(sitemapPath, sitemap);
  return html;
}

function spaRoutes() {
  return {
    name: "spa-routes",
    closeBundle() {
      const outDir = "dist";
      const manifest = JSON.parse(fs.readFileSync(path.join(outDir, ".vite/manifest.json"), "utf8"));

      const template = inlineStylesheet(
        fs.readFileSync(path.join(outDir, "index.html"), "utf8"),
        outDir,
      );
      const homeHtml = template.replace("</head>", `    ${modulePreloadTags(manifest, HOME_ENTRY)}\n  </head>`);
      fs.writeFileSync(path.join(outDir, "index.html"), homeHtml);

      // Unknown paths (typos, old links not covered by the redirects below)
      // still fall back to the SPA shell, which resolves to the homepage.
      fs.writeFileSync(path.join(outDir, "404.html"), homeHtml);

      const homeTitle = template.match(/<title>([^<]*)<\/title>/)[1];
      const homeDescription = template.match(/name="description"\s+content="([^"]*)"/)[1];

      for (const route of ROUTE_META) {
        let html = template.split(homeTitle).join(route.title);
        html = html.split(homeDescription).join(route.description);
        html = html.replace('href="https://hitflix.club/"', `href="https://hitflix.club${route.path}"`);
        html = html.replace('content="https://hitflix.club/"', `content="https://hitflix.club${route.path}"`);
        html = html.replace('"url": "https://hitflix.club/"', `"url": "https://hitflix.club${route.path}"`);
        html = html.replace("</head>", `    ${modulePreloadTags(manifest, route.entry)}\n  </head>`);
        if (route.oscarsYear) html = oscarsPage(html, outDir, route.oscarsYear);

        const dir = path.join(outDir, route.path);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, "index.html"), html);
      }

      for (const [oldPath, newPath] of Object.entries(OLD_PATH_REDIRECTS)) {
        const dir = path.join(outDir, oldPath);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, "index.html"), redirectHtml(newPath));
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), spaRoutes()],
  base: "/",
  build: {
    sourcemap: true,
    manifest: true,
  },
});
