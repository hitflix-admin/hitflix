// What the homepage and each game say about themselves, in words, for both
// people and crawlers. One source for three things:
//
//   - the visible "About" section at the bottom of each page (AboutSection.jsx)
//   - the same text written into the page's HTML at build time (vite.config.js),
//     because most AI crawlers don't run JavaScript and would otherwise see an
//     empty page
//   - the page's structured data (schema.org), whose FAQ must match what's
//     visible on the page
//
// Import-free so Node (the build) can load it. Keep titles under ~60
// characters and descriptions under ~160, or search results cut them off.

export const SITE = "https://hitflix.club";
export const SITE_NAME = "Hitflix";

const FREE = "Yes. Every game is free, with no ads and nothing to buy. You can play without an account; signing in saves your stats and streaks across devices.";
const RESET = "A new puzzle goes live every day at midnight US Eastern time, and everyone gets the same one that day.";

export const SITE_PAGES = {
  "/": {
    path: "/",
    title: "Hitflix — Rate Movies, Build Lists, Play Daily Movie Games",
    description:
      "Rate movies, build ranked lists with friends, and play five free daily movie games, from a Wordle-style movie guesser to box office faceoffs. No ads.",
    image: "/hitflix-social.png",
    h1: "Hitflix",
    intro:
      "Hitflix is a free movie club on the web: rate the movies you watch, build ranked lists on your own or with friends, play five daily movie games, follow the Oscars race, and look up any film.",
    sections: [
      {
        h2: "Rate movies your way",
        body: [
          "Score a movie on its writing, performances, visuals and audio, plus how it made you feel. Your ratings stay private. Once enough people rate a film, it gets a Hitflix score: the average of everyone's ratings.",
        ],
      },
      {
        h2: "Build movie lists",
        body: [
          "Make ranked or unranked lists like \"Top 10 of the 2000s\" or \"Movies to Watch with Friends,\" with optional honorable mentions. Share a list by link, or invite friends to add, remove and reorder movies together.",
        ],
      },
      {
        h2: "Five daily movie games",
        list: [
          "Daily Movie: a Wordle-style game where you guess the day's movie in 5 tries.",
          "Daily Movie (Oscar Edition): the same game, with an Oscar-winning movie.",
          "Faceoff: pick which movie made more at the box office, 5 rounds.",
          "Faceoff (Oscar Edition): pick which movie earned more Oscar nominations.",
          "Who am I?: name the movie from one line of its dialogue.",
        ],
      },
    ],
    faq: [
      {
        q: "Is Hitflix free?",
        a: "Yes. Hitflix is completely free, with no ads, no paywall and no premium tier.",
      },
      {
        q: "Do I need an account?",
        a: "No. Without an account your lists, ratings and game progress are saved in your browser. A free account syncs them across devices and lets you add friends and share lists.",
      },
      {
        q: "Is there a Wordle for movies?",
        a: "Yes: Daily Movie on Hitflix is a Wordle-style movie game. You get 5 tries to guess the day's movie, and each guess shows how close you are on year, director, studio, runtime, box office, Oscar nominations and cast.",
      },
      {
        q: "Can other people see my ratings?",
        a: "No. Individual ratings are never shown to anyone else. They only count, anonymously, toward each movie's average Hitflix score.",
      },
    ],
  },

  "/games/daily/": {
    path: "/games/daily/",
    game: "Daily Movie",
    accent: "#6E99D4",
    title: "Daily Movie — A Wordle-Style Movie Guessing Game | Hitflix",
    description:
      "Guess today's movie in 5 tries. Each guess shows how close you are on year, director, studio, runtime, box office, Oscar noms and cast. New movie daily.",
    image: "/social/daily.png",
    h1: "Daily Movie",
    intro:
      "Daily Movie is a free, Wordle-style guessing game: name the day's featured movie in 5 tries. The movie's genre is your first clue, and every guess tells you how close you are.",
    sections: [
      {
        h2: "How to play",
        list: [
          "Guess any movie. Each guess is compared to the answer on year, director, studio, runtime, box office and Oscar nominations.",
          "Green means a match, amber means partly right (like a shared studio), and arrows tell you whether the answer's number is higher or lower.",
          "Cast members your guesses share with the answer appear at the top as you find them.",
          "After 4 guesses you can reveal a plot hint for your last try.",
        ],
      },
      {
        h2: "Where the movies come from",
        body: [
          "The featured movie is one of the ten biggest US box office hits of a year from the last 45 years, so it's a film most people have heard of. Your guesses can be any movie on Wikipedia.",
        ],
      },
    ],
    faq: [
      { q: "When does the Daily Movie change?", a: RESET },
      { q: "How many guesses do I get?", a: "Five. After four guesses, a plot hint unlocks to help with your last one." },
      { q: "Is Daily Movie free?", a: FREE },
    ],
  },

  "/games/daily-oscar-edition/": {
    path: "/games/daily-oscar-edition/",
    game: "Daily Movie (Oscar Edition)",
    accent: "#BF945C",
    title: "Guess the Oscar Winner — Daily Movie Oscar Edition | Hitflix",
    description:
      "Guess the Oscar-winning movie in 5 tries. Its genre and the category it won are revealed upfront as clues. A new movie every day.",
    image: "/social/daily-oscar-edition.png",
    h1: "Daily Movie (Oscar Edition)",
    intro:
      "Daily Movie (Oscar Edition) is a free daily guessing game for film buffs: name the Oscar-winning movie in 5 tries. You start with two clues, its genre and the Oscar category it won.",
    sections: [
      {
        h2: "How to play",
        list: [
          "Guess any movie. Each guess is compared to the answer on year, director, studio, runtime, box office and Oscar nominations.",
          "Green means a match, amber means partly right, and arrows point toward the answer's number.",
          "Cast members your guesses share with the answer appear at the top as you find them.",
          "After 4 guesses you can reveal a plot hint for your last try.",
        ],
      },
      {
        h2: "Where the movies come from",
        body: ["Every answer won at least one competitive Academy Award. Your guesses can be any movie on Wikipedia."],
      },
    ],
    faq: [
      { q: "When does the Oscar Edition change?", a: RESET },
      {
        q: "How is it different from Daily Movie?",
        a: "The answer is always an Oscar winner, and you're told which category it won before your first guess, along with its genre.",
      },
      { q: "Is it free?", a: FREE },
    ],
  },

  "/games/faceoff/": {
    path: "/games/faceoff/",
    game: "Faceoff",
    accent: "#BF5CB8",
    title: "Faceoff — Box Office Head-to-Head Game | Hitflix",
    description:
      "Pick which of two similar movies made more at the worldwide box office across 5 head-to-head rounds. New matchups every day.",
    image: "/social/faceoff.png",
    h1: "Faceoff",
    intro:
      "Faceoff is a free daily box office game: two movies go head to head, and you pick the one that made more money worldwide. Five rounds, scored out of 100%.",
    sections: [
      {
        h2: "How to play",
        list: [
          "Each round shows two movies from a similar genre.",
          "Pick the one with the bigger worldwide box office gross.",
          "After you pick, both grosses are revealed. Five rounds make a game.",
        ],
      },
      {
        h2: "Where the movies come from",
        body: ["Matchups are drawn from each year's ten highest-grossing movies worldwide, going back about 60 years."],
      },
    ],
    faq: [
      { q: "When do new matchups come out?", a: RESET },
      { q: "Is it worldwide or US box office?", a: "Worldwide gross, as reported on Wikipedia." },
      { q: "Is Faceoff free?", a: FREE },
    ],
  },

  "/games/faceoff-oscar-edition/": {
    path: "/games/faceoff-oscar-edition/",
    game: "Faceoff (Oscar Edition)",
    accent: "#5CBF63",
    title: "Faceoff (Oscar Edition) — Oscar Nominations Game | Hitflix",
    description:
      "Pick which of two similar movies earned more Oscar nominations across 5 head-to-head rounds. New matchups every day.",
    image: "/social/faceoff-oscar-edition.png",
    h1: "Faceoff (Oscar Edition)",
    intro:
      "Faceoff (Oscar Edition) is a free daily Oscars trivia game: two movies go head to head, and you pick the one with more Academy Award nominations. Five rounds, scored out of 100%.",
    sections: [
      {
        h2: "How to play",
        list: [
          "Each round shows two Oscar-nominated movies from a similar genre.",
          "Pick the one that earned more Academy Award nominations.",
          "After you pick, both counts are revealed. Five rounds make a game.",
        ],
      },
    ],
    faq: [
      { q: "When do new matchups come out?", a: RESET },
      { q: "Do wins count, or nominations?", a: "Nominations: every category a movie was nominated in, whether or not it won." },
      { q: "Is it free?", a: FREE },
    ],
  },

  "/games/who-am-i/": {
    path: "/games/who-am-i/",
    game: "Who am I?",
    accent: "#5CB8BF",
    title: "Who am I? — Guess the Movie from a Quote | Hitflix",
    description:
      "Name the movie from one line of its dialogue in 5 tries. Each miss swaps in a more famous line, ending on its most iconic quote. New movie daily.",
    image: "/social/who-am-i.png",
    h1: "Who am I?",
    intro:
      "Who am I? is a free daily movie quote game: name the movie from a single line of its dialogue. Each wrong guess swaps in a more recognizable line, ending on the movie's most iconic quote.",
    sections: [
      {
        h2: "How to play",
        list: [
          "Read the line and guess the movie it's from.",
          "A wrong guess reveals the next, easier line. You have 5 guesses in all.",
          "The last line is the movie's most famous quote.",
        ],
      },
      {
        h2: "Where the movies come from",
        body: ["Movies come from each year's biggest US box office hits plus pop-culture favorites."],
      },
    ],
    faq: [
      { q: "When does Who am I? change?", a: RESET },
      { q: "How many guesses do I get?", a: "Five, and every wrong guess shows you an easier line from the same movie." },
      { q: "Is it free?", a: FREE },
    ],
  },
};

export const GAME_PATHS = Object.keys(SITE_PAGES).filter((p) => SITE_PAGES[p].game);

/* ---------------- Build-time output ---------------- */

const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

// The page as plain HTML, written inside #root. Hidden by class (in the
// page's <head>) and replaced by the app as soon as it loads.
export function pageStaticHtml(page) {
  const out = [`<main class="seo-static">`, `<h1>${esc(page.h1)}</h1>`, `<p>${esc(page.intro)}</p>`];
  for (const s of page.sections) {
    out.push(`<h2>${esc(s.h2)}</h2>`);
    for (const p of s.body || []) out.push(`<p>${esc(p)}</p>`);
    if (s.list) out.push(`<ul>${s.list.map((li) => `<li>${esc(li)}</li>`).join("")}</ul>`);
  }
  out.push(`<h2>Questions</h2>`);
  for (const { q, a } of page.faq) out.push(`<h3>${esc(q)}</h3><p>${esc(a)}</p>`);
  const games = GAME_PATHS.filter((p) => p !== page.path);
  out.push(`<h2>${page.game ? "More games on Hitflix" : "Play"}</h2><ul>`);
  for (const p of games) {
    out.push(`<li><a href="${SITE}${p}">${esc(SITE_PAGES[p].game)}</a>: ${esc(SITE_PAGES[p].description)}</li>`);
  }
  if (page.game) out.push(`<li><a href="${SITE}/">Hitflix</a>: rate movies and build movie lists.</li>`);
  out.push(`</ul></main>`);
  return out.join("\n");
}

const ORG = {
  "@type": "Organization",
  "@id": `${SITE}/#org`,
  name: SITE_NAME,
  url: `${SITE}/`,
  logo: `${SITE}/favicon.png`,
};
const WEBSITE = {
  "@type": "WebSite",
  "@id": `${SITE}/#website`,
  name: SITE_NAME,
  alternateName: "Hitflix Movie Club",
  url: `${SITE}/`,
  publisher: { "@id": `${SITE}/#org` },
};

function faqPage(page, url) {
  return {
    "@type": "FAQPage",
    "@id": `${url}#faq`,
    mainEntity: page.faq.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  };
}

export function breadcrumbs(items) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map(([name, url], i) => ({ "@type": "ListItem", position: i + 1, name, item: url })),
  };
}

export function pageStructuredData(page) {
  const url = `${SITE}${page.path}`;
  const image = `${SITE}${page.image}`;
  const free = { "@type": "Offer", price: "0", priceCurrency: "USD" };
  const graph = page.game
    ? [
        {
          "@type": "WebApplication",
          "@id": `${url}#app`,
          name: page.game,
          url,
          image,
          description: page.intro,
          applicationCategory: "GameApplication",
          operatingSystem: "Any (web browser)",
          isAccessibleForFree: true,
          offers: free,
          isPartOf: { "@id": `${SITE}/#website` },
          publisher: { "@id": `${SITE}/#org` },
        },
        breadcrumbs([
          [SITE_NAME, `${SITE}/`],
          [page.game, url],
        ]),
        faqPage(page, url),
        WEBSITE,
        ORG,
      ]
    : [
        WEBSITE,
        ORG,
        {
          "@type": "WebApplication",
          "@id": `${SITE}/#app`,
          name: SITE_NAME,
          url,
          image,
          description: page.intro,
          applicationCategory: "EntertainmentApplication",
          operatingSystem: "Any (web browser)",
          isAccessibleForFree: true,
          offers: free,
          featureList: [
            "Movie ratings with a Hitflix score",
            "Ranked and collaborative movie lists",
            ...GAME_PATHS.map((p) => `${SITE_PAGES[p].game} daily game`),
            "2027 Academy Awards hub with odds and news",
            "Movie search and information lookup",
          ],
          publisher: { "@id": `${SITE}/#org` },
        },
        faqPage(page, url),
      ];
  return { "@context": "https://schema.org", "@graph": graph };
}
