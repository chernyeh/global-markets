// ═══════════════════════════════════════════════════════════════════════════════
// WHAT MOVED — one way of measuring a move, for every bottom-line card (pure)
// ═══════════════════════════════════════════════════════════════════════════════
// A move is the latest close against the last close 30, 91 or 182 days earlier: basis
// points for yields and spreads, percent for prices. Its size is that move divided by the
// usual one over the same period (src/data/usualMoves.js), so yields and prices can share
// one chart; "unusual" means in the top or bottom 5% of its own history.
// scripts/usual-moves.mjs measures the history with these same functions.

import { USUAL } from "./data/usualMoves.js";

const DAY = 86400000;
export const PERIODS = [
  { id: "m1", label: "1M", days: 30, words: "a month" },
  { id: "m3", label: "3M", days: 91, words: "three months" },
  { id: "m6", label: "6M", days: 182, words: "six months" },
];
export const PERIOD = Object.fromEntries(PERIODS.map(p => [p.id, p]));
export const addDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

// Index of the last point on or before a date (points sorted by date), or −1.
export function indexAt(points, date) {
  let lo = 0, hi = points.length - 1, at = -1;
  while (lo <= hi) {
    const m = (lo + hi) >> 1;
    if (points[m][0] <= date) { at = m; lo = m + 1; } else hi = m - 1;
  }
  return at;
}

// The move over `days` to the last point on or before `end` (default: the latest point).
// A start more than 10 days before the date asked for is a gap in the data, not a price.
export function moveOver(points, days, { bp = false, scale = 100, end = null } = {}) {
  if (!points?.length) return null;
  const j = end ? indexAt(points, end) : points.length - 1;
  if (j < 0) return null;
  const from = addDays(points[j][0], -days), i = indexAt(points, from);
  if (i < 0 || Date.parse(from) - Date.parse(points[i][0]) > 10 * DAY) return null;
  const a = points[i][1], b = points[j][1];
  return bp ? (b - a) * scale : a > 0 ? (b / a - 1) * 100 : null;
}

// A group's move against a benchmark: the members' average move, less the benchmark's, both
// to the benchmark's latest close. Null when any member or the benchmark can't be measured.
export function moveAgainst(lists, bench, days, end = null) {
  const last = end || bench?.at(-1)?.[0];
  if (!last || !lists.length) return null;
  const own = lists.map(l => moveOver(l, days, { end: last })), b = moveOver(bench, days, { end: last });
  if (b === null || own.some(v => v === null)) return null;
  const g = own.reduce((a, v) => a + v, 0) / own.length;
  return ((1 + g / 100) / (1 + b / 100) - 1) * 100;
}

// How big a move is for this series: z in usual moves, odd when in the top or bottom 5%.
export function sizeOf(id, period, v) {
  const u = USUAL[id]?.[period];
  if (!u || v === null || v === undefined || !Number.isFinite(v)) return { z: null, odd: false };
  return { z: v / u.usual, odd: v <= u.lo || v >= u.hi };
}

// Several bars on one scale: how far in the zero line sits, and the whole width, in the
// bars' own units. `floor` keeps a quiet period from filling the chart.
export function scaleOf(rows, floor = 0.3) {
  const v = rows.flatMap(r => [r.size, r.tick]).filter(Number.isFinite);
  const left = Math.max(floor, ...v.map(x => -x)) * 1.02, right = Math.max(floor, ...v) * 1.02;
  return { left, span: left + right };
}
