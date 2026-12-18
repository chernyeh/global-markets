// World PE Ratio (worldperatio.com) — monthly P/E history for the Countries tab's
// ETFs, back to the mid-1990s (S&P 500: 1871). Server-side; files starting
// with "_" are not deployed as endpoints.
//
// What it is: each page charts the trailing P/E of one named US-listed ETF
// ("P/E Ratio is calculated on the EWJ Etf") as month-end points, the current
// month carrying the latest value. Its current figures equal Yahoo's fund P/E
// to the second decimal (18 Dec 2026: SPY 21.95, EWJ 16.39 vs 16.58, EWZ 0.24 vs
// 0.23, EEM 4.20 vs 4.2) — so it is an archive of the same source, not an
// independent check, and inherits Yahoo's breaks. SECONDARY-unverified.
// robots.txt allows all (checked 18 Dec 2026).
//
// Read from the page's inline chart data (`detailPE_data = [[Date.UTC(y, m, 1), pe], …]`).
// The page's own ETF must match the one expected here, or the page is skipped:
// a changed benchmark ETF would otherwise attach another fund's history.

import { get } from "./macro.js";

export const WPR_CHECKED = "18 Dec 2026";
export const WPR_TIER = "SECONDARY-unverified";

// slug → the ETF the page is calculated on (as the page stated, 18 Dec 2026).
export const WPR_PAGES = {
  "area/africa": "AFK", "area/all-world": "VT", "area/argentina": "ARGT", "area/asia-ex-japan": "AAXJ",
  "area/australia": "EWA", "area/austria": "EWO", "area/belgium": "EWK", "area/brazil": "EWZ", "area/canada": "EWC",
  "area/chile": "ECH", "area/china": "FXI", "area/colombia": "COLO", "area/denmark": "EDEN", "area/developed-ex-us": "EFA",
  "area/emerging-markets": "EEM", "area/europe": "VGK", "area/france": "EWQ", "area/germany": "EWG", "area/greece": "GREK",
  "area/hong-kong": "EWH", "area/india": "INDA", "area/indonesia": "EIDO", "area/ireland": "EIRL", "area/israel": "EIS",
  "area/italy": "EWI", "area/japan": "EWJ", "area/malaysia": "EWM", "area/mexico": "EWW", "area/netherlands": "EWN",
  "area/new-zealand": "ENZL", "area/norway": "NORW", "area/pacific": "VPL", "area/peru": "EPU", "area/philippines": "EPHE",
  "area/poland": "EPOL", "area/qatar": "QAT", "area/singapore": "EWS", "area/south-africa": "EZA", "area/south-korea": "EWY",
  "area/spain": "EWP", "area/sweden": "EWD", "area/switzerland": "EWL", "area/taiwan": "EWT", "area/thailand": "THD",
  "area/turkey": "TUR", "area/united-kingdom": "EWU", "area/vietnam": "VNM", "index/sp-500": "SPY", "index/russell-2000": "IWM",
};

const UA = "GlobalMarketsWire/1.0 (+https://github.com/chernyeh/global-markets; P/E history)";

export function parseWpr(html, expect) {
  const etf = html.match(/calculated on the\s*(?:<[^>]+>\s*)*([A-Z0-9.]+)\s*(?:<[^>]+>\s*)*Etf/)?.[1] || null;
  if (etf !== expect) throw new Error(etf ? `page now uses ${etf}, not ${expect}` : "no ETF named on the page");
  const block = html.match(/detailPE_data\s*=\s*\[([\s\S]*?)\];/)?.[1];
  if (!block) throw new Error("no P/E series on the page");
  const pts = [];
  for (const m of block.matchAll(/Date\.UTC\((\d{4}),\s*(\d{1,2}),\s*\d{1,2}\)\s*,\s*(-?[\d.]+)\]/g)) {
    const v = Number(m[3]);
    if (Number.isFinite(v)) pts.push([`${m[1]}-${String(Number(m[2]) + 1).padStart(2, "0")}`, Math.round(v * 100) / 100]);
  }
  if (pts.length < 12) throw new Error("too few points");
  return pts;
}

// Refresh the pages fetched longest ago (older than maxAgeDays), at most `max` a run, one at
// a time with a pause — every page about weekly. Record: { s: { EWJ: { slug, at, pts } }, err: {…} }.
export async function refreshWpr(prev, signal, { max = 8, maxAgeDays = 6, now = Date.now() } = {}) {
  const rec = { s: { ...(prev?.s || {}) }, err: { ...(prev?.err || {}) } };
  const due = Object.entries(WPR_PAGES)
    .map(([slug, etf]) => ({ slug, etf, at: Math.max(rec.s[etf]?.at || 0, rec.err[etf]?.at || 0) }))
    .filter(p => now - p.at > maxAgeDays * 86400000)
    .sort((a, b) => a.at - b.at).slice(0, max);
  let done = 0;
  for (const p of due) {
    if (signal?.aborted) break;
    try {
      const r = await get(`https://worldperatio.com/${p.slug}/`, { signal, ua: UA, timeoutMs: 12000, headers: { Accept: "text/html" } });
      rec.s[p.etf] = { slug: p.slug, at: now, pts: parseWpr(await r.text(), p.etf) };
      delete rec.err[p.etf];
      done++;
    } catch (e) { rec.err[p.etf] = { at: now, msg: String(e.message || e).slice(0, 120) }; }
    await new Promise(r => setTimeout(r, 800));
  }
  return { rec, fetched: done, tried: due.length, left: Object.keys(WPR_PAGES).length - Object.keys(rec.s).length };
}
