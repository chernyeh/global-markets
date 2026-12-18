// Valuation history for single stocks — the Watchlist's P/E RANGE column and the
// VALUATION HISTORY table in an opened row. Pure functions, used by /api/watch
// kind=phist (server) and the browser.
//
// Yahoo keeps only five quarter-ends of a stock's P/E and P/B, and no forward P/E
// history at all (checked 18 Dec 2026). So the trailing P/E and P/B are rebuilt:
//   weekly close ÷ (earnings or book per share in force that week)
// Earnings per share = net income to common shareholders ÷ shares outstanding:
// each fiscal year's, then Yahoo's trailing-12-month figure and any four (or two
// half-year) consecutive quarters. A figure is "in force" from its period end plus
// a reporting lag — 60 days for a full year, 45 for a quarter — an approximation of
// the results date (Toyota reports its March year in May, BHP its June year in August).
// Reported (GAAP/IFRS) earnings: one-offs move it; a loss year gives no P/E.
//
// Units: the accounts' currency is converted to the trading currency at each
// week's exchange rate, and London pence to pounds. An ADR (TSM = 5 shares) or other
// unit difference is found by comparing the latest rebuilt EPS with Yahoo's own
// trailing EPS (price ÷ trailing P/E): a ratio more than 35% away from 1 is applied
// as a scale; closer than that it is basis noise (diluted vs basic, timing) and ignored.

import { windowStats, thin, dayNo, dayIso } from "./valuation.js";

const DAY = 86400000;
const t = iso => Date.parse(`${iso}T00:00:00Z`);
const iso = ms => new Date(ms).toISOString().slice(0, 10);
const r2 = v => (Number.isFinite(v) ? Math.round(v * 100) / 100 : null);

export const LAG = { annual: 60, interim: 45 };

// rows: { NI, SH, EQ, QNI, QSH, QEQ, TNI } → arrays of { d, v, p } (p = period type "3M"/"6M"/"12M"/"TTM").
// Returns per-share steps [{ from, d, v, kind }] for earnings and for book, ascending by `from`.
export function perShareSteps(rows) {
  let shares = [...(rows.SH || []), ...(rows.QSH || [])].filter(x => x.v > 0).sort((a, b) => (a.d < b.d ? -1 : 1));
  // Yahoo restates share counts for splits (NVDA's 2023 count is post-split, checked 18 Dec 2026),
  // as it does the prices. Where a count jumps by a split-sized step, the periods before the jump
  // may not be restated: they are dropped rather than trusted.
  let cut = "";
  for (let i = 1; i < shares.length; i++) { const r = shares[i].v / shares[i - 1].v; if (r > 1.8 || r < 0.55) cut = shares[i].d; }
  if (cut) { shares = shares.filter(x => x.d >= cut); rows = Object.fromEntries(Object.entries(rows).map(([k, a]) => [k, (a || []).filter(x => x.d >= cut)])); }
  const sharesAt = d => { let s = null; for (const x of shares) { if (x.d <= d) s = x.v; } return s ?? shares[0]?.v ?? null; };
  const eps = new Map();
  const put = (d, ni, kind) => { const sh = sharesAt(d); if (sh && Number.isFinite(ni)) eps.set(d, { d, v: ni / sh, kind, from: iso(t(d) + LAG[kind === "FY" ? "annual" : "interim"] * DAY) }); };
  for (const x of rows.NI || []) put(x.d, x.v, "FY");
  for (const x of rows.TNI || []) if (!eps.has(x.d)) put(x.d, x.v, "TTM");
  // Four consecutive quarters (or two halves) ending at each quarter-end.
  const q = (rows.QNI || []).slice().sort((a, b) => (a.d < b.d ? -1 : 1));
  for (let i = 0; i < q.length; i++) {
    const months = q[i].p === "6M" ? 6 : 3, need = 12 / months;
    if (i + 1 < need) continue;
    const span = q.slice(i + 1 - need, i + 1);
    const gapOk = span.every((x, j) => j === 0 || Math.abs((t(x.d) - t(span[j - 1].d)) / DAY - months * 30.4) < 20);
    if (gapOk && span.every(x => (x.p === "6M" ? 6 : 3) === months) && !eps.has(q[i].d)) put(q[i].d, span.reduce((s, x) => s + x.v, 0), "TTM");
  }
  const bv = new Map();
  for (const x of rows.EQ || []) { const sh = sharesAt(x.d); if (sh) bv.set(x.d, { d: x.d, v: x.v / sh, kind: "FY", from: iso(t(x.d) + LAG.annual * DAY) }); }
  for (const x of rows.QEQ || []) { const sh = sharesAt(x.d); if (sh && !bv.has(x.d)) bv.set(x.d, { d: x.d, v: x.v / sh, kind: "Q", from: iso(t(x.d) + LAG.interim * DAY) }); }
  const sort = m => [...m.values()].sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : a.d < b.d ? -1 : 1));
  return { eps: sort(eps), bv: sort(bv) };
}

// The step in force on a date (the latest `from` on or before it; a later-reported but
// earlier period never overrides a newer one).
function stepAt(steps, d) {
  let s = null;
  for (const x of steps) if (x.from <= d && (!s || x.d >= s.d)) s = x;
  return s;
}

// Weekly ratio series: price (major units, trading currency) ÷ (per-share figure × FX × scale).
// fx: Map date → rate from the accounts' currency to the trading currency (null = same currency).
// P/E above PE_NM is "not meaningful" (earnings near zero) and left out of the series.
export const PE_NM = 200;
function ratioSeries(prices, steps, fxAt, scale, cap = Infinity) {
  const out = [];
  for (const [d, px] of prices) {
    const s = stepAt(steps, d);
    if (!s || !(s.v > 0)) continue;
    const f = fxAt(d);
    if (!f) continue;
    const v = px / (s.v * f * scale);
    if (v <= cap) out.push([d, v, px]);
  }
  return out;
}

const since = (pts, last, days) => { const cut = iso(t(last) - days * DAY); return pts.filter(p => p[0] >= cut); };

function seriesStats(pts) {
  if (pts.length < 8) return null;
  const last = pts[pts.length - 1][0];
  const y1 = since(pts, last, 366), y3 = since(pts, last, 3 * 366);
  const cover = (w, days) => w.length && t(last) - t(w[0][0]) >= (days - 21) * DAY;
  // The ratio on the weeks of the 52-week closing high and low of the price.
  let hi = y1[0], lo = y1[0];
  for (const p of y1) { if (p[2] > hi[2]) hi = p; if (p[2] < lo[2]) lo = p; }
  const two = w => w && { ...w, avg: r2(w.avg), sd: r2(w.sd) };
  return {
    now: r2(pts[pts.length - 1][1]), at: last, first: pts[0][0],
    y1: cover(y1, 365) ? two(windowStats(y1.map(p => [p[0], r2(p[1])]))) : null,
    y3: cover(y3, 3 * 365) ? two(windowStats(y3.map(p => [p[0], r2(p[1])]))) : null,
    all: two(windowStats(pts.map(p => [p[0], r2(p[1])]))),
    atHi: hi ? { d: hi[0], px: r2(hi[2]), v: r2(hi[1]) } : null, atLo: lo ? { d: lo[0], px: r2(lo[2]), v: r2(lo[1]) } : null,
  };
}

// The whole history for one stock.
//  rows   — fundamentals (see perShareSteps); ccy/fin — trading and accounts' currency (major units)
//  prices — weekly [date, close] in the trading currency's MAJOR units
//  fx     — weekly [date, rate] accounts → trading currency, or null when the same
//  quote  — Yahoo v7 { eps, pe, px } (eps and px in major units) for the unit check
//  yq     — Yahoo's own quarter-end ratios { pe: [{d,v}], pb: [...], fpe: [...] }
export function stockHistory({ rows, prices, fx, quote, yq = {} }) {
  const { eps, bv } = perShareSteps(rows);
  if (!prices?.length || (!eps.length && !bv.length)) return null;
  const fxPts = fx || null;
  const fxAt = d => { if (!fxPts) return 1; let r = null; for (const p of fxPts) { if (p[0] <= d) r = p[1]; else break; } return r ?? fxPts[0]?.[1] ?? null; };
  // Unit check against Yahoo's own trailing EPS (in the trading currency).
  const lastD = prices[prices.length - 1][0];
  const cur = stepAt(eps, lastD) || eps[eps.length - 1];
  let scale = 1, ratio = null;
  const yEps = quote?.eps > 0 ? quote.eps : quote?.pe > 0 && quote?.px > 0 ? quote.px / quote.pe : null;
  if (cur?.v > 0 && yEps) {
    ratio = yEps / (cur.v * (fxAt(lastD) || 1));
    if (Number.isFinite(ratio) && ratio > 0.05 && ratio < 25 && Math.abs(ratio - 1) > 0.35) scale = ratio;
  }
  const peS = ratioSeries(prices, eps, fxAt, scale, PE_NM), pbS = ratioSeries(prices, bv, fxAt, scale);
  const pe = seriesStats(peS), pb = seriesStats(pbS);
  // Agreement with Yahoo's own quarter-end ratios (about a year of them, where it has any):
  // the median gap, in %, between those and the rebuilt series in the week of each quarter-end.
  const agree = (ser, ys) => {
    const gaps = (ys || []).map(y => { const p = ser.filter(x => x[0] <= iso(t(y.d) + 4 * DAY)).pop(); return p && y.v > 0 && t(y.d) - t(p[0]) < 10 * DAY ? Math.abs(p[1] / y.v - 1) : null; }).filter(v => v !== null).sort((a, b) => a - b);
    return gaps.length ? { n: gaps.length, med: Math.round(gaps[Math.floor((gaps.length - 1) / 2)] * 100) } : null;
  };
  const loss = cur && cur.v <= 0;
  return {
    pe, pb, loss, scale: r2(scale), ratio: r2(ratio), yPe: quote?.pe ?? null,
    chk: { pe: agree(peS, yq.pe), pb: agree(pbS, yq.pb) },
    eps: eps.map(x => ({ d: x.d, from: x.from, kind: x.kind, v: r2(x.v * scale * (fxAt(x.from) || 1)) })).slice(-8),
  };
}

// ─── Forward P/E: recorded from now on ─────────────────────────────────────────
// Yahoo keeps no forward P/E history, so /api/alerts records each watchlist name's
// forward P/E (consensus next-12-months EPS, via Yahoo) once a day: gm_kv "watch_fpe",
// { last, s: { TICKER: [[dayNo, fpe], …] } }, daily for 400 days, weekly to 3 years.
export const fpeOk = v => Number.isFinite(v) && v > 0 && v <= PE_NM;
export function addFpe(hist, isoDate, values) {
  const out = { v: 1, s: { ...(hist?.s || {}) } };
  const dn = dayNo(isoDate);
  for (const [sym, x] of Object.entries(values)) {
    if (!fpeOk(x?.fpe)) continue;
    const pts = (out.s[sym] || []).filter(p => p[0] !== dn);
    pts.push([dn, r2(x.fpe)]);
    out.s[sym] = thin(pts.sort((a, b) => a[0] - b[0]), dn);
  }
  return out;
}
// Stats on the record so far: the whole record, and 1 and 3 years once it covers them.
export function fpeHistory(pts) {
  if (!pts?.length) return null;
  const s = pts.map(p => [dayIso(p[0]), p[1]]);
  const last = s[s.length - 1][0];
  const cover = (w, days) => w.length && t(last) - t(w[0][0]) >= (days - 21) * DAY;
  const y1 = since(s, last, 366), y3 = since(s, last, 3 * 366);
  const two = w => w && { ...w, avg: r2(w.avg), sd: r2(w.sd) };
  return {
    now: s[s.length - 1][1], at: last, first: s[0][0], days: pts.length,
    y1: cover(y1, 365) ? two(windowStats(y1)) : null, y3: cover(y3, 3 * 365) ? two(windowStats(y3)) : null,
    all: two(windowStats(s)),
  };
}
