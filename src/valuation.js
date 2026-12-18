// Valuation against each fund's own history — the 🌐 Countries tab's P/E and
// RANGE columns. Pure functions, shared by the server (/api/watch kind=disc and
// kind=val, the daily snapshot in /api/alerts) and the browser.
//
//  · Closed-end funds: premium/discount to NAV, from Yahoo's daily NAV series
//    (the X…X symbols): now against its 1-year and 3-year average and range,
//    a z-score against the 1-year spread, and the discount on the days the
//    price made its 52-week high and low.
//  · ETFs: Yahoo's trailing P/E (holdings-weighted). Yahoo keeps no history of
//    it for funds (checked 18 Dec 2026: the fundamentals timeseries returns
//    quarterly P/E for single stocks only), so the app records it once a day
//    (gm_kv "val_hist") and the ranges fill in as that history grows.

const DAY = 86400000;
const r2 = v => (Number.isFinite(v) ? Math.round(v * 100) / 100 : null);
const r1 = v => (Number.isFinite(v) ? Math.round(v * 10) / 10 : null);
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
const sdev = a => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, a.length - 1)); };
const iso = ms => new Date(ms).toISOString().slice(0, 10);

// Yahoo's fund P/E fails for some funds — mostly where holdings report in a
// local currency and the price is in dollars (18 Dec 2026: EWZ 0.2, EPHE 0.4,
// EPU 2.5, EEM 4.2 against IEMG 13.4). Below 5× or above 100× is not shown.
export const PE_MIN = 5, PE_MAX = 100;
export const peOk = v => Number.isFinite(v) && v >= PE_MIN && v <= PE_MAX;

// Window stats on [date, value] points (ascending).
export function windowStats(pts) {
  if (pts.length < 2) return null;
  const v = pts.map(p => p[1]);
  let lo = 0, hi = 0;
  v.forEach((x, i) => { if (x < v[lo]) lo = i; if (x > v[hi]) hi = i; });
  return { avg: r2(mean(v)), sd: r2(sdev(v)), min: r2(v[lo]), minAt: pts[lo][0], max: r2(v[hi]), maxAt: pts[hi][0], n: pts.length, from: pts[0][0] };
}
const since = (pts, lastDate, days) => { const cut = iso(Date.parse(`${lastDate}T00:00:00Z`) - days * DAY); return pts.filter(p => p[0] >= cut); };

// Price and NAV on the same dates → premium(+)/discount(−) in %.
function pairUp(price, nav) {
  const n = new Map(nav.filter(p => p[1] > 0).map(p => [p[0], p[1]]));
  return price.filter(p => p[1] > 0 && n.has(p[0])).map(p => [p[0], (p[1] / n.get(p[0]) - 1) * 100, p[1]]);
}

// daily = 1 year of daily closes { price, nav }; weekly = 5 years of weekly closes.
// The 3-year figures come from the weekly bars (each dated by its week's Monday).
export function discHistory(daily, weekly) {
  const d = pairUp(daily?.price || [], daily?.nav || []);
  if (d.length < 20) return null;
  const last = d[d.length - 1];
  const y1 = windowStats(since(d, last[0], 366));
  const w = pairUp(weekly?.price || [], weekly?.nav || []);
  const w3 = w.length ? since(w, last[0], 3 * 366) : [];
  // 3 years only where the pairs reach back that far (a week's grace).
  const y3 = w3.length >= 100 && Date.parse(`${last[0]}T00:00:00Z`) - Date.parse(`${w3[0][0]}T00:00:00Z`) >= (3 * 365 - 10) * DAY ? windowStats(w3) : null;
  // The discount on the days of the 52-week closing high and low of the price.
  const yr = since(d, last[0], 366);
  let hi = yr[0], lo = yr[0];
  for (const p of yr) { if (p[2] > hi[2]) hi = p; if (p[2] < lo[2]) lo = p; }
  return {
    now: r2(last[1]), at: last[0],
    y1, y3, z1: y1 && y1.sd > 0 ? r2((last[1] - y1.avg) / y1.sd) : null,
    atHi: { d: hi[0], px: hi[2], v: r2(hi[1]) }, atLo: { d: lo[0], px: lo[2], v: r2(lo[1]) },
  };
}

// ── Recorded P/E history (gm_kv "val_hist") ─────────────────────────────────
// { v: 1, s: { SPY: [[dayNo, pe, pb|null], …] } }, dayNo = days since 1970-01-01.
// Daily points for the last 400 days, one a week (the week's last) before
// that, nothing older than 3 years and a month: ~9 KB a fund, ~2 MB for 200.
export const dayNo = isoDate => Math.round(Date.parse(`${isoDate}T00:00:00Z`) / DAY);
export const dayIso = n => iso(n * DAY);

export function addSnapshot(hist, isoDate, values) {
  const out = { v: 1, s: { ...(hist?.s || {}) } };
  const dn = dayNo(isoDate);
  for (const [sym, x] of Object.entries(values)) {
    if (!peOk(x.pe)) continue;
    const pts = (out.s[sym] || []).filter(p => p[0] !== dn);
    pts.push([dn, r2(x.pe), Number.isFinite(x.pb) && x.pb > 0 ? r2(x.pb) : null]);
    out.s[sym] = thin(pts.sort((a, b) => a[0] - b[0]), dn);
  }
  return out;
}

export function thin(pts, today) {
  const keepFrom = today - 3 * 366 - 31, dailyFrom = today - 400;
  const weekOf = n => Math.floor((n - 4) / 7); // weeks starting Monday (day 0 was a Thursday)
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (p[0] < keepFrom) continue;
    if (p[0] < dailyFrom && pts[i + 1] && pts[i + 1][0] < dailyFrom && weekOf(pts[i + 1][0]) === weekOf(p[0])) continue;
    out.push(p);
  }
  return out;
}

// Stats for one fund's P/E history. Two sources:
//  · monthly — World PE Ratio's month-end points (api/_wpr.js), [["YYYY-MM", pe], …], back to the
//    1990s for country funds. The current month's point is today's figure, so it is left out.
//  · daily — this app's own record ([[dayNo, pe, pb], …]); its month-ends extend the monthly series
//    past World PE Ratio's last month.
// With a year of month-ends the windows (1, 3, 5, 10 years) are taken on month-ends — every month
// weighs the same; otherwise on the daily record ("since" its first day). Points outside 5–100×
// are left out: they are Yahoo's breaks, not valuations.
export function peHistory(pts, today = Math.floor(Date.now() / DAY), monthly = null) {
  const thisMonth = dayIso(today).slice(0, 7);
  const months = new Map((monthly || []).filter(p => p[0] < thisMonth && peOk(p[1])).map(p => [p[0], p[1]]));
  const fromWpr = months.size;
  for (const p of pts || []) {
    const m = dayIso(p[0]).slice(0, 7);
    if (m < thisMonth && peOk(p[1]) && (!fromWpr || m > [...months.keys()].pop())) months.set(m, p[1]); // the month's last record wins
  }
  const mpts = despikeMonths([...months.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)));
  if (mpts.length >= 12) {
    const [ty, tm] = thisMonth.split("-").map(Number);
    const cut = k => { const n = ty * 12 + tm - 1 - k; return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, "0")}`; };
    const firstM = mpts[0][0];
    // A window counts where the record covers at least 90% of it.
    const win = yrs => (firstM <= cut(Math.round(yrs * 12 * 0.9)) ? windowStats(mpts.filter(p => p[0] >= cut(yrs * 12))) : null);
    const last = mpts[mpts.length - 1];
    return { monthly: true, src: fromWpr ? "wpr" : "own", first: firstM, n: mpts.length, all: windowStats(mpts),
      y1: win(1), y3: win(3), y5: win(5), y10: win(10), last: { m: last[0], v: last[1] } };
  }
  if (!pts?.length) return null;
  const asPts = pts.filter(p => peOk(p[1])).map(p => [dayIso(p[0]), p[1]]);
  if (!asPts.length) return null;
  const first = dayNo(asPts[0][0]), span = today - first;
  const win = days => (span >= days * 0.9 ? windowStats(asPts.filter(p => dayNo(p[0]) >= today - days)) : null);
  const lastM = mpts[mpts.length - 1];
  return { src: "own", first: asPts[0][0], days: span, n: asPts.length, all: windowStats(asPts), y1: win(366), y3: win(3 * 366),
    last: lastM ? { m: lastM[0], v: lastM[1] } : null };
}

// A single month 25%+ away from both neighbours, the same way, is a glitch in the source, not a
// valuation (INDA, Mar 2026: 23.4 → 12.3 → 21.4). Dropped.
function despikeMonths(pts) {
  return pts.filter((p, i) => {
    const a = pts[i - 1]?.[1], b = pts[i + 1]?.[1];
    if (!a || !b) return true;
    const ra = p[1] / a - 1, rb = p[1] / b - 1;
    return !(Math.abs(ra) > 0.25 && Math.abs(rb) > 0.25 && Math.sign(ra) === Math.sign(rb));
  });
}

// Is today's P/E consistent with the last month-end? P/E ÷ price backs out trailing earnings, so
// the earnings change implied since the month-end is (1 + price change) ÷ (P/E now ÷ P/E then) − 1.
// An index's trailing earnings move a few percent a quarter; over 10% within weeks is a break in
// Yahoo's figure (18 Dec 2026: EWU 16.4 → 12.6 with the price −3.4% implies earnings +26%; VT
// read 20.0 in the morning and 14.7 by the afternoon). Then the month-end P/E moved with the
// price since is the better estimate (it assumes earnings unchanged since the month-end).
// mtd = price change since the last close of the previous month, %.
export const EPS_JUMP = 0.10;
export function peCheck(pe, h, mtd, today = Math.floor(Date.now() / DAY)) {
  if (!h?.last?.v || !Number.isFinite(mtd)) return null;
  const prev = new Date(today * DAY); prev.setUTCDate(0); // the previous month's last day
  if (h.last.m !== prev.toISOString().slice(0, 7)) return null;
  const est = r2(h.last.v * (1 + mtd / 100));
  const implied = Number.isFinite(pe) && pe > 0 ? (1 + mtd / 100) / (pe / h.last.v) - 1 : null;
  const broken = implied === null || Math.abs(implied) > EPS_JUMP;
  return { est, implied: implied === null ? null : r1(implied * 100), from: h.last, mtd: r1(mtd), broken };
}

// The range a row's bar draws: 3 years where there is one, else 1 year, else
// what has been recorded. For CEFs the figure is P/NAV; for ETFs, the P/E.
export function rangeOf(h, now) {
  if (!h || !Number.isFinite(now)) return null;
  const w = h.y3 || h.y1 || h.all;
  // A record shorter than ~3 months draws no bar: its spread says little yet.
  if (!w || w.n < (h.y1 || h.y3 ? 5 : 60) || !(w.max > w.min)) return null;
  // The 3-year range is from weekly closes; the daily 1-year extremes sit inside it.
  const lo = Math.min(w.min, h.y1?.min ?? w.min, now), hi = Math.max(w.max, h.y1?.max ?? w.max, now);
  const ref = h.y1 || w;
  return {
    lo, hi, avg: w.avg, now, label: h.y3 ? "3Y" : h.y1 ? "1Y" : `since ${h.first || w.from}`,
    // The 1-year range inside the longer one, where both exist.
    in1: h.y3 && h.y1 ? [h.y1.min, h.y1.max] : null,
    // Where now sits against the 1-year spread (or the whole record): z-score.
    z: ref.sd > 0 ? r1((now - ref.avg) / ref.sd) : null,
    pct: hi > lo ? (now - lo) / (hi - lo) : null,
  };
}
