// ═══════════════════════════════════════════════════════════════════════════════
// REFI WALL — cell colours and the bottom line (pure; the 🧱 Refi wall tab)
// ═══════════════════════════════════════════════════════════════════════════════
// The live readings are stress-layer indicators evaluated once by
// src/macroLayers.js (the same object the Macro tab and the server check use);
// this module only groups them by the map's cells and words the answers.
// A cell's colour follows the layer rule: red when a third or more of its live
// gauges are bearish; green when a third or more are all-clear and none bearish;
// amber otherwise; grey with no live gauge. Hand-entered rows are shown, not counted.

import { WALL, REGIONS, ASSETS, REFI_CALENDAR } from "./data/refiWall.js";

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
      r: "Hand-entered rows (Trepp, BDC non-accruals, CoreWeave and Oracle credit) are shown but not counted." } });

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

// Calendar-year growth (Q4 on Q4; the current year to its latest quarter).
export function debtYears(quarters) {
  const years = [...new Set(quarters.map(q => q.y))];
  return years.map(y => {
    const last = [...quarters].reverse().find(q => q.y === y);
    const base = quarters.find(q => q.y === y - 1 && q.qn === 4);
    return last && base ? { y, pct: (last.v / base.v - 1) * 100, abs: last.v - base.v, to: last.q, full: last.qn === 4 && !last.partial } : null;
  }).filter(Boolean);
}
