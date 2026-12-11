// Fixed facts behind the /oscars hub, shared by the page (OscarsHub.jsx) and
// its nightly data build (scripts/build-oscars-data.mjs). Kept free of
// imports so the build script can load it in Node.
//
// Roll over to the next ceremony by updating CEREMONY, KEY_DATES and
// SEASON_RESULTS; the categories rarely change.

export const CEREMONY = {
  number: 99,
  year: 2027,
  // 7:00 PM ET, Sunday March 14, 2027 (Dolby Theatre, ABC). Daylight saving
  // time starts that morning, so 7 PM is EDT (UTC-4) = 23:00 UTC.
  startsAt: "2027-03-14T23:00:00Z",
  nominationsAt: "2027-01-21T13:30:00Z", // 8:30 AM ET, Thursday Jan 21
  dateLabel: "Sunday, March 14, 2027",
  host: "Conan O'Brien",
  network: "ABC",
  venue: "Dolby Theatre",
  city: "Hollywood, Los Angeles",
};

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

// The strip under the hero. `at` is the day (America/New_York) it happens.
export const KEY_DATES = [
  { at: "2026-12-15", label: "Academy shortlists" },
  { at: "2027-01-03", label: "Critics Choice Awards" },
  { at: "2027-01-11", until: "2027-01-15", label: "Nomination voting" },
  { at: "2027-01-21", label: "Nominations announced", major: true },
  { at: "2027-02-25", until: "2027-03-04", label: "Final voting" },
  { at: "2027-02-28", label: "The Actor Awards" },
  { at: "2027-03-14", label: "The 99th Oscars", major: true },
];

// "The road to March": precursor results, newest last. Update by hand as the
// season goes; an entry with no result shows as upcoming.
export const SEASON_RESULTS = [
  { at: "2026-11-30", award: "Gotham Awards · Best Feature", result: "The Invite" },
  { at: "2026-12-01", award: "New York Film Critics Circle · Best Film", result: "You Can See Everything" },
  { at: "2026-12-02", award: "National Board of Review · Best Film", result: "Project Hail Mary" },
  { at: "2026-12-04", award: "Critics Choice nominations", result: "The Odyssey leads with a record 19" },
  { at: "2026-12-06", award: "Los Angeles Film Critics · Best Film", result: "Possible Love" },
  { at: "2026-12-07", award: "Golden Globe nominations", result: "The Odyssey leads with 9" },
  { at: "2027-01-03", award: "Critics Choice Awards", result: null },
];
