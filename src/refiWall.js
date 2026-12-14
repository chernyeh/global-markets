// ═══════════════════════════════════════════════════════════════════════════════
// REFI WALL — cell colours and the bottom line (pure; the 🧱 Refi wall tab)
// ═══════════════════════════════════════════════════════════════════════════════
// The live readings are stress-layer indicators evaluated once by
// src/macroLayers.js (the same object the Macro tab and the server check use);
// this module only groups them by the map's cells and words the answers.
// A cell's colour follows the layer rule: red when a third or more of its live
// gauges are bearish; green when a third or more are all-clear and none bearish;
// amber otherwise; grey with no live gauge. Hand-entered rows are shown, not counted.

import { WALL, REGIONS, ASSETS, REFI_CALENDAR, IMPACT, ORIG } from "./data/refiWall.js";
import { valueAtOrBefore } from "./macroData.js";

const LIVE = new Set(["bearish", "neutral", "all_clear"]);
const DAY = 86400000;
const dayMs = d => Date.parse(`${d}T00:00:00Z`);
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const fmtDay = d => `${Number(d.slice(8, 10))} ${MON[Number(d.slice(5, 7)) - 1]}`;
const has = v => v !== null && v !== undefined && Number.isFinite(v);
const sgn = v => `${v > 0 ? "+" : v < 0 ? "−" : "±"}${Math.abs(Math.round(v))}`;

export function toneOf(items) {
  const live = items.filter(x => x && x.ind?.feed !== "manual" && LIVE.has(x.status));
  const n = k => live.filter(x => x.status === k).length;
  const counts = { live: live.length, bearish: n("bearish"), clear: n("all_clear"), neutral: n("neutral"),
    manual: items.filter(x => x?.ind?.feed === "manual").length, off: items.filter(x => x && x.ind?.feed !== "manual" && !LIVE.has(x.status)).length };
  const tone = !counts.live ? "na" : counts.bearish * 3 >= counts.live ? "red"
    : counts.clear * 3 >= counts.live && !counts.bearish ? "green" : "amber";
  return { tone, counts };
}

// → { cells: { "cre:us": { ...cell, key, items, tone, counts, due } }, regions: { us: { tone, counts } } }
export function evaluateWall(indicators = {}, today) {
  const cells = {};
  for (const A of ASSETS) for (const R of REGIONS) {
    const key = `${A.id}:${R.id}`;
    const cell = WALL[key];
    if (!cell) continue;
    const items = (cell.gauges || []).map(id => indicators[id]).filter(Boolean);
    cells[key] = { ...cell, key, asset: A, region: R, items, ...toneOf(items), due: !!(cell.next?.date && today && cell.next.date < today) };
  }
  const regions = Object.fromEntries(REGIONS.map(R => [R.id, toneOf(Object.values(cells).filter(c => c.region.id === R.id).flatMap(c => c.items))]));
  return { cells, regions };
}

const TONE_WORD = { red: "bad", amber: "warn", green: "good", na: "neutral" };

// Bottom-line rows, in the BottomLine component's shape.
export function refiBottomLine({ wall, S = {}, results = {}, today }) {
  const rows = [];
  const cells = Object.values(wall.cells);

  // 1. Where is the stress?
  const red = cells.filter(c => c.tone === "red"), amber = cells.filter(c => c.tone === "amber");
  const name = c => `${c.region.label} ${c.asset.short}`;
  const bearNames = c => c.items.filter(x => x.status === "bearish").map(x => x.ind.name.replace(/ \(EW\)$/, ""));
  rows.push({ id: "where", q: "Where is refinancing stress showing?",
    a: red.length ? `${red.map(name).join(", ")}` : amber.length ? `Mixed — no cell red; ${amber.length} amber` : cells.some(c => c.counts.live) ? "Nowhere yet" : "No live readings loaded",
    tone: red.length ? "bad" : amber.length ? "warn" : "neutral",
    detail: REGIONS.map(R => { const t = wall.regions[R.id]; return `${R.label} ${t.tone === "na" ? "no live data" : `${t.tone} (${t.counts.bearish} of ${t.counts.live} bearish)`}`; }).join(" · "),
    detailAll: red.length ? red.map(c => `${name(c)}: ${bearNames(c).join(", ") || "—"}`) : null, detailShown: 0,
    tip: { t: "Cell colour", d: "Each cell of the map below is coloured by its live gauges with the stress-layer rule: red when a third or more are bearish, green when a third or more are all-clear and none bearish, amber otherwise.",
      r: "Hand-entered rows (Trepp, BDC non-accruals) are shown but not counted." } });

  // 2. Spreads by region
  const sp = [["US HY", S.hyOas], ["Euro HY", S.euHyOas], ["Asia EM corp", S.asiaOas], ["EM HY", S.emHyOas]].filter(([, s]) => has(s?.last));
  const wide = sp.filter(([, s]) => has(s.chg1m) && s.chg1m >= 25);
  rows.push({ id: "spreads", q: "Are credit spreads widening, and where?",
    a: !sp.length ? "Spreads not loaded (needs the FRED key)" : wide.length === sp.length ? "Yes — in every region" : wide.length ? `In ${wide.map(([n]) => n).join(", ")}` : "No — within 25bp of a month ago",
    tone: !sp.length ? "neutral" : wide.length >= 2 ? "warn" : "neutral",
    detail: sp.map(([n, s]) => `${n} ${Math.round(s.last)}bp${has(s.chg1m) ? ` (${sgn(s.chg1m)}bp 1m)` : ""}`).join(" · "),
    tip: { t: "ICE BofA option-adjusted spreads, via FRED", d: "US and euro high yield; Asia emerging-market corporates (mostly investment grade); EM high-yield corporates (global, includes Chinese and HK developers).",
      r: "\"Widening\" = 25bp or more over a month." } });

  // 3. Does it change the playbook?
  const s19 = results.s19;
  rows.push({ id: "playbook", q: "Does it change the playbook?",
    a: s19?.status === "met" ? "Yes — signal 19 (cut or hedge) is met" : s19?.status === "partial" ? "Not yet — signal 19 is one reading away" : "No — signal 19 is not close",
    tone: s19?.status === "met" ? "bad" : s19?.status === "partial" ? "warn" : "neutral",
    detail: `Signal 19: ${s19?.short ? s19.short.split(" · ")[0] : "—"} Layer 1–2 indicators bearish in 30 days. From this tab, Euro high yield and US bank CRE delinquency count (${[["L2.eu_hy", "Euro HY"], ["L2.us_cre_dq", "CRE delinquency"]].map(([id, n]) => `${n} ${(s19?.hits || []).includes(id) ? "bearish" : "not bearish"}`).join(", ")}); the other refi rows are shown, not counted.`,
    tip: { t: "Which refi rows count", d: "Signal 19 is your playbook's AI and private-credit cluster rule: 3 or more Layer 1–2 indicators bearish within 30 days. Euro high yield and US bank CRE delinquency were promoted to counted Layer 2 rows on 11 Dec 2026; the other rows added for this tab (CRE baskets, Asia-Pacific, data-centre landlords) are detail.",
      w: "Counted rows also change Layer 2's colour and raise flip alerts (Telegram from the server check). To promote another, remove its detail flag in src/data/macroLayers.js.",
      r: "Thresholds for the refi rows are this build's judgement, illustrative — not the playbook spec's." } });

  // 4. What's next?
  const upcoming = REFI_CALENDAR.filter(e => e.date >= today && (dayMs(e.date) - dayMs(today)) / DAY <= 75);
  const due = cells.filter(c => c.due);
  rows.push({ id: "next", q: "What's next?",
    a: upcoming.length ? `${upcoming.length} report${upcoming.length > 1 ? "s" : ""} in the next 75 days` : "No scheduled report in the next 75 days",
    tone: "neutral",
    list: upcoming.map(e => ({ label: `${e.approx ? "≈" : ""}${fmtDay(e.date)}`, text: e.what })), listShown: 5,
    extra: due.length ? `⏰ ${due.length} map cell${due.length > 1 ? "s" : ""} due for re-reading: ${due.map(c => `${name(c)} (${c.next.what})`).join(", ")}` : null,
    tip: "When the static map should be re-read. ≈ = last year's release pattern." });
  return rows;
}

// Debt outstanding by quarter: the last reading in each calendar quarter, its
// change on the quarter before (% and money), and the change on the year before.
// Monthly series: a quarter whose last month is not yet out is `partial` (its
// change is quarter-to-date). Quarterly series (FRED dates a quarter by its
// first day) are never partial. → [{ q: "2026Q3", y, qn, v, date, months, partial, qoq, qoqAbs, yoy }]
export function debtQuarters(points, { quarterly = false } = {}) {
  const byQ = new Map();
  for (const [d, v] of points || []) {
    if (typeof v !== "number" || !Number.isFinite(v)) continue;
    const y = +d.slice(0, 4), mo = +d.slice(5, 7), qn = Math.ceil(mo / 3);
    const q = `${y}Q${qn}`;
    const cur = byQ.get(q);
    byQ.set(q, { q, y, qn, v, date: d, months: quarterly ? 3 : (cur?.months || 0) + 1, partial: !quarterly && mo % 3 !== 0 });
  }
  const out = [...byQ.values()].sort((a, b) => (a.q < b.q ? -1 : 1));
  out.forEach((x, i) => {
    const prev = out[i - 1], yago = out.find(o => o.y === x.y - 1 && o.qn === x.qn);
    const adjacent = prev && (prev.y * 4 + prev.qn) === (x.y * 4 + x.qn) - 1;
    x.qoq = adjacent ? (x.v / prev.v - 1) * 100 : null;
    x.qoqAbs = adjacent ? x.v - prev.v : null;
    x.yoy = yago ? (x.v / yago.v - 1) * 100 : null;
  });
  return out;
}


// The impact: the refinancing wall put together, not listed. How much falls
// due in 2027–28, the coupon it was written at against what it refinances at
// now, the extra interest that implies, and what breaks first. Live inputs:
// 10y, 5y, 2y, SOFR, Fed funds, Bund, Euro HY and the neocloud basket; the rest
// are sourced constants in IMPACT (src/data/refiWall.js), assumptions named.
const chgOver = (s, days) => {
  if (!s?.points?.length || !has(s.last)) return null;
  const back = valueAtOrBefore(s.points, new Date(dayMs(s.lastDate) - days * DAY).toISOString().slice(0, 10));
  return back ? s.last - back[1] : null;
};
const pc2 = v => v.toFixed(2);
const bn = v => (v >= 1000 ? `$${(v / 1000).toFixed(2).replace(/\.?0+$/, "")}tn` : `$${Math.round(v)}bn`);
// Policy-rate moves in the last year, from the upper bound of the Fed's range.
export function fedMoves(ffHi, today) {
  const pts = (ffHi?.points || []).filter(p => dayMs(p[0]) >= dayMs(today) - 365 * DAY);
  const out = [];
  for (let i = 1; i < pts.length; i++) if (pts[i][1] !== pts[i - 1][1]) out.push({ date: pts[i][0], bp: Math.round((pts[i][1] - pts[i - 1][1]) * 100) });
  return out;
}

export function refiImpact({ S = {}, indicators = {}, today }) {
  const I = IMPACT, st = id => indicators[id]?.status;
  const t10 = S.ust10y?.last, t5 = S.ust5y?.last, t2 = S.ust2y?.last, lo = S.ffLo?.last, hi = S.ffHi?.last;
  const mid = has(lo) && has(hi) ? (lo + hi) / 2 : null;
  const sofr = has(S.sofr?.last) ? S.sofr.last : mid;
  const bund = S.bund10?.last;

  // US CRE — fixed rate: the coupon shock is ahead.
  const c = I.cre, gap = c.refi - c.coupon;
  const gaps = [c.refiAlt - c.couponAlt, gap, ...(has(t10) ? [t10 - ORIG.t10_2017] : [])];
  const creExtra = c.due2027 * gap / 100, creLo = c.due2027 * Math.min(...gaps) / 100, creHi = c.due2027 * Math.max(...gaps) / 100;
  const interestUp = (c.refi / c.coupon - 1) * 100;
  const dscrNew = c.dscr0 * c.coupon / c.refi;
  const paydown = Math.max(0, 1 - (c.dscr0 * c.coupon) / (c.dscrMin * c.refi));
  const equity = c.due2027 * paydown;
  const per25 = c.due2027 * 0.0025;

  // PE-backed loans and private credit — floating: the base-rate rise is already in the bill.
  const L = I.lev, levDue = L.due[2027] + L.due[2028], ccc = L.cccShare * (L.due[2028] + L.due[2029]);
  const baseUp = has(sofr) ? sofr - ORIG.sofr_2021 : null;
  const levPaid = has(baseUp) ? levDue * baseUp / 100 : null, pcPaid = has(baseUp) ? I.pc.dueWithin * baseUp / 100 : null;

  // Europe — written at ≈1%.
  const E = I.eu, euGap = has(bund) ? bund - E.coupon : null;

  const total = c.due2027 + levDue + I.pc.dueWithin;

  // Compared to what: each pool against its market, each gap against the capital that has to fill it.
  const K = I.scale, H = K.holders2026, hTot = Object.values(H).reduce((a, b) => a + b, 0);
  const bankEq = has(S.bankEq?.last) ? S.bankEq.last : K.bankEqFallback;
  const bankShare = H.banks / hTot, bankGap = equity * bankShare;
  const cloCcc = K.cloAum * K.cccCap;
  const pctOf = (a, b) => (a / b) * 100;
  const moves = fedMoves(S.ffHi, today || S.ffHi?.lastDate || "2026-12-31");
  const fedTxt = moves.length ? `the Fed has moved ${moves.map(m => `${m.bp > 0 ? "+" : "−"}${Math.abs(m.bp)}bp on ${fmtDay(m.date)}`).join(" and ")}${has(lo) ? ` to ${pc2(lo)}–${pc2(hi)}%` : ""}` : (has(lo) ? `Fed funds ${pc2(lo)}–${pc2(hi)}%` : null);
  const t2gap = has(t2) && has(mid) ? (t2 - mid) * 100 : null;

  const verdict = [
    { h: `≈${bn(total)} of identified US debt falls due in 2027–28`,
      t: `CRE mortgages ${bn(c.due2027)} in 2027 alone — ${Math.round(pctOf(c.due2027, K.creStock))}% of the ${bn(K.creStock)} stock and ${(c.due2027 / K.creOrig2025).toFixed(1)}x all the CRE lending done in 2025 (${bn(K.creOrig2025)}); PE-backed leveraged loans ${bn(levDue)} (${Math.round(pctOf(levDue, K.levMarket))}% of the ${bn(K.levMarket)} market); private credit ≈${bn(I.pc.dueWithin)}. 2029 adds ${bn(L.due[2029])} of PE loans. CRE's 2028 figure is not published, so the total is a floor.` },
    { h: "Is it a lot? For the system, no — for the CLO channel, yes", tone: "red",
      t: `The ≈${bn(equity)} CRE equity gap is ${pctOf(equity, bankEq).toFixed(1)}% of US bank equity (${bn(bankEq)}); banks hold ≈${Math.round(bankShare * 100)}% of maturing CRE loans, so their share, ≈${bn(bankGap)}, is ${pctOf(bankGap, bankEq).toFixed(1)}% — absorbable in aggregate, but concentrated in smaller banks with more CRE against capital. The ≈${bn(ccc)} of CCC+ PE loans due 2028–29 equals the whole ${(K.cccCap * 100).toFixed(1)}% CCC allowance of the ≈${bn(K.cloAum)} US CLO market (≈${bn(cloCcc)}), and CLOs hold ≈${Math.round(K.cloShare * 100)}% of leveraged loans: they cannot be the buyer. Refinancing has to come from private credit (≈${bn(K.dlDry)} of direct-lending dry powder — enough, at wider spreads and more PIK) or from sponsors putting fresh equity into 2021 deals (≈${bn(K.peDry)} of PE dry powder, reluctant to follow losses); otherwise the loans are extended or default.` },
    { h: "Fixed-rate CRE: the shock is still ahead", tone: "red",
      t: `Refinancing at ≈${c.refi}% instead of ${c.coupon}% raises interest ≈${Math.round(interestUp)}% — ≈${bn(creExtra)} a year on 2027's maturities (range ${bn(creLo)}–${bn(creHi)}). A loan written at ${c.dscr0}x debt cover falls to ≈${dscrNew.toFixed(2)}x, below the ${c.dscrMin}x lenders ask: owners must pay down ≈${Math.round(paydown * 100)}% — ≈${bn(equity)} of new equity if the pool looked like that. Trepp: ${c.officeEquity}% of Class A office loans due by Sep 2027 need equity.` },
    { h: "Floating-rate PE and private credit: the cost is paid, access is the test", tone: ccc >= 50 ? "red" : "amber",
      t: `${has(baseUp) ? `SOFR is ${baseUp.toFixed(1)}pp above its 2021 average — ≈${bn(levPaid + pcPaid)} a year more on these maturities, paid since 2022. ` : ""}What decides 2028 is whether lenders roll ≈${bn(ccc)} of loans rated CCC+ or below; BofA sees leveraged-loan defaults doubling to ${L.bofaDefault}% in 2027. Private credit: PIK was ${I.pc.pik}% of BDC interest — borrowers paying in kind, not cash.` },
    { h: "Rates are moving against refinancing", tone: has(t2gap) && t2gap > 0 ? "red" : "amber",
      t: `${fedTxt ? `${fedTxt[0].toUpperCase()}${fedTxt.slice(1)}; ` : ""}${has(t2) ? `the 2y Treasury at ${pc2(t2)}% is ${sgn(t2gap)}bp over the funds midpoint, so the market prices ${t2gap > 0 ? "more hikes" : "cuts"}. ` : ""}Each +25bp on the 10y adds ≈${bn(per25)} a year to 2027's CRE refinancing.` },
    ...(has(euGap) ? [{ h: "Europe: the biggest jump per loan", tone: euGap > 1 ? "red" : "amber",
      t: `German CRE loans were written at ${E.coupon}%; the 10y Bund alone is ${pc2(bund)}% — interest ×${(bund / E.coupon).toFixed(1)} before any lending margin, ≈€${Math.round(E.due2026 * euGap / 100)}bn a year more on 2026's €${E.due2026}bn even at the Bund.` }] : []),
  ];

  const rows = [
    { id: "cre", pool: "US CRE mortgages", due: `${bn(c.due2027)} 2027`, sum: c.due2027, rate: "fixed · coupon",
      then: `${pc2(c.coupon)}%`, now: `≈${pc2(c.refi)}%`, extra: `+${bn(creExtra)}/yr ahead`,
      breaks: `Debt cover ${c.dscr0}x → ${dscrNew.toFixed(2)}x; ≈${Math.round(paydown * 100)}% paydown (≈${bn(equity)})`, tone: "red", refs: [...c.refs, ...K.refs.cre],
      vs: `${Math.round(pctOf(c.due2027, K.creStock))}% of ${bn(K.creStock)} CRE mortgages · ${(c.due2027 / K.creOrig2025).toFixed(1)}x 2025's ${bn(K.creOrig2025)} of CRE lending`,
      holders: `Banks ${Math.round(H.banks / hTot * 100)}% · CMBS/CLO ${Math.round(H.cmbs / hTot * 100)}% · credit cos ${Math.round(H.credit / hTot * 100)}% · life cos ${Math.round(H.life / hTot * 100)}% · agencies ${Math.round(H.agency / hTot * 100)}% (2026 split)`,
      payer: `Owner pays down ≈${bn(equity)} → else the lender extends or takes the keys; banks' share ≈${bn(bankGap)} = ${pctOf(bankGap, bankEq).toFixed(1)}% of bank equity; CMBS losses hit the B-piece first` },
    { id: "lev", pool: "PE-backed leveraged loans", due: `${bn(L.due[2027])} 2027 · ${bn(L.due[2028])} 2028`, sum: levDue, rate: "floating · SOFR",
      then: `${pc2(ORIG.sofr_2021)}%`, now: has(sofr) ? `${pc2(sofr)}%` : "—", extra: has(levPaid) ? `+${bn(levPaid)}/yr, already paid` : "—",
      breaks: `≈${bn(ccc)} CCC+ or below (2028–29) = 100% of CLOs' CCC allowance (≈${bn(cloCcc)}); ${bn(L.due[2028])} is ${(L.due[2028] / L.avg2y_2023_25).toFixed(1)}x the usual wall two years out`, tone: ccc >= 50 ? "red" : "amber", refs: [...L.refs, ...K.refs.lev],
      vs: `${Math.round(pctOf(levDue, K.levMarket))}% of ${bn(K.levMarket)} US leveraged loans`,
      holders: `CLOs ≈${Math.round(K.cloShare * 100)}% (≈${bn(levDue * K.cloShare)} if pro rata) · loan funds, banks, insurers the rest`,
      payer: `Sponsor injects equity (≈${bn(K.peDry)} PE dry powder) → else private credit refinances at a wider spread or PIK → else default: CLO equity, then junior tranches` },
    { id: "pc", pool: "Private credit", due: `≈${bn(I.pc.dueWithin)} by ≈end-2028`, sum: I.pc.dueWithin, rate: "floating · SOFR",
      then: `${pc2(ORIG.sofr_2021)}%`, now: has(sofr) ? `${pc2(sofr)}%` : "—", extra: has(pcPaid) ? `+${bn(pcPaid)}/yr, already paid` : "—",
      breaks: `PIK ${I.pc.pik}% of BDC interest; ${I.pc.bdc2028}% of BDC collateral matures in 2028`, tone: "amber", refs: [...I.pc.refs, ...K.refs.pc],
      vs: `≈${Math.round(pctOf(I.pc.dueWithin, K.pcGlobal))}% of ≈${bn(K.pcGlobal)} global private credit · ${Math.round(pctOf(I.pc.dueWithin, K.dlDry))}% of direct-lending dry powder`,
      holders: "BDCs and private funds; behind them pensions, insurers and wealth clients",
      payer: "Borrower pays in kind (the debt grows) → fund marks down; losses fall on LPs and BDC shareholders — no bank capital in between" },
  ];
  const totalRow = { pool: "US total identified", due: `≈${bn(total)}`, extraAhead: creExtra, extraPaid: has(levPaid) ? levPaid + pcPaid : null, equity, ccc,
    vs: "a floor: CRE's 2028 maturities are not published" };

  // Each gap as a share of the capital that would have to fill it (one % axis).
  const capacity = [
    { gap: `CRE equity gap ≈${bn(equity)}`, vs: `US bank equity ${bn(bankEq)}`, pct: pctOf(equity, bankEq), live: has(S.bankEq?.last), tier: "PRIMARY", note: "If owners put in nothing and every lender took the hit — the ceiling, not the forecast" },
    { gap: `Banks' share ≈${bn(bankGap)}`, vs: `US bank equity ${bn(bankEq)}`, pct: pctOf(bankGap, bankEq), live: has(S.bankEq?.last), tier: "PRIMARY", note: `Banks hold ≈${Math.round(bankShare * 100)}% of maturing CRE loans (MBA, 2026 split). Smaller banks carry more CRE against capital, so the hit is uneven` },
    { gap: `CRE equity gap ≈${bn(equity)}`, vs: `N. American real-estate dry powder ≈${bn(K.reDryNA)}`, pct: pctOf(equity, K.reDryNA), tier: "SECONDARY-unverified", note: "Rescue capital: preferred equity, mezzanine and debt funds that could fill the gap" },
    { gap: `CCC+ PE loans due 2028–29 ≈${bn(ccc)}`, vs: `US CLOs' whole CCC allowance ≈${bn(cloCcc)}`, pct: pctOf(ccc, cloCcc), tier: "SECONDARY-reliable", note: "7.5% of ≈$1tn; CCC loans above it are carried at market value in the CLO's coverage tests — and part of the allowance is already used" },
    { gap: `CCC+ PE loans ≈${bn(ccc)}`, vs: `Direct-lending dry powder ≈${bn(K.dlDry)}`, pct: pctOf(ccc, K.dlDry), tier: "SECONDARY-reliable", note: "The likely refinancer, at a price (McKinsey, H1 2025, closed-end funds)" },
    { gap: `CCC+ PE loans ≈${bn(ccc)}`, vs: `US PE dry powder ≈${bn(K.peDry)}`, pct: pctOf(ccc, K.peDry), tier: "SECONDARY-reliable", note: "Sponsors can afford an equity cure; the question is whether they will put new money into 2021-vintage deals" },
    { gap: `Private credit due ≈${bn(I.pc.dueWithin)}`, vs: `Direct-lending dry powder ≈${bn(K.dlDry)}`, pct: pctOf(I.pc.dueWithin, K.dlDry), tier: "SECONDARY-reliable", note: "Private credit refinancing itself" },
  ];
  const euRow = has(euGap) ? { id: "eu", pool: "European CRE (for scale)", due: `€${E.due2026}bn 2026`, rate: "fixed · German coupon vs Bund",
    then: `${pc2(E.coupon)}%`, now: `≥${pc2(bund)}%`, extra: `≥€${Math.round(E.due2026 * euGap / 100)}bn/yr`, breaks: `Interest ×${(bund / E.coupon).toFixed(1)} before margin`, tone: euGap > 1 ? "red" : "amber", refs: E.refs } : null;

  const dumbbell = [
    { label: "CMBS loans due 2027", then: c.coupon, now: c.refi, thenL: "coupon", nowL: "refinance", tier: "SECONDARY-unverified" },
    { label: "Maturing CMBS (CRED iQ)", then: c.couponAlt, now: c.refiAlt, thenL: "note rate", nowL: "new loans", tier: "SECONDARY-unverified" },
    has(t10) && { label: "10y Treasury · 2017 → now", then: ORIG.t10_2017, now: t10, thenL: "2017 avg", nowL: "now", live: true, note: "the base under 2027's 10-year loans" },
    has(t5) && { label: "5y Treasury · 2022 → now", then: ORIG.t5_2022, now: t5, thenL: "2022 avg", nowL: "now", live: true, note: "the base under 2027's 5-year loans" },
    has(sofr) && { label: "SOFR · 2021 → now", then: ORIG.sofr_2021, now: sofr, thenL: "2021 avg", nowL: "now", live: true, note: "floating loans: already in the bill" },
    has(bund) && { label: "German CRE coupon → Bund now", then: E.coupon, now: bund, thenL: "loan coupon", nowL: "Bund", live: true, note: "before any lending margin" },
  ].filter(Boolean);

  const eu = S.euHyOas, nb = S.neoBasket;
  const nbOff = has(nb?.last) && nb.points?.length ? (nb.last / Math.max(...nb.points.slice(-252).map(p => p[1])) - 1) * 100 : null;
  const signals = [
    has(t10) && { k: "10y", v: `${pc2(t10)}%`, n: has(chgOver(S.ust10y, 91)) ? `${sgn(chgOver(S.ust10y, 91) * 100)}bp 3m` : "" },
    has(t2gap) && { k: "2y vs Fed mid", v: `${sgn(t2gap)}bp`, n: t2gap > 0 ? "hikes priced" : "cuts priced", tone: t2gap > 0 ? "red" : "green" },
    has(eu?.last) && { k: "Euro HY", v: `${Math.round(eu.last)}bp`, n: has(chgOver(eu, 91)) ? `${sgn(chgOver(eu, 91))}bp 3m` : "", tone: st("L2.eu_hy") === "bearish" ? "red" : null },
    has(S.hyOas?.last) && { k: "US HY", v: `${Math.round(S.hyOas.last)}bp`, n: has(chgOver(S.hyOas, 91)) ? `${sgn(chgOver(S.hyOas, 91))}bp 3m` : "" },
    { k: "CMBS delinquency", v: `${c.cmbsDq}%`, n: `Nov; peak ${c.cmbsPeak}% Sep — lagging` },
    has(nbOff) && { k: "Neoclouds", v: Math.abs(nbOff) < 0.5 ? "at 1y high" : `−${Math.abs(nbOff).toFixed(0)}%`, n: "from 1y high", tone: st("L1.neo_basket") === "bearish" ? "red" : null },
  ].filter(Boolean);

  return { verdict, rows, totalRow, euRow, dumbbell, capacity, signals, assume: I.assume };
}
