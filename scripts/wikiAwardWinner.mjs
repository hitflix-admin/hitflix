// Reads the winner of one category from a Wikipedia awards-ceremony page's
// wikitext. Used by build-oscars-data.mjs for "The road to March".
//
// Every awards page (Critics Choice, Golden Globes, the guilds, BAFTA, the
// Actor Awards) heads each category with a link to that award's own article,
// e.g. [[BAFTA Award for Best Film|Best Film]], then lists the nominees with
// the winner first and in bold:
//
//   {{Award category|…|[[BAFTA Award for Best Film|Best Film]]}}
//   * '''''[[One Battle After Another]]'' – [[Adam Somner]], …'''
//   ** ''[[Hamnet (film)|Hamnet]]'' – …
//
// Before the ceremony the same page lists nominees without bold, so there is
// no winner yet and this returns null.

const norm = (s) =>
  s
    .replace(/_/g, " ")
    .replace(/[‐-―]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

// [[Target|Shown]] → Shown, [[Target]] → Target (minus any "(film)" suffix).
function linkTexts(line) {
  const out = [];
  for (const m of line.matchAll(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g)) {
    const shown = (m[2] || m[1].replace(/\s*\([^)]*\)\s*$/, "")).trim();
    if (shown) out.push(shown);
  }
  return out;
}

export function winnerFromWikitext(wikitext, category, kind = "film") {
  if (!wikitext) return null;
  const want = norm(category);
  const lines = wikitext.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const links = [...lines[i].matchAll(/\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g)].map((m) => norm(m[1]));
    if (!links.includes(want)) continue;
    // The winner is the first bold entry within the next few lines, before
    // the next category heading.
    for (let j = i + 1; j < Math.min(i + 8, lines.length); j++) {
      const line = lines[j].trim();
      if (/Award category|^!/.test(line)) break;
      if (!/^\*?\s*'''/.test(line)) continue;
      const names = linkTexts(line.replace(/\{\{efn[\s\S]*?\}\}|<ref[\s\S]*?(<\/ref>|\/>)/g, ""));
      if (!names.length) break;
      return kind === "person" && names[1] ? `${names[0]} (${names[1]})` : names[0];
    }
  }
  return null;
}
