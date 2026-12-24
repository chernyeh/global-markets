// ═══════════════════════════════════════════════════════════════════════════════
// MACRO MONITOR — signal scorecard: were past signals right?
// ═══════════════════════════════════════════════════════════════════════════════
// Each trigger names, in advance, which market should move and which way. Two
// records are scored against that:
//   log     the alerts the app actually raised (gm_alerts since 27 Nov 2026, or
//           this browser's own when no app key is entered). Out of sample.
//   replay  the same rules run over the year of daily prices the Macro tab already
//           holds, one session at a time, using only what was known that day. In
//           sample: the thresholds were set in Nov 2026 with that year in view, so
//           it shows how often a rule fires and what followed, not that it works.
// "Compared to what?": every result sits next to the usual one, the average move
// over the same number of sessions from ANY day in the window, and the share of
// all days on which the market moved the expected way.
// Pure functions; the card is src/components/macro/SignalScorecard.jsx.

import { evaluateSignals } from "./macroSignals.js";
import { withStats, isoDay } from "./macroData.js";
import { SIGNAL_MAP } from "./data/macroSignals.js";

const HOUR = 3600000;
export const HORIZONS = [{ n: 5, label: "1 week" }, { n: 21, label: "1 month" }, { n: 63, label: "3 months" }];
export const MAIN = 21;          // sessions the verdict is read at
export const MIN_SAMPLE = 5;     // fewer completed cases than this = no verdict; 5–9 = a lean; 10+ = a verdict
const FULL_SAMPLE = 10;
const GAP = 10;                  // sessions a trigger must be off before "met" counts as a new case

// What each trigger implies, taken from its playbook action (src/data/macroSignals.js):
// the series that should move and which way (+1 up, −1 down).
// `replay: false`: inputs are monthly or hand-entered, so a replay would use figures
// before they were published. Those are scored from the log only.
export const EXPECT = {
  s1:  { on: "ust10y", dir: -1, replay: false },
  s2:  { on: "ust10y", dir: -1, replay: false },
  s3:  { on: "ust10y", dir: -1, replay: false },
  s4:  { on: "ust10y", dir: -1, replay: false },
  s5:  { on: "ust10y", dir: -1, replay: true, needs: ["tp10y"], lag: 5 },   // term premium is published about a week late
  s6:  { on: "ust10y", dir: -1, replay: false },
  s10: { on: "ust10y", dir: 1, replay: true, needs: ["bei10y"] },
  s11: { on: "ust10y", dir: 1, replay: true, needs: ["real10y"] },
  s12: { on: "ust10y", dir: 1, replay: true, needs: ["ust10y"] },
  s7:  { on: "brent", dir: -1, replay: true, needs: ["brent", "brentCurve"] },
  s18: { on: "spx", dir: 1, replay: true, needs: ["usdsgd"] },
  s13: { on: "spx", dir: -1, replay: true, needs: ["igOas", "hyOas"] },
  s14: { on: "spx", dir: -1, replay: true, needs: ["ust2y", "ust10y"] },
  s15: { on: "sox", dir: -1, replay: false },
  s17: { on: "spx", dir: -1, replay: false },
  s19: { on: "spx", dir: -1, replay: false },
  s16: { on: "spx", dir: 1, replay: true, needs: ["hyOas", "ewRatio", "vix", "spx"] },
  s20: { on: "spx", dir: 1, replay: false },
  s21: { on: "spx", dir: 1, replay: false },
};
// Stress layers: red should be followed by weaker shares, green by firmer ones;
// layer 3 (price of money) reads on the 10-year yield instead.
const LAYER_ON = { L1: "spx", L2: "spx", L3: "ust10y", L4: "sox", L5: "spx", L6: "spx" };

const isRate = s => s?.chg === "bp";
const lastIdx = (pts, day) => {          // last observation on or before `day`
  let lo = 0, hi = pts.length - 1, at = -1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (pts[mid][0] <= day) { at = mid; lo = mid + 1; } else hi = mid - 1; }
  return at;
};
const move = (s, i, j) => {
  const a = s.points[i][1], b = s.points[j][1];
  return isRate(s) ? (b - a) * (s.unit === "%" ? 100 : 1) : (b / a - 1) * 100;
};

// What the target did after observation i: per horizon, and to the latest reading.
function outcome(s, i, dir) {
  const end = s.points.length - 1;
  const h = Object.fromEntries(HORIZONS.map(({ n }) => {
    if (i + n > end) return [n, null];
    const v = move(s, i, i + n);
    return [n, { v, right: v * dir > 0 }];
  }));
  return { h, since: i < end ? move(s, i, end) : null, sessions: end - i };
}

// The usual result from any day: average move and share of days it went the expected way.
const usualCache = new WeakMap();
export function usual(s, n, dir) {
  if (!s?.points?.length) return null;
  let byKey = usualCache.get(s.points);
  if (!byKey) usualCache.set(s.points, (byKey = {}));
  const key = `${n}|${dir}`;
  if (byKey[key] !== undefined) return byKey[key];
  let sum = 0, right = 0, c = 0;
  for (let i = 0; i + n < s.points.length; i++) { const v = move(s, i, i + n); sum += v; c++; if (v * dir > 0) right++; }
  return (byKey[key] = c ? { avg: sum / c, right: right / c, n: c } : null);
}

// ── The log ──────────────────────────────────────────────────────────────────
// One alert row → { id, status, dir, on } or null when it isn't a call. "No longer
// met" and the per-indicator lines are news about a call, not a call.
export function readCall(a) {
  const t = a.title || "";
  if (a.kind === "signal") {
    const x = EXPECT[a.ref];
    const status = / now met:/.test(t) ? "met" : / now partly met:/.test(t) ? "partial" : null;
    return x && status ? { id: a.ref, status, on: x.on, dir: x.dir } : null;
  }
  if (a.kind === "layer" && LAYER_ON[a.ref]) {
    const tone = /turned (red|green)/.exec(t)?.[1];
    if (!tone) return null;
    const up = tone === "green" ? 1 : -1;
    return { id: a.ref, status: tone, on: LAYER_ON[a.ref], dir: a.ref === "L3" ? -up : up };
  }
  return null;
}

// alerts (any order) + series → scored calls, newest first. The server and a browser
// can both record one change: the first within 24 hours counts.
export function scoreLog(alerts, S) {
  const seen = [], out = [];
  for (const a of [...(alerts || [])].sort((x, y) => x.at - y.at)) {
    const c = readCall(a);
    if (!c) continue;
    if (seen.some(k => k.id === c.id && k.status === c.status && a.at - k.at < 24 * HOUR)) continue;
    seen.push({ ...c, at: a.at });
    const s = S[c.on];
    // US markets close about 21:00 UTC: an alert before then only knew the previous close.
    const i = s?.points?.length ? lastIdx(s.points, isoDay(a.at - 21 * HOUR)) : -1;
    out.push({ ...c, at: a.at, day: isoDay(a.at), label: labelOf(a, c), start: i >= 0 ? s.points[i][1] : null, ...(i >= 0 ? outcome(s, i, c.dir) : { h: {}, since: null, sessions: 0 }) });
  }
  return out.reverse();
}
const labelOf = (a, c) => (SIGNAL_MAP[c.id]?.label || String(a.title || "").replace(/^Stress layer \d \(([^)]+)\).*/, "Stress layer: $1"));

// ── The replay ───────────────────────────────────────────────────────────────
// Series cut back to what was known at the close of `day` (`lag` = sessions between
// an observation and its publication, for the ones that come out late).
function asOf(S, ids, day, lag = 0) {
  const out = {};
  for (const id of ids) {
    const s = S[id];
    const i = s?.points?.length ? lastIdx(s.points, day) - lag : -1;
    out[id] = i >= 0 ? { ...s, ...withStats(s, s.points.slice(0, i + 1)) } : { ...s, points: [], last: null, lastDate: null, chg1d: null, chg1m: null };
  }
  return out;
}

const WARMUP = 65; // sessions of history a rule needs behind it (3-month windows)
// → { [id]: { met: [cases], partial: [cases], days, daysMet, from, to } | { missing: true } }
// `partial` cases start when a trigger is first at least partly met (WATCH alerts).
export function replay(S) {
  const out = {};
  for (const [id, x] of Object.entries(EXPECT)) {
    if (!x.replay) continue;
    const target = S[x.on];
    if (!target?.points?.length || x.needs.some(k => !(S[k]?.points?.length > WARMUP))) { out[id] = { met: [], partial: [], missing: true }; continue; }
    // Only days on which every input and the target market have a price.
    const from = [target, ...x.needs.map(k => S[k])].map(s => s.points[0][0]).sort().at(-1);
    const days = S[x.needs[0]].points.slice(WARMUP).map(p => p[0]).filter(d => d >= from);
    // A rule already on when the window opens has no known start date: it counts
    // from the next time it comes on.
    const cases = { met: [], partial: [] }, off = { met: 0, partial: 0 };
    let daysMet = 0;
    for (const day of days) {
      const st = evaluateSignals(asOf(S, x.needs, day, x.lag || 0), { only: id })[id]?.status;
      if (st === "met") daysMet++;
      for (const level of ["met", "partial"]) {
        const on = st === "met" || (level === "partial" && st === "partial");
        if (!on) { off[level] = day === days[0] ? GAP : off[level] + 1; continue; }
        if (off[level] >= GAP) {
          const j = lastIdx(target.points, day);
          cases[level].push({ day, start: target.points[j][1], ...outcome(target, j, x.dir) });
        }
        off[level] = 0;
      }
    }
    out[id] = { ...cases, days: days.length, daysMet, from: days[0], to: days.at(-1) };
  }
  return out;
}

// One row per trigger: completed cases at the main horizon, how many went the expected
// way, the average move against the usual one, and a verdict only when there is enough.
export function summarise(id, cases, S, n = MAIN) {
  const x = EXPECT[id] || {};
  const done = cases.filter(c => c.h?.[n]);
  const right = done.filter(c => c.h[n].right).length;
  const avg = done.length ? done.reduce((a, c) => a + c.h[n].v, 0) / done.length : null;
  const u = usual(S[x.on], n, x.dir);
  const edge = avg !== null && u ? (avg - u.avg) * x.dir : null;
  const ahead = done.length > 0 && right / done.length > (u?.right ?? 0.5) && edge > 0;
  const verdict = done.length < MIN_SAMPLE ? "few" : `${done.length < FULL_SAMPLE ? "lean" : "judge"}${ahead ? "+" : "-"}`;
  return { id, on: x.on, dir: x.dir, cases: cases.length, done: done.length, open: cases.length - done.length, right, avg, usual: u, edge, verdict };
}
