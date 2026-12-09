// ═══════════════════════════════════════════════════════════════════════════════
// WATCHLIST SCREEN — pure calculations (browser and server)
// ═══════════════════════════════════════════════════════════════════════════════
// A name becomes a candidate only when four gates line up:
//   1 POOL    bad news is in the price: within 5% of its 52-week low, or ≥30% off
//             the high and in the bottom quarter of its range — AND behind its home
//             index (so the fall is its own, not the market's)
//   2 CHANGE  a dated change at the company (management, shareholders, strategy,
//             capital, takeover, policy), net positive and confirmed
//   3 MACRO   the macro driver behind the sector is no longer getting worse
//   4 TRAP    the balance sheet can carry it until the change pays off
// Tiers: candidate (all four) · watching (pool + a positive change, something
// missing) · trap (pool + a negative change or a failed balance sheet) · pool.
// Trim prompts run the other way: your names near a 52-week high with a
// negative change. No model here — the model only tags headlines (radarMonitor).

import { majorCurrency } from "./data/watchMarkets.js";
import { despike } from "./priceClean.js";
import { latestBalance } from "./netCash.js";
import { FINANCIAL_SECTORS } from "./data/radarExposures.js";

const DAY = 86400000;
const ok = v => v !== null && v !== undefined && Number.isFinite(v);
const r5 = v => (ok(v) ? Number(v.toPrecision(5)) : null);
const pct = (a, b) => (ok(a) && ok(b) && b ? (a / b - 1) * 100 : null);

// ─── Thresholds (one place; the README and the tips quote these) ─────────────
export const RADAR_RULES = {
  nearLowPct: 5,          // within 5% of the 52-week low …
  deepOffHighPct: -30,    // … or 30%+ below the 52-week high and still in
  deepPos52: 0.25,        //   the bottom quarter of the 52-week range (not a spike that halved)
  rel3mPp: -5,            // and ≥5pp behind the home index over 3 months …
  rel6mPp: -10,           // … or ≥10pp over 6 months
  minSessions: 120,       // too short a history to judge
  changeDays: 365,        // change events counted over 12 months
  decideDays: 14,         // a candidate gets a decision within 14 days
  weeklyCap: 5,           // at most 5 candidates put forward at once
  ndEbitdaFail: 4, ndEbitdaWarn: 3, convFail: 0.5, dilutionWarn: 10,
  thinUsd: 5e6,           // under USD 5m a day traded = thin
  r10pp: 2,               // results reaction vs index, 2 sessions, in pp
  nearHighPos: 0.9,       // trim prompts: in the top 10% of the 52-week range
};
const R = RADAR_RULES;

// ─── Price statistics from a Yahoo daily series ─────────────────────────────
// Bad prints are dropped first (src/priceClean.js, shared with the Names board).
export { despike };

// s = { points: [["YYYY-MM-DD", close|null]], currency } (api/macro.js parser).
export function screenStats(s) {
  if (!s?.points?.length) return null;
  const { ccy, div } = majorCurrency(s.currency);
  const pts = despike(s.points.filter(p => typeof p[1] === "number" && Number.isFinite(p[1]) && p[1] > 0).map(p => [p[0], p[1] / div]));
  const n = pts.length;
  if (n < 2) return null;
  const last = pts[n - 1][1];
  const back = k => (n - 1 - k >= 0 ? pts[n - 1 - k][1] : null);
  const win = pts.slice(-252);
  let hi = -Infinity, lo = Infinity, iHi = 0, iLo = 0;
  win.forEach(([, v], i) => { if (v >= hi) { hi = v; iHi = i; } if (v <= lo) { lo = v; iLo = i; } });
  return {
    last: r5(last), lastDate: pts[n - 1][0], ccy, n,
    chg1m: r5(pct(last, back(21))), chg3m: r5(pct(last, back(63))), chg6m: r5(pct(last, back(126))), chg1y: n >= 200 ? r5(pct(last, pts[Math.max(0, n - 253)][1])) : null,
    lo52: r5(lo), hi52: r5(hi), pos52: hi > lo ? r5((last - lo) / (hi - lo)) : null,
    offHi: r5(pct(last, hi)), upLo: r5(pct(last, lo)),
    dHi: win.length - 1 - iHi, dLo: win.length - 1 - iLo,   // sessions since the high / the low
  };
}

// Last n daily closes (for results reactions), compact.
export function closesOf(s, n = 260) {
  if (!s?.points?.length) return null;
  const { div } = majorCurrency(s.currency);
  return despike(s.points.filter(p => typeof p[1] === "number" && p[1] > 0)).slice(-n).map(([d, v]) => [d, r5(v / div)]);
}

// ─── Balance sheet (Yahoo fundamentals timeseries, annual) ──────────────────
// rows: { TotalDebt: [{d, v}], ... } newest last → summary for Gate 4.
export function bsSummary(rows, ccy = null) {
  const get = k => (rows?.[k] || []).filter(x => ok(x.v)).sort((a, b) => (a.d < b.d ? -1 : 1));
  const last = k => get(k).at(-1) || null;
  // Net debt from the latest balance sheet (interim when newer than the year-end), against the last full year's EBITDA.
  const lb = latestBalance(rows);
  const debt = lb ? { d: lb.d, v: lb.debt } : last("TotalDebt");
  const cash = lb ? { d: lb.d, v: lb.cash } : last("CashCashEquivalentsAndShortTermInvestments") || last("CashAndCashEquivalents");
  const ebitda = last("EBITDA") || last("NormalizedEBITDA");
  const op = get("OperatingIncome").slice(-3), ocf = get("OperatingCashFlow").slice(-3);
  const sh = get("OrdinarySharesNumber");
  const year = (ebitda || debt || last("OperatingIncome"))?.d || null;
  const nd = debt && cash ? debt.v - cash.v : debt ? debt.v : null;
  const sumOp = op.reduce((a, x) => a + x.v, 0), sumOcf = ocf.reduce((a, x) => a + x.v, 0);
  const sh0 = sh.length >= 4 ? sh.at(-4) : sh[0];
  return {
    year, bsDate: lb?.d || debt?.d || null, bsInterim: !!lb?.interim, ccy, netDebt: nd, ebitda: ebitda?.v ?? null,
    ndEbitda: ok(nd) && ebitda?.v > 0 ? nd / ebitda.v : null,
    ebitdaNeg: ebitda ? ebitda.v <= 0 : null,
    conv: op.length >= 2 && ocf.length >= 2 && sumOp > 0 ? sumOcf / sumOp : null, convYears: Math.min(op.length, ocf.length),
    shChg: sh.length >= 2 && sh0?.v > 0 ? (sh.at(-1).v / sh0.v - 1) * 100 : null, shYears: sh.length >= 2 ? Number(sh.at(-1).d.slice(0, 4)) - Number(sh0.d.slice(0, 4)) : null,
  };
}

// Gate 4 → { status: pass | warn | fail | na | pending, notes[] }
export function trapCheck(bs, sec) {
  if (FINANCIAL_SECTORS.has(sec)) return { status: "na", notes: ["financial — leverage tests don't apply"] };
  if (!bs) return { status: "pending", notes: ["balance sheet not loaded"] };
  const notes = [];
  let st = "pass";
  const worse = s => { if (s === "fail" || (s === "warn" && st === "pass")) st = s; };
  if (bs.ebitdaNeg) { worse("fail"); notes.push("EBITDA negative"); }
  else if (ok(bs.ndEbitda)) {
    if (bs.ndEbitda > R.ndEbitdaFail) { worse("fail"); notes.push(`net debt ${bs.ndEbitda.toFixed(1)}× EBITDA`); }
    else if (bs.ndEbitda > R.ndEbitdaWarn) { worse("warn"); notes.push(`net debt ${bs.ndEbitda.toFixed(1)}× EBITDA`); }
    else notes.push(bs.ndEbitda <= 0 ? "net cash" : `net debt ${bs.ndEbitda.toFixed(1)}× EBITDA`);
  } else notes.push("no EBITDA figure");
  if (ok(bs.conv)) {
    if (bs.conv < R.convFail) { worse("fail"); notes.push(`OCF only ${Math.round(bs.conv * 100)}% of OP (${bs.convYears}y)`); }
    else notes.push(`OCF ${Math.round(bs.conv * 100)}% of OP (${bs.convYears}y)`);
  }
  if (ok(bs.shChg) && bs.shChg > R.dilutionWarn) { worse("warn"); notes.push(`shares +${bs.shChg.toFixed(0)}% in ${bs.shYears}y`); }
  else if (ok(bs.shChg) && bs.shChg < -2) notes.push(`shares ${bs.shChg.toFixed(0)}% in ${bs.shYears}y (buybacks)`);
  return { status: st, notes };
}

// ─── Gate 1: the pool ───────────────────────────────────────────────────────
// st: screenStats; idx: the home index's screenStats.
export function poolTest(st, idx) {
  if (!st || st.n < R.minSessions) return { pass: false, why: st ? "short history" : "no price" };
  const rel3m = ok(st.chg3m) && ok(idx?.chg3m) ? st.chg3m - idx.chg3m : null;
  const rel6m = ok(st.chg6m) && ok(idx?.chg6m) ? st.chg6m - idx.chg6m : null;
  const nearLow = ok(st.upLo) && st.upLo <= R.nearLowPct;
  const deep = ok(st.offHi) && st.offHi <= R.deepOffHighPct && ok(st.pos52) && st.pos52 <= R.deepPos52;
  const behind = (ok(rel3m) && rel3m <= R.rel3mPp) || (ok(rel6m) && rel6m <= R.rel6mPp);
  return { pass: (nearLow || deep) && behind, nearLow, deep, behind, rel3m, rel6m };
}

// ─── Gate 2: change events ──────────────────────────────────────────────────
// Categories the classifier may use. mgmt = management/shareholder/strategy
// change (the "change agents"); the rest are context (results, guidance…).
export const CHANGE_CATS = {
  CEO:        { label: "CEO / president", agent: true },
  CFO:        { label: "CFO", agent: true },
  BOARD:      { label: "board / chair", agent: true },
  ACTIVIST:   { label: "activist / shareholder", agent: true },
  TAKEOVER:   { label: "takeover / bid", agent: true },
  STRATEGY:   { label: "strategy / restructuring", agent: true },
  CAPITAL:    { label: "capital return / raise", agent: true },
  POLICY:     { label: "policy / regulation", agent: true },
  INSIDER:    { label: "insider dealing", agent: false },
  GUIDANCE:   { label: "guidance", agent: false },
  RESULTS:    { label: "results", agent: false },
  LEGAL:      { label: "legal / probe", agent: false },
  ACCOUNTING: { label: "accounting", agent: false },
  R10:        { label: "Rule 10 (results reaction)", agent: false },
};

// Company releases and newswires count as a company source on their own.
const COMPANY_OUTLET = /newswire|business wire|globe ?newswire|pr ?newswire|accesswire|jcn|newsroom|ニュースルーム|適時開示|tdnet|investor relations|asx announcement|プレスリリース|@press|pr times/i;
export const isCompanyOutlet = o => COMPANY_OUTLET.test(String(o || ""));

const weightOf = (d, now) => {
  const age = (now - Date.parse(`${d}T00:00:00Z`)) / DAY;
  return age <= 90 ? 1 : age <= 180 ? 0.75 : age <= R.changeDays ? 0.5 : 0;
};

// ─── How much each kind of change counts (your choice of preset) ────────────
// Each event scores materiality (1–3, from the tagger) × recency (1 to 90 days,
// ¾ to 180, ½ to 365) × the preset's weight for its category and direction.
// Presets other than "materiality only" also count repeats of the same kind of
// event at a discount (1, ½, ¼ …), so ten headlines about one buyback programme
// don't outweigh a CEO change. Thresholds (net +2 to be positive) are unchanged.
// Weights: [when it improves the outlook, when it worsens it].
const EVIDENCE = {
  ACTIVIST: [1.5, 1], INSIDER: [1.5, 0.5], CAPITAL: [1.5, 1.5], CEO: [1.25, 1], CFO: [0.75, 1.25], BOARD: [0.75, 0.75],
  STRATEGY: [1.25, 1], TAKEOVER: [0.5, 0.5], POLICY: [1, 1], GUIDANCE: [1, 1.25], RESULTS: [0.5, 0.75], LEGAL: [1, 0.75],
  ACCOUNTING: [1, 2], R10: [1, 1.25],
};
const REFORM_JP = {
  ...EVIDENCE, ACTIVIST: [2, 1], CAPITAL: [1.75, 1.5], BOARD: [1.25, 0.75], STRATEGY: [1.5, 1], TAKEOVER: [1, 1], CEO: [1, 1], INSIDER: [1, 0.5],
};
const TURNAROUND = {
  ...EVIDENCE, CEO: [2, 1.25], CFO: [1.25, 1.5], STRATEGY: [1.75, 1.25], BOARD: [1, 0.75], ACTIVIST: [1.25, 1], CAPITAL: [1, 1.5],
  GUIDANCE: [1.25, 1.25], RESULTS: [0.75, 0.75], R10: [1.25, 1.25], INSIDER: [1.25, 0.75],
};
export const WEIGHT_PRESETS = {
  materiality: { label: "materiality only", short: "as built", decay: false, of: () => null,
    tip: "As first built: every kind of change counts the same; only the tagger's materiality (1–3) and recency matter. Repeats count in full." },
  evidence: { label: "evidence-weighted", short: "evidence", decay: true, of: () => EVIDENCE,
    tip: "Leans on the kinds of change that research found prices only slowly: activist stakes, insider buying, buybacks by cheap companies, outsider CEOs and restructuring count more; takeover news counts less (the price moves on the day). On the downside, accounting problems, equity raises and abrupt CFO exits count most." },
  reform: { label: "governance reform (Japan) + evidence", short: "reform JP", decay: true, of: m => (m === "JP" ? REFORM_JP : EVIDENCE),
    tip: "Tokyo names: tilted to the reforms the TSE has pushed since March 2023 — activists, buybacks and cross-shareholding sales, board changes, cost-of-capital plans, parent–subsidiary buyouts. US and Australia: evidence-weighted." },
  turnaround: { label: "turnaround", short: "turnaround", decay: true, of: () => TURNAROUND,
    tip: "For management-led recoveries: new CEO and CFO, restructuring and the first results and guidance that show it working count most. Pair it with your own read of the new managers' record." },
};
export const DEFAULT_WEIGHTS = "materiality";
export const weightOfEvent = (weights, e) => (weights?.[e.cat] ? weights[e.cat][e.dir > 0 ? 0 : 1] : 1);

// events: [{ d, cat, dir, mat, conf, n, what, ... }] → status for Gate 2.
// opts: { preset (WEIGHT_PRESETS id), m (market) } — omitted = materiality only.
export function changeStatus(entry, now = Date.now(), { preset = DEFAULT_WEIGHTS, m = null } = {}) {
  if (!entry) return { status: "unscanned", pos: 0, neg: 0, confirmed: 0, events: [] };
  const P = WEIGHT_PRESETS[preset] || WEIGHT_PRESETS[DEFAULT_WEIGHTS];
  const weights = P.of(m);
  const events = (entry.items || []).filter(e => weightOf(e.d, now) > 0 && e.dir)
    .map(e => ({ ...e, base: (e.mat || 1) * weightOf(e.d, now), mult: weightOfEvent(weights, e) }));
  // Repeats of one kind of event (same category and direction) at a discount, strongest first.
  const nth = {};
  for (const e of [...events].sort((a, b) => b.base * b.mult - a.base * a.mult)) {
    const k = `${e.cat}:${e.dir}`;
    const i = nth[k] = (nth[k] ?? -1) + 1;
    e.decay = P.decay ? 0.5 ** i : 1;
    e.score = Math.round(e.base * e.mult * e.decay * 100) / 100;
  }
  let pos = 0, neg = 0, confirmed = 0, severe = null;
  for (const e of events) {
    if (e.dir > 0) { pos += e.score; if (e.conf) confirmed++; } else neg += e.score;
    if (e.dir < 0 && e.mat >= 3 && weightOf(e.d, now) >= 0.75 && !severe) severe = e;
  }
  const status = !events.length ? "none"
    : severe && neg >= pos ? "negative"
    : neg >= 2 && neg > pos ? "negative"
    : pos >= 2 && pos >= neg * 1.5 ? "positive"
    : pos >= 2 && neg >= 2 ? "mixed" : "minor";
  return { status, pos: Math.round(pos * 10) / 10, neg: Math.round(neg * 10) / 10, confirmed, severe, preset: P.label, events: events.sort((a, b) => (a.d < b.d ? 1 : -1)) };
}

// Rule 10 at stock level: good results / guidance that fail to lift the price
// against the index over 2 sessions are a red flag; bad news that doesn't hurt
// is a bottoming marker. closes / idxCloses: [[date, close]].
export function rule10(events, closes, idxCloses) {
  if (!closes?.length || !idxCloses?.length) return [];
  const move = (cs, d) => {
    const i = cs.findIndex(p => p[0] >= d);
    if (i < 1) return null;
    const j = Math.min(cs.length - 1, i + 1);      // the event day and the session after
    return pct(cs[j][1], cs[i - 1][1]);
  };
  const out = [];
  for (const e of events || []) {
    if (!["RESULTS", "GUIDANCE"].includes(e.cat) || !e.dir) continue;
    const a = move(closes, e.d), b = move(idxCloses, e.d);
    if (!ok(a) || !ok(b)) continue;
    const rel = a - b;
    if (e.dir > 0 && rel <= -R.r10pp) out.push({ d: e.d, cat: "R10", dir: -1, mat: 2, conf: true, n: 1, rel, what: `good ${e.cat === "RESULTS" ? "results" : "guidance"} failed to lift the price (${rel.toFixed(1)}pp vs index)` });
    if (e.dir < 0 && rel >= R.r10pp) out.push({ d: e.d, cat: "R10", dir: 1, mat: 1, conf: true, n: 1, rel, what: `bad ${e.cat === "RESULTS" ? "results" : "guidance"} didn't hurt (+${rel.toFixed(1)}pp vs index)` });
  }
  return out;
}

// ─── Gate 3: macro driver ───────────────────────────────────────────────────
// S: the Macro tab's resolved series ({ points, chg, unit }); sign: +1 / −1.
// Changes over ~1, 3 and 6 months, signed so that + = good for the stock.
// worsening = still moving against the stock over 1 and 3 months → the gate fails.
export function driverStatus(S, id, sign) {
  const s = S?.[id];
  const pts = s?.points?.filter(p => ok(p[1]));
  if (!pts || pts.length < 30) return { id, s: sign, status: "na", label: s?.label || id };
  const last = pts.at(-1);
  const at = days => {
    const cut = new Date(Date.parse(`${last[0]}T00:00:00Z`) - days * DAY).toISOString().slice(0, 10);
    for (let i = pts.length - 1; i >= 0; i--) if (pts[i][0] <= cut) return pts[i][1];
    return null;
  };
  const bp = s.chg === "bp";
  const diff = b => (!ok(b) ? null : bp ? (last[1] - b) * (s.unit === "%" ? 100 : 1) : pct(last[1], b));
  const d1 = diff(at(30)), d3 = diff(at(91)), d6 = diff(at(182));
  const floor = bp ? 10 : 1.5;
  const g = v => (ok(v) ? v * sign : null);
  const [g1, g3, g6] = [g(d1), g(d3), g(d6)];
  let status;
  if (!ok(g1) || !ok(g3)) status = "na";
  else if (g1 < -floor && g3 < 0) status = "worsening";
  else if (g1 > floor && ((ok(g6) && g6 < 0) || g3 < 0)) status = "turning";
  else if (g3 > 0 && g1 >= -floor) status = "tailwind";
  else if (g3 > 0 && g1 < -floor) status = "fading";
  else status = "stalling";                       // was against the stock, no longer getting worse
  return { id, s: sign, status, d1, d3, d6, unit: bp ? "bp" : "%", label: s.label || id, asOf: last[0] };
}

export const DRIVER_STATUS = {
  turning:   { label: "turning", tone: "good", tip: "Moved against the stock over 3–6 months, has turned its way in the last month." },
  tailwind:  { label: "tailwind", tone: "good", tip: "Moving the stock's way over 3 months and not reversing." },
  stalling:  { label: "stalled", tone: "neutral", tip: "Was against the stock; no longer getting worse (last month within the noise band)." },
  fading:    { label: "fading", tone: "warn", tip: "A 3-month tailwind that reversed in the last month." },
  worsening: { label: "worsening", tone: "bad", tip: "Still moving against the stock over both 1 and 3 months — the macro gate fails." },
  na:        { label: "no data", tone: "neutral", tip: "The Macro tab has no usable history for this driver." },
};

// ─── Tiers ──────────────────────────────────────────────────────────────────
// n: { pool, change, macro: [driverStatus], trap, strict } → { tier, missing[] }
export function tierOf(n) {
  if (!n.pool?.pass) return { tier: "none", missing: [] };
  const c = n.change, first = n.macro?.[0];
  const macroBad = first?.status === "worsening";
  // A failing balance sheet makes a trap only for a name with a change (as when balance sheets loaded
  // only for those); without one the name stays in the pool, its ✗ shown in the balance-sheet column.
  if (c.status === "negative" || (n.trap?.status === "fail" && ["positive", "mixed"].includes(c.status))) {
    return { tier: "trap", missing: [], why: c.status === "negative" ? (c.severe?.what || "net negative change") : `balance sheet: ${n.trap.notes.join(", ")}` };
  }
  if (c.status === "unscanned") return { tier: "pool", missing: ["not scanned for changes yet"] };
  if (c.status === "positive" || c.status === "mixed") {
    const missing = [];
    if (c.status === "mixed") missing.push("negative changes offset the positive");
    const needConf = n.strict ? 2 : 1;
    if (c.confirmed < needConf) missing.push(n.strict ? `stress regime: needs ${needConf} confirmed positive changes (has ${c.confirmed})` : "positive change not confirmed (company release or 2+ outlets)");
    if (macroBad) missing.push(`${first.label} still worsening`);
    if (n.trap?.status === "pending") missing.push("balance sheet not checked");
    return { tier: missing.length ? "watching" : "candidate", missing };
  }
  return { tier: "pool", missing: [c.status === "none" ? "no change found" : "changes too small"] };
}

// Candidate rank: strength of the change, depth of the reset, macro turning, Rule-10 marker.
export function rankScore(n) {
  const c = n.change;
  const depth = ok(n.st?.offHi) ? Math.min(6, -n.st.offHi / 10) : 0;
  const turn = n.macro?.[0]?.status === "turning" ? 1 : 0;
  const shrug = (n.r10 || []).some(e => e.dir > 0) ? 1 : 0;
  return Math.round(((c.pos - c.neg) * 2 + depth + turn + shrug) * 10) / 10;
}

// Trim prompt: your held / watchlist name near its 52-week high with a negative change.
export function trimPrompt(st, change, r10) {
  if (!st || !ok(st.pos52) || st.pos52 < R.nearHighPos) return null;
  const failed = (r10 || []).find(e => e.dir < 0);
  if (change?.status === "negative" || failed) return { why: failed ? failed.what : (change.severe?.what || "net negative change") };
  return null;
}

// Liquidity in USD a day (rough FX from the Macro tab where it has it).
export function advUsd(f, last, fx) {
  if (!f?.adv || !ok(last)) return null;
  const ccy = f.ccy || "USD";
  const rate = ccy === "USD" ? 1 : ccy === "JPY" ? (fx.usdjpy ? 1 / fx.usdjpy : 1 / 150) : ccy === "AUD" ? (fx.audusd || 0.65) : null;
  return rate ? f.adv * last * rate : null;
}

// Decision clock for a candidate: first flagged + 14 days.
export function decideBy(seenDate) {
  if (!seenDate) return null;
  return new Date(Date.parse(`${seenDate}T00:00:00Z`) + R.decideDays * DAY).toISOString().slice(0, 10);
}
