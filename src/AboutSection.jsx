import React from "react";
import { SITE_PAGES } from "./siteSeo.js";
import { COLORS } from "./theme.js";

// "About this game" / "About Hitflix" at the bottom of the homepage and each
// game: what it is, how to play, and a few questions, from siteSeo.js. The
// same text is written into the page's HTML for crawlers, and the FAQ in the
// page's structured data has to match what's visible here.
export default function AboutSection({ path }) {
  const page = SITE_PAGES[path];
  if (!page) return null;
  return (
    <section className="about-section" aria-labelledby="about-heading">
      <h2 id="about-heading" className="about-title">
        About {page.game || "Hitflix"}
      </h2>
      <p className="about-intro">{page.intro}</p>
      {page.sections
        .filter((s) => !(page.game === undefined && s.list)) // the homepage already shows its games
        .map((s) => (
          <details key={s.h2} className="about-item">
            <summary>
              <h3>{s.h2}</h3>
            </summary>
            {(s.body || []).map((p) => (
              <p key={p}>{p}</p>
            ))}
            {s.list && (
              <ul>
                {s.list.map((li) => (
                  <li key={li}>{li}</li>
                ))}
              </ul>
            )}
          </details>
        ))}
      {page.faq.map(({ q, a }) => (
        <details key={q} className="about-item">
          <summary>
            <h3>{q}</h3>
          </summary>
          <p>{a}</p>
        </details>
      ))}
      <style>{`
        .about-section { margin-top: 40px; padding-top: 22px; border-top: 1px solid rgba(231,233,236,0.1); }
        .about-title { margin: 0 0 6px; font-family: 'Montserrat', sans-serif; font-weight: 800; text-transform: uppercase; font-size: 17px; letter-spacing: 0.5px; color: ${COLORS.paper}; }
        .about-intro { margin: 0 0 12px; color: ${COLORS.mute}; font-size: 13px; line-height: 1.55; }
        .about-item { border-bottom: 1px solid rgba(231,233,236,0.08); }
        .about-item summary { list-style: none; cursor: pointer; display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 12px 0; }
        .about-item summary::-webkit-details-marker { display: none; }
        .about-item summary::after { content: "+"; color: ${COLORS.mute}; font-size: 18px; line-height: 1; flex-shrink: 0; }
        .about-item[open] summary::after { content: "\\2212"; }
        .about-item h3 { margin: 0; font-size: 13.5px; font-weight: 600; color: ${COLORS.paper}; }
        .about-item p, .about-item ul { margin: 0 0 12px; color: ${COLORS.mute}; font-size: 13px; line-height: 1.55; }
        .about-item ul { padding-left: 18px; }
        .about-item li + li { margin-top: 4px; }
      `}</style>
    </section>
  );
}
