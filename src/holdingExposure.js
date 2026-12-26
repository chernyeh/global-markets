// ═══════════════════════════════════════════════════════════════════════════════
// MACRO MONITOR — what it means for my holdings (pure; no holdings live in this file)
// ═══════════════════════════════════════════════════════════════════════════════
// Links the Macro tab's drivers and playbook triggers to the names held in
// Gloomberg (read with the app key through /api/watch). Per holding: which macro
// series its price most often moves with and which way, worked out from its
// Gloomberg sector, asset type, listing and, for funds, the region in its name.
//
// These are conventional sensitivities, not a measured beta for any company.
// Exposures are ranked by the share of your invested money behind them (each
// holding's weight, from Gloomberg's daily snapshot), or by number of holdings
// when there is no snapshot. Only the weights reach this app, never amounts.

import { defaultDrivers } from "./data/radarExposures.js";
import { suffixOf, majorCurrency } from "./data/watchMarkets.js";
import { SIGNALS, SIGNAL_MAP, DECISIONS } from "./data/macroSignals.js";
import { driverStatus } from "./radarCalc.js";
import { decisionVerdict } from "./macroDecisions.js";
import { EXPECT } from "./signalScore.js";

const EURO_LISTED = new Set(["PA", "DE", "F", "MC", "MI", "AS"]);
const MARKET_KEY = { "": "US", T: "JP", AX: "AU" };
const isFund = r => /fund|etf|trust/i.test(r.assetType || "") && r.assetType !== "REIT";

// The long yield that matters for a name: Bunds for European property and listings, JGBs in Japan, else Treasuries.
const longYield = (r, sfx) => (sfx === "T" ? "jgb10" : EURO_LISTED.has(sfx) || /\beurope|\beuro\b|german/i.test(r.name || "") ? "bund10" : "ust10y");

function sectorDrivers(r, sfx) {
  const sec = r.sector || "", jp = sfx === "T", y = longYield(r, sfx);
  if (/^REIT/.test(sec) || r.assetType === "REIT") return [{ id: y, s: -1 }, { id: "hyOas", s: -1 }];
  if (/^Real Estate/.test(sec)) return [{ id: y, s: -1 }];
  if (/^(Infrastructure|Utilities)/.test(sec)) return [{ id: y, s: -1 }];
  if (/^(Banking|Financ|Banks|Insurance)/.test(sec)) return jp ? [{ id: "jgb10", s: 1 }] : [{ id: "c2s10s", s: 1 }, { id: "hyOas", s: -1 }];
  if (/^Energy/.test(sec)) return [{ id: "brent", s: 1 }];
  if (/^Materials/.test(sec)) return [{ id: sfx === "AX" ? "cnOre" : "copper", s: 1 }];
  if (/^(Technology|Information Technology)/.test(sec)) return jp ? [{ id: "sox", s: 1 }, { id: "usdjpy", s: 1 }] : [{ id: "sox", s: 1 }, { id: "real10y", s: -1 }];
  if (jp && /^(Industrials|Consumer Discretionary)/.test(sec)) return [{ id: "usdjpy", s: 1 }];
  // Labels from the index lists (GICS, TSE 33) that Gloomberg's own list doesn't use.
  return defaultDrivers(MARKET_KEY[sfx] || "US", { sec });
}

const FUND_RULES = [
  [/\bindia/i, [{ id: "usdinr", s: -1 }, { id: "brent", s: -1 }]],
  [/\basia|asean|emerging|\bem\b/i, [{ id: "dxy", s: -1 }]],
  [/\bjapan/i, [{ id: "usdjpy", s: 1 }]],
  [/\bgold\b|bullion/i, [{ id: "gold", s: 1 }]],
  [/\bbond|treasur|gilt|fixed income/i, [{ id: "ust10y", s: -1 }]],
  [/semicond|technolog/i, [{ id: "sox", s: 1 }]],
];

// → { drivers: [{ id, s }], basis, equity } for one row of src/watchRows.js.
export function exposureOf(r) {
  const sfx = suffixOf(r.ticker);
  const fund = isFund(r);
  const equity = !/bond|crypto/i.test(r.assetType || "") && !(fund && /\bbond|treasur|gilt|fixed income/i.test(r.name || ""));
  let drivers = [], basis = null;
  if (fund) {
    const hit = FUND_RULES.find(([re]) => re.test(r.name || ""));
    if (hit) { drivers = hit[1]; basis = "region or theme in the fund's name"; }
  }
  if (!drivers.length) {
    drivers = sectorDrivers(r, sfx);
    if (drivers.length) basis = `sector: ${r.sector || r.assetType}`;
  }
  if (!drivers.length && sfx === "T" && !r.sector) { drivers = [{ id: "usdjpy", s: 1 }]; basis = "Japan listing (no sector set in Gloomberg)"; }
  if (!drivers.length) basis = r.sector || fund ? "no single macro driver for this kind of holding" : "no sector set in Gloomberg";
  return { drivers, basis, equity };
}

// Weights added up, or null when none is known.
const sum = hs => (hs.some(h => h.weight !== null) ? hs.reduce((a, h) => a + (h.weight || 0), 0) : null);

const EFFECT = { turning: 1, tailwind: 1, worsening: -1, fading: -1 };
// The triggers that move a series, and which way (their playbook meaning, src/signalScore.js).
const HY_TRIGGERS = [["s13", 1], ["s19", 1], ["s16", -1]];
export function triggersFor(seriesId) {
  if (seriesId === "hyOas") return HY_TRIGGERS.map(([id, dir]) => ({ id, dir }));
  const on = seriesId === "real10y" ? "ust10y" : seriesId;
  return SIGNALS.filter(s => EXPECT[s.id]?.on === on).map(s => ({ id: s.id, dir: EXPECT[s.id].dir }));
}

// rows: buildRows output · S: Macro series · results: signal results · today: YYYY-MM-DD
// → { holdings, groups, verdict, equityN, equityW, fx, counts, weights, size }; every weight is a % of invested money, or null
export function holdingsImpact(rows, S, results, today) {
  const holdings = (rows || []).filter(r => r.hold).map(r => {
    const x = exposureOf(r);
    const drivers = x.drivers.map(d => { const st = driverStatus(S, d.id, d.s); return { ...d, ...st, effect: EFFECT[st.status] || 0 }; });
    const live = drivers.filter(d => d.status !== "na");
    const up = live.some(d => d.effect > 0), down = live.some(d => d.effect < 0);
    const net = !drivers.length ? "none" : !live.length ? "nodata" : up && down ? "mixed" : up ? "helped" : down ? "hurt" : "flat";
    const review = r.thesis?.next_review_date && r.thesis.next_review_date < today ? r.thesis.next_review_date : null;
    // The quote's own currency: Gloomberg's tag can be the account's, not the listing's.
    const ccy = majorCurrency(r.q?.currency || r.hold.currency).ccy;
    const weight = Number.isFinite(r.hold.weight) ? r.hold.weight : null;
    const cap = Number(r.thesis?.suggested_max_weight_pct) || null;   // the most your thesis says to hold
    return { r, ...x, drivers, net, review, ccy, weight, cap, over: weight !== null && cap !== null && weight > cap };
  });

  const byId = new Map();
  for (const h of holdings) for (const d of h.drivers) {
    const g = byId.get(d.id) || { id: d.id, label: d.label, unit: d.unit, d1: d.d1, d3: d.d3, status: d.status, members: [], helped: 0, hurt: 0 };
    g.members.push({ h, s: d.s, effect: d.effect });
    if (d.effect > 0) g.helped++; else if (d.effect < 0) g.hurt++;
    byId.set(d.id, g);
  }
  const groups = [...byId.values()].map(g => {
    // Which way most of the holdings in the group lean: a trigger that moves the series that way helps them.
    const lean = Math.sign(g.members.reduce((a, m) => a + m.s, 0)) || g.members[0].s;
    const triggers = triggersFor(g.id).map(t => ({ ...t, status: results?.[t.id]?.status || "na", helps: t.dir * lean > 0, sig: SIGNAL_MAP[t.id] }));
    const members = [...g.members].sort((a, b) => (b.h.weight || 0) - (a.h.weight || 0));
    const side = sign => sum(members.filter(m => Math.sign(m.effect) === sign).map(m => m.h)) || 0;
    return { ...g, members, lean, triggers, weight: sum(members.map(m => m.h)), hurtW: side(-1), helpedW: side(1) };
  }).sort((a, b) => (b.weight || 0) - (a.weight || 0) || b.members.length - a.members.length || b.hurt - a.hurt);

  const equity = DECISIONS.find(d => d.id === "equity");
  const verdict = decisionVerdict(equity, results || {});
  const eq = holdings.filter(h => h.equity);
  const of = k => holdings.filter(h => h.net === k);
  const counts = {}, weights = {};
  for (const k of ["hurt", "helped", "mixed", "flat", "nodata", "none"]) { counts[k] = of(k).length; weights[k] = sum(of(k)); }
  const bySize = holdings.filter(h => h.weight !== null).sort((a, b) => b.weight - a.weight);
  const size = bySize.length ? { biggest: bySize[0], top5: sum(bySize.slice(0, 5)), even5: 100 * Math.min(5, bySize.length) / bySize.length, n: bySize.length, over: bySize.filter(h => h.over) } : null;

  // Listing currencies against the SGD (sgdXXX = units per 1 SGD, so a rise means that currency fell).
  const fx = [...new Set(holdings.map(h => h.ccy))].filter(c => c && c !== "SGD").map(ccy => {
    const own = holdings.filter(h => h.ccy === ccy), s = S[`sgd${ccy.toLowerCase()}`];
    return { ccy, n: own.length, weight: sum(own), chg1m: s?.chg1m === null || s?.chg1m === undefined ? null : (100 / (100 + s.chg1m) - 1) * 100 };
  }).sort((a, b) => (b.weight || 0) - (a.weight || 0) || b.n - a.n);

  return { holdings, groups, verdict, equityN: eq.length, equityW: sum(eq), fx, counts, weights, size };
}
