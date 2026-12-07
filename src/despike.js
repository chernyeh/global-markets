// ═══════════════════════════════════════════════════════════════════════════════
// DESPIKE — drop Yahoo's one- or two-day bad prints from a daily close series
// ═══════════════════════════════════════════════════════════════════════════════
// Shared by the Watchlist (src/watchCalc.js seriesStats) and the Change radar.
// Yahoo occasionally prints a close in the wrong unit for a day or two (the
// TOPIX ETF 1306.T closed at ¥37.64 and ¥37.14 on 30–31 Mar 2026 between
// ¥382.7 and ¥389.2), which would make a false 52-week low. A close is dropped
// only when it is more than 2× away from the median of the 5 closes before it
// AND of the 5 after it (an island); a real crash survives because the closes
// after it stay down.
// pts = [["YYYY-MM-DD", close], ...], oldest first, closes already numbers > 0.

const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
const far = (v, med) => med > 0 && (v / med > 2 || v / med < 0.5);

export function despike(pts) {
  if (pts.length < 6) return pts;
  return pts.filter((p, i) => {
    const before = median(pts.slice(Math.max(0, i - 5), i).map(x => x[1]));
    const after = median(pts.slice(i + 1, i + 6).map(x => x[1]));
    // The first close has no "before" and is kept; the last is checked against the closes before it
    // (a genuine last-day crash is kept on the next run, once a close after it exists).
    if (before === null) return true;
    return !(far(p[1], before) && (after === null || far(p[1], after)));
  });
}
