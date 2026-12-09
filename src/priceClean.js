// ═══════════════════════════════════════════════════════════════════════════════
// Bad-print filter for Yahoo daily closes — used by the Names board
// (src/watchCalc.js, browser and server alert check) and the Watchlist Screen
// (src/radarCalc.js). Pure; no imports.
// ═══════════════════════════════════════════════════════════════════════════════
// Yahoo occasionally prints a close in the wrong unit for a day or two (the
// TOPIX ETF 1306.T closed at ¥37.64 and ¥37.14 on 30–31 Mar 2026 between
// ¥382.7 and ¥389.2), which would make a false 52-week low. A close is dropped
// only when it is more than 2× away from the median of the 5 closes before it
// AND of the 5 after it (an island); a real crash survives because the closes
// after it stay down, and the latest close is never dropped.
const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
const far = (v, med) => med > 0 && (v / med > 2 || v / med < 0.5);
export function despike(pts) {
  if (pts.length < 6) return pts;
  return pts.filter((p, i) => {
    const before = median(pts.slice(Math.max(0, i - 5), i).map(x => x[1]));
    const after = median(pts.slice(i + 1, i + 6).map(x => x[1]));
    // The first and the latest close are always kept: a genuine crash on the latest day must show
    // (and alert) at once; a bad latest print is corrected the next day, once closes follow it.
    if (before === null || after === null) return true;
    return !(far(p[1], before) && far(p[1], after));
  });
}
