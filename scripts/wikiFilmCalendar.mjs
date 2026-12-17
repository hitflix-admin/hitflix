// Parses the release calendar on Wikipedia's "List of American films of
// {year}" pages: quarterly tables (January–March, …) where each row is one
// film — opening date, title, production company, cast and crew. Shared by
// build-upcoming-releases.mjs (the homepage's "Coming to Theaters") and
// build-box-office.mjs (the /box-office tracker).

export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

// Wikitext → readable text: drop refs/templates, keep link labels.
export function plainText(s) {
  return s
    .replace(/\{\{[^{}]*\}\}/g, "")
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/g, "$1")
    .replace(/'{2,}/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function stripRefs(s) {
  return s.replace(/<ref[^>]*\/>/g, "").replace(/<ref[^>]*>[\s\S]*?<\/ref>/g, "");
}

// Splits a table row into its cells. Rows mix one-cell-per-line ("| a\n| b")
// with inline cells ("| a || b"), and attribute prefixes ("rowspan=2 | x").
export function rowCells(row) {
  const cells = [];
  for (const line of row.split("\n")) {
    const m = line.match(/^\s*([|!])(.*)$/);
    if (!m || m[2].startsWith("}") || m[2].startsWith("-")) continue;
    for (const part of m[2].split(/\|\||!!/)) {
      // "attrs | content" — but not a "|" inside [[link|label]] or {{tmpl|x}}
      const attr = part.match(/^([^[{|]*?=[^[{|]*?)\|(?!\|)([\s\S]*)$/);
      cells.push({ header: m[1] === "!", attrs: attr ? attr[1] : "", text: (attr ? attr[2] : part).trim() });
    }
  }
  return cells;
}

// One quarterly table → [{ date, linkTarget, title, studio, crew }]
function parseQuarterTable(table, year) {
  const films = [];
  let month = null;
  let day = null;
  for (const raw of table.split(/\n\|-[^\n]*/).slice(1)) {
    const row = stripRefs(raw);
    let cells = rowCells(row);

    // Leading month cell (spans the whole month). Read from its visible
    // letters ("D<br>E<br>C…") — the aria-label and data-sort-value are
    // hand-typed and have had typos ("Decmber", June sorted as "03").
    const monthCell = cells.find((c) => c.header && /<span/.test(c.text));
    if (monthCell) {
      const letters = monthCell.text.replace(/<[^>]+>/g, "").replace(/\s/g, "").toUpperCase();
      const idx = MONTHS.findIndex((m) => m.toUpperCase() === letters);
      if (idx >= 0) month = idx;
      cells = cells.filter((c) => c !== monthCell);
    }
    // Leading day cell: '''2'''
    const dayMatch = cells[0]?.text.match(/^'''\s*(\d{1,2})\s*'''$/);
    if (dayMatch) {
      day = parseInt(dayMatch[1], 10);
      cells = cells.slice(1);
    }
    if (month == null || day == null || cells.length < 2) continue;

    const titleCell = cells[0].text;
    const link = titleCell.match(/\[\[([^\]|#]+)(?:\|([^\]]+))?\]\]/);
    if (!link) continue; // no article of its own → not a major release
    films.push({
      date: `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
      linkTarget: link[1].trim(),
      title: plainText(link[2] || link[1]),
      studio: plainText(cells[1].text),
      crew: cells[2] ? plainText(cells[2].text) : "",
    });
  }
  return films;
}

export function parseYear(wikitext, year) {
  const films = [];
  // (an editors' <!-- comment --> can sit between the heading and the table)
  const quarterRe = /==\s*(?:January|April|July|October)[^=\n]*==\s*\n(?:\s*<!--[\s\S]*?-->\s*\n)*(\{\|[\s\S]*?\n\|\})/g;
  for (const m of wikitext.matchAll(quarterRe)) films.push(...parseQuarterTable(m[1], year));
  return films;
}
