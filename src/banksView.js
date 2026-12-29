// ═══════════════════════════════════════════════════════════════════════════════
// CENTRAL BANKS — what markets expect, what the banks are doing, what they say (pure)
// ═══════════════════════════════════════════════════════════════════════════════
// The first card of the Macro page and the first lines of Today: the Fed, the ECB and the BoJ
// side by side, the ten other banks' moves and what they signal, and the officials' own words.
// No model here: every sentence is chosen by a rule from the figures, so it turns when they do.
//
//   banksView({ S, paths, mpt, items, today })
//   → { asOf, headline, big: { rows, caption }, chart, others: { rows, caption, signals },
//       say: { banks, changed, list }, lines }      lines: the same, one line each, for Today
//
// items: the stored statements (src/macroSpeech.js). S, paths, mpt: the macro hook's data.

import { BANK_NAME, ROSTERS, votesIn } from "./data/macroSpeakers.js";
import { DECISION_DAYS, MAS_DECISIONS } from "./data/bankDates.js";
import { bojBlackout, daysUntil, ecbQuiet, fedBlackout, nextBoj, nextEcb, nextFomc } from "./data/macroCalendar.js";
import { BIG_BANKS, bankPriced, expectedMove, rateMoveList, rateNow, ratePoints } from "./bankRates.js";
import { leadStats, policyMoves } from "./macroLeadBanks.js";
import { rankOutcomes } from "./macroPolicy.js";
import { fedPath } from "./macroView.js";
import { inOffice, isCommittee, itemWeight, roleOn, rosterFor, voteYear, withShifts } from "./macroSpeech.js";
import { addDays } from "./moves.js";
import { cap, count, dayMon, dayMonth, has, listOf, monthOf, monYear, plural, rateMoves, signed } from "./words.js";

const THE = { fed: "the Fed", ecb: "the ECB", boj: "the BoJ" };
const pc = p => (p >= 99.5 ? ">99%" : p < 0.5 ? "<1%" : `${Math.round(p)}%`);
const bpOf = v => `${signed(v)}bp`;
const size = v => Math.abs(Math.round(v));

// The MAS publishes in January, April, July and October, on a day it announces shortly before. Its
// decisions are typed in (src/data/bankDates.js): current while none of those months has passed
// without an entry.
const masSaid = month => MAS_DECISIONS.some(d => d.date.slice(0, 7) >= month);
function masCurrent(today) {
  const [y, m] = today.split("-").map(Number), last = Math.floor((m - 2) / 3) * 3 + 1;     // the latest of them before this month: 1, 4, 7, 10, or −2 for last October
  return masSaid(last > 0 ? `${y}-${String(last).padStart(2, "0")}` : `${y - 1}-10`);
}
function masNext(today) {
  let m = Number(today.slice(5, 7)) + (masSaid(today.slice(0, 7)) ? 1 : 0);
  while (m % 3 !== 1) m++;
  return monthOf(`2000-${String((m - 1) % 12 + 1).padStart(2, "0")}-01`).slice(0, 3);
}

// ─── Everyone's moves ────────────────────────────────────────────────────────
// { id, name, known, moves: [{ date, dir, bp }] }: the MAS has a slope to move, not a rate.
function everyone(S, paths, stats, today) {
  const dirs = list => list.map(m => ({ date: m.date, dir: Math.sign(m.bp), bp: m.bp }));
  return [
    ...BIG_BANKS.map(id => ({ id, name: BANK_NAME[id], known: ratePoints(id, S, paths, today).length > 0, moves: dirs(rateMoveList(id, S, paths, today)) })),
    ...stats.map(x => (x.bank.id === "mas"
      ? { id: "mas", name: x.bank.name, known: masCurrent(today), moves: MAS_DECISIONS.filter(d => d.dir && d.date <= today).map(d => ({ date: d.date, dir: d.dir, bp: null })) }
      : { id: x.bank.id, name: x.bank.name, known: !!x.s?.points?.length, moves: dirs(x.moves) })),
  ];
}
// Who moved which way in the 90 days to a date. A bank counts once, by its last move in them.
function movedIn(banks, end) {
  const from = addDays(end, -90), last = b => b.moves.filter(m => m.date >= from && m.date <= end).at(-1)?.dir || 0;
  return { up: banks.filter(b => last(b) > 0), down: banks.filter(b => last(b) < 0) };
}

function directionLine(all, today) {
  const banks = all.filter(b => b.known), n = count(banks.length);
  if (banks.length < 5) return null;
  const { up, down } = movedIn(banks, today), slope = [...up, ...down].some(b => b.id === "mas");       // the MAS tightens; it has no rate to raise
  const raised = slope ? "tightened" : "raised rates", cut = slope ? "eased" : "cut";
  const of = (a, verb, b, other) => `${cap(count(a.length))} of ${n} central banks ${verb} in 90 days and ${b.length ? count(b.length) : "none"} ${other}.`;
  if (!up.length && !down.length) return `None of ${n} central banks moved in the past 90 days.`;
  if (up.length >= 3 && up.length >= 2 * down.length) return of(up, raised, down, cut);
  if (down.length >= 3 && down.length >= 2 * up.length) return of(down, slope ? "eased" : "cut rates", up, slope ? "tightened" : "raised them");
  if (up.length + down.length >= 4) return `Central banks are split: in the past 90 days ${count(up.length)} ${raised} and ${count(down.length)} ${cut}.`;
  return `Most central banks are on hold: in the past 90 days ${count(up.length)} of ${n} ${raised} and ${count(down.length)} ${cut}.`;
}

// "Markets price two more hikes each from the Fed and the BoJ, and one from the ECB in 2027."
function pricedLine(big) {
  const got = big.filter(b => b.P);
  if (!got.length) return "Market pricing has not loaded.";
  const way = dir => got.filter(b => Math.abs(b.P.steps) >= 0.4 && Math.sign(b.P.steps) === dir).sort((a, b) => Math.abs(b.P.steps) - Math.abs(a.P.steps));
  const say = list => {
    const more = list.every(b => b.P.more), groups = [];                     // "more" only when all of them carry on the way they were going
    for (const b of list) { const w = rateMoves(b.P.steps, { more }); if (groups.at(-1)?.w === w) groups.at(-1).banks.push(THE[b.bank]); else groups.push({ w, banks: [THE[b.bank]] }); }
    const said = groups.map((g, i) => `${i ? g.w.replace(/( more)? (hike|cut)s?$/, "") : g.w}${g.banks.length > 1 ? " each" : ""} from ${listOf(g.banks)}`);
    return groups.some(g => g.banks.length > 1) ? said.join(", and ") : listOf(said);
  };
  const up = way(1), down = way(-1), still = got.filter(b => Math.abs(b.P.steps) < 0.4);
  const parts = [up.length && say(up), down.length && say(down), still.length && `no change from ${listOf(still.map(b => THE[b.bank]))}`].filter(Boolean);
  const ends = got.map(b => b.P.end.date).sort(), last = ends.at(-1), year = last.slice(0, 4);
  const full = ends.every(d => d.startsWith(year) && d.slice(5) >= "09"), from = got.every(b => b.P.o.next.date.startsWith(year));
  return `Markets price ${parts.join(", but ")} ${!full ? `by ${monYear(last)}` : from ? `in ${year}` : `by the end of ${year}`}.`;
}

// ─── 1. The Fed, the ECB and the BoJ ─────────────────────────────────────────
const ACT = { "-1": "cut", 0: "hold", 1: "hike", 2: "+50bp", 3: "+75bp", 4: "+100bp" };
// The likeliest outcome at the next decision, from its odds; at the one after, from the move
// priced for that meeting alone.
function firstCall(next) {
  const top = rankOutcomes(next.odds, 0)[0];
  return top ? { on: next.date, act: ACT[top.k], p: top.p } : laterCall(next);
}
function laterCall(m) {
  const a = Math.min(100, Math.abs(m.stepBp) / 25 * 100);
  return { on: m.date, act: a < 50 ? "hold" : m.stepBp > 0 ? "hike" : "cut", p: a < 50 ? 100 - a : a };
}
const callText = c => `${dayMon(c.on)} ${c.act} ${pc(c.p)}`;

const NTH = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth"];
function bigRow(id, S, paths, mpt, fed, today) {
  const P = bankPriced(id, S, paths, today), now = rateNow(id, S, paths), moves = rateMoveList(id, S, paths, today), last = moves.at(-1);
  const rate = id === "fed" && has(S.ffLo?.last) && has(S.ffHi?.last) ? `${S.ffLo.last.toFixed(2)}–${S.ffHi.last.toFixed(2)}%` : has(now) ? `${now.toFixed(2)}%` : "—";
  const run = last ? moves.filter(m => Math.sign(m.bp) === Math.sign(last.bp) && daysUntil(today, m.date) <= 365).length : 0;
  const since = last && ["Rate", `${rate} since ${dayMonth(last.date)}${daysUntil(today, last.date) > 300 ? ` ${last.date.slice(0, 4)}` : ""}${run ? `, the ${NTH[run] || `${run}th`} ${last.bp > 0 ? "hike" : "cut"} in 12 months` : ""}`];
  const base = { id: `cb-${id}`, bank: id, name: BANK_NAME[id], rate, now, P };
  if (!P) return { ...base, calls: [], by: null, moved: null, line: `${rate} now. Market pricing has not loaded`, lines: [since].filter(Boolean), links: [["What they say", "macro", "cb-say"]] };

  const { o, end } = P, calls = [firstCall(o.next), o.following && laterCall(o.following)].filter(Boolean);
  const moved = expectedMove(id, S, mpt, end.date), bp = (end.level - now) * 100, up = bp >= 0;
  const far = o.rows.filter(r => r.date <= end.date).reduce((a, r) => (up ? r.level > a.level : r.level < a.level) ? r : a);
  const turns = far.date !== end.date && Math.abs(far.level - end.level) >= 0.05;
  const say = (v, t) => (Math.round(v) === 0 ? `unchanged ${t}` : `${v > 0 ? "up" : "down"} ${size(v)}bp ${t}`);
  const spans = moved ? [["m1", "in a month"], ["m3", "in three"], ["m6", "in six"]].filter(([k]) => has(moved[k])).map(([k, t]) => say(moved[k], t)) : [];
  const own = id === "fed" && end.date.slice(5) >= "09" ? fed?.ends.find(e => e[0].slice(0, 4) === end.date.slice(0, 4)) : null, gap = own ? (end.level - own[1]) * 100 : 0;
  const all = rankOutcomes(o.next.odds, 1).map(x => `${ACT[x.k]} ${pc(x.p)}`);
  return { ...base, calls, by: { bp, when: monYear(end.date), level: end.level }, moved,
    line: `${calls.map(callText).join(", ")}. ${bpOf(bp)} by ${monYear(end.date)}${has(moved?.m1) ? (Math.abs(moved.m1) < 5 ? ", flat in 1M" : `, ${say(moved.m1, "in 1M")}`) : ""}`,
    lines: [
      ["Next", `${dayMonth(o.next.date)}: ${all.length ? all.join(", ") : callText(calls[0]).replace(/^\d+ \w+ /, "")}`],
      calls[1] && ["Then", `${dayMonth(calls[1].on)}: ${calls[1].act} ${pc(calls[1].p)}`],
      ["Path", turns ? `${up ? "Peaks at" : "Bottoms at"} ${far.level.toFixed(2)}% in ${monYear(far.date)}, then ${end.level.toFixed(2)}% by ${monYear(end.date)}` : `${end.level.toFixed(2)}% by ${monYear(end.date)}, from ${now.toFixed(2)}%`],
      spans.length > 0 && ["Moved", `${cap(spans.join(", "))}, read from ${moved.of}${moved.from ? ` for the quarter from ${monYear(moved.from)}` : ""}`],
      own && ["Its plan", `The Fed's own median is ${own[1].toFixed(1)}% for end-${own[0].slice(0, 4)}: ${Math.abs(gap) <= 12.5 ? "the market agrees" : `the market is ${size(gap)}bp ${gap > 0 ? "above" : "below"} it`}`],
      since,
    ].filter(Boolean),
    links: [["Odds at every meeting", "macro", "policy"], ["What they say", "macro", "cb-say"]] };
}

// What changed in a month, and in three where that says something else.
function movedCaption(big) {
  const got = big.filter(b => has(b.moved?.m1));
  if (!got.length) return null;
  const part = (test, verb) => { const l = got.filter(b => test(b.moved.m1)); return l.length ? `${verb} ${listOf(l.map(b => `${size(b.moved.m1)}bp for ${THE[b.bank]}`))}` : null; };
  const flat = got.filter(b => Math.abs(b.moved.m1) < 5), many = got.length > 1;
  const says = [part(v => v >= 5, "rose"), part(v => v <= -5, "fell"), flat.length ? `barely moved for ${listOf(flat.map(b => THE[b.bank]))}` : null].filter(Boolean);
  const turn = got.filter(b => Math.abs(b.moved.m3 ?? 0) >= 15 && (Math.abs(b.moved.m1) < 5 || Math.sign(b.moved.m1) !== Math.sign(b.moved.m3)))
    .map(b => `${cap(THE[b.bank])}'s is ${b.moved.m3 > 0 ? "up" : "down"} ${size(b.moved.m3)}bp over three months.`);
  return [`In a month the rate${many ? "s" : ""} markets expect ${says.length > 1 ? `${says.slice(0, -1).join(", ")}, and ${says.at(-1)}` : says[0]}.`, ...turn].join(" ");
}

function chartOf(big, S, paths, today) {
  const from = addDays(today, -365);
  const banks = big.map(b => {
    const p = ratePoints(b.bank, S, paths, today).filter(x => x[0] <= today), moves = policyMoves(p).filter(m => m.date > from);
    const start = p.filter(x => x[0] <= from).at(-1) || p[0];
    return { id: b.bank, name: b.name, past: start && has(b.now) ? [[start[0] > from ? start[0] : from, start[1]], ...moves.map(m => [m.date, m.to]), [today, b.now]] : [],
      path: b.P ? [[today, b.now], ...b.P.o.rows.filter(r => r.date > today && r.date <= b.P.end.date).map(r => [r.date, r.level])] : [] };
  }).filter(b => b.past.length || b.path.length);
  const to = banks.flatMap(b => b.path.map(p => p[0])).sort().at(-1) || today;
  return banks.length ? { from, to, today, banks } : null;
}

// ─── 2. The other banks ──────────────────────────────────────────────────────
const moveWord = (id, dir) => (id === "mas" ? (dir > 0 ? "tightening" : "easing") : dir > 0 ? "hike" : "cut");
function otherRow(x, me, today) {
  const b = x.bank, p = x.priced, year = me.moves.filter(m => daysUntil(today, m.date) <= 365), last = me.moves.at(-1) || null;
  const run = last ? year.filter(m => m.dir === last.dir).length : 0, age = last ? daysUntil(today, last.date) : null;
  const next = p?.next.date || DECISION_DAYS[b.id]?.find(d => d >= today) || null, total = has(p?.totalBp) ? p.totalBp : null;
  const rate = !b.rate ? null : has(x.rate) ? x.rate : has(p?.base) ? Math.round(p.base * 20) / 20 + 0 : null;      // read back from prices, so to the nearest 0.05
  const when = m => `${dayMon(m.date)}${daysUntil(today, m.date) > 365 ? ` ${m.date.slice(0, 4)}` : ""}`;
  const words = MAS_DECISIONS.filter(d => d.date <= today), mas = b.id === "mas", hold = mas ? words.filter(d => !d.dir).at(-1) : null;
  return { id: `cb-${b.id}`, bank: b, name: b.name, moves: year, last, age, run, next, total, known: me.known,
    turn: age !== null && age <= 120 && me.moves.length > 1 && me.moves.at(-2).dir !== last.dir,
    rate: b.rate ? (has(rate) ? `${rate.toFixed(2)}%` : "—") : "S$NEER",
    ahead: total !== null ? `${bpOf(total)} priced` : next ? `next ${dayMon(next)}` : mas ? (me.known ? `next in ${masNext(today)}` : `as of ${dayMon(words.at(-1).date)}`) : last ? `moved ${dayMon(last.date)}` : "",
    fx: x.fx1m, lines: [
      ["Watch", b.lead], b.caveat && ["But", b.caveat],
      mas ? ["Moves", `${words.filter(d => d.dir).slice(-3).map(d => `${dayMon(d.date)} ${d.date.slice(0, 4)}: ${d.text}`).join(". ")}${hold && (!last || hold.date > last.date) ? `. Held on ${dayMonth(hold.date)}` : ""}`]
        : ["Moves", me.moves.length ? me.moves.slice(-6).map(m => `${when(m)} ${bpOf(m.bp)}`).join(", ") : me.known ? "None in the data" : "Rate history has not loaded"],
      p && ["Priced", `${dayMonth(p.next.date)}: ${bpOf(p.next.stepBp)}${has(p.next.pct) ? ` (${pc(p.next.pct)} odds of a move)` : ""}${p.n > 1 && total !== null ? `, ${bpOf(total)} in all over ${p.n} meetings` : ""}`],
      has(x.fx1m) && ["Currency", `${b.ccy} ${signed(x.fx1m, 1)}% against the US dollar in a month`],
      next && !p && ["Next", dayMonth(next)],
      x.srcUsed && ["Source", `${x.srcUsed === "cbr" ? "The bank's own data" : x.srcUsed === "bis" ? "BIS policy rates" : x.srcUsed}, ${dayMon(x.rateDate)}${p ? "; pricing from Central Bank Watch" : ""}`],
    ].filter(Boolean) };
}

// What the moves say, one line per kind, and only the kinds there are: { k, text, short }.
function signalsOf(rows) {
  const mon = d => monthOf(d).slice(0, 3), out = [], years = n => (n >= 730 ? `${Math.floor(n / 365)} years` : `${Math.round(n / 30.4)} months`);
  const add = (k, list, text, short) => { if (list.length) out.push({ k, text, short: short && `${listOf(list.map(r => r.name))} ${short}` }); };
  for (const dir of [1, -1]) {
    const t = rows.filter(r => r.turn && r.last.dir === dir);
    const same = new Set(t.map(r => r.last.date.slice(0, 7))).size === 1;
    add("Turned", t, `${same ? `${listOf(t.map(r => r.name))} in ${monthOf(t[0].last.date)}` : listOf(t.map(r => `${r.name} (${mon(r.last.date)})`))}: first ${dir > 0 ? "hike after cuts" : "cut after hikes"}`, `turned to ${dir > 0 ? "hikes" : "cuts"}`);
  }
  const did = r => `${count(r.run)} ${plural(r.run, moveWord(r.bank.id, r.last.dir))}`;
  const stopping = rows.filter(r => r.total !== null && r.last && r.age <= 120 && !r.turn && r.run >= 2 && r.total * r.last.dir <= 5);
  add("Stopping", stopping, stopping.map(r => `${r.name}: ${did(r)} in 12 months, but ${size(r.total) <= 5 ? "none" : bpOf(r.total)} priced from here`).join(". "), "priced to stop");
  const paused = rows.filter(r => r.last && r.age > 90 && r.run >= 2 && !stopping.includes(r));
  add("Paused", paused, paused.map(r => `${r.name} since ${monthOf(r.last.date)}, after ${did(r)}`).join(". "));
  const starting = rows.filter(r => r.known && !r.moves.length && r.total !== null && Math.abs(r.total) >= 25);
  add("Starting", starting, starting.map(r => `${r.name}: ${bpOf(r.total)} priced${r.last ? ` after ${years(r.age)} without a move` : ""}`).join(". "), "priced to start");
  const fx = rows.filter(r => has(r.fx) && Math.abs(r.fx) >= 5).sort((a, b) => Math.abs(b.fx) - Math.abs(a.fx));
  add("Currency", fx, `${fx.map(r => `${r.bank.ccy} ${signed(r.fx, 1)}%`).join(", ")} against the US dollar in a month${fx.some(r => r.fx < 0) ? ": pressure to hike" : ""}`);
  const dates = new Map();
  for (const r of rows.filter(x => x.next).sort((a, b) => (a.next < b.next ? -1 : 1))) dates.set(r.next, [...(dates.get(r.next) || []), r.name]);
  add("Next", [...dates], [...dates].slice(0, 4).map(([d, n]) => `${listOf(n)} ${dayMon(d)}`).join(", "));
  return out;
}

// Is it spreading? The past 90 days against the 90 before. text for the card, short for Today.
function othersCaption(others, today) {
  const banks = others.filter(b => b.known), n = count(banks.length);
  if (!banks.length) return { text: "The other banks' rates have not loaded.", short: null };
  if (banks.length * 2 < others.length) return { text: `Rates for only ${n} of the ${count(others.length)} other banks have loaded: too few to show a trend.`, short: null };
  const now = movedIn(banks, today), before = movedIn(banks, addDays(today, -91)), sum = k => now[k].length + before[k].length;
  if (!sum("up") && !sum("down")) return { text: `None of the ${n} has moved in six months.`, short: `None of ${n} has moved in six months` };
  const [side, other] = sum("down") > sum("up") ? ["down", "up"] : ["up", "down"], a = now[side].length, b = before[side].length, c = now[other].length;
  const trend = `${side === "up" ? "Tightening" : "Easing"} is ${a > b ? "spreading" : a < b ? "fading" : "steady"}`, num = x => (x ? count(x) : "none");
  const was = a === b ? "as many as" : `${a > b ? "up" : "down"} from ${num(b)}`;
  return { text: `${trend}: ${num(a)} of the ${n} in the past 90 days, ${was} in the 90 days before. ${cap(num(c))} ${side === "up" ? "eased" : "tightened"}.`,
    short: `${trend}: ${num(a)} of ${n} in 90 days, ${a === b ? "as before" : was}` };
}

// ─── 3. What officials say ───────────────────────────────────────────────────
const SPAN = 45;                                                             // days an official's last word stands
const groupOf = bank => (ROSTERS[bank] ? bank : "others");
// Each official's latest words in the 45 days to a date: how many lean which way, one mark each.
// A lesser outlet's report stands in only for someone no better source has (soft), and never
// counts in the lean, the average weighted by how much each one matters.
function toneAt(items, group, date) {
  const from = addDays(date, -SPAN), by = new Map();
  for (const it of items) {
    if (groupOf(it.bank) !== group || it.date > date || it.date < from || isCommittee(it.speaker)) continue;
    const r = rosterFor(it.speaker, it.bank), w = itemWeight(it);
    if (group === "others" ? !w : !r || !inOffice(r, date)) continue;
    const key = r?.name || `${it.bank}:${it.speaker.toLowerCase()}`, had = by.get(key);
    if (!had || (w > 0) > (had.w > 0) || ((w > 0) === (had.w > 0) && it.ts > had.it.ts)) by.set(key, { it, w });
  }
  const l = [...by.values()], firm = l.filter(x => x.w > 0), sum = firm.reduce((a, x) => a + x.w, 0);
  return { n: l.length, firm: firm.length, hawk: l.filter(x => x.it.stance > 0).length, mid: l.filter(x => x.it.stance === 0).length, dove: l.filter(x => x.it.stance < 0).length,
    marks: l.map(x => ({ stance: x.it.stance, soft: !x.w })).sort((a, b) => b.stance - a.stance || a.soft - b.soft),
    lean: sum ? firm.reduce((a, x) => a + x.w * x.it.stance, 0) / sum : null };
}
const leanWord = t => (t.hawk * 2 > t.n ? "hawkish" : t.dove * 2 > t.n ? "dovish" : t.mid * 2 > t.n ? "neutral" : "mixed");
function toneWords(t) {
  const word = leanWord(t);
  if (word === "neutral") return `${t.mid} of ${t.n} neutral`;
  return t.hawk === t.dove ? `split, ${t.hawk} each way` : t.hawk > t.dove ? `${t.hawk} of ${t.n} hawkish` : `${t.dove} of ${t.n} dovish`;
}
// Said on Today, which has no hollow marks: when half or more of that count rests on lesser outlets.
function unverified(t) {
  const neutral = leanWord(t) === "neutral", side = Math.sign(t.hawk - t.dove), on = t.marks.filter(m => (neutral ? !m.stance : side ? Math.sign(m.stance) === side : m.stance));
  const soft = on.filter(m => m.soft).length;
  return soft && soft * 2 >= on.length ? ` (${soft} unverified)` : "";
}
// The stretch before a decision when officials don't talk about policy: now, or within two weeks.
function quietOf(bank, today) {
  const [next, win] = { fed: [nextFomc, fedBlackout], ecb: [nextEcb, ecbQuiet], boj: [nextBoj, bojBlackout] }[bank], m = next(today);
  if (!m) return null;
  const w = win(m), d = daysUntil(w.start, today);
  return d > 14 ? null : d > 0 ? `quiet from ${dayMon(w.start)}` : `quiet until ${dayMon(w.end)}`;
}
// Do they sound like the price? Only a clear gap is worth a line.
function against(t, was, row) {
  const bp = row?.by?.bp, m1 = row?.moved?.m1, up = has(t.lean) && has(was.lean) && was.firm >= 3 ? t.lean - was.lean : null;
  if (t.firm < 3 || !has(bp)) return null;
  if (t.lean >= 0.5 && bp <= 10) return "sound more hawkish than the market prices";
  if (t.lean <= -0.5 && bp >= 10) return "sound softer than the market prices";
  if (has(up) && has(m1) && up >= 0.4 && m1 <= -8) return "turned more hawkish in a month while the market went the other way";
  if (has(up) && has(m1) && up <= -0.4 && m1 >= 8) return "turned softer in a month while the market went the other way";
  return null;
}

const VENUE = { decision: "decision", minutes: "minutes", statement: "statement", press_conference: "press conference", report: "report" };
// One statement, ready to show.
function statementOf(it, today) {
  const r = rosterFor(it.speaker, it.bank), bank = BANK_NAME[it.bank] || it.bank, all = isCommittee(it.speaker), year = voteYear(today);
  const votes = r?.seat ? votesIn(r, year) : null, post = r ? roleOn(r, it.date) : (it.role || "").replace(/^(the )?(Bank of|Reserve Bank|Sveriges|Swiss National).*$/i, "");
  const at = it.bank === "fed" && / Fed/.test(post) ? post : [bank, post].filter(Boolean).join(it.bank === "ecb" && !/President|Economist|Board/.test(post) ? ", " : " ");
  return { ...it, group: groupOf(it.bank), all,
    who: all ? `${bank} ${/Summary of Opinions|主な意見/.test(it.title) ? "summary of opinions" : VENUE[it.venue] || "statement"}` : cap(r?.name || it.speaker),
    post: all ? "" : votes === null ? at : `${at}, ${votes ? `${year} voter` : "non-voter"}`,
    full: r ? `${r.full}, ${at}${votes === null ? "" : votes ? `. Votes in ${year}` : `. No vote in ${year}`}` : null,
    text: cap(it.gist || (it.lang === "en" || !it.lang ? it.quote : "") || it.title), counted: itemWeight(it) > 0 };
}

function sayOf(items, big, today) {
  const seen = withShifts(items).filter(it => it.relevant && it.speaker && it.date <= addDays(today, 1)).sort((a, b) => b.ts - a.ts);
  const banks = [...BIG_BANKS, "others"].map(id => {
    const t = toneAt(seen, id, today), was = toneAt(seen, id, addDays(today, -30)), row = big.find(b => b.bank === id);
    return { id, name: id === "others" ? "Others" : BANK_NAME[id], ...t, words: t.n ? toneWords(t) : "no statements", was: was.n >= 3 && t.n >= 3 ? toneWords(was) : null,
      quiet: id === "others" ? null : quietOf(id, today), gap: id === "others" ? null : against(t, was, row) };
  }).filter(b => b.n || b.quiet);
  const list = seen.map(it => statementOf(it, today));
  const changed = list.filter(it => !it.all && it.counted && it.shift && it.date >= addDays(today, -30)).sort((a, b) => itemWeight(b) - itemWeight(a) || b.ts - a.ts).slice(0, 3)
    .map(it => ({ id: it.id, text: `${it.who} (${BANK_NAME[it.bank]}) ${it.shift > 0 ? "more hawkish" : "softer"} on ${dayMon(it.date)} than on ${dayMon(it.prev.date)}` }));
  return { banks, changed, list };
}

// Why the list is empty: a read under way, none made yet, one that failed, or nothing to show.
export const noStatements = (speech, busy) => (busy ? "Reading the banks' sites and the press now: a minute or two the first time."
  : !speech?.lastRun ? "The first read starts a few seconds after the page loads."
  : speech.error && !Object.keys(speech.items || {}).length ? "Nothing read yet: the last try failed."
  : "No views on policy found in the past 45 days.");

// For Today: how they lean, then the latest words of someone who counts.
function sayLine(say, today) {
  const big = say.banks.filter(b => b.id !== "others" && b.n >= 3), most = b => `${Math.max(b.hawk, b.dove)} of ${b.n}`;
  const one = big.length > 1 && ["hawkish", "dovish"].includes(leanWord(big[0])) && big.every(b => leanWord(b) === leanWord(big[0]));
  const lean = !big.length ? null : one ? `${cap(leanWord(big[0]))}: ${listOf(big.map(b => `${most(b)} at ${THE[b.id]}${unverified(b)}`))}` : big.map(b => `${b.name}: ${b.words}${unverified(b)}`).join(". ");
  const fresh = say.list.filter(it => it.counted && !it.all && it.group !== "others" && it.date >= addDays(today, -7));
  const top = fresh.find(it => itemWeight(it) >= 2) || fresh[0] || say.list.find(it => it.counted) || say.list[0];
  return [lean, top && `${top.all ? top.who : `${top.who} (${BANK_NAME[top.bank]})`}, ${dayMon(top.date)}${top.counted ? "" : ", unverified"}: ${top.text}`].filter(Boolean).join(". ") || null;
}

// ─── The card ────────────────────────────────────────────────────────────────
export function banksView({ S, paths = {}, mpt = null, items = [], today }) {
  const stats = leadStats(S, paths, today), all = everyone(S, paths, stats, today), fed = fedPath(S, today);
  const big = BIG_BANKS.map(id => bigRow(id, S, paths, mpt, fed, today)), loaded = big.some(b => has(b.now) && (b.P || b.bank !== "boj"));
  const mine = Object.fromEntries(all.map(b => [b.id, b]));
  const rows = stats.map(x => otherRow(x, mine[x.bank.id], today)).sort((a, b) => ((b.last?.date || "") > (a.last?.date || "") ? 1 : -1));
  const caption = othersCaption(all.filter(b => !BIG_BANKS.includes(b.id)), today), signals = signalsOf(rows);
  const say = sayOf(items, big, today), said = sayLine(say, today);
  const priced = [paths?.ecb?.asOf, paths?.boj?.asOf, mpt?.asOf].filter(Boolean).sort().at(-1) || null;
  return {
    asOf: priced,
    headline: loaded ? [directionLine(all, today), pricedLine(big)].filter(Boolean).join(" ") : null,
    big: { rows: big, caption: movedCaption(big) }, chart: loaded ? chartOf(big, S, paths, today) : null,
    others: { rows, caption: caption.text, signals }, say,
    lines: !loaded ? [] : [
      ...big.map(b => ({ id: b.id, label: b.name, text: b.line })),
      rows.some(r => r.known && r.bank.rate) && { id: "cb-others", label: "Others", text: [caption.short, ...signals.map(x => x.short)].filter(Boolean).join(". ").replace(/( priced to stop)\. (.*?) priced( to start)$/, "$1, $2$3") },
      said && { id: "cb-say", label: "Officials", text: said },
    ].filter(Boolean),
  };
}
