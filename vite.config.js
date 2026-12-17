import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";
import { OSCARS_IMAGE, oscarsStaticHtml, oscarsStructuredData } from "./src/oscarsSeo.js";
import { CURRENT_YEAR, OSCAR_YEARS, oscarsPath } from "./src/oscarsConfig.js";
import { GAME_PATHS, SITE, SITE_PAGES, pageStaticHtml, pageStructuredData } from "./src/siteSeo.js";
import {
  TRACKER_PAGE,
  reportHtml,
  reportPath,
  trackerStaticHtml,
  trackerStructuredData,
} from "./src/boxOfficeSeo.js";

// Every client-side route in main.jsx's ROUTES map. Titles, descriptions and
// the words written into each page's HTML live in src/siteSeo.js (games) and
// src/oscarsSeo.js (the Oscars pages) — keep this in sync with main.jsx when
// adding a page. Paths end in "/": GitHub Pages serves each page from its
// folder and 301-redirects the bare URL there, so canonical links, the
// sitemap and internal links all use the folder form.
const GAME_ENTRIES = {
  "/games/daily/": "src/DailyGame.jsx",
  "/games/daily-oscar-edition/": "src/OscarWinnerGame.jsx",
  "/games/faceoff/": "src/Faceoff.jsx",
  "/games/faceoff-oscar-edition/": "src/NominationsFaceoff.jsx",
  "/games/who-am-i/": "src/WhoAmIGame.jsx",
};
const ROUTE_META = [
  ...GAME_PATHS.map((p) => ({ ...SITE_PAGES[p], entry: GAME_ENTRIES[p], daily: true })),
  // one page per ceremony (see src/oscarsConfig.js)
  ...Object.values(OSCAR_YEARS).map((yr) => ({
    path: oscarsPath(yr.year),
    oscarsYear: yr,
    title: `The ${yr.year} Academy Awards Central: Oscar Odds & News | Hitflix`,
    description: `Odds and frontrunners for every category of the ${yr.number}th Academy Awards (${yr.dateLabel.replace(
      /^\w+, /,
      "",
    )}), plus key dates, the awards-season race, Oscar news and Pick 'Em.`,
    entry: "src/OscarsHub.jsx",
  })),
  { ...TRACKER_PAGE, entry: "src/BoxOfficeTracker.jsx", boxOffice: true },
];
const HOME_ENTRY = "src/App.jsx";

// The games used to live at these flat paths, before moving under /games/ —
// redirect each to its new home so anything already shared or indexed under
// the old URL still lands correctly.
const OLD_PATH_REDIRECTS = {
  "/daily": "/games/daily/",
  "/oscar-winner": "/games/daily-oscar-edition/",
  "/faceoff": "/games/faceoff/",
  "/nominations-faceoff": "/games/faceoff-oscar-edition/",
  // Briefly deployed under the plural slug before this was made consistent
  // with the singular "Oscar Edition" used everywhere else in the app.
  "/games/faceoff-oscars-edition": "/games/faceoff-oscar-edition/",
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
function oscarsPage(outDir, yr) {
  let data = null;
  try {
    data = JSON.parse(fs.readFileSync(path.join(outDir, "oscars", `${yr.year}.json`), "utf8"));
  } catch (e) {
    // no data file: the page still gets its own structured data and FAQ
  }
  return { data, ld: oscarsStructuredData(yr, data), staticHtml: oscarsStaticHtml(yr, data) };
}

// Ivory look for an Oscars page's HTML before the app loads.
function oscarsLook(html) {
  html = html.replace('name="theme-color" content="#141414"', 'name="theme-color" content="#FBF8F1"');
  html = html.replace(
    "</head>",
    `    <style>body{background:#FBF8F1}</style>\n  </head>`,
  );
  return html;
}

const attr = (v) => String(v).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

// One page's HTML from the shared template: its own title, description,
// canonical URL, share image, structured data, and — inside #root, hidden by
// class and replaced by the app once it loads — its content as plain HTML for
// crawlers that don't run JavaScript.
function applyPage(template, homeTitle, homeDescription, page) {
  const url = `${SITE}${page.path}`;
  let html = template.split(homeTitle).join(attr(page.title));
  html = html.split(homeDescription).join(attr(page.description));
  html = html.replace(`href="${SITE}/"`, `href="${url}"`); // canonical
  html = html.replace(`content="${SITE}/"`, `content="${url}"`); // og:url
  html = html.split(`${SITE}/hitflix-social.png`).join(`${SITE}${page.image}`);
  html = html.replace(
    /(<meta property="og:image" [^>]*\/>)/,
    `$1\n    <meta property="og:image:width" content="1200" />\n    <meta property="og:image:height" content="630" />\n    <meta property="og:image:alt" content="${attr(page.title)}" />`,
  );
  const ld = JSON.stringify(page.ld, null, 2).replace(/</g, "\\u003c");
  html = html.replace(
    /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
    `<script type="application/ld+json">\n${ld}\n    </script>`,
  );
  html = html.replace("</head>", `    <style>.seo-static,.osc-static{display:none}</style>\n  </head>`);
  return html.replace('<div id="root"></div>', `<div id="root">\n${page.staticHtml}\n</div>`);
}

// public/box-office/<year>.json, newest year first (see
// scripts/build-box-office.mjs). Years whose file is missing are skipped.
function boxOfficeData(outDir) {
  const byYear = {};
  let years = [];
  try {
    years = JSON.parse(fs.readFileSync(path.join(outDir, "box-office", "index.json"), "utf8")).years;
  } catch (e) {
    return { years: [], byYear };
  }
  for (const y of years) {
    try {
      byYear[y] = JSON.parse(fs.readFileSync(path.join(outDir, "box-office", `${y}.json`), "utf8"));
    } catch (e) {
      // skipped
    }
  }
  return { years: years.filter((y) => byYear[y]).sort((a, b) => b - a), byYear };
}

function sitemapXml(entries) {
  const urls = entries
    .map(
      (e) =>
        `  <url>\n    <loc>${SITE}${e.path}</loc>\n    <lastmod>${e.lastmod}</lastmod>\n    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority}</priority>\n  </url>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

function spaRoutes() {
  return {
    name: "spa-routes",
    closeBundle() {
      const outDir = "dist";
      const manifest = JSON.parse(fs.readFileSync(path.join(outDir, ".vite/manifest.json"), "utf8"));
      const today = new Date().toISOString().slice(0, 10);

      const template = inlineStylesheet(
        fs.readFileSync(path.join(outDir, "index.html"), "utf8"),
        outDir,
      );
      const homeTitle = template.match(/<title>([^<]*)<\/title>/)[1];
      const homeDescription = template.match(/name="description"\s+content="([^"]*)"/)[1];

      const home = SITE_PAGES["/"];
      const homeHtml = applyPage(template, homeTitle, homeDescription, {
        ...home,
        ld: pageStructuredData(home),
        staticHtml: pageStaticHtml(home),
      }).replace("</head>", `    ${modulePreloadTags(manifest, HOME_ENTRY)}\n  </head>`);
      fs.writeFileSync(path.join(outDir, "index.html"), homeHtml);

      // Unknown paths (typos, old links not covered by the redirects below)
      // still fall back to the SPA shell, which resolves to the homepage.
      fs.writeFileSync(path.join(outDir, "404.html"), homeHtml);

      // The homepage and games change every day (new puzzles); each Oscars
      // page is dated by its data, so past years read as settled.
      const sitemap = [{ path: "/", lastmod: today, changefreq: "daily", priority: "1.0" }];

      for (const route of ROUTE_META) {
        let page;
        if (route.boxOffice) {
          const bo = boxOfficeData(outDir);
          const latest = bo.years[0] && bo.byYear[bo.years[0]];
          page = {
            ...route,
            ld: trackerStructuredData(latest),
            staticHtml: trackerStaticHtml(latest, today, bo.years),
          };
          sitemap.push({ path: route.path, lastmod: latest?.generatedAt?.slice(0, 10) || today, changefreq: "daily", priority: "0.8" });
        } else if (route.oscarsYear) {
          const o = oscarsPage(outDir, route.oscarsYear);
          page = { ...route, image: OSCARS_IMAGE.replace(SITE, ""), ld: o.ld, staticHtml: o.staticHtml };
          const current = route.oscarsYear.year === CURRENT_YEAR;
          sitemap.push({
            path: route.path,
            lastmod: o.data?.generatedAt?.slice(0, 10) || today,
            changefreq: current ? "daily" : "yearly",
            priority: current ? "0.9" : "0.6",
          });
        } else {
          page = { ...route, ld: pageStructuredData(route), staticHtml: pageStaticHtml(route) };
          sitemap.push({ path: route.path, lastmod: today, changefreq: "daily", priority: "0.9" });
        }
        let html = applyPage(template, homeTitle, homeDescription, page);
        if (route.oscarsYear) html = oscarsLook(html);
        html = html.replace("</head>", `    ${modulePreloadTags(manifest, route.entry)}\n  </head>`);

        const dir = path.join(outDir, route.path);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, "index.html"), html);
      }

      // Each year's breakeven report: a plain article written entirely here,
      // with no app bundle. Not linked from the site's menus, but in the
      // sitemap (and llms.txt) so search engines and AI assistants find it.
      const bo = boxOfficeData(outDir);
      const head = template.match(/<!-- Google tag[\s\S]*?<\/script>\s*<script>[\s\S]*?<\/script>/)?.[0] || "";
      const logoFile = manifest["src/assets/hitflix-logo-transparent.png"]?.file;
      const logo = logoFile ? `/${logoFile}` : "";
      for (const year of bo.years) {
        const data = bo.byYear[year];
        const dir = path.join(outDir, reportPath(year));
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, "index.html"), reportHtml(data, today, head, logo));
        sitemap.push({
          path: reportPath(year),
          lastmod: data.generatedAt.slice(0, 10),
          changefreq: year >= new Date().getUTCFullYear() - 1 ? "daily" : "monthly",
          priority: "0.7",
        });
      }

      fs.writeFileSync(path.join(outDir, "sitemap.xml"), sitemapXml(sitemap));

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
