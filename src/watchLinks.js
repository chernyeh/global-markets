// ═══════════════════════════════════════════════════════════════════════════════
// WATCHLIST — which names follow which part of the market (pure; server and browser)
// ═══════════════════════════════════════════════════════════════════════════════
// Measured, not assumed. A name is linked to a group when its weekly moves against its home
// index have followed that group's for two years: correlation 0.35 or more over 104 weeks, and
// 0.2 or more in the same direction in each of the two years. The test is read at the end of
// each of the last nine weeks and has to pass in five of them, so a name near the line doesn't
// come and go. The strongest group wins; most names follow none, and the page says so. Checked
// in Dec 2026 on past data: of 101 such links, 97 kept their direction over the next six months.
//
// Worked out on the server once a week (GET /api/watch?kind=links, api/_links.js) from three
// years of daily closes; the browser sets the latest moves against it (src/linksView.js).

import { marketOf, suffixOf } from "./data/watchMarkets.js";
import { indexAt, addDays } from "./moves.js";

// The groups. a, b: the group's move is `a` against `b` (or `a` alone, for a price).
export const GROUPS = {
  chips:     { a: "SMH", b: "RSP" },        // US chip shares against the average US stock
  shoppers:  { a: "XRT", b: "RSP" },
  housing:   { a: "ITB", b: "RSP" },
  banks:     { a: "KRE", b: "RSP" },
  factories: { a: "XLI", b: "RSP" },
  jpbanks:   { a: "1615.T", b: "1306.T" },  // TOPIX banks against TOPIX
  oil:       { a: "BZ=F" },
  miners:    { a: "GDX" },
};
export const LINK_TICKERS = [...new Set(Object.values(GROUPS).flatMap(g => [g.a, g.b]).filter(Boolean))];
// Rates and spreads a name may rise or fall with (FRED daily series, change over the week).
export const RATES = { ust2y: "DGS2", ust10y: "DGS10", bei10y: "T10YIE", hyOas: "BAMLH0A0HYM2" };

export const WEEKS = 104, MIN_WEEKS = 90, R_ALL = 0.35, R_YEAR = 0.2;
const READINGS = 9, HOLD = 5;
// A week with a move this large (log %) is about the company, or a split the feed missed.
const COMPANY_WEEK = 40;
const WINDOWS = { m1: 30, m3: 91, m6: 182 };

// Luxury houses move together but each too loosely to pass alone, so the ones on the list are
// tested as one basket. Home listings, with the US lines that stand for them.
const LUX = { "MC.PA": ["LVMUY", "LVMHF"], "RMS.PA": ["HESAY", "HESAF"], "KER.PA": ["PPRUY"], "CDI.PA": [], "CFR.SW": ["CFRUY", "CFRHF"], "UHR.SW": ["SWGAY"], "BC.MI": ["BCUCY", "BCUCF"],
  "MONC.MI": ["MONRY"], "SFER.MI": [], "1913.HK": ["PRDSY"], "RACE": ["RACE.MI"], "BRBY.L": ["BURBY"], "BOSS.DE": [], "ZGN": [], "TPR": [], "RL": [] };
const HOME_LINE = Object.fromEntries(Object.entries(LUX).flatMap(([home, lines]) => lines.map(l => [l, home])));
export const isLuxury = t => t in LUX || t in HOME_LINE;
// The listing whose prices stand for a name (a thin US line follows its home market late).
export const lineOf = t => HOME_LINE[t] || t;
// What a name is measured against: the average US stock at home in the US, else its home index.
export const homeOf = t => (suffixOf(lineOf(t)) ? marketOf(lineOf(t)).bench : "RSP");

// Asian sessions close before the US one, so their weeks are read three days later: by then
// they have traded on what the US did on Friday.
const ASIA = new Set(["T", "HK", "SI", "AX", "JK", "TW", "TWO", "SS", "SZ", "KL", "BK", "KS"]);
const ASIA_INDEX = new Set(["^HSI", "^STI", "^AXJO", "^JKSE", "^TWII", "^KLSE", "^KS11"]);
const lagOf = t => (ASIA.has(suffixOf(t)) || ASIA_INDEX.has(t) ? 3 : 0);

// The last Friday whose week is complete everywhere: four days back, so Asia's Monday is in.
export function lastWeek(today) {
  let d = addDays(today, -4);
  while (new Date(`${d}T00:00:00Z`).getUTCDay() !== 5) d = addDays(d, -1);
  return d;
}

const closeAt = (points, date) => { const i = indexAt(points, date); return i >= 0 && (Date.parse(date) - Date.parse(points[i][0])) / 86400000 <= 9 ? points[i][1] : null; };
const over = (points, from, to) => { const a = closeAt(points || [], from), b = closeAt(points || [], to); return a > 0 && b > 0 ? Math.log(b / a) * 100 : null; };
const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
const minus = (x, y) => (x === null || y === null ? null : x - y);

// Correlation and gearing of y on x over the weeks that have both.
export function fit(y, x) {
  const p = y.map((v, i) => [x[i], v]).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b)), n = p.length;
  if (n < 20) return { r: null, b: null, n };
  const mx = p.reduce((s, q) => s + q[0], 0) / n, my = p.reduce((s, q) => s + q[1], 0) / n;
  let xy = 0, xx = 0, yy = 0;
  for (const [a, b] of p) { xy += (a - mx) * (b - my); xx += (a - mx) ** 2; yy += (b - my) ** 2; }
  return xx > 0 && yy > 0 ? { r: xy / Math.sqrt(xx * yy), b: xy / xx, n } : { r: null, b: null, n };
}
// The rule: strong enough over two years, and the same way in each.
export function steady(y, x) {
  const all = fit(y, x), half = y.length / 2;
  if (all.r === null || all.n < MIN_WEEKS || Math.abs(all.r) < R_ALL) return null;
  const dir = Math.sign(all.r);
  return [fit(y.slice(0, half), x.slice(0, half)), fit(y.slice(half), x.slice(half))].every(h => h.r !== null && h.r * dir >= R_YEAR) ? all : null;
}
// The same rule read at the end of each of the last nine weeks (y and x are that much longer):
// a link has to hold in most of them. Its size is the average reading; its gearing the latest.
export function held(y, x) {
  const reads = Array.from({ length: READINGS }, (_, i) => steady(y.slice(i, i + WEEKS), x.slice(i, i + WEEKS))).filter(Boolean);
  if (reads.length < HOLD) return null;
  const now = fit(y.slice(READINGS - 1), x.slice(READINGS - 1));
  return now.r === null ? null : { r: mean(reads.map(q => q.r)), b: now.b, n: now.n };
}

const r3 = v => Math.round(v * 1000) / 1000;

// series: daily closes by Yahoo symbol; rates: daily levels by our id; tickers: the names.
// → { links: { TICKER: { k, r, b, gap, basket } }, rates: { TICKER: { ust10y: r } }, groups: { k: { r, b, gap } }, thin: [tickers] }
export function measureLinks({ series, rates = {}, tickers, end }) {
  const span = WEEKS + READINGS - 1;
  const weeks = Array.from({ length: span + 1 }, (_, i) => addDays(end, 7 * (i - span)));
  const move = (t, from, to) => { const k = lagOf(t); return over(series[t], addDays(from, k), addDays(to, k)); };
  const byWeek = f => weeks.slice(1).map((d, i) => f(weeks[i], d));
  const groupMove = Object.fromEntries(Object.entries(GROUPS).map(([k, g]) => [k, (a, z) => (g.b ? minus(move(g.a, a, z), move(g.b, a, z)) : move(g.a, a, z))]));
  const nameMove = t => (a, z) => minus(move(lineOf(t), a, z), move(homeOf(t), a, z));
  const calm = v => (v !== null && Math.abs(v) > COMPANY_WEEK ? null : v);
  const X = Object.fromEntries(Object.entries(groupMove).map(([k, f]) => [k, byWeek(f)]));
  const R = Object.fromEntries(Object.entries(rates).filter(([, p]) => p?.length).map(([k, p]) => [k, byWeek((a, z) => minus(closeAt(p, z), closeAt(p, a)))]));
  const usable = tickers.filter(t => homeOf(t) && series[lineOf(t)]?.length && series[homeOf(t)]?.length);
  const Y = Object.fromEntries(usable.map(t => [t, byWeek((a, z) => calm(nameMove(t)(a, z)))]));
  const avg = (ts, f) => (a, z) => { const v = ts.map(t => f(t)(a, z)).filter(x => x !== null); return v.length ? mean(v) : null; };

  // The usual size of the gap between a move and what the link implies, over past windows.
  const gapOf = (f, k, b) => Object.fromEntries(Object.entries(WINDOWS).map(([h, days]) => {
    const past = [];
    for (let z = addDays(end, -days); z >= addDays(end, -940); z = addDays(z, -15)) {
      const v = f(addDays(z, -days), z), x = groupMove[k](addDays(z, -days), z);
      if (v !== null && x !== null) past.push(Math.abs(v - b * x));
    }
    past.sort((p, q) => p - q);
    return [h, past.length >= 12 ? r3(1.4826 * past[Math.floor(past.length / 2)]) : null];     // a robust standard deviation
  }));

  const links = {}, tied = {};
  const last = a => a.slice(-WEEKS);
  const best = y => Object.keys(GROUPS).map(k => ({ k, ...held(y, X[k]) })).filter(x => x.r > 0).sort((a, b) => b.r - a.r)[0];
  for (const t of usable) {
    const L = best(Y[t]);
    if (L) links[t] = { k: L.k, r: r3(L.r), b: r3(L.b), gap: gapOf(nameMove(t), L.k, L.b) };
    const own = Object.entries(R).map(([id, x]) => [id, held(Y[t], x)]).filter(([, x]) => x).map(([id, x]) => [id, r3(x.r)]);
    if (own.length) tied[t] = Object.fromEntries(own);
  }
  // The luxury basket: three or more houses, tested as one.
  const lux = usable.filter(isLuxury);
  if (lux.length >= 3) {
    const y = weeks.slice(1).map((_, i) => { const v = lux.map(t => Y[t][i]).filter(x => x !== null); return v.length ? mean(v) : null; });
    const L = held(y, X.shoppers);
    if (L?.r > 0) for (const t of lux) { const own = fit(last(Y[t]), last(X.shoppers)), b = own.b ?? L.b; links[t] = { k: "shoppers", r: r3(own.r ?? L.r), b: r3(b), gap: gapOf(nameMove(t), "shoppers", b), basket: true }; }
  }
  // Each group's names taken together: gearing, and how far their average usually strays.
  const groups = {};
  for (const k of Object.keys(GROUPS)) {
    const ts = usable.filter(t => links[t]?.k === k);
    if (!ts.length) continue;
    const y = weeks.slice(1).map((_, i) => { const v = ts.map(t => Y[t][i]).filter(x => x !== null); return v.length ? mean(v) : null; });
    const L = fit(last(y), last(X[k]));
    groups[k] = { r: r3(L.r), b: r3(L.b), gap: gapOf(avg(ts, nameMove), k, L.b) };
  }
  return { links, rates: tied, groups, thin: tickers.filter(t => !usable.includes(t) || last(Y[t]).filter(v => v !== null).length < MIN_WEEKS) };
}
