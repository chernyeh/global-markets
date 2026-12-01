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

export const OUTCOMES = [
  { k: -1, label: "CUT", tip: "Any cut from today's rate" },
  { k: 0, label: "HOLD", tip: "No change from today's rate" },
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
