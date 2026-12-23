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
//
// The further metrics (EV multiples, cash and payout yields, tangible book, ROE) are at
// stockExtras below; which of them a company shows is chosen in watch/valHistTip.js.

import { windowStats, thin, dayNo, dayIso } from "./valuation.js";

const DAY = 86400000;
const t = iso => Date.parse(`${iso}T00:00:00Z`);
const iso = ms => new Date(ms).toISOString().slice(0, 10);
const r2 = v => (Number.isFinite(v) ? Math.round(v * 100) / 100 : null);

const sig = v => (Number.isFinite(v) ? Number(v.toPrecision(3)) : null); // unit scales can be tiny (Berkshire B 0.00067)

export const LAG = { annual: 60, interim: 45 };

const byDate = (a, b) => (a.d < b.d ? -1 : 1);
const sortSteps = m => [...m.values()].sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : a.d < b.d ? -1 : 1));
const from = (d, kind) => iso(t(d) + LAG[kind === "FY" ? "annual" : "interim"] * DAY);

// Twelve-month totals of a flow (net income, EBITDA, free cash flow…): each fiscal year, Yahoo's
// trailing twelve months, and any four consecutive quarters or two halves ending at a period end.
function flowSteps(fy, ttm, quarters) {
  const m = new Map();
  const put = (d, v, kind) => { if (Number.isFinite(v)) m.set(d, { d, v, kind, from: from(d, kind) }); };
  for (const x of fy || []) put(x.d, x.v, "FY");
  for (const x of ttm || []) if (!m.has(x.d)) put(x.d, x.v, "TTM");
  const q = (quarters || []).slice().sort(byDate);
  for (let i = 0; i < q.length; i++) {
    const months = q[i].p === "6M" ? 6 : 3, need = 12 / months;
    if (i + 1 < need || m.has(q[i].d)) continue;
    const span = q.slice(i + 1 - need, i + 1);
    const ok = span.every((x, j) => (x.p === "6M" ? 6 : 3) === months && (j === 0 || Math.abs((t(x.d) - t(span[j - 1].d)) / DAY - months * 30.4) < 20));
    if (ok) put(q[i].d, span.reduce((a, x) => a + x.v, 0), "TTM");
  }
  return sortSteps(m);
}
// Balance-sheet figures: each year-end, and the interim dates in between.
function levelSteps(fy, interim) {
  const m = new Map();
  for (const x of fy || []) m.set(x.d, { d: x.d, v: x.v, kind: "FY", from: from(x.d, "FY") });
  for (const x of interim || []) if (!m.has(x.d)) m.set(x.d, { d: x.d, v: x.v, kind: "Q", from: from(x.d, "Q") });
  return sortSteps(m);
}

// rows: { NI, SH, EQ, QNI, QSH, QEQ, TNI } → arrays of { d, v, p } (p = period type "3M"/"6M"/"12M"/"TTM").
// Returns per-share steps [{ from, d, v, kind }] for earnings and for book, ascending by `from`.
export function perShareSteps(rows) {
  let shares = [...(rows.SH || []), ...(rows.QSH || [])].filter(x => x.v > 0).sort(byDate);
  // Yahoo restates share counts for splits (NVDA's 2023 count is post-split, checked 18 Dec 2026),
  // as it does the prices. Where a count jumps by a split-sized step, the periods before the jump
  // may not be restated: they are dropped rather than trusted.
  let cut = "";
  for (let i = 1; i < shares.length; i++) { const r = shares[i].v / shares[i - 1].v; if (r > 1.8 || r < 0.55) cut = shares[i].d; }
  if (cut) { shares = shares.filter(x => x.d >= cut); rows = Object.fromEntries(Object.entries(rows).map(([k, a]) => [k, (a || []).filter(x => x.d >= cut)])); }
  const sharesAt = d => { let s = null; for (const x of shares) { if (x.d <= d) s = x.v; } return s ?? shares[0]?.v ?? null; };
  const per = steps => steps.map(x => ({ ...x, v: x.v / sharesAt(x.d) })).filter(x => Number.isFinite(x.v));
  return { eps: per(flowSteps(rows.NI, rows.TNI, rows.QNI)), bv: per(levelSteps(rows.EQ, rows.QEQ)), tbv: per(levelSteps(rows.TB, rows.QTB)), sharesAt, cut };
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
    if (v <= cap) out.push([d, v]);
  }
  return out;
}

const since = (pts, last, days) => { const cut = iso(t(last) - days * DAY); return pts.filter(p => p[0] >= cut); };

// Stats on a weekly series [date, value]. Windows end at the latest price week, and "now" is that
// week's figure: null where it has none (a loss since), never an older week's. The 52-week high and
// low are the price's own, whether or not the ratio exists in those weeks.
function seriesStats(pts, prices) {
  if (pts.length < 8) return null;
  const last = prices[prices.length - 1][0], end = pts[pts.length - 1];
  const y1 = since(pts, last, 366), y3 = since(pts, last, 3 * 366);
  const cover = (w, days) => w.length > 1 && t(last) - t(w[0][0]) >= (days - 21) * DAY;
  const px1 = since(prices, last, 366);
  let hi = px1[0], lo = px1[0];
  for (const p of px1) { if (p[1] > hi[1]) hi = p; if (p[1] < lo[1]) lo = p; }
  const at = d => r2(pts.find(p => p[0] === d)?.[1]);
  const win = w => windowStats(w.map(p => [p[0], r2(p[1])]));
  return {
    now: end[0] === last ? r2(end[1]) : null, at: last, first: pts[0][0],
    y1: cover(y1, 365) ? win(y1) : null, y3: cover(y3, 3 * 365) ? win(y3) : null, all: win(pts),
    atHi: { d: hi[0], px: r2(hi[1]), v: at(hi[0]) }, atLo: { d: lo[0], px: r2(lo[1]), v: at(lo[0]) },
  };
}

// ─── Further metrics: enterprise value, cash returns, tangible book, ROE ───────
// Market cap = price × ordinary shares, in the accounts' currency at the week's rate; the shares
// behind one listed share (TSM 5) come from Yahoo's own market cap (`perListed`).
// EV = market cap + total debt (incl. leases) + minorities + preferred − cash and short-term
// investments. Yahoo's normalised EBITDA and operating income are used because its plain EBIT(DA)
// counts investment gains (Tencent, Amazon). Figures older than MAX_AGE are not carried forward.
const MAX_AGE = 500;
function stockExtras({ rows, prices, fxAt, sharesAt, cut, perListed, eps, bv }) {
  const flow = k => flowSteps(rows[k], rows[`T${k}`], rows[`Q${k}`]), level = k => levelSteps(rows[k], rows[`Q${k}`]);
  const S = { ebitda: flow("EBITDA"), op: flow("OP"), rev: flow("REV"), fcf: flow("FCF"),
    div: rows.DIV?.length || rows.TDIV?.length ? flow("DIV") : flow("CDIV"), bb: flow("BB"),
    debt: level("DEBT"), cashSti: level("CSTI"), cash: level("CASH"), mi: level("MI"), pref: level("PREF") };
  // No debt line in any period, though the balance sheet exists: no borrowings (Nintendo; as src/netCash.js).
  const debtNil = !S.debt.length && bv.length > 0;
  const val = (steps, d) => { const x = stepAt(steps, d); return x && t(d) - t(x.d) <= MAX_AGE * DAY ? x.v : null; };
  const out = { evEbitda: [], evOp: [], evSales: [], fcfY: [], payY: [], roe: [] };
  let ev = null;
  for (const [d, px] of prices) {
    if (cut && d < cut) continue;
    const sh = sharesAt(d), f = fxAt(d);
    if (!sh || !f) continue;
    const mc = (px * sh) / perListed / f;
    const debt = debtNil ? 0 : val(S.debt, d), cash = val(S.cashSti, d) ?? val(S.cash, d);
    ev = null;
    if (debt !== null && cash !== null) {
      const other = (val(S.mi, d) || 0) + (val(S.pref, d) || 0), v = mc + debt + other - cash;
      ev = { v, mc, debt, cash, other };
      const ratio = (key, x) => { if (v > 0 && x > 0 && v / x <= PE_NM) out[key].push([d, v / x]); };
      ratio("evEbitda", val(S.ebitda, d)); ratio("evOp", val(S.op, d)); ratio("evSales", val(S.rev, d));
    }
    const fcf = val(S.fcf, d), div = val(S.div, d), bb = val(S.bb, d);
    if (fcf !== null) out.fcfY.push([d, (fcf / mc) * 100]);
    // Cash paid out is negative in the accounts.
    if (div !== null || bb !== null) out.payY.push([d, (-((div || 0) + (bb || 0)) / mc) * 100]);
    const e = val(eps, d), b = val(bv, d);
    if (e !== null && b > 0) out.roe.push([d, (e / b) * 100]);
  }
  const stats = Object.fromEntries(Object.entries(out).map(([k, a]) => [k, seriesStats(a, prices)]));
  const lastD = prices[prices.length - 1][0];
  return {
    series: out,
    ex: { ...stats,
      // What the payout yield counts: Yahoo has no buyback line for some companies (Toyota).
      pay: { div: val(S.div, lastD) !== null, bb: val(S.bb, lastD) !== null },
      ev: ev && { neg: ev.v <= 0, debtNil, nd: r2(((ev.debt - ev.cash) / ev.v) * 100), other: r2((ev.other / ev.v) * 100) } },
  };
}

// The whole history for one stock.
//  rows   — fundamentals (see perShareSteps); ccy/fin — trading and accounts' currency (major units)
//  prices — weekly [date, close] in the trading currency's MAJOR units
//  fx     — weekly [date, rate] accounts → trading currency, or null when the same
//  quote  — Yahoo v7 { eps, pe, px } mcap } (major units) for the unit checks
//  yq     — Yahoo's own quarter-end ratios { pe: [{d,v}], pb: [...], ev: [...] (EV/EBITDA) }
export function stockHistory({ rows, prices, fx, quote, yq = {} }) {
  const { eps, bv, tbv, sharesAt, cut } = perShareSteps(rows);
  if (!prices?.length || (!eps.length && !bv.length)) return null;
  const fxPts = fx || null;
  const fxAt = d => { if (!fxPts) return 1; let r = null; for (const p of fxPts) { if (p[0] <= d) r = p[1]; else break; } return r ?? fxPts[0]?.[1] ?? null; };
  const lastD = prices[prices.length - 1][0];
  // Ordinary shares behind one listed share, from Yahoo's market cap: exact where the EPS ratio
  // carries basis noise (TSM 5.0 against 5.24). Within 10% of 1 it is timing, not a unit.
  const k = quote?.mcap > 0 && sharesAt(lastD) ? (prices[prices.length - 1][1] * sharesAt(lastD)) / quote.mcap : null;
  const perListed = k && Math.abs(k - 1) > 0.1 ? k : 1;
  // Unit check against Yahoo's own trailing EPS (in the trading currency). Beyond 1:20 it is taken only
  // where the market cap says the same (Berkshire B = 1/1,500 of the A shares Yahoo counts).
  const cur = stepAt(eps, lastD) || eps[eps.length - 1];
  let scale = 1, ratio = null;
  const yEps = quote?.eps > 0 ? quote.eps : quote?.pe > 0 && quote?.px > 0 ? quote.px / quote.pe : null;
  if (cur?.v > 0 && yEps) {
    ratio = yEps / (cur.v * (fxAt(lastD) || 1));
    const sane = (ratio > 0.05 && ratio < 25) || (k && Math.abs(k / ratio - 1) < 0.25);
    if (Number.isFinite(ratio) && sane && Math.abs(ratio - 1) > 0.35) scale = ratio;
  }
  // Per-share book takes it only where the EPS check agrees there is a unit difference (an A+H
  // company's market cap mixes two prices, which is no reason to rescale its book per share).
  const bScale = scale !== 1 && k && Math.abs(k / scale - 1) < 0.25 ? k : scale;
  const peS = ratioSeries(prices, eps, fxAt, scale, PE_NM), pbS = ratioSeries(prices, bv, fxAt, bScale);
  const pe = seriesStats(peS, prices), pb = seriesStats(pbS, prices);
  const { ex, series } = stockExtras({ rows, prices, fxAt, sharesAt, cut, perListed, eps, bv });
  ex.ptbv = seriesStats(ratioSeries(prices, tbv, fxAt, bScale), prices);
  // Agreement with Yahoo's own quarter-end ratios (about a year of them, where it has any):
  // the median gap, in %, between those and the rebuilt series in the week of each quarter-end.
  const agree = (ser, ys) => {
    const gaps = (ys || []).map(y => { const p = ser.filter(x => x[0] <= iso(t(y.d) + 4 * DAY)).pop(); return p && y.v > 0 && t(y.d) - t(p[0]) < 10 * DAY ? Math.abs(p[1] / y.v - 1) : null; }).filter(v => v !== null).sort((a, b) => a - b);
    return gaps.length ? { n: gaps.length, med: Math.round(gaps[Math.floor((gaps.length - 1) / 2)] * 100) } : null;
  };
  const loss = cur && cur.v <= 0;
  return {
    pe, pb, loss, scale: sig(scale), ratio: sig(ratio), yPe: quote?.pe ?? null,
    chk: { pe: agree(peS, yq.pe), pb: agree(pbS, yq.pb), ev: agree(series.evEbitda, yq.ev) }, ex, perListed: sig(perListed),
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
