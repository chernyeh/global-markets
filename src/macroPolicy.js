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
const pc = p => (p >= 99.5 ? ">99%" : p < 0.5 ? "<1%" : `${Math.round(p)}%`);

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

// Short lines for the briefing and the cards: [{ label, text }]. The first is one
// meeting ("+25bp 97% (+50bp 3%)"); "another" marks a move AT a later meeting;
// "total" marks the change from today's rate by then. `mpt` adds the Fed's options tail.
const one = k => ["cut", "hold", "+25bp", "+50bp", "+75bp", "+100bp+"][k + 1];
const tot = k => ["below today", "no change", "+25bp", "+50bp", "+75bp", "+100bp+"][k + 1];
const monYY = d => `${MONS[Number(d.slice(5, 7)) - 1]}-${d.slice(2, 4)}`;
export function outlookItems(o, { mpt = null } = {}) {
  if (!o) return [];
  const out = [];
  const r0 = rankOutcomes(o.next.odds, 0);
  if (r0.length) {
    const [top, ...rest] = r0;
    const alt = rest.filter(x => x.p >= 1);
    const close = alt[0] && alt[0].p >= 25;
    out.push({ label: fmtDay(o.next.date), text: `${one(top.k)} ${pc(top.p)}${close ? ` vs ${one(alt[0].k)} ${pc(alt[0].p)}` : alt.length ? ` (${alt.slice(0, 2).map(x => `${one(x.k)} ${pc(x.p)}`).join(", ")})` : ""}` });
  } else {
    out.push({ label: fmtDay(o.next.date), text: `${o.next.stepBp >= 0 ? "+" : "−"}${Math.abs(Math.round(o.next.stepBp))}bp priced` });
  }
  const f = o.following;
  if (f?.at) {
    const at = f.at.dir === 0 ? "no move priced"
      : `another ${f.at.dir > 0 ? "+" : "−"}25bp ${pc(f.at.p25)}${f.at.p50 >= 1 ? ` (${f.at.dir > 0 ? "+" : "−"}50bp ${pc(f.at.p50)})` : ""}`;
    const rt = rankOutcomes(f.total, 1);
    const none = f.total?.[0] || 0;
    out.push({ label: fmtDay(f.date), text: `${at}${rt.length ? ` → total ${tot(rt[0].k)} (${pc(rt[0].p)})` : ""}${rt.length && rt[0].k !== 0 && none >= 5 ? `, none at all ${pc(none)}` : ""}` });
  }
  const h = o.horizon;
  if (h) {
    const rh = rankOutcomes(h.total, 1).filter(x => x.p >= 10).slice(0, 3);
    const n = Math.round(h.totalBp / 25);
    out.push({ label: `by ${monYY(h.date)}`, text: `${h.totalBp >= 0 ? "+" : "−"}${Math.abs(Math.round(h.totalBp))}bp total${n ? ` (≈${Math.abs(n)} ${n > 0 ? "hike" : "cut"}${Math.abs(n) === 1 ? "" : "s"})` : ""}${rh.length ? ` · ${rh.map(x => `${tot(x.k)} ${pc(x.p)}`).join(", ")}` : ""}` });
  }
  const w = mpt?.windows?.slice(0, 5).filter(x => x.bands).pop();
  if (w) {
    const b = bandOdds(w.bands, mpt.targetRange) || {};
    const cut = b[-1] || 0, big = b[4] || 0;
    if (cut >= 5 || big >= 20) out.push({ label: "options", text: `${monYY(w.start)} qtr: cut ${pc(cut)}, +100bp+ ${pc(big)}` });
  }
  return out;
}
// Same content as plain sentences (card headline, AI digest).
export const outlookSentences = (o, opts) => outlookItems(o, opts).map(x => `${x.label}: ${x.text}`);
