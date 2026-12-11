// Fixed facts behind the /oscars hub, shared by the page (OscarsHub.jsx), its
// nightly data build (scripts/build-oscars-data.mjs) and the site build
// (vite.config.js). Kept free of imports so Node can load it.
//
// Every ceremony has its own permanent page, /oscars/<year>, with its own
// entry in OSCAR_YEARS below and its own data file, public/oscars/<year>.json.
// The nightly build only refreshes CURRENT_YEAR, so once the next year
// becomes current, the previous page and its data stay as the record.
// /oscars always forwards to CURRENT_YEAR.
//
// To roll over to a new ceremony: add its entry to OSCAR_YEARS, set
// CURRENT_YEAR to it, and run the data build once to create its data file.

export const CURRENT_YEAR = 2027;

// Pick 'Em scoring weight: Picture 5, Director and the four acting awards 3,
// everything else 1. `big` marks the Big Eight shown first everywhere.
// `kind` says whether contenders are people (who get a film line) or films.
// `match` finds the category from a Kalshi "Oscar Winner: …" event title.
export const OSCAR_CATEGORIES = [
  { id: "picture", name: "Best Picture", short: "Picture", points: 5, big: true, kind: "film", match: [/best picture/] },
  { id: "director", name: "Director", short: "Director", points: 3, big: true, kind: "person", match: [/best director/] },
  { id: "actor", name: "Actor", short: "Actor", points: 3, big: true, kind: "person", match: [/best actor\s*$/] },
  { id: "actress", name: "Actress", short: "Actress", points: 3, big: true, kind: "person", match: [/best actress\s*$/] },
  { id: "supporting-actor", name: "Supporting Actor", short: "Supp. Actor", points: 3, big: true, kind: "person", match: [/supporting actor/] },
  { id: "supporting-actress", name: "Supporting Actress", short: "Supp. Actress", points: 3, big: true, kind: "person", match: [/supporting actress/] },
  { id: "original-screenplay", name: "Original Screenplay", short: "Orig. Screenplay", points: 1, big: true, kind: "film", match: [/original screenplay/] },
  { id: "adapted-screenplay", name: "Adapted Screenplay", short: "Adapt. Screenplay", points: 1, big: true, kind: "film", match: [/adapted screenplay/] },
  { id: "animated-feature", name: "Animated Feature", short: "Animated", points: 1, kind: "film", match: [/animated feature/] },
  { id: "international-feature", name: "International Feature", short: "International", points: 1, kind: "film", match: [/international feature/] },
  { id: "documentary-feature", name: "Documentary Feature", short: "Documentary", points: 1, kind: "film", match: [/documentary feature/] },
  { id: "cinematography", name: "Cinematography", short: "Cinematography", points: 1, kind: "film", match: [/cinematography/] },
  { id: "film-editing", name: "Film Editing", short: "Editing", points: 1, kind: "film", match: [/editing/] },
  { id: "original-score", name: "Original Score", short: "Score", points: 1, kind: "film", match: [/original score/] },
  { id: "original-song", name: "Original Song", short: "Song", points: 1, kind: "film", match: [/original song/] },
  { id: "sound", name: "Sound", short: "Sound", points: 1, kind: "film", match: [/best sound\s*$/] },
  { id: "production-design", name: "Production Design", short: "Production", points: 1, kind: "film", match: [/production design/] },
  { id: "costume-design", name: "Costume Design", short: "Costume", points: 1, kind: "film", match: [/costume/] },
  { id: "makeup-hairstyling", name: "Makeup and Hairstyling", short: "Makeup", points: 1, kind: "film", match: [/makeup/] },
  { id: "visual-effects", name: "Visual Effects", short: "Visual Effects", points: 1, kind: "film", match: [/visual effects/] },
  { id: "casting", name: "Casting", short: "Casting", points: 1, kind: "film", match: [/casting/] },
  { id: "animated-short", name: "Animated Short", short: "Anim. Short", points: 1, kind: "film", match: [/animated short/] },
  { id: "live-action-short", name: "Live Action Short", short: "Live Short", points: 1, kind: "film", match: [/live action short/] },
  { id: "documentary-short", name: "Documentary Short", short: "Doc. Short", points: 1, kind: "film", match: [/documentary short/] },
];

// Each year: the ceremony's facts, the key-dates strip under the hero (`at`
// is the day, America/New_York, it happens), and "The road to March".
const KEY_DATES_2027 = [
  { at: "2026-12-15", label: "Academy shortlists" },
  { at: "2027-01-03", label: "Critics Choice Awards" },
  { at: "2027-01-11", until: "2027-01-15", label: "Nomination voting" },
  { at: "2027-01-21", label: "Nominations announced", major: true },
  { at: "2027-02-25", until: "2027-03-04", label: "Final voting" },
  { at: "2027-02-28", label: "The Actor Awards" },
  { at: "2027-03-14", label: "The 99th Oscars", major: true },
];

// "The road to March": precursor results, oldest first.
//
// An entry with `wiki` fills in by itself: the nightly data build
// (scripts/build-oscars-data.mjs) reads that Wikipedia page once the day has
// come and takes the first bold (winning) entry under the link to the
// category's own article — the format every awards page uses. Before then,
// or if the page isn't updated yet, it shows as upcoming. A `result` typed
// here always wins, so a wrong or late Wikipedia read can be overridden by
// hand. `kind: "person"` shows "Name (Film)".
const SEASON_2027 = [
  { at: "2026-11-30", award: "Gotham Awards · Best Feature", result: "The Invite" },
  { at: "2026-12-01", award: "New York Film Critics Circle · Best Film", result: "You Can See Everything" },
  { at: "2026-12-02", award: "National Board of Review · Best Film", result: "Project Hail Mary" },
  { at: "2026-12-04", award: "Critics Choice nominations", result: "The Odyssey leads with a record 19" },
  { at: "2026-12-06", award: "Los Angeles Film Critics · Best Film", result: "Possible Love" },
  { at: "2026-12-07", award: "Golden Globe nominations", result: "The Odyssey leads with 9" },
  {
    at: "2027-01-03",
    award: "Critics Choice Awards · Best Picture",
    wiki: { page: "32nd Critics' Choice Awards", category: "Critics' Choice Movie Award for Best Picture" },
  },
  {
    at: "2027-01-10",
    award: "Golden Globes · Best Drama",
    wiki: { page: "84th Golden Globe Awards", category: "Golden Globe Award for Best Motion Picture – Drama" },
  },
  {
    at: "2027-01-10",
    award: "Golden Globes · Best Musical or Comedy",
    wiki: { page: "84th Golden Globe Awards", category: "Golden Globe Award for Best Motion Picture – Musical or Comedy" },
  },
  {
    at: "2027-01-30",
    award: "Directors Guild · Feature Film",
    wiki: {
      page: "79th Directors Guild of America Awards",
      category: "Directors Guild of America Award for Outstanding Directing – Feature Film",
      kind: "person",
    },
  },
  {
    at: "2027-02-13",
    award: "Writers Guild · Original Screenplay",
    wiki: { page: "79th Writers Guild of America Awards", category: "Writers Guild of America Award for Best Original Screenplay" },
  },
  {
    at: "2027-02-13",
    award: "Writers Guild · Adapted Screenplay",
    wiki: { page: "79th Writers Guild of America Awards", category: "Writers Guild of America Award for Best Adapted Screenplay" },
  },
  {
    at: "2027-02-21",
    award: "BAFTA · Best Film",
    wiki: { page: "80th British Academy Film Awards", category: "BAFTA Award for Best Film" },
  },
  {
    at: "2027-02-27",
    award: "Producers Guild · Theatrical Motion Picture",
    wiki: {
      page: "38th Producers Guild of America Awards",
      category: "Producers Guild of America Award for Best Theatrical Motion Picture",
    },
  },
  {
    at: "2027-02-28",
    award: "The Actor Awards · Cast in a Motion Picture",
    wiki: { page: "33rd Actor Awards", category: "Actor Award for Outstanding Performance by a Cast in a Motion Picture" },
  },
];

export const OSCAR_YEARS = {
  2027: {
    year: 2027,
    number: 99,
    // 7:00 PM ET, Sunday March 14, 2027. Daylight saving time starts that
    // morning, so 7 PM is EDT (UTC-4) = 23:00 UTC.
    startsAt: "2027-03-14T23:00:00Z",
    startsAtLocal: "2027-03-14T19:00:00-04:00",
    nominationsAt: "2027-01-21T13:30:00Z", // 8:30 AM ET
    dateLabel: "Sunday, March 14, 2027",
    host: "Conan O'Brien",
    network: "ABC",
    venue: "Dolby Theatre",
    nominationVoting: "January 11 to 15",
    finalVoting: "February 25 to March 4, 2027",
    keyDates: KEY_DATES_2027,
    season: SEASON_2027,
  },
};

export const YEARS = Object.keys(OSCAR_YEARS).map(Number).sort((a, b) => b - a);
export const getOscarYear = (year) => OSCAR_YEARS[year] || null;
// trailing slash: GitHub Pages serves every page at its folder URL and
// 301-redirects the bare form there, so links and canonical URLs use it too
export const oscarsPath = (year = CURRENT_YEAR) => `/oscars/${year}/`;

// One stable key per entry, shared by the build and the page.
export const seasonKey = (r) => `${r.at}|${r.award}`;

// Every entry with its result: typed here first, else what the nightly
// build read from Wikipedia (data.season), else null (upcoming).
export function seasonResults(yr, data) {
  return yr.season.map((r) => ({
    ...r,
    result: r.result ?? data?.season?.[seasonKey(r)]?.result ?? null,
  }));
}
