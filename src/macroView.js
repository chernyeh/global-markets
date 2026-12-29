// ═══════════════════════════════════════════════════════════════════════════════
// MACRO — the bottom line of the Macro page (pure; no model, nothing typed in)
// ═══════════════════════════════════════════════════════════════════════════════
// One read, top to bottom: the conclusion, what moved, what those prices assume and whether
// the facts agree, and what settles it. Then a one-line answer for each block of cards below.
// Every sentence is chosen by a rule from the page's own numbers, so it turns when they do.
//
//   macroView({ S, results, layers, paths, pasted, userEvents, today })
//   → { asOf, headline, moves: { m1, m3, m6 }, rows, fulcrum, settle: { events, ifs }, detail }
//
// The fulcrum is the price furthest from the facts for the size of its usual three-month
// move: the one with the most to move if expectations change.

import { PERIODS, PERIOD, moveOver, sizeOf, addDays, indexAt } from "./moves.js";
import { USUAL, BAA_AVERAGE, BOND_TRIGGER_RECORD } from "./data/usualMoves.js";
import { has, cap, signed, count, plural, listOf, monthOf, dayMonth, dayMon, monYear, quarterOf, points, rateMoves } from "./words.js";
import { monthlyChanges, round1 } from "./macroData.js";
import { bankOutlook, rankOutcomes } from "./macroPolicy.js";
import { breadth, gasBaseEffects } from "./macroInflation.js";
import { GAS_DEFAULTS } from "./data/macroInflation.js";
import { DECISIONS } from "./data/macroSignals.js";
import { decisionVerdict } from "./macroDecisions.js";
import { SIGNALS } from "./data/macroSignals.js";
import { TILE_GROUPS } from "./data/macroSeries.js";
import { buildCalendar, keyDates } from "./data/macroCalendar.js";

const DAY = 86400000;
const pct = (v, dp = 1) => `${v.toFixed(dp)}%`;
const upDown = (v, unit) => `${signed(v)}${unit}`;

// ─── 1. What moved ───────────────────────────────────────────────────────────
export const MOVE_BLOCKS = [
  { label: "PRICE OF MONEY", ids: ["ust2y", "ust10y", "dxy"] },
  { label: "INFLATION", ids: ["bei10y", "brent"] },
  { label: "CREDIT AND METALS", ids: ["hyOas", "gold", "copper"] },
];
// Name on the chart, name in a sentence, and the verbs for up and down. bp: what one unit is worth.
const ITEMS = {
  ust2y:  { label: "2-year yield", say: "the 2-year yield", bp: 100 },
  ust10y: { label: "10-year yield", say: "the 10-year yield", bp: 100 },
  dxy:    { label: "Dollar", say: "the dollar" },
  bei10y: { label: "10y breakeven", say: "priced-in inflation", bp: 100 },
  brent:  { label: "Oil", say: "oil" },
  hyOas:  { label: "HY spread", say: "credit spreads", bp: 1, up: "widened", down: "narrowed" },
  gold:   { label: "Gold", say: "gold" },
  copper: { label: "Copper", say: "copper" },
};

function moveRows(S, period) {
  return MOVE_BLOCKS.flatMap(b => b.ids).map(id => {
    const it = ITEMS[id];
    const v = moveOver(S[id]?.points, PERIOD[period].days, it.bp ? { bp: true, scale: it.bp } : {});
    return { id, label: it.label, unit: it.bp ? "bp" : "%", v, ...sizeOf(id, period, v) };
  });
}

// "gold and copper fell, credit spreads widened": names grouped by what they did.
function whatHappened(rows) {
  const by = new Map();
  const yields = ["ust2y", "ust10y"], both = yields.every(id => rows.some(r => r.id === id)) && new Set(rows.filter(r => yields.includes(r.id)).map(r => r.v > 0)).size === 1;
  for (const r of rows) {
    if (both && r.id === "ust10y") continue;
    const it = ITEMS[r.id], verb = r.v > 0 ? it.up || "rose" : it.down || "fell";
    by.set(verb, [...(by.get(verb) || []), both && r.id === "ust2y" ? "yields" : it.say]);
  }
  return listOf([...by].map(([verb, names]) => `${listOf(names)} ${verb}`));
}

export function moveCaption(all, period) {
  const rows = all[period].filter(r => has(r.z));
  if (!rows.length) return "Prices not loaded.";
  const odd = rows.filter(r => r.odd), big = rows.filter(r => !r.odd && Math.abs(r.z) >= 1).sort((a, b) => Math.abs(b.z) - Math.abs(a.z));
  if (!odd.length && !big.length) {
    const where = PERIODS.find(p => p.id !== period && all[p.id].some(r => r.odd));
    return `Nothing unusual in ${PERIOD[period].words}.${where ? ` The unusual moves show over ${where.words}.` : ""}`;
  }
  const yields = rows.filter(r => r.id === "ust2y" || r.id === "ust10y");
  const quiet = yields.length === 2 && yields.every(r => Math.abs(r.z) < 0.35);
  return [odd.length && `${cap(whatHappened(odd))} unusually far.`, big.length && `${cap(whatHappened(big))} more than usual.`, quiet && "Yields barely moved."].filter(Boolean).join(" ");
}

// ─── 2. What that prices in ──────────────────────────────────────────────────
// The Fed's rate now: the middle of its target range, or the effective rate.
function rateNow(S) {
  const lo = S.ffLo?.last, hi = S.ffHi?.last;
  return has(lo) && has(hi) ? (lo + hi) / 2 : S.effr?.last ?? null;
}
// Was the last move, within a year, in this direction? Then the next one is one "more".
function sameWay(S, dir, today) {
  const p = S.ffHi?.points || [];
  for (let i = p.length - 1; i > 0; i--) {
    const d = p[i][1] - p[i - 1][1];
    if (Math.abs(d) >= 0.1) return Math.sign(d) === dir && Date.parse(today) - Date.parse(p[i][0]) <= 365 * DAY;
  }
  return false;
}

// The Fed's own path: today's rate, its median for each year-end, a year to reach the longer
// run, then flat. `average` is what a ten-year yield should contain if that path came true.
export function fedPath(S, today) {
  const now = rateNow(S), lr = S.fedMedLr?.last;
  const ends = (S.fedMed?.points || []).map(([d, v]) => [`${d.slice(0, 4)}-12-31`, v]).filter(p => p[0] >= today);
  if (!has(now) || !has(lr) || !ends.length) return null;
  const last = Number(ends[ends.length - 1][0].slice(0, 4));
  const stop = `${Number(today.slice(0, 4)) + 10}${today.slice(4) === "-02-29" ? "-02-28" : today.slice(4)}`;
  const knots = [[today, now], ...ends, [`${last + 1}-12-31`, lr], [stop, lr]];
  let area = 0;
  for (let i = 1; i < knots.length; i++) area += (Date.parse(knots[i][0]) - Date.parse(knots[i - 1][0])) * (knots[i][1] + knots[i - 1][1]) / 2;
  return { now, lr, ends, average: area / (Date.parse(stop) - Date.parse(today)) };
}

const NAME = { fed: "the Fed", infl: "inflation", credit: "credit", ten: "the 10-year" };
const usual3m = id => USUAL[id].m3.usual;
// How far a price sits from the facts, in usual three-month moves. Where the facts are not in
// the price's own unit, it is the past three months' move times the part not yet borne out.
const OPEN = { yes: 0, early: 0.5, mixed: 0.5, notyet: 1, no: 1 };

// What markets price for the Fed, in steps of 25bp, by the last meeting of a year: the one to
// set against the Fed's own median for that year-end. more: it carries on the way it was going.
export function fedPriced(S, paths, today) {
  const o = bankOutlook(paths?.fed, "fed"), now = rateNow(S);
  const end = o?.rows.filter(r => r.date.slice(5) >= "09").at(-1) || o?.rows.at(-1);
  if (!end || !has(now)) return null;
  const steps = (end.level - now) / 0.25;
  return { o, now, end, steps, more: sameWay(S, Math.sign(steps), today) };
}

function fedRow(S, paths, path, today) {
  const F = fedPriced(S, paths, today);
  if (!F) return null;
  const { o, now, end, steps, more } = F, priced = cap(rateMoves(steps, { more }));
  const own = end.date.slice(5) >= "09" ? path?.ends.find(e => e[0].slice(0, 4) === end.date.slice(0, 4)) : null;
  let f = null, why = path ? "No Fed projection for that date" : "The Fed's projections aren't loaded", gap = null, projects = "";
  if (own) {
    gap = (end.level - own[1]) * 100;
    f = Math.abs(gap) <= 25 ? "yes" : Math.abs(gap) <= 50 ? "mixed" : "no";
    const n = (own[1] - now) / 0.25, same = Math.sign(Math.round(n)) === Math.sign(Math.round(steps));
    projects = Math.round(n) === 0 ? "no change" : same ? count(Math.abs(Math.round(n))) : rateMoves(Math.round(n));
    why = `The Fed projects ${projects}`;
  }
  const top = rankOutcomes(o.next.odds, 0)[0], y = S.ust2y, m1 = moveOver(y?.points, 30, { bp: true });
  const jobs = [has(S.unrate?.last) && `Unemployment ${pct(S.unrate.last)}`, has(S.payrolls?.chg1m) && `payrolls ${signed(S.payrolls.chg1m * 1000).replace(/\B(?=(\d{3})+$)/, ",")} in ${monthOf(S.payrolls.lastDate)}`].filter(Boolean);
  return { id: "fed", label: "The Fed", series: "ust2y", priced, f, why,
    size: gap === null ? 0 : Math.abs(gap) / usual3m("ust2y"),
    say: `Markets price ${priced.toLowerCase()}. ${f === "yes" ? "So does the Fed." : projects ? `The Fed projects ${projects}.` : ""}`.trim(),
    lines: [
      ["Price", [has(y?.last) && `2-year ${pct(y.last, 2)}, ${upDown(m1, "bp")} in a month`, top && `${top.k > 0 ? "a hike" : top.k < 0 ? "a cut" : "no change"} on ${dayMonth(o.next.date)} ${Math.round(top.p)}% likely`].filter(Boolean).map(cap).join(". ")],
      ["Implies", `Fed at ${pct(end.level, 2)} by ${monYear(end.date)}, from ${pct(now, 2)}`],
      ["Facts", [own && `The Fed's median is ${pct(own[1])} for end-${own[0].slice(0, 4)}`, jobs.join(", ")].filter(Boolean).join(". ")],
    ] };
}

function inflationRow(S, pasted) {
  const be = S.bei10y, core = S.coreCpi?.points?.length ? monthlyChanges(S.coreCpi.points).filter(c => c.mom !== null) : [];
  const cpi = S.cpiNsa?.points?.length ? monthlyChanges(S.cpiNsa.points).at(-1)?.yoy : null;
  if (!has(be?.last) || !core.length) return null;
  const prints = core.map(c => round1(c.mom)), last = prints.at(-1);
  let soft = 0;
  while (soft < prints.length && prints[prints.length - 1 - soft] <= 0.2) soft++;
  const there = has(cpi) && cpi <= be.last + 0.3;                         // inflation is already where the price puts it
  const f = there || soft >= 2 ? "yes" : soft === 1 ? "early" : last >= 0.4 ? "no" : "notyet";
  const cpiText = has(cpi) ? `CPI ${pct(cpi)}` : null;
  const why = [soft ? `${cap(count(soft))} soft ${plural(soft, "month")}` : `Core CPI ${pct(last)} a month`, cpiText].filter(Boolean).join(", ");
  const before = prints.slice(-4, -1);
  const months = new Set(before).size === 1 && before.length === 3 ? `three months at ${pct(before[0])}` : listOf(before.map(v => pct(v)));
  // Petrol's own effect on headline CPI over the coming months, if pump prices hold.
  const g = gasBaseEffects(S, { price: pasted?.gasAssume?.price ?? GAS_DEFAULTS.price, weight: pasted?.gasAssume?.weight ?? GAS_DEFAULTS.weight, months: GAS_DEFAULTS.months });
  const gas = (g?.rows || []).filter(r => r.contrib !== null);
  const top = gas.reduce((m, r) => (!m || r.contrib > m.contrib ? r : m), null);
  const low = gas.filter(r => top && r.month > top.month).reduce((m, r) => (!m || r.contrib < m.contrib ? r : m), null);
  const swing = top && low ? top.contrib - low.contrib : 0;
  const m3 = moveOver(be.points, 91, { bp: true });
  const way = !has(cpi) || cpi > be.last + 0.3 ? 0 : cpi < be.last - 0.3 ? 1 : 2;
  return { id: "infl", label: "Inflation", series: "bei10y", priced: `${["Back to", "Up to", "Stays near"][way]} ${pct(be.last)} a year`, f, why,
    size: Math.abs(m3 ?? 0) / usual3m("bei10y") * OPEN[f],
    say: `Markets price inflation ${["back at", "rising to", "staying near"][way]} ${pct(be.last)}. ${{ yes: "The data agree.", early: "So far one soft month supports that.", notyet: "The data don't show it yet.", no: "The data disagree." }[f]}`,
    lines: [
      ["Price", `10-year breakeven ${pct(be.last, 2)}, ${upDown(m3, "bp")} in three months`],
      ["Facts", `Core CPI ${signed(last, 1)}% in ${monthOf(`${core.at(-1).month}-01`)}${before.length ? `, after ${months}` : ""}`],
      swing >= 0.5 && ["Beware", `Petrol alone takes ${swing.toFixed(1)} points off headline CPI from ${monthOf(`${top.month}-01`)} to ${monthOf(`${low.month}-01`)}, if pump prices hold. Watch core`],
    ] };
}

// What a high-yield spread assumes. The levels are this app's own lines, set against peaks of
// roughly 800bp and more in recessions since 1996 (ICE BofA index).
function defaultsPriced(bp, widened) {
  if (bp >= 700) return "A credit crisis";
  if (bp >= 450) return "A wave of defaults";
  if (widened >= 50) return bp >= 300 ? "More defaults, no crisis" : "A few more defaults";
  return bp >= 300 ? "Defaults near normal" : "Few defaults";
}
const quarterAgo = (s, n) => (s?.points?.length > n ? s.points[s.points.length - 1][1] - s.points[s.points.length - 1 - n][1] : null);

function creditRow(S) {
  const hy = S.hyOas, p = hy?.points || [];
  if (!has(hy?.last) || p.length < 20) return null;
  const win = p.slice(Math.max(0, indexAt(p, addDays(hy.lastDate, -182))));
  const low = win.reduce((m, x) => (x[1] < m[1] ? x : m)), peak = win.filter(x => x[0] >= low[0]).reduce((m, x) => (x[1] > m[1] ? x : m));
  const widened = hy.last - low[1], priced = defaultsPriced(hy.last, widened);
  const calm = /^(Few|Defaults near)/.test(priced);
  const late = quarterAgo(S.lateSmall, 4), loss = quarterAgo(S.lossSmall, 4);
  let f = null, why = "Bank loan data not loaded", saw = "";
  if (late !== null && loss !== null) {
    const L = late >= 0.05, X = loss >= 0.05;
    f = calm ? (L && X ? "no" : L || X ? "mixed" : "yes") : L && X ? "yes" : L ? "early" : X ? "mixed" : "notyet";
    why = L && X ? "Late payments and losses rising" : L ? "Late payments rising, losses flat" : X ? "Losses rising, late payments flat" : "Late payments and losses flat";
    saw = L && X ? "Late payments and losses are both rising." : L ? "Late payments are rising, losses are not yet." : X ? "Losses are rising, late payments are not." : "Late payments and losses are flat.";
  }
  const m3 = moveOver(p, 91, { bp: true, scale: 1 }), baa = has(S.baa10y?.last) ? S.baa10y.last * 100 : null;
  const range = widened < 10 ? "near its six-month low" : `from ${Math.round(low[1])}bp on ${dayMonth(low[0])}`;
  return { id: "credit", label: "Credit", series: "hyOas", priced, f, why,
    size: Math.abs(m3 ?? 0) / usual3m("hyOas") * (OPEN[f] ?? 0),
    say: `Credit prices ${priced.charAt(0).toLowerCase()}${priced.slice(1)}. ${saw}`.trim(),
    lines: [
      ["Price", `High-yield spread ${Math.round(hy.last)}bp, ${range}${peak[1] - hy.last >= 10 ? `. It peaked at ${Math.round(peak[1])}bp on ${dayMonth(peak[0])}` : ""}`],
      baa !== null && ["Compare", `Blue chips ${baa < BAA_AVERAGE.bp - 20 ? "calm" : baa > BAA_AVERAGE.bp + 20 ? "strained" : "normal"}: Baa spread ${Math.round(baa)}bp, average ${BAA_AVERAGE.bp}bp since ${BAA_AVERAGE.since}`],
      has(S.lateSmall?.last) && has(S.lossSmall?.last) && ["Facts", `Smaller US banks, ${quarterOf(S.lateSmall.lastDate)}: ${pct(S.lateSmall.last, 2)} of loans late, ${pct(S.lossSmall.last, 2)} written off`],
    ] };
}

function tenRow(S, path, today) {
  const y = S.ust10y, impl = S.impl10y, tp = S.tp10y;
  if (!has(y?.last) || !has(impl?.last)) return null;
  const gap = path ? impl.last - path.average : null, a = Math.abs(gap ?? 0);
  const f = gap === null ? null : a < 0.2 ? "yes" : a < 0.4 ? "mixed" : "no";
  const win = y.points.filter(p => p[0] >= addDays(y.lastDate, -365)), high = win.reduce((m, p) => (p[1] > m[1] ? p : m));
  const below = Math.round((high[1] - y.last) * 100);
  const hiking = sameWay(S, 1, today), R = BOND_TRIGGER_RECORD;
  const ends = path?.ends || [], lastEnd = ends.at(-1), mid = ends.find(e => e[0].slice(0, 4) > today.slice(0, 4));
  const own = !path ? null : [mid && `${pct(mid[1])} for ${mid[0].slice(0, 4)}`, lastEnd && lastEnd !== mid && `${pct(lastEnd[1])} for ${lastEnd[0].slice(0, 4)}`, `${pct(path.lr)} after`].filter(Boolean).join(", ");
  return { id: "ten", label: "10-year", series: "ust10y", f,
    priced: `A ${pct(impl.last)} Fed rate, on average, for ten years`,
    why: path ? `The Fed's own path averages ${pct(path.average)}` : "The Fed's projections aren't loaded",
    size: a * 100 / usual3m("ust10y"), gap,
    say: gap === null ? `The 10-year prices a ${pct(impl.last)} Fed rate for ten years.`
      : a < 0.2 ? "The 10-year already agrees with the Fed's own path." : `If the Fed is right, the 10-year is ${points(gap)} too ${gap > 0 ? "high" : "low"}.`,
    lines: [
      ["Price", `${pct(y.last, 2)}, ${below <= 0 ? "its highest close in a year" : `${below}bp below its highest close in a year, on ${dayMonth(high[0])}`}`],
      ["Implies", `${pct(impl.last)} for the Fed${has(tp?.last) ? ` plus ${pct(tp.last)} for risk` : ""} (Fed Board model, ${dayMon(impl.lastDate)})`],
      path && ["The Fed", `${own}. If right, the 10-year is worth about ${pct(y.last - gap)}`],
      hiking && ["Record", `After two soft core CPIs with the Fed hiking, yields were lower three months on in ${R.lower3m} of ${R.n} cases since ${R.since}`],
    ] };
}

// ─── 3. What settles it ──────────────────────────────────────────────────────
// The playbook's rule for long bonds, said as the next CPI's two outcomes. Same verdict as
// the triggers board (src/macroDecisions.js).
function settle(results, today) {
  const v = decisionVerdict(DECISIONS.find(d => d.id === "bonds"), results || {}), s2 = results?.s2?.status;
  const all = keyDates(today, 40), next = all.find(e => e.tag === "cpi");
  const events = !next || all.indexOf(next) < 4 ? all.slice(0, 4) : [...all.slice(0, 3), next];   // the release that decides is always shown
  const soft = "Core CPI 0.2% or less", hot = "0.3% or more";
  const when = !next ? "for the next CPI" : next.date === today ? "for today's CPI" : `for CPI on ${dayMonth(next.date)}`;
  const say = {
    "HOLD OFF": { action: `Hold off long bonds: a warning is on (${v.why.replace(/ met$/, "")}).`, ifs: [[soft, "Still hold off until the warning clears"], [hot, "Hold off. No long bonds"]] },
    "BUY IN THIRDS": { action: "The playbook says buy long bonds in thirds.", ifs: [[soft, "Buy the next third"], [hot, "Pause before the next third"]] },
    "ADD THE FIRST THIRD": { action: "The playbook's first third of long bonds is due.", ifs: [[soft, "Keep it. The next third needs 4 of 6 checks"], [hot, "The trigger lapses. Add no more"]] },
  }[v.text] || (s2 === "partial"
    ? { action: `Wait ${when}.`, ifs: [[soft, "Buy the first third of long bonds"], [hot, "Wait. No long bonds"]] }
    : s2 === "not" ? { action: `Wait ${when}, the first of two soft ones needed.`, ifs: [[soft, "The first soft month. One more needed"], [hot, "Wait. No long bonds"]] }
      : { action: `Wait ${when}.`, ifs: [] });      // core CPI not loaded: nothing to say about the next one
  return { ...say, events: events.map(e => ({ ...e, on: e.date === today ? "today" : dayMon(e.date), main: e === next })), verdict: v };
}

// ─── The detail: one answer per block of cards ───────────────────────────────
function policyAnswer(paths) {
  const by = new Map();
  for (const [b, name] of [["fed", "Fed"], ["ecb", "ECB"], ["boj", "BoJ"]]) {
    const r = bankOutlook(paths?.[b], b)?.rows.find(x => Math.abs(x.cum) >= 12.5);      // better than even odds of 25bp
    if (r) by.set(`${r.cum > 0 ? "hike" : "cut"}|${monthOf(r.date)}`, [...(by.get(`${r.cum > 0 ? "hike" : "cut"}|${monthOf(r.date)}`) || []), name]);
  }
  if (!by.size) return ["fed", "ecb", "boj"].some(b => paths?.[b]?.meetings?.length) ? "No move priced at any of the three" : "Market pricing not loaded";
  const kinds = new Set([...by.keys()].map(k => k.split("|")[0]));
  const parts = [...by].map(([k, names]) => { const [kind, month] = k.split("|"); return `${listOf(names)}${kinds.size > 1 ? ` ${kind}` : ""} in ${month}`; });
  return `Next ${kinds.size > 1 ? "moves" : `${[...kinds][0]}s`} priced: ${parts.join(", ")}`;
}
function commodityAnswer(S) {
  const moved = TILE_GROUPS.filter(g => g.id !== "rare").flatMap(g => g.ids).map(id => S[id])
    .filter(s => s?.points?.length && s.freq !== "M" && s.chg === "pct" && !s.stale)
    .map(s => ({ s, v: moveOver(s.points, 91) })).filter(x => has(x.v)).sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).slice(0, 2);
  return moved.length ? `In three months: ${moved.map(({ s, v }) => `${s.label.replace(/ [($¢£€¥].*$/, "")} ${signed(v)}%`).join(", ")}` : "Prices not loaded";
}

function detailAnswers({ S, results, layers, paths, userEvents = [], today }) {
  const w = breadth(S).latest, peak = SIGNALS.filter(s => s.group === "peak");
  const core = S.coreCpi?.points?.length ? monthlyChanges(S.coreCpi.points).at(-1)?.yoy : null;
  const lit = (layers?.layers || []).filter(L => L.counts.live && L.counts.bearish).sort((a, b) => b.counts.bearish / b.counts.live - a.counts.bearish / a.counts.live || b.counts.bearish - a.counts.bearish)[0];
  const next = buildCalendar(userEvents).find(e => !e.minor && e.date >= today);
  const cut = results?.s19, near = cut?.short?.match(/^(\d+) of (\d+)/);               // the rule on AI and private credit (signal 19)
  const px = [has(S.ust10y?.last) && `10-year ${pct(S.ust10y.last, 2)}`, has(S.hyOas?.last) && `HY ${Math.round(S.hyOas.last)}bp`, has(S.dxy?.last) && `dollar index ${S.dxy.last.toFixed(0)}`].filter(Boolean);
  return {
    policy: policyAnswer(paths),
    inflation: w ? `${Math.round(w.w)}% of core services rising faster than 3%` : has(core) ? `Core CPI ${pct(core)} on the year` : "Not loaded",
    prices: px.join(", ") || "Not loaded",
    warnings: cut?.status === "met" ? "AI and private credit: the rule to cut is met"
      : cut?.status === "partial" && near ? `AI and private credit: ${near[1]} of the ${near[2]} signs that say cut`
      : lit ? `${lit.name}: ${lit.counts.bearish} of ${lit.counts.live} signs on` : layers?.layers?.some(L => L.counts.live) ? "No warning sign is on" : "Not loaded",
    commodities: commodityAnswer(S),
    playbook: `${peak.filter(s => results?.[s.id]?.status === "met").length} of ${peak.length} checks say yields have peaked`,
    calendar: next ? `Next: ${next.label.replace(/ (—|·|\().*$/, "")}, ${dayMonth(next.date)}` : "Nothing dated ahead",
  };
}

// ─── The page ────────────────────────────────────────────────────────────────
export function macroView({ S, results, layers = null, paths = {}, pasted = {}, userEvents = [], today }) {
  const moves = Object.fromEntries(PERIODS.map(p => [p.id, moveRows(S, p.id)]));
  const captions = Object.fromEntries(PERIODS.map(p => [p.id, moveCaption(moves, p.id)]));
  const path = fedPath(S, today);
  const rows = [fedRow(S, paths, path, today), inflationRow(S, pasted), creditRow(S), tenRow(S, path, today)].filter(Boolean)
    .map(r => ({ ...r, lines: r.lines.filter(l => l && l[1]) }));
  const lead = [...rows].sort((a, b) => b.size - a.size)[0];
  const fulcrum = lead?.size >= 0.5 ? lead.id : null;
  const s = settle(results, today);
  const main = rows.find(r => r.id === (fulcrum || "ten")) || rows[0];
  if (fulcrum) {
    const rest = rows.filter(r => r !== lead).sort((a, b) => b.size - a.size).map(r => `${NAME[r.id]} ${r.size.toFixed(1)}`);
    lead.lines.push(["Fulcrum", `Its gap to the facts is ${lead.size.toFixed(1)} of a usual three-month move${rest.length ? `. ${cap(rest.join(", "))}` : ""}`]);
  }
  const dates = MOVE_BLOCKS.flatMap(b => b.ids).map(id => S[id]?.lastDate).filter(Boolean), tally = {};
  for (const d of dates) tally[d] = (tally[d] || 0) + 1;
  return {
    asOf: Object.keys(tally).sort((a, b) => tally[b] - tally[a] || (a < b ? 1 : -1))[0] || null,
    headline: main ? `${main.say} ${s.action}` : null,
    moves, captions, rows, fulcrum, settle: s,
    detail: detailAnswers({ S, results, layers, paths, userEvents, today }),
  };
}
