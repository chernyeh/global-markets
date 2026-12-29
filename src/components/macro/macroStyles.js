// Design tokens for the Macro tab — the app's existing palette and type
// (see src/ui.js and App.jsx): Spectral for text, DM Mono for labels and
// figures, red accent #c0392b, cream page, white cards with #e8e2d6 borders.
import { useContext, useEffect, useState } from "react";
import { FontScaleCtx } from "../../context.js";

export const MONO = "'DM Mono',monospace";
export const SERIF = "'Spectral',Georgia,serif";

export const C = {
  red: "#c0392b", redBg: "#fdecea",
  green: "#1b7a3e", greenBg: "#e6f4ec",
  amber: "#b84a00", amberBg: "#fff3ee",
  gold: "#c9a84c", goldDark: "#8a6a20", goldBg: "#fdf6e3",
  blue: "#3a6080", blueBg: "#f0f4f8", slate: "#8aa8bc",
  ink: "#1a1a1a", sub: "#555", mute: "#888", faint: "#aaa", ghost: "#ccc",
  line: "#e8e2d6", line2: "#f0ece4", cream: "#f5f0e8", card: "#fff",
};

// One colour rule for moves on both pages: prices (equities, commodities, FX)
// green up / red down; yields, spreads, volatility and ratios grey (up is not
// good or bad by itself). An unusual move is bold on an amber tint.
export const isPriceSeries = s => s?.chg === "pct" && s.unit !== "x";
export const moveColor = (v, price = true) =>
  (v === null || v === undefined || !Number.isFinite(v) ? C.ghost : !price || v === 0 ? C.sub : v > 0 ? C.green : C.red);
export const UNUSUAL = { fontWeight: 700, background: C.amberBg, borderRadius: 3, padding: "0 3px" };

// One hue per bank for the rate chart, told apart by colour-blind eyes too, and clear of the
// green, red and amber that mean something else here.
export const BANK_HUE = { fed: "#2a78a8", ecb: "#b5651d", boj: "#7b4fa0" };

export const TIER_COLOR = { PRIMARY: C.green, "SECONDARY-reliable": C.blue, "SECONDARY-unverified": C.amber };

export const card = { background: C.card, border: `1px solid ${C.line}`, borderRadius: 10, padding: "14px 16px" };

// Font sizes follow the header's A/A/A font-scale setting, and never go under 10px
// (the app-wide minimum, which the compact setting would otherwise break).
export const MIN_FS = 10;
export function useFs() {
  const k = useContext(FontScaleCtx) || 1;
  return n => Math.max(MIN_FS, Math.round(n * k * 10) / 10);
}

// True below `px` wide (phones): lets a layout stack or fold for small screens.
export function useNarrow(px = 640) {
  const q = `(max-width: ${px - 1}px)`;
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const f = () => setNarrow(mq.matches);
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, [q]);
  return narrow;
}

export const kickerStyle = fs => ({ fontFamily: MONO, fontSize: fs(10), color: C.red, letterSpacing: "0.1em", fontWeight: 600 });
export const titleStyle = fs => ({ fontFamily: SERIF, fontSize: fs(14), color: C.ink, fontWeight: 600 });
export const smallMono = (fs, color = C.mute) => ({ fontFamily: MONO, fontSize: fs(10), color });
export const chipBtn = (active, color = C.red) => ({
  fontFamily: MONO, fontSize: 10, padding: "2px 7px", borderRadius: 3, cursor: "pointer",
  border: `1px solid ${active ? color : "#ddd"}`, background: active ? color : "#fff", color: active ? "#fff" : C.mute,
});
// A row or a word that is a button but should look like text, and the app's mark for "more here".
export const PLAIN = { border: "none", background: "none", padding: 0, margin: 0, color: "inherit", textAlign: "left", cursor: "pointer" };
export const TAP = { textDecoration: "underline dotted #b5b5b5", textUnderlineOffset: 4 };
export const inputStyle = { fontFamily: MONO, fontSize: 10, padding: "3px 6px", border: "1px solid #ddd", borderRadius: 3, background: "#fff", color: C.ink, outline: "none" };

// Diverging cell tint around a pivot (3% for inflation rates): cool below,
// neutral near, warm above. Background only — the figure stays in ink.
export function heat(v, pivot = 3, step = 1) {
  if (v === null || v === undefined || !Number.isFinite(v)) return "transparent";
  const d = (v - pivot) / step;
  if (d >= 2) return "#f4d3cc";
  if (d >= 1) return "#f9e3dc";
  if (d > 0) return "#fcf0ea";
  if (d > -1) return "#f4f2ee";
  if (d > -2) return "#e8eff5";
  return "#d9e5ef";
}
