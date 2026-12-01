// ═══════════════════════════════════════════════════════════════════════════════
// MACRO MONITOR — market-implied odds by outcome (consensus and the tails)
// ═══════════════════════════════════════════════════════════════════════════════
// Two sources, two lenses:
//   Central Bank Watch matrix (Fed, ECB, BoJ; SECONDARY-unverified): for each
//     meeting, the probability of each policy-rate level being in force after it.
//     Cumulative from today — the March column already includes December's move.
//   Atlanta Fed SOFR options (Fed only; PRIMARY, model): for each 3-month window,
//     the probability that AVERAGE SOFR over the window lands in each 25bp band.
// Both are expressed here relative to today's rate in 25bp steps, so a column
// reads "no change", "+25", "+50"… The darkest cell is the consensus; the others
// are the out-of-consensus outcomes the market still pays for.

import { FOMC_MEETINGS, ECB_MEETINGS, BOJ_MEETINGS, daysUntil, fmtDay } from "./data/macroCalendar.js";

export const OUTCOMES = [
  { k: -1, label: "CUT", tip: "Any cut from today's rate" },
  { k: 0, label: "0", tip: "No change from today's rate, in total" },
  { k: 1, label: "+25" }, { k: 2, label: "+50" }, { k: 3, label: "+75" },
  { k: 4, label: "+100+", tip: "100bp or more above today's rate" },
];
const clampK = k => (k < 0 ? -1 : Math.min(k, 4));

// { "4.13": 97.4, … } (levels in %) → { "-1": p, 0: p, 1: p, … } relative to today
export function relOdds(dist, today) {
  if (!dist || today === null || today === undefined) return null;
  const out = {};
  for (const [lvl, p] of Object.entries(dist)) {
    const k = clampK(Math.round((Number(lvl) - today) / 0.25));
    out[k] = (out[k] || 0) + p;
  }
  return out;
}

// Atlanta Fed bands { "400": 29.6, … } (lower bound in bp) vs today's range "375bps - 400bps"
export function bandOdds(bands, targetRange) {
  const lo = parseInt(String(targetRange || ""), 10);
  if (!bands || !Number.isFinite(lo)) return null;
  const out = {};
  for (const [b, p] of Object.entries(bands)) {
    const k = clampK(Math.round((Number(b) - lo) / 25));
    out[k] = (out[k] || 0) + p;
  }
  return out;
}

export const outcomeLabel = k => (k === -1 ? "a cut" : k === 0 ? "no change" : k === 4 ? "+100bp or more" : `+${k * 25}bp`);

// Outcomes sorted by probability: [{ k, p, label }]; the first is the consensus.
export function rankOutcomes(odds, min = 0.5) {
  if (!odds) return [];
  return Object.entries(odds).map(([k, p]) => ({ k: Number(k), p, label: outcomeLabel(Number(k)) }))
    .filter(o => o.p >= min).sort((a, b) => b.p - a.p);
}

// "+25bp 97% · +50bp 3%" — consensus first, then the tails worth knowing about.
export function oddsText(odds, { max = 3, min = 1 } = {}) {
  const r = rankOutcomes(odds, min).slice(0, max);
  return r.map(o => `${o.label} ${o.p >= 99.5 ? ">99" : Math.round(o.p)}%`).join(" · ");
}

// ─── Plain-English outlook: this meeting, the next one, and the path ahead ────
// Two kinds of number, never mixed in one phrase:
//   AT a meeting   — the move decided at that meeting alone ("a further 25bp hike
//                    in January: 70%"). For the next meeting it is read from the
//                    distribution; for later ones from the move priced at that
//                    meeting (Central Bank Watch's step ÷ 25bp — the convention of
//                    its "move at this meeting" column).
//   IN TOTAL       — the change from today's rate once that meeting is done,
//                    including every earlier meeting ("by end-January: +50bp in
//                    total, i.e. two hikes, 69%").

const OFFICIAL = {
  fed: { days: () => FOMC_MEETINGS.filter(m => !m.noDecision).map(m => m.end), tol: 0 },
  ecb: { days: () => ECB_MEETINGS.map(m => m.date), tol: 0 },
  // Central Bank Watch's BoJ dates differ from the BoJ's published schedule by up to a week.
  boj: { days: () => BOJ_MEETINGS.map(m => m.end), tol: 7 },
};
// Keep only rows dated on an official decision day (re-dated to it); add the running total.
export function officialPath(path, bank) {
  if (!path?.meetings?.length || !OFFICIAL[bank]) return null;
  const days = OFFICIAL[bank].days(), tol = OFFICIAL[bank].tol;
  const used = new Set();
  const kept = [];
  for (const m of path.meetings) {
    const d = days.find(x => !used.has(x) && Math.abs(daysUntil(m.date, x)) <= tol);
    if (d) { used.add(d); kept.push({ ...m, date: d, srcDate: m.date }); }
  }
  let cum = 0;
  const rows = kept.map(m => { cum += m.stepBp; return { ...m, cum }; });
  return { ...path, rows, dropped: path.meetings.length - kept.length, remapped: kept.some(m => m.srcDate !== m.date) };
}

// Odds of the move AT one meeting from the basis points priced for it: +17bp → 70% of a 25bp hike.
export function stepOdds(s) {
  if (s === null || s === undefined || !Number.isFinite(s)) return null;
  if (Math.abs(s) < 2.5) return { dir: 0, p25: 0, p50: 0 };
  const a = Math.abs(s);
  return { dir: Math.sign(s), p25: Math.min(100, (a / 25) * 100), p50: a > 25 ? Math.min(100, ((a - 25) / 25) * 100) : 0 };
}

const MONS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monY = d => `${MONS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
const pc = p => (p >= 99.5 ? ">99%" : p < 0.5 ? "<1%" : `${Math.round(p)}%`);
const single = k => ["a cut", "no change", "a 25bp hike", "a 50bp hike", "a 75bp hike", "a hike of 100bp or more"][k + 1];
export const totalLabel = k => ["a cut below today's rate", "no change from today", "+25bp (one hike)", "+50bp (two hikes)",
  "+75bp (three hikes)", "+100bp or more"][k + 1];

// Structured outlook for one bank (null without Central Bank Watch data).
export function bankOutlook(path, bank) {
  const op = officialPath(path, bank);
  if (!op?.rows?.length) return null;
  const today = op.distLevel ?? null;
  const [m0, m1] = op.rows, mL = op.rows[op.rows.length - 1];
  return {
    today, rows: op.rows,
    next: { date: m0.date, odds: relOdds(m0.dist, today), stepBp: m0.stepBp },
    following: m1 ? { date: m1.date, stepBp: m1.stepBp, at: stepOdds(m1.stepBp), total: relOdds(m1.dist, today) } : null,
    horizon: op.rows.length > 2 ? { date: mL.date, totalBp: mL.cum, level: mL.level, total: relOdds(mL.dist, today) } : null,
  };
}

// The lines the briefing and the cards show, each with a label saying which kind
// of number it is. `mpt` adds the Fed's options tail. → [{ label, text }]
export function outlookItems(o, { mpt = null } = {}) {
  if (!o) return [];
  const out = [];
  // 1. This meeting — a single meeting, so "at" and "in total" coincide.
  const r0 = rankOutcomes(o.next.odds, 0);
  if (r0.length) {
    const top = r0[0];
    const verb = top.p >= 90 ? "fully priced" : top.p >= 65 ? "likely" : top.p >= 50 ? "slightly favoured" : "the most likely outcome";
    const tails = r0.slice(1).filter(x => x.p >= 1).map(x => `${single(x.k)} ${pc(x.p)}`);
    if (top.k !== 0 && !r0.slice(1).some(x => x.k === 0 && x.p >= 1)) tails.push(`no change ${pc(o.next.odds?.[0] || 0)}`);
    out.push({ label: `This meeting · ${fmtDay(o.next.date)}`, text: `${cap(single(top.k))} ${verb} (${pc(top.p)})${tails.length ? `; ${tails.join("; ")}` : ""}.` });
  } else {
    out.push({ label: `This meeting · ${fmtDay(o.next.date)}`, text: `${o.next.stepBp >= 0 ? "+" : "−"}${Math.abs(Math.round(o.next.stepBp))}bp priced.` });
  }
  // 2. The meeting after — its own move first, then where the total stands after it.
  const f = o.following;
  if (f?.at) {
    const at = f.at.dir === 0 ? "No further move priced at this meeting."
      : f.at.p50 >= 1 ? `A further 25bp ${f.at.dir > 0 ? "hike" : "cut"} fully priced at this meeting, ${pc(f.at.p50)} odds of 50bp.`
      : `${pc(f.at.p25)} odds of a further 25bp ${f.at.dir > 0 ? "hike" : "cut"} at this meeting.`;
    const rt = rankOutcomes(f.total, 1);
    const tot = rt.length ? ` Total change from today after it: ${rt.slice(0, 3).map(x => `${totalLabel(x.k)} ${pc(x.p)}`).join("; ")}.` : "";
    out.push({ label: `Next meeting · ${fmtDay(f.date)}`, text: at + tot });
  }
  // 3. The path — total priced by the last meeting shown, consensus first, then tails.
  const h = o.horizon;
  if (h) {
    const rh = rankOutcomes(h.total, 1);
    const hikes = Math.round(h.totalBp / 25);
    const odds = rh.filter(x => x.p >= 5).slice(0, 3).map(x => `${totalLabel(x.k)} ${pc(x.p)}`);
    out.push({ label: `Path · to ${monY(h.date)}`, text: `${h.totalBp >= 0 ? "+" : "−"}${Math.abs(Math.round(h.totalBp))}bp in total from today${hikes ? ` (≈${Math.abs(hikes)} ${hikes > 0 ? "hike" : "cut"}${Math.abs(hikes) === 1 ? "" : "s"}, rate ≈${h.level.toFixed(2)}%)` : ""}.`
      + (odds.length ? ` Most likely ${odds[0]}${odds.length > 1 ? `; then ${odds.slice(1).join("; ")}` : ""}.` : "") });
  }
  // 4. Fed only: what options price beyond the swaps — both tails, by the furthest quarter shown.
  const w = mpt?.windows?.slice(0, 5).filter(x => x.bands).pop();
  if (w) {
    const b = bandOdds(w.bands, mpt.targetRange) || {};
    const cut = b[-1] || 0, big = b[4] || 0;
    if (cut >= 5 || big >= 20) out.push({ label: `Options tail · ${monY(w.start)} qtr`,
      text: `SOFR options: ${pc(cut)} odds of a rate below today's range; ${pc(big)} of +100bp or more.` });
  }
  return out;
}
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
// Same content as plain sentences (card headline, AI digest).
export const outlookSentences = (o, opts) => outlookItems(o, opts).map(x => `${x.label}: ${x.text}`);
