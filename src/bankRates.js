// ═══════════════════════════════════════════════════════════════════════════════
// FED, ECB, BoJ — the rate now, how it got there and what markets price ahead (pure)
// ═══════════════════════════════════════════════════════════════════════════════
// One definition for every page, so the central-bank card, the Markets card and Today's Economy
// card always give the same number of hikes.

import { has } from "./words.js";
import { moveOver } from "./moves.js";
import { bankOutlook } from "./macroPolicy.js";
import { policyMoves } from "./macroLeadBanks.js";
import { BOJ_RATES } from "./data/bankDates.js";

const DAY = 86400000, days = (a, b) => (Date.parse(b) - Date.parse(a)) / DAY;
export const BIG_BANKS = ["fed", "ecb", "boj"];

// The rate now: the middle of the Fed's target range (or its effective rate), the ECB's deposit
// rate, the BoJ's call-rate target.
export function rateNow(bank, S, paths) {
  if (bank === "fed") return has(S.ffLo?.last) && has(S.ffHi?.last) ? (S.ffLo.last + S.ffHi.last) / 2 : paths?.fed?.distLevel ?? paths?.fed?.baseRate ?? S.effr?.last ?? null;   // its currentRate is the bottom of the range
  if (bank === "ecb") return S.dfr?.last ?? paths?.ecb?.currentRate ?? null;
  return paths?.boj?.currentRate ?? S.prJP?.last ?? BOJ_RATES.at(-1)[1];
}

// How it got there, as [[date, rate], …]. The BIS compiles Japan's weekly, so the rate the
// pricing table starts from closes the gap after a move.
export function ratePoints(bank, S, paths, today) {
  if (bank === "fed") return S.ffHi?.points && has(S.ffLo?.last) ? S.ffHi.points.map(([d, v]) => [d, v - (S.ffHi.last - S.ffLo.last) / 2]) : S.effr?.points || [];
  if (bank === "ecb") return S.dfr?.points || [];
  const p = S.prJP?.points?.length ? S.prJP.points : BOJ_RATES, now = rateNow("boj", S, paths);
  return has(now) && Math.abs(now - p.at(-1)[1]) >= 0.1 ? [...p, [paths?.boj?.asOf > p.at(-1)[0] ? paths.boj.asOf : today, now]] : p;
}
export const rateMoveList = (bank, S, paths, today) => policyMoves(ratePoints(bank, S, paths, today)).filter(m => m.date <= today);

// Was the last move, within a year, in this direction? Then the next one is one "more".
export function sameWay(bank, dir, S, paths, today) {
  const m = rateMoveList(bank, S, paths, today).at(-1);
  return !!m && Math.sign(m.bp) === dir && days(m.date, today) <= 365;
}

// What markets price, in steps of 25bp, by the last meeting of a year: the one to set against the
// Fed's own median for that year-end. more: it carries on the way it was going.
export function bankPriced(bank, S, paths, today) {
  const o = bankOutlook(paths?.[bank], bank), now = rateNow(bank, S, paths);
  const end = o?.rows.filter(r => r.date.slice(5) >= "09").at(-1) || o?.rows.at(-1);
  if (!end || !has(now)) return null;
  const steps = (end.level - now) / 0.25;
  return { o, now, end, steps, more: sameWay(bank, Math.sign(steps), S, paths, today) };
}

// How far the rate markets expect has moved, in basis points over one, three and six months. The
// odds themselves have no free history, so each bank is read from the closest market that has one.
export function expectedMove(bank, S, mpt, end) {
  const over = (s, of) => (s?.points?.length ? { m1: moveOver(s.points, 30, { bp: true }), m3: moveOver(s.points, 91, { bp: true }), m6: moveOver(s.points, 182, { bp: true }), of } : null);
  if (bank === "ecb") return over(S.ezFwd1y, "the euro yield curve, one year ahead");
  if (bank === "boj") return over(S.jgb2, "Japan's 2-year government bond yield");
  const far = w => Math.abs(days(w.start, end)), w = (mpt?.windows || []).reduce((a, x) => (has(x.mean) && (!a || far(x) < far(a)) ? x : a), null);
  if (!w || !mpt.priors) return over(S.ust2y, "the 2-year Treasury yield");
  const gap = k => { const p = mpt.priors[k]?.windows?.find(x => x.start === w.start); return has(p?.mean) ? w.mean - p.mean : null; };
  return { m1: gap("m1"), m3: gap("m3"), m6: gap("m6"), of: "options on US short rates", from: w.start };
}
