// "What's new" popup: opens by itself on any page when there are update
// announcements (whatsNewUpdates.js) this person hasn't seen, oldest first,
// as a carousel. Closing it (✕, Escape, tapping outside, or an update's own
// action button) marks every one shown as seen — on the account when signed
// in (0017_whats_new.sql), and in this browser either way.

import React, { useEffect, useState } from "react";
import { X, ChevronLeft, ChevronRight } from "lucide-react";
import { supabase } from "./supabase.js";
import { COLORS, primaryBtn } from "./theme.js";
import { useScrollLock } from "./scrollLock.js";
import { UPDATES } from "./whatsNewUpdates.js";

const BROWSER_KEY = "whatsNewSeen"; // { seen: [ids], since: ISO | null }

// Anything already stored for this site means they've been here before
// (main.jsx imports this module before any page writes its own state).
const VISITED_BEFORE = (() => {
  try {
    return localStorage.length > 0;
  } catch (e) {
    return true;
  }
})();

function readBrowserState() {
  try {
    const saved = JSON.parse(localStorage.getItem(BROWSER_KEY) || "null");
    if (saved && Array.isArray(saved.seen)) return saved;
  } catch (e) {}
  // first time this browser has run this: a returning visitor gets the
  // updates they've missed; a brand-new one starts from now
  const fresh = { seen: [], since: VISITED_BEFORE ? null : new Date().toISOString() };
  writeBrowserState(fresh);
  return fresh;
}

function writeBrowserState(state) {
  try {
    localStorage.setItem(BROWSER_KEY, JSON.stringify(state));
  } catch (e) {}
}

function unseenUpdates(seen, since) {
  const sinceMs = since ? Date.parse(since) : -Infinity;
  return UPDATES.filter((u) => !seen.has(u.id) && Date.parse(u.publishedAt) > sinceMs);
}

export default function WhatsNew() {
  const [updates, setUpdates] = useState([]);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const browser = readBrowserState();
    (async () => {
      let seen = new Set(browser.seen);
      let since = browser.since;
      if (supabase) {
        const { data } = await supabase.auth.getSession();
        if (data?.session) {
          setSignedIn(true);
          const { data: row, error } = await supabase.from("whats_new_seen").select("seen, since").maybeSingle();
          if (error) console.error(error);
          // the account decides (no row = an account from before this
          // existed, which gets everything it hasn't seen)
          else {
            since = row?.since ?? null;
            for (const id of row?.seen || []) seen.add(id);
          }
        }
      }
      if (!cancelled) setUpdates(unseenUpdates(seen, since));
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!updates.length) return null;

  // resolves once the account has recorded them, so an action button can
  // wait for that before leaving the page
  function close() {
    const ids = updates.map((u) => u.id);
    const browser = readBrowserState();
    writeBrowserState({ ...browser, seen: [...new Set([...browser.seen, ...ids])] });
    setUpdates([]);
    if (!signedIn) return Promise.resolve();
    return supabase
      .rpc("mark_whats_new_seen", { update_ids: ids })
      .then(({ error }) => error && console.error(error));
  }

  return <WhatsNewModal updates={updates} onClose={close} />;
}

// How a card looks. Most use Hitflix's own; an update with theme "oscars"
// wears the /oscars hub's ivory, champagne gold, Bodoni Moda and Jost
// (src/oscars.css), so it reads as part of the Oscars hub.
const LOOKS = {
  hitflix: {
    card: { background: "#1E1E1E", borderRadius: 8, border: `1px solid ${COLORS.cobalt}55`, fontFamily: "'Montserrat', sans-serif", color: "#E7E9EC" },
    close: { background: "rgba(20,20,20,0.6)", color: "#E7E9EC" },
    eyebrow: { fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.6, fontSize: 12, color: COLORS.cobalt },
    title: { fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.3, fontSize: 20, lineHeight: 1.2 },
    body: { fontSize: 14, color: "#C9CDD3", lineHeight: 1.55 },
    button: { ...primaryBtn },
    arrow: { background: "rgba(231,233,236,0.06)", border: "1px solid rgba(231,233,236,0.14)", color: "#E7E9EC", off: "rgba(231,233,236,0.25)" },
    dot: { on: COLORS.cobalt, off: "rgba(231,233,236,0.22)" },
  },
  oscars: {
    card: { background: "#FBF8F1", borderRadius: 4, border: "1px solid #D8C08A", fontFamily: 'Jost, "Helvetica Neue", Arial, sans-serif', color: "#1E1B16" },
    close: { background: "rgba(30,27,22,0.06)", color: "#1E1B16" },
    eyebrow: { fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.2em", fontSize: 11, color: "#8A6A2B" },
    title: { fontFamily: '"Bodoni Moda", Georgia, "Times New Roman", serif', fontWeight: 400, fontSize: 28, lineHeight: 1.12 },
    body: { fontSize: 15, color: "#4A453D", lineHeight: 1.55 },
    button: {
      background: "#1E1B16",
      color: "#FBF8F1",
      border: "1px solid #1E1B16",
      borderRadius: 999,
      padding: "13px 20px",
      fontSize: 12.5,
      fontWeight: 500,
      letterSpacing: "0.18em",
      textTransform: "uppercase",
      cursor: "pointer",
    },
    arrow: { background: "transparent", border: "1px solid #D8C08A", color: "#1E1B16", off: "#D8C08A" },
    dot: { on: "#A8823A", off: "#E6DCC8" },
  },
};

// the same fonts the /oscars hub loads, fetched only when an Oscars card shows
const OSCARS_FONTS =
  "https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,opsz,wght@0,6..96,400;0,6..96,500;1,6..96,400;1,6..96,500&family=Jost:wght@300;400;500&display=swap";
function useOscarsFonts(needed) {
  useEffect(() => {
    if (!needed || document.querySelector(`link[href="${OSCARS_FONTS}"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = OSCARS_FONTS;
    document.head.appendChild(link);
  }, [needed]);
}

export function WhatsNewModal({ updates, onClose }) {
  useScrollLock();
  useOscarsFonts(updates.some((u) => u.theme === "oscars"));
  const [index, setIndex] = useState(0);
  const update = updates[index];
  const look = LOOKS[update.theme] || LOOKS.hitflix;
  const many = updates.length > 1;
  const last = index === updates.length - 1;

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setIndex((i) => Math.min(i + 1, updates.length - 1));
      if (e.key === "ArrowLeft") setIndex((i) => Math.max(i - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [updates.length, onClose]);

  const arrowBtn = (disabled) => ({
    background: look.arrow.background,
    border: look.arrow.border,
    borderRadius: "50%",
    width: 36,
    height: 36,
    color: disabled ? look.arrow.off : look.arrow.color,
    cursor: disabled ? "default" : "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  });

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(20,20,20,0.8)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        // above every other popup, awards (70) included; those wait underneath
        zIndex: 75,
        padding: 18,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="What's new on Hitflix"
        onClick={(e) => e.stopPropagation()}
        style={{
          position: "relative",
          ...look.card,
          boxShadow: "0 12px 40px rgba(0,0,0,0.5)",
          maxWidth: 400,
          width: "100%",
          maxHeight: "min(640px, 85vh, 100%)",
          overflowY: "auto",
          overscrollBehavior: "contain",
          padding: "22px 20px 20px",
          boxSizing: "border-box",
        }}
      >
        {update.theme === "oscars" && <OscarsArt />}
        <button
          onClick={onClose}
          aria-label="Close"
          style={{
            position: "absolute",
            top: 12,
            right: 12,
            ...look.close,
            border: "none",
            borderRadius: "50%",
            width: 30,
            height: 30,
            zIndex: 1,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <X size={17} strokeWidth={2} />
        </button>

        <div
          style={{
            ...look.eyebrow,
            position: "relative",
            marginBottom: 14,
            paddingRight: 36,
          }}
        >
          What's new{many ? ` · ${index + 1} of ${updates.length}` : ""}
        </div>

        <div
          style={{
            ...look.title,
            position: "relative",
            marginBottom: 12,
            overflowWrap: "anywhere",
          }}
        >
          {update.title}
        </div>
        {update.body.map((p, i) => (
          <p key={i} style={{ ...look.body, position: "relative", margin: i === update.body.length - 1 ? 0 : "0 0 10px" }}>
            {p}
          </p>
        ))}

        {update.action && (
          <a
            href={update.action.href}
            onClick={(e) => {
              // record "seen" before leaving, or the next page shows it again;
              // give up waiting after a moment so a slow network can't trap them
              e.preventDefault();
              const href = update.action.href;
              Promise.race([Promise.resolve(onClose()), new Promise((r) => setTimeout(r, 1500))]).finally(() => {
                window.location.href = href;
              });
            }}
            style={{
              ...look.button,
              position: "relative",
              display: "block",
              textAlign: "center",
              textDecoration: "none",
              marginTop: 18,
              boxSizing: "border-box",
            }}
          >
            {update.action.label}
          </a>
        )}

        {many && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 14, margin: "18px 0 0" }}>
            <button
              onClick={() => setIndex((i) => Math.max(i - 1, 0))}
              disabled={index === 0}
              aria-label="Previous update"
              style={arrowBtn(index === 0)}
            >
              <ChevronLeft size={18} strokeWidth={2} />
            </button>
            <div style={{ display: "flex", gap: 7 }} aria-hidden="true">
              {updates.map((u, i) => (
                <span
                  key={u.id}
                  onClick={() => setIndex(i)}
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    cursor: "pointer",
                    background: i === index ? look.dot.on : look.dot.off,
                  }}
                />
              ))}
            </div>
            <button
              onClick={() => setIndex((i) => Math.min(i + 1, updates.length - 1))}
              disabled={last}
              aria-label="Next update"
              style={arrowBtn(last)}
            >
              <ChevronRight size={18} strokeWidth={2} />
            </button>
          </div>
        )}

      </div>
    </div>
  );
}

// The hub's Art Deco arches, faint in the Oscars card's top corner (the
// same drawing as the homepage's Oscars banner).
function OscarsArt() {
  return (
    <svg
      viewBox="0 0 160 110"
      aria-hidden="true"
      style={{ position: "absolute", top: 0, right: 0, width: 150, height: 104, pointerEvents: "none", opacity: 0.55 }}
    >
      <g fill="none" stroke="#C9A24D">
        <path d="M30 110 V 70 A 65 58 0 0 1 160 70 V 110" strokeWidth="1" />
        <path d="M44 110 V 74 A 52 46 0 0 1 160 74 V 110" strokeWidth="0.6" />
        <path d="M58 110 V 78 A 40 35 0 0 1 160 78 V 110" strokeWidth="0.4" />
      </g>
    </svg>
  );
}
