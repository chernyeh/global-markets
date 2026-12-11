// ═══════════════════════════════════════════════════════════════════════════════
// REFI WALL — cell colours and the bottom line (pure; the 🧱 Refi wall tab)
// ═══════════════════════════════════════════════════════════════════════════════
// The live readings are stress-layer indicators evaluated once by
// src/macroLayers.js (the same object the Macro tab and the server check use);
// this module only groups them by the map's cells and words the answers.
// A cell's colour follows the layer rule: red when a third or more of its live
// gauges are bearish; green when a third or more are all-clear and none bearish;
// amber otherwise; grey with no live gauge. Hand-entered rows are shown, not counted.

import { WALL, REGIONS, ASSETS, REFI_CALENDAR, AHEAD_STATIC, ORIG_RATES, FED_HIKE } from "./data/refiWall.js";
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


// The forward red flags: what falls due in the next 12–24 months, the rate it
// will refinance at, and what the market expects rates to do. Live tiles read
// the Macro registry (S) and stress-layer indicators; static ones carry their
// source date. → [{ id, label, value, vs, flag, tone, live, refs, asOf }]
const chgOver = (s, days) => {
  if (!s?.points?.length || !has(s.last)) return null;
  const back = valueAtOrBefore(s.points, new Date(dayMs(s.lastDate) - days * DAY).toISOString().slice(0, 10));
  return back ? s.last - back[1] : null;
};
const pc2 = v => v.toFixed(2);
export function refiAhead({ S = {}, indicators = {} }) {
  const A = AHEAD_STATIC, out = [];
  const st = id => indicators[id]?.status;
  out.push({ id: "usCre", label: A.usCre.label, value: A.usCre.value, vs: A.usCre.vs,
    flag: "Refinanced at the rates in the next two tiles", tone: "amber", refs: A.usCre.refs });

  const t10 = S.ust10y;
  if (has(t10?.last)) {
    const reset = t10.last - ORIG_RATES.y10_2017;
    out.push({ id: "reset", live: true, asOf: t10.lastDate, label: "Base-rate reset on 2027's 10-year loans",
      value: `${reset >= 0 ? "+" : "−"}${Math.abs(reset).toFixed(1)}pp`,
      vs: `10y Treasury ${pc2(t10.last)}% now vs ${pc2(ORIG_RATES.y10_2017)}% on average in 2017, when they were written`,
      flag: A.cmbsCoupon.text, tone: reset >= 2 ? "red" : reset >= 1 ? "amber" : "green", refs: A.cmbsCoupon.refs });
  }
  const t2 = S.ust2y, lo = S.ffLo?.last, hi = S.ffHi?.last;
  if (has(t2?.last) && has(lo) && has(hi)) {
    const mid = (lo + hi) / 2, gap = (t2.last - mid) * 100, d3 = chgOver(t2, 91);
    out.push({ id: "rates", live: true, asOf: t2.lastDate, label: "Rate expectations (2y Treasury)",
      value: `${pc2(t2.last)}%`,
      vs: `${sgn(gap)}bp over the Fed funds midpoint (${pc2(lo)}–${pc2(hi)}%)${has(d3) ? ` · ${sgn(d3 * 100)}bp in 3 months` : ""}`,
      flag: gap > 0 ? `The market prices policy higher, not lower. Fed hiked on ${fmtDay(FED_HIKE.date)} 2026 to ${FED_HIKE.range} — ${FED_HIKE.note}`
        : "The market prices cuts — refinancing relief if it holds",
      tone: gap > 25 && (d3 ?? 0) > 0 ? "red" : gap > 0 ? "amber" : "green",
      refs: [{ t: "US Treasury par yields; Fed funds target (FRED)", url: "https://fred.stlouisfed.org/series/DGS2", tier: "PRIMARY", date: "live" }] });
  }
  out.push({ id: "cmbs", label: A.cmbsDq.label, value: A.cmbsDq.value, vs: A.cmbsDq.vs, flag: A.cmbsDq.flag, tone: "amber", refs: A.cmbsDq.refs });
  out.push({ id: "office", label: A.office.label, value: A.office.value, vs: A.office.vs, flag: A.office.flag, tone: "red", refs: A.office.refs });

  const b = S.bund10, eu = S.euHyOas;
  if (has(b?.last)) {
    const d3 = chgOver(eu, 91);
    out.push({ id: "euro", live: true, asOf: b.lastDate, label: A.euro.label, value: `Bund ${pc2(b.last)}%`,
      vs: `The 10y government rate alone is ${(b.last - A.euro.coupon).toFixed(1)}pp above the loans' average coupon, before any lending spread`,
      flag: has(eu?.last) ? `Euro high yield ${Math.round(eu.last)}bp${has(d3) ? `, ${sgn(d3)}bp in 3 months` : ""}${st("L2.eu_hy") === "bearish" ? " — bearish (counted in Layer 2)" : ""}` : "Euro high-yield spread not loaded",
      tone: st("L2.eu_hy") === "bearish" ? "red" : "amber", refs: A.euro.refs });
  }
  const nd = S.ndfiLoans;
  const ndYoy = nd?.points?.length ? (() => { const p = nd.points, last = p[p.length - 1], y = valueAtOrBefore(p, `${Number(last[0].slice(0, 4)) - 1}${last[0].slice(4)}`); return y ? (last[1] / y[1] - 1) * 100 : null; })() : null;
  out.push({ id: "pc", label: A.pc.label, value: A.pc.value, vs: A.pc.vs,
    flag: `${A.pc.flag}${has(ndYoy) ? `. Bank loans to non-banks ${ndYoy >= 0 ? "+" : "−"}${Math.abs(ndYoy).toFixed(0)}% y/y` : ""}`,
    tone: st("L2.bizd") === "bearish" ? "red" : "amber", refs: A.pc.refs });
  const nb = S.neoBasket;
  if (has(nb?.last) && nb.points?.length) {
    const hi = Math.max(...nb.points.slice(-252).map(p => p[1]));
    const off = (nb.last / hi - 1) * 100;
    out.push({ id: "ai", live: true, asOf: nb.lastDate, label: A.ai.label, value: Math.abs(off) < 0.5 ? "at 1-year high" : `−${Math.abs(off).toFixed(0)}% from high`, vs: A.ai.vs, flag: A.ai.flag,
      tone: st("L1.neo_basket") === "bearish" ? "red" : st("L1.neo_basket") === "all_clear" ? "green" : "amber",
      refs: [{ t: "Yahoo Finance prices (equal-weight basket)", url: "https://finance.yahoo.com/quote/CRWV/", tier: "SECONDARY-reliable", date: "live" }] });
  }
  return out;
}
