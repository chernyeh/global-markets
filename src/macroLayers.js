// ═══════════════════════════════════════════════════════════════════════════════
// MACRO MONITOR — stress layers: rule engine and the three portfolio rules
// ═══════════════════════════════════════════════════════════════════════════════
// evaluateLayers(S, results, { paths, pasted }) → { indicators, layers, rules }
//   indicators  { [id]: { status, now, asOf, spark, … } } for every indicator in
//               src/data/macroLayers.js
//   layers      [{ …layer, tone: red|amber|green|na, counts, items }]
//   rules       { s19, s20, s21 } — results in the board's signal shape
// Pure: the browser and the scheduled server check run the same code on the same
// data, so they agree. "Within N days" is read from the data (each rule is
// re-run on the series as they stood on each session of the window), not from
// stored history — nothing to sync, and a first run already knows the window.
//
// Status (spec §4.2): bearish when the bear rule holds and the all-clear rule
// does not; all-clear the other way round; neutral when both or neither hold;
// stale when the reading is too old; na when there are too few observations.
// Layer colour (spec §4.2, stale and no-data left out of the count): red when a
// third or more of the live indicators are bearish; green when a third or more
// are all-clear and none bearish; amber otherwise.

import { LAYERS, LAYER_INDICATORS, LAYER_RULES } from "./data/macroLayers.js";
import { monthlyChanges, round1, isoDay } from "./macroData.js";
import { bankOutlook } from "./macroPolicy.js";
import { releaseOutcomes } from "./macroRule10.js";
import { fmtLevel, fmtChg, fmtQuarter } from "./macroFormat.js";

const DAY = 86400000;
const dayMs = d => Date.parse(`${d}T00:00:00Z`);
const STALE_DAYS = { daily: 10, weekly: 21, monthly: 100, quarterly: 250 };  // quarterly: FRED dates a quarter at its first day; bank CRE delinquency for Q4 (dated 1 Oct) lands ≈ late Feb
const COUNTED = new Set(["bearish", "neutral", "all_clear"]);
const sgn = (v, dp = 0) => `${Number(Math.abs(v).toFixed(dp)) === 0 ? "±" : v > 0 ? "+" : "−"}${Math.abs(v).toFixed(dp)}`;
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// ── Series as the rules read them ───────────────────────────────────────────
function transformed(points, transform) {
  if (!transform || transform === "level") return points;
  const k = transform === "yoy" ? "yoy" : "mom";
  return monthlyChanges(points).filter(c => c[k] !== null).map(c => [`${c.month}-01`, round1(c[k])]);
}
const tail = (pts, k) => pts.slice(Math.max(0, pts.length - k));
const vals = pts => pts.map(p => p[1]);
const maxOf = pts => Math.max(...vals(pts));
const minOf = pts => Math.min(...vals(pts));
const mean = pts => vals(pts).reduce((a, b) => a + b, 0) / pts.length;
// Last observation of each calendar week (weeks start Monday).
function weekly(pts) {
  const out = new Map();
  for (const p of pts) {
    const t = dayMs(p[0]);
    const monday = isoDay(t - ((new Date(t).getUTCDay() + 6) % 7) * DAY);
    out.set(monday, p);
  }
  return [...out.values()];
}

// ── Operators (spec §4.1) ────────────────────────────────────────────────────
// Each returns true / false, or null when there are too few observations.
const OPS = {
  gt: (p, r) => p.at(-1)[1] > r.value,
  lt: (p, r) => p.at(-1)[1] < r.value,
  gte: (p, r) => p.at(-1)[1] >= r.value,
  lte: (p, r) => p.at(-1)[1] <= r.value,
  between: (p, r) => p.at(-1)[1] >= r.low && p.at(-1)[1] <= r.high,
  // change over `window` observations, in the series' units / in %
  chg_gt: (p, r) => (p.length > (r.window || 1) ? p.at(-1)[1] - p.at(-1 - (r.window || 1))[1] > r.value : null),
  chg_lt: (p, r) => (p.length > (r.window || 1) ? p.at(-1)[1] - p.at(-1 - (r.window || 1))[1] < r.value : null),
  chg_pct_gt: (p, r) => (p.length > r.window ? (p.at(-1)[1] / p.at(-1 - r.window)[1] - 1) * 100 > r.value : null),
  chg_pct_lt: (p, r) => (p.length > r.window ? (p.at(-1)[1] / p.at(-1 - r.window)[1] - 1) * 100 < r.value : null),
  // latest is the max / min of the last `window` observations (≥20 needed)
  new_high: (p, r) => (p.length >= 20 ? p.at(-1)[1] >= maxOf(tail(p, r.window)) : null),
  new_low: (p, r) => (p.length >= 20 ? p.at(-1)[1] <= minOf(tail(p, r.window)) : null),
  // distance below the trailing 252-observation peak
  below_peak_by: (p, r) => (p.length >= 20 ? maxOf(tail(p, 252)) - p.at(-1)[1] >= r.value : null),
  below_peak_by_pct: (p, r) => (p.length >= 20 ? (1 - p.at(-1)[1] / maxOf(tail(p, 252))) * 100 >= r.value : null),
  pct_from_high_lt: (p, r) => (p.length >= 20 ? (p.at(-1)[1] / maxOf(tail(p, 252)) - 1) * 100 < r.value : null),
  // weekly closes lower (higher) for `value` weeks in a row
  falling_for_weeks: (p, r) => { const w = weekly(p); if (w.length <= r.value) return null; const t = tail(w, r.value + 1); return t.every((x, i) => !i || x[1] < t[i - 1][1]); },
  rising_for_weeks: (p, r) => { const w = weekly(p); if (w.length <= r.value) return null; const t = tail(w, r.value + 1); return t.every((x, i) => !i || x[1] > t[i - 1][1]); },
  // stabilisation: every observation of the last `weeks` weeks within ±value% of their average
  range_pct_for_weeks: (p, r) => {
    const from = isoDay(dayMs(p.at(-1)[0]) - r.weeks * 7 * DAY);
    if (p[0][0] > from) return null;
    const w = p.filter(x => x[0] > from);
    const avg = mean(w);
    return w.every(x => Math.abs(x[1] / avg - 1) * 100 <= r.value);
  },
  // each of the last `n` observations lower than the one before (n quarters running, for quarterly series)
  falling_for_n: (p, r) => (p.length > r.n ? tail(p, r.n + 1).every((x, i, a) => !i || x[1] < a[i - 1][1]) : null),
  gte_for_n: (p, r) => (p.length >= r.n ? tail(p, r.n).every(x => x[1] >= r.value) : null),
  lte_for_n: (p, r) => (p.length >= r.n ? tail(p, r.n).every(x => x[1] <= r.value) : null),
  above_ma: (p, r) => (p.length >= r.window ? p.at(-1)[1] > mean(tail(p, r.window)) : null),
  below_ma: (p, r) => (p.length >= r.window ? p.at(-1)[1] < mean(tail(p, r.window)) : null),
  // the low of the last 3 months above the low of the 3 months before, and the
  // price has bounced off it (the low is not in the last 5 sessions)
  higher_low: p => {
    if (p.length < 126) return null;
    const recent = tail(p, 63), prior = p.slice(p.length - 126, p.length - 63);
    const lo = minOf(recent);
    const at = recent.findIndex(x => x[1] === lo);
    return lo > minOf(prior) && at < recent.length - 5;
  },
};

// Operators that read several series or the policy paths.
const SPECIAL = {
  // Signal 16's "calmer lows" test: S&P within 3% of its 3-month low while VIX
  // is at most 75% of its 3-month spike.
  lower_low_less_fear: ctx => {
    const spx = ctx.pts("spx"), vix = ctx.pts("vix");
    if (spx.length < 40 || vix.length < 40) return null;
    return vix.at(-1)[1] <= 0.75 * maxOf(tail(vix, 63)) && spx.at(-1)[1] <= 1.03 * minOf(tail(spx, 63));
  },
  // equal- vs cap-weight ratio and the S&P both at 3-month lows
  new_low_in_both: (ctx, r, ind) => {
    const a = ctx.pts(ind.series), b = ctx.pts("spx");
    if (a.length < 40 || b.length < 40) return null;
    return a.at(-1)[1] <= minOf(tail(a, 63)) && b.at(-1)[1] <= minOf(tail(b, 63));
  },
  fed_p50_gt: (ctx, r) => { const o = fedOdds(ctx.paths); return o ? o.p50 > r.value : null; },
  fed_holdcut_gt: (ctx, r) => { const o = fedOdds(ctx.paths); return o ? o.holdCut > r.value : null; },
};

function fedOdds(paths) {
  const o = bankOutlook(paths?.fed, "fed");
  const odds = o?.next?.odds;
  if (!odds) return null;
  const at = k => odds[k] || 0;
  const p50 = Object.entries(odds).filter(([k]) => Number(k) >= 2).reduce((a, [, p]) => a + p, 0);
  return { date: o.next.date, p25: at(1), p50, hold: at(0), cut: Object.entries(odds).filter(([k]) => Number(k) < 0).reduce((a, [, p]) => a + p, 0),
    holdCut: at(0) + Object.entries(odds).filter(([k]) => Number(k) < 0).reduce((a, [, p]) => a + p, 0), asOf: paths?.fed?.asOf || null };
}

// true / false / null (too little data) for a rule tree.
function check(rule, ctx, ind) {
  if (!rule) return false;
  if (rule.any) {
    const r = rule.any.map(x => check(x, ctx, ind));
    return r.includes(true) ? true : r.includes(null) ? null : false;
  }
  if (rule.all) {
    const r = rule.all.map(x => check(x, ctx, ind));
    return r.includes(false) ? false : r.includes(null) ? null : true;
  }
  if (SPECIAL[rule.op]) return SPECIAL[rule.op](ctx, rule, ind);
  const p = rule.of ? ctx.pts(rule.of) : ctx.pts(ind.series, ind.transform);
  if (!p.length || !OPS[rule.op]) return null;
  return OPS[rule.op](p, rule);
}

const statusOf = (bear, clear) => (bear === null && clear === null ? "na"
  : bear && !clear ? "bearish" : clear && !bear ? "all_clear" : "neutral");

// A context reading every series as it stood on `end` (inclusive), or today.
function makeCtx(S, paths, end = null) {
  const cache = {};
  return {
    paths,
    pts(id, transform) {
      const key = `${id}|${transform || ""}`;
      if (!cache[key]) {
        let p = S[id]?.points || [];
        if (end) p = p.filter(x => x[0] <= end);
        cache[key] = transformed(p, transform);
      }
      return cache[key];
    },
  };
}

// ── "Now" text, per indicator ───────────────────────────────────────────────
function nowText(ind, s, ctx) {
  if (ind.show === "odds") {
    const o = fedOdds(ctx.paths);
    if (!o) return null;
    const d = o.date ? `${Number(o.date.slice(8, 10))} ${MON[Number(o.date.slice(5, 7)) - 1]}` : "next";
    return `${d}: +25bp ${Math.round(o.p25)}% · +50bp+ ${Math.round(o.p50)}% · hold/cut ${Math.round(o.holdCut)}%`;
  }
  if (!s?.points?.length) return null;
  const p = ctx.pts(ind.series, ind.transform);
  if (!p.length) return null;
  if (ind.show === "mom" || ind.show === "yoy") {
    const t = tail(p, 3);
    return `${t.map(x => x[1].toFixed(1)).join(" · ")}% ${ind.show === "yoy" ? "y/y" : "m/m"} (${MON[Number(t.at(-1)[0].slice(5, 7)) - 1]})`;
  }
  const lvl = fmtLevel(s);
  // Quarterly releases: level, change on the quarter before, and which quarter.
  if (ind.show === "qoq") return `${lvl} · q/q ${fmtChg(s, s.chg1m)} (${fmtQuarter(s.lastDate)})`;
  if (ind.show === "fromHigh") return `${lvl} · ${sgn((s.last / maxOf(tail(p, 252)) - 1) * 100)}% from 1y high`;
  if (ind.show === "vsMa") return p.length >= 200 ? `${lvl} · ${sgn((s.last / mean(tail(p, 200)) - 1) * 100, 1)}% vs 200-day` : lvl;
  if (ind.show === "rel63") return p.length > 63 ? `${sgn((p.at(-1)[1] / p.at(-64)[1] - 1) * 100, 1)}% vs S&P in 3m` : lvl;
  const ch = s.chg1m;
  return ch === null || ch === undefined ? lvl : `${lvl} · 1m ${s.chg === "pct" ? `${sgn(ch, 1)}%` : s.unit === "%" ? `${sgn(ch)}bp` : sgn(ch, s.unit === "bp" ? 0 : 2)}${s.unit === "bp" ? "bp" : ""}`;
}

function freqOf(ind, s) {
  if (s?.period === "Q") return "quarterly";
  if (ind.transform === "mom" || ind.transform === "yoy" || s?.freq === "M") return "monthly";
  if (ind.series === "claims4w") return "weekly";
  return "daily";
}

// Statuses at each session of the last `days` days (newest first).
function history(ind, S, paths, days) {
  const p = (S[ind.series]?.points || []);
  if (!p.length) return [];
  const from = isoDay(dayMs(p.at(-1)[0]) - days * DAY);
  const dates = p.filter(x => x[0] >= from).map(x => x[0]).reverse();
  return dates.map(d => {
    const ctx = makeCtx(S, paths, d);
    return { date: d, status: statusOf(check(ind.bear, ctx, ind), check(ind.clear, ctx, ind)) };
  });
}

const SIG_WORD = { met: "met", partial: "partly met", not: "not met" };
function fromSignals(ind, results) {
  const refs = [...(ind.bearIf || []), ...(ind.clearIf || [])];
  const ids = [...new Set(refs.map(r => r[0]))];
  const rs = ids.map(id => results?.[id]).filter(Boolean);
  if (!rs.length || rs.every(r => r.status === "unset")) return { status: "unset", now: "your call — set it on the board" };
  if (rs.every(r => r.status === "na")) return { status: "na", now: rs[0].value || "no data" };
  const hit = list => (list || []).some(([id, st]) => results?.[id]?.status === st);
  const bear = hit(ind.bearIf), clear = hit(ind.clearIf);
  const main = results[ids[0]];
  const words = ids.map(id => results[id]).filter(r => r && r.status !== "unset" && r.status !== "na");
  const now = main?.manual ? `your call: ${words.map(r => SIG_WORD[r.status] || r.status).join(" / ")}${main.value && main.value !== "set by you" ? ` — ${main.value}` : ""}`
    : ids.length > 1 ? (main?.value || "") : (main?.short || main?.value || "");
  return { status: bear && !clear ? "bearish" : clear && !bear ? "all_clear" : "neutral", now, asOf: main?.asOf || null, bear, clear };
}

// Rule 10 (signal 17) for the bearish side; two misses that did not hurt within
// 30 days for the all-clear.
function fromRule10(results, S, pasted, today) {
  const r = results?.s17;
  const shrugged = releaseOutcomes(S, pasted?.consensus || {}, today)
    .filter(o => o.verdict === "bad-shrugged" && (dayMs(today) - dayMs(o.event.date)) / DAY <= 30).length;
  if (!r || r.status === "na") return { status: shrugged >= 2 ? "all_clear" : "na", now: r?.value || "no release check yet" };
  const bear = r.status === "met", clear = shrugged >= 2;
  return { status: bear && !clear ? "bearish" : clear && !bear ? "all_clear" : "neutral", bear, clear,
    now: `${r.short || r.value}${shrugged ? ` · ${shrugged} miss${shrugged > 1 ? "es" : ""} shrugged off` : ""}`, asOf: r.asOf || null };
}

// ── Main ──────────────────────────────────────────────────────────────────────
export function evaluateLayers(S, results = {}, { paths = {}, pasted = {}, now = Date.now() } = {}) {
  const today = isoDay(now);
  const ctx = makeCtx(S, paths);
  const indicators = {};
  for (const ind of LAYER_INDICATORS) {
    const base = { id: ind.id, layer: ind.layer, ind };
    if (ind.feed === "manual") { indicators[ind.id] = { ...base, status: "manual", now: null }; continue; }
    if (ind.feed === "signal") { indicators[ind.id] = { ...base, ...fromSignals(ind, results) }; continue; }
    if (ind.feed === "rule10") { indicators[ind.id] = { ...base, ...fromRule10(results, S, pasted, today) }; continue; }
    if (ind.feed === "fed") {
      const bear = check(ind.bear, ctx, ind), clear = check(ind.clear, ctx, ind);
      const o = fedOdds(paths);
      indicators[ind.id] = { ...base, status: statusOf(bear, clear), bear, clear, now: nowText(ind, null, ctx) || "Fed pricing not loaded", asOf: o?.asOf || null };
      continue;
    }
    const s = S[ind.series];
    if (!s?.points?.length) { indicators[ind.id] = { ...base, status: "na", now: s?.error ? `no data — ${s.error}` : "no data" }; continue; }
    const freq = freqOf(ind, s);
    const stale = now - dayMs(s.lastDate) > STALE_DAYS[freq] * DAY;
    const bear = check(ind.bear, ctx, ind), clear = check(ind.clear, ctx, ind);
    const pts = ctx.pts(ind.series, ind.transform);
    indicators[ind.id] = { ...base, status: stale ? "stale" : statusOf(bear, clear), bear, clear, now: nowText(ind, s, ctx), asOf: s.lastDate,
      freq, spark: freq === "quarterly" ? tail(pts, 12) : freq === "monthly" ? tail(pts, 18) : tail(s.points, 126),
      sparkMonthly: freq === "monthly" || freq === "quarterly", series: s };
  }

  // Layer roll-up
  const layers = LAYERS.map(L => {
    const items = LAYER_INDICATORS.filter(i => i.layer === L.n).map(i => indicators[i.id]);
    const counted = items.filter(x => !x.ind.detail && x.ind.feed !== "manual");
    const live = counted.filter(x => COUNTED.has(x.status));
    const c = k => live.filter(x => x.status === k).length;
    const counts = { live: live.length, bearish: c("bearish"), clear: c("all_clear"), neutral: c("neutral"),
      stale: counted.filter(x => x.status === "stale").length, na: counted.filter(x => x.status === "na").length,
      unset: counted.filter(x => x.status === "unset").length, manual: items.filter(x => x.ind.feed === "manual").length };
    const tone = !counts.live ? "na" : counts.bearish * 3 >= counts.live ? "red"
      : counts.clear * 3 >= counts.live && !counts.bearish ? "green" : "amber";
    return { ...L, tone, counts, items };
  });

  // Recent history for the windowed rules (auto feeds only; others read now).
  const recent = (ind, days, want) => {
    const cur = indicators[ind.id];
    if (!COUNTED.has(cur.status)) return false;   // stale, no data, not set
    if (ind.feed !== undefined && ind.feed !== "auto") return cur.status === want;
    return history(ind, S, paths, days).some(h => h.status === want);
  };
  const named = ids => ids.map(id => LAYER_INDICATORS.find(i => i.id === id)).filter(Boolean);
  const nameOf = i => i.name.replace(/ \(EW\)$/, "");
  const rules = {};

  // CUT_HEDGE — ≥3 Layer 1–2 indicators bearish within 30 days.
  {
    const R = LAYER_RULES[0];
    const pool = LAYER_INDICATORS.filter(i => (i.layer === 1 || i.layer === 2) && !i.detail && i.feed !== "manual");
    const live = pool.filter(i => COUNTED.has(indicators[i.id].status));
    const hits = pool.filter(i => recent(i, R.window, "bearish"));
    const n = hits.length;
    rules.s19 = !live.length ? { status: "na", value: "no Layer 1–2 data" } : {
      status: n >= R.need ? "met" : n === R.need - 1 ? "partial" : "not",
      short: `${n} of ${R.need}${n ? ` · ${hits.map(nameOf).join(", ")}` : ""}`,
      value: `${n} of ${R.need} Layer 1–2 indicators bearish in the last ${R.window} days${n ? `: ${hits.map(nameOf).join(", ")}` : ""}`,
      detail: `${live.length} of ${pool.length + LAYER_INDICATORS.filter(i => (i.layer === 1 || i.layer === 2) && i.feed === "manual").length} Layer 1–2 indicators have a live feed; the rest are entered by hand (Phase B)`,
      hits: hits.map(i => i.id) };
  }
  // ADD_T1 — a Layer 3 all-clear (Fed done, dollar rolling over, core ≤0.2% twice)
  // and an all-clear in Layer 1 or 4, both within 14 days.
  {
    const R = LAYER_RULES[1];
    const a = named(R.l3).filter(i => recent(i, R.window, "all_clear"));
    const b = LAYER_INDICATORS.filter(i => (i.layer === 1 || i.layer === 4) && !i.detail && i.feed !== "manual").filter(i => recent(i, R.window, "all_clear"));
    const legs = (a.length ? 1 : 0) + (b.length ? 1 : 0);
    rules.s20 = { status: legs === 2 ? "met" : legs === 1 ? "partial" : "not",
      short: `${legs} of 2 · money ${a.length ? "✓" : "✗"} · AI ${b.length ? "✓" : "✗"}`,
      value: `money: ${a.length ? a.map(nameOf).join(", ") : "none of Fed done, dollar, core CPI/PCE"} · AI credit or demand: ${b.length ? b.map(nameOf).join(", ") : "none"} (all-clear within ${R.window} days)`,
      hits: [...a, ...b].map(i => i.id) };
  }
  // ADD_REST — capex held after the Q4 calls and a lower low on less fear.
  {
    const R = LAYER_RULES[2];
    const capex = indicators["L4.capex27"]?.status === "all_clear";
    const vixInd = LAYER_INDICATORS.find(i => i.id === "L5.vix");
    const calm = recent(vixInd, R.window, "all_clear");
    const legs = (capex ? 1 : 0) + (calm ? 1 : 0);
    rules.s21 = { status: legs === 2 ? "met" : legs === 1 ? "partial" : "not",
      short: `${legs} of 2 · capex ${capex ? "✓" : "✗"} · VIX ${calm ? "✓" : "✗"}`,
      value: `2027 capex held after the Q4 calls: ${capex ? "yes" : indicators["L4.capex27"]?.status === "unset" ? "not set (signal 15)" : "no"} · lower low on less fear (14 days): ${calm ? "yes" : "no"}`,
      hits: [capex && "L4.capex27", calm && "L5.vix"].filter(Boolean) };
  }
  return { indicators, layers, rules };
}

// "Ln: red (2 bearish of 5 live)" — one line per layer, for alerts and digests.
export function layerLine(L) {
  const c = L.counts;
  return `L${L.n} ${L.name}: ${L.tone === "na" ? "no live data" : `${L.tone} — ${c.bearish} bearish, ${c.clear} all-clear, ${c.neutral} neutral of ${c.live} live`}${c.stale ? `, ${c.stale} stale` : ""}`;
}
