// ═══════════════════════════════════════════════════════════════════════════════
// TODAY — the economy, read from US shares (pure; no model, nothing typed in)
// ═══════════════════════════════════════════════════════════════════════════════
// Shares move before the data do, so what each group did against the average stock (RSP, the
// equal-weighted S&P 500) says what investors expect. For each: what its price assumes, whether
// the data agree yet, and what settles it. Same shape and same rules as the Macro page.
//
//   economyView({ S, paths, dates, today })
//   → { asOf, headline, moves: { m1, m3, m6 }, captions, rows, fulcrum, settle: { events, ifs } }
//
// The fulcrum is the group whose shares moved most in the past month, for their usual size, where
// the data don't confirm it yet: the one with the most to move if expectations change.

import { PERIODS, PERIOD, addDays, indexAt, moveAgainst, moveOver, sizeOf } from "./moves.js";
import { cap, count, dayMon, dayMonth, has, listOf, monYear, monthOf, plural, quarterOf, signed } from "./words.js";
import { keyDates } from "./data/macroCalendar.js";
import { seasonOf } from "./data/bellwethers.js";
import { BANK_LOSS_PEAKS, BANK_PROFIT_ON_LOANS, SECTOR_WARNING } from "./data/economyRecord.js";
import { bankPriced } from "./bankRates.js";

// ─── What moved ──────────────────────────────────────────────────────────────
export const ECON_BLOCKS = [
  { label: "RATE-SENSITIVE", ids: ["banks", "housing", "shoppers"] },
  { label: "INDUSTRY", ids: ["factories", "chips", "truckers"] },
  { label: null, ids: ["havens"] },
];
// label: on the chart · say: in a sentence · of: the funds or shares behind it
const SHARES = {
  banks:     { label: "Regional banks", say: "banks", of: ["kre"] },
  housing:   { label: "Homebuilders", say: "builders", of: ["itb"] },
  shoppers:  { label: "Retailers", say: "shops", of: ["xrt"] },
  factories: { label: "Industrials", say: "industrials", of: ["xli"] },
  chips:     { label: "AI chips", say: "chips", of: ["smh"] },
  truckers:  { label: "Truckers", say: "truckers", of: ["odfl", "jbht", "lstr", "wern"] },
  havens:    { label: "Safe havens", say: "safe havens", of: ["xlp", "xlu", "xlv"] },
};
const IDS = ECON_BLOCKS.flatMap(b => b.ids);
const lists = (S, id) => SHARES[id].of.map(k => S[k]?.points || []);
const bench = S => S.rsp?.points || [];

function shareMoves(S, period) {
  return IDS.map(id => {
    const v = moveAgainst(lists(S, id), bench(S), PERIOD[period].days);
    return { id, label: SHARES[id].label, v, ...sizeOf(id, period, v) };
  });
}

const sayAll = ids => listOf(ids.map(id => SHARES[id].say));
const weakest = rows => rows.filter(r => r.z <= -1).sort((a, b) => a.z - b.z).map(r => r.id);
// The month in which a group's shares, against the average stock, last stood at their six-month high.
function turned(S, id) {
  const B = bench(S), from = Math.max(0, indexAt(B, addDays(B.at(-1)[0], -182))), L = lists(S, id);
  let top = null;
  for (const [d, b] of B.slice(from)) {
    const v = L.map(l => { const i = indexAt(l, d), a = l[Math.max(0, indexAt(l, B[from][0]))]; return i >= 0 && a ? l[i][1] / a[1] : null; });
    if (v.some(x => x === null)) continue;
    const r = v.reduce((s, x) => s + x, 0) / v.length / b;
    if (!top || r > top.r) top = { r, d };
  }
  return top?.d || null;
}

function shareCaption(S, moves, period) {
  const rows = moves[period].filter(r => has(r.z));
  if (!rows.length) return "Prices not loaded.";
  const part = rows.length < moves[period].length ? "Nothing unusual in the share groups that have loaded." : null;
  const weak = weakest(rows), ahead = rows.filter(r => r.z >= 1).sort((a, b) => b.z - a.z).map(r => r.id);
  if (period === "m1") {
    // Where was the weakness in the two months before this one?
    const B = bench(S), then = addDays(B.at(-1)[0], -30);
    const was = weakest(IDS.map(id => { const v = moveAgainst(lists(S, id), B, 61, then), z = sizeOf(id, "m1", v).z; return { id, z: z === null ? null : z / Math.sqrt(61 / 30) }; }).filter(r => has(r.z)));
    const fresh = weak.filter(id => !was.includes(id)), gone = was.filter(id => !weak.includes(id));
    if (!weak.length) return part || (was.length ? `No group fell far behind this month. Before that the weak spots were ${sayAll(was)}.` : "No group moved far from the average stock this month.");
    if (fresh.length && gone.length) return `The weak spot has moved, from ${sayAll(gone)} to ${sayAll(fresh)}.`;
    if (fresh.length) return was.length ? `Weakness has spread, from ${sayAll(was)} to ${sayAll(fresh)}.` : `A new weak spot this month: ${sayAll(fresh)}.`;
    return `The weak ${weak.length > 1 ? "spots are" : "spot is"} still ${sayAll(weak)}.`;
  }
  const { words } = PERIOD[period];
  if (!weak.length && !ahead.length) return part || `Nothing unusual in ${words}.`;
  if (period === "m6" && weak.length) {
    const by = new Map();
    for (const id of weak) { const d = turned(S, id); if (d) by.set(d.slice(0, 7), [...(by.get(d.slice(0, 7)) || []), id]); }
    const said = [...by].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([m, ids], i) => `${sayAll(ids)}${i ? "" : " began to lag"} in ${monthOf(`${m}-01`)}`);
    if (said.length) return `${cap(said.join(", "))}.`;
  }
  return `${[weak.length && `${sayAll(weak)} fell furthest behind`, ahead.length && `${sayAll(ahead)} pulled ahead`].filter(Boolean).map((s, i) => (i ? s : cap(s))).join("; ")}.`;
}

// ─── The data behind each group ──────────────────────────────────────────────
// Each reading is a state: 1 improving, 0 steady, −0.5 beginning to turn down, −1 down.
const yearAgo = (p, back = 0) => { const d = p[p.length - 1 - back]?.[0]; return d ? p.find(x => x[0] === `${Number(d.slice(0, 4)) - 1}${d.slice(4)}`) : null; };
// Three months against the same three a year earlier: one month of these series is mostly noise.
function yearOn(s) {
  const p = s?.points || [], now = p.slice(-3), then = [2, 1, 0].map(k => yearAgo(p, k));
  if (now.length < 3 || then.some(x => !x)) return null;
  const sum = a => a.reduce((t, x) => t + x[1], 0);
  return (sum(now) / sum(then) - 1) * 100;
}
const monthOn = s => { const p = s?.points || []; return p.length > 1 ? (p[p.length - 1][1] / p[p.length - 2][1] - 1) * 100 : null; };
const yy = v => `${signed(v)}% y/y`;

const FACTS = {
  housing(S) {
    const s = S.newHomes, y = yearOn(s), m = S.mortgage, was = m?.points?.length ? m.points[Math.max(0, indexAt(m.points, addDays(m.lastDate, -365)))] : null;
    if (y === null) return null;
    const rate = has(m?.last) && was ? m.last - was[1] : null;
    return { s: y <= -5 ? -1 : y <= -1 ? -0.5 : y < 3 ? 0 : 1, why: `New-home sales ${yy(y)}`, rate,
      lines: [["Facts", `New-home sales ${Math.round(s.last)},000 a year in ${monthOf(s.lastDate)}; three months ${signed(y)}% on the year`],
        rate !== null && ["Cause", `30-year mortgage ${m.last.toFixed(2)}%, ${was[1].toFixed(2)}% a year ago`]] };
  },
  banks(S) {
    const back = (s, n) => (s?.points?.length > n ? s.points[s.points.length - 1 - n][1] : null);
    const L = back(S.lateSmall, 4), X = back(S.lossSmall, 4);
    if (L === null || X === null) return null;
    const l = S.lateSmall.last - L, x = S.lossSmall.last - X, up = v => v >= 0.05, down = v => v <= -0.05;
    return { s: up(l) && up(x) ? -1 : up(l) || up(x) ? -0.5 : down(l) && !up(x) ? 1 : 0,
      why: up(l) && up(x) ? "Late payments and losses rising" : up(l) ? "Late payments rising" : up(x) ? "Loan losses rising" : down(l) ? "Late payments falling" : "Late payments flat",
      lines: [["Facts", `Smaller US banks, ${quarterOf(S.lateSmall.lastDate)}: ${S.lateSmall.last.toFixed(2)}% of loans late, ${L.toFixed(2)}% a year ago. Written off ${S.lossSmall.last.toFixed(2)}%, ${X.toFixed(2)}% a year ago`]] };
  },
  shoppers(S) {
    const s = S.realSpend, y = yearOn(s), p = s?.points || [], q = p.length > 3 ? ((p.at(-1)[1] / p.at(-4)[1]) ** 4 - 1) * 100 : null;
    if (y === null) return null;
    const stall = q !== null && q <= 0.5;
    return { s: y <= 0 ? -1 : y < 1 || stall ? -0.5 : y < 2 ? 0 : 1, why: stall && y > 0 ? "Real spending flat for three months" : `Real spending ${signed(y, 1)}% y/y`,
      lines: [["Facts", `Real consumer spending ${signed(monthOn(s), 1)}% in ${monthOf(s.lastDate)}, ${signed(y, 1)}% on the year`]] };
  },
  chips(S) {
    const p = S.aiInvest?.points || [], a = yearAgo(p), b = yearAgo(p, 1);
    if (!a || !b) return null;
    const y = (p.at(-1)[1] / a[1] - 1) * 100, y0 = (p.at(-2)[1] / b[1] - 1) * 100;
    return { s: y <= 10 ? -1 : y0 - y >= 10 ? -0.5 : 1, why: `Computer investment ${yy(y)}`,
      lines: [["Facts", `US investment in computers ${signed(y)}% on the year in ${quarterOf(p.at(-1)[0])}, ${signed(y0)}% in ${quarterOf(p.at(-2)[0])} (BEA)`]] };
  },
  factories(S) {
    const s = S.capOrders, y = yearOn(s);
    if (y === null) return null;
    return { s: y <= -1 ? -1 : y < 1 ? -0.5 : y < 3 ? 0 : 1, why: `Equipment orders ${yy(y)}`,
      lines: [["Facts", `Core equipment orders ${signed(monthOn(s), 1)}% in ${monthOf(s.lastDate)}; three months ${signed(y, 1)}% on the year`]] };
  },
};

// ─── What that prices in ─────────────────────────────────────────────────────
// By the way its shares went: worse, the same, better.
const PRICED = {
  housing:   ["Fewer homes sold", "Steady home sales", "More homes sold"],
  banks:     ["Thinner bank profits", "Losses near today's", "Fewer loan losses"],
  shoppers:  ["Weaker spending", "Steady spending", "Stronger spending"],
  chips:     ["Slower AI spending", "AI spending as planned", "Faster AI spending"],
  factories: ["Growth slows", "Steady growth", "Growth holds up"],
};
const GROUPS = ["housing", "banks", "shoppers", "chips", "factories"];
const ROW_LABEL = { housing: "Housing", banks: "Banks", shoppers: "Shoppers", chips: "AI chips", factories: "Factories", economy: "Economy" };
const FEARED = { housing: "housing", banks: "banks", shoppers: "shops", chips: "AI spending", factories: "factories" };
function agree(dir, s) {
  if (dir < 0) return s === -1 ? "yes" : s === -0.5 ? "early" : "notyet";
  if (dir > 0) return s === 1 ? "yes" : s === 0 ? "notyet" : "no";
  return s === -1 ? "no" : s === -0.5 ? "mixed" : "yes";
}

// A fall in bank shares said as yearly loan losses: with the multiple unchanged, profit falls as
// far as the shares did, and all of it through loans going bad.
export function lossesPriced(S, days) {
  const fall = moveOver(S.kre?.points, days), now = S.lossSmall?.last;
  if (!has(fall) || !has(now) || now <= 0 || fall > -3) return null;
  const to = now - fall / 100 * BANK_PROFIT_ON_LOANS, more = to / now;
  return { fall, now, to, say: more < 1.95 ? `Loan losses up ${Math.round((more - 1) * 20) * 5}%, for good` : `Loan losses ${more.toFixed(1)} times today's, for good` };
}

function shareRow(S, moves, id) {
  const at = h => moves[h].find(r => r.id === id), a = at("m1"), b = at("m3");
  if (!has(a.z) && !has(b.z)) return null;
  // The bigger of the past one and three months, for its size: a new move and one still standing both count.
  const lead = !has(b.z) || Math.abs(a.z ?? 0) >= Math.abs(b.z) ? { h: "m1", ...a } : { h: "m3", ...b }, other = lead.h === "m1" ? { h: "m3", ...b } : { h: "m1", ...a };
  const dir = lead.z <= -1 ? -1 : lead.z >= 1 ? 1 : 0, fact = FACTS[id](S), f = fact ? agree(dir, fact.s) : null;
  const L = id === "banks" && dir < 0 ? lossesPriced(S, PERIOD[lead.h].days) : null;
  const over = x => (has(x.v) ? `${signed(x.v, 1)}% in ${PERIOD[x.h].words}` : null);
  const lines = [
    ["Price", `${SHARES[id].label} against the average stock: ${[over(lead), over(other)].filter(Boolean).join(", ")}`],
    L && ["Implies", `Losses of ${L.to.toFixed(2)}% of loans a year, from ${L.now.toFixed(2)}%. Peaks: ${listOf(BANK_LOSS_PEAKS.map(p => `${p.pct.toFixed(1)}% in ${p.year}`))}`],
    L && ["Assumes", `The ${Math.abs(L.fall).toFixed(0)}% fall is all lost profit: ${BANK_PROFIT_ON_LOANS}% of loans before tax, same multiple`],
    ...(fact?.lines || []),
  ];
  if (id === "factories") {
    const t = moves.m6.find(r => r.id === "truckers"), i = moves.m6.find(r => r.id === "factories");
    if (t?.z <= -1 && !(i?.z <= -1.5)) lines.push(["Disagrees", `Truckers, ${Math.abs(t.v).toFixed(0)}% behind the average stock in six months`]);
  }
  return { id, label: ROW_LABEL[id], dir, f, priced: L?.say || PRICED[id][dir + 1], why: fact?.why || "Data not loaded", lines, rate: fact?.rate ?? null,
    month: a.z ?? 0, size: f && f !== "yes" ? Math.abs(a.z ?? 0) : 0 };
}

// Rate-sensitive shares against safe havens over 126 sessions, and how long the warning has been on.
export function sectorGap(S) {
  const B = bench(S), n = SECTOR_WARNING.sessions, weak = ["kre", "itb", "xrt"], safe = SHARES.havens.of;
  const ratio = (ids, i) => { const v = ids.map(k => { const p = S[k]?.points || [], a = indexAt(p, B[i - n][0]), b = indexAt(p, B[i][0]); return a >= 0 && b > a ? p[b][1] / p[a][1] : null; }); return v.some(x => x === null) ? null : v.reduce((s, x) => s + x, 0) / v.length; };
  const gap = i => { const a = ratio(weak, i), b = ratio(safe, i); return a && b ? (a / b - 1) * 100 : null; };
  if (B.length <= n) return null;
  const v = gap(B.length - 1);
  if (v === null) return null;
  let i = B.length - 1;
  while (i > n && gap(i - 1) !== null && gap(i - 1) <= SECTOR_WARNING.gap) i--;
  return { v, on: v <= SECTOR_WARNING.gap, since: v <= SECTOR_WARNING.gap && i > n ? B[i][0] : null };
}

function economyRow(S, paths, today) {
  const F = bankPriced("fed", S, paths, today), G = sectorGap(S), u = S.unrate?.points || [], hy = S.hyOas?.last;
  if (!F && !has(hy)) return null;                                         // no price to read it from
  const rise = u.length ? u.at(-1)[1] - Math.min(...u.slice(-12).map(p => p[1])) : null;
  const c = S.claims4w?.points || [], c0 = c.length ? c[Math.max(0, indexAt(c, addDays(c.at(-1)[0], -350)))] : null, claims = c0 ? (c.at(-1)[1] / c0[1] - 1) * 100 : null;
  const jobs = rise !== null || claims !== null, hold = !(rise >= 0.3) && !(claims >= 15);
  const recession = hy >= 700 || F?.steps <= -4;
  const fed = !F ? "" : F.steps >= 0.4 ? `${F.more ? "more " : ""}Fed hikes` : F.steps <= -0.4 ? `${F.more ? "more " : ""}Fed cuts` : "the Fed on hold";
  const bad = [!hold, !!G?.on].filter(Boolean).length;
  const f = !jobs ? null : recession ? ["no", "mixed", "yes"][bad] : ["yes", "mixed", "no"][bad];
  const pay = S.payrolls?.chg1m, week = S.claims?.last;
  return { id: "economy", label: ROW_LABEL.economy, dir: recession ? -1 : 0, f, size: 0, recession,
    priced: [recession ? "A recession" : "No recession", fed].filter(Boolean).join(", "),
    why: `${!jobs ? "Jobs data not loaded" : hold ? "Jobs hold" : "Jobs are weakening"}${G ? `, sector warning ${G.on ? "on" : "off"}` : ""}`,
    lines: [
      F && ["Price", `Fed at ${F.end.level.toFixed(2)}% by ${monYear(F.end.date)}, from ${F.now.toFixed(2)}%`],
      G && ["Warning", `Banks, builders and shops ${Math.abs(G.v).toFixed(0)}% ${G.v < 0 ? "behind" : "ahead of"} safe havens in six months${G.on ? (G.since ? `, past 10% since ${dayMonth(G.since)}` : "") : ". The warning starts at 10% behind"}`],
      G?.on && ["Record", `Since ${SECTOR_WARNING.since} a recession began within a year ${SECTOR_WARNING.hit}, normally ${SECTOR_WARNING.usual}. Most warnings were false`],
      ["Facts", [has(week) && `Jobless claims ${Math.round(week).toLocaleString("en-US")} in the latest week`, has(S.unrate?.last) && `unemployment ${S.unrate.last.toFixed(1)}%`,
        has(pay) && `payrolls ${signed(pay * 1000).replace(/\B(?=(\d{3})+$)/, ",")} in ${monthOf(S.payrolls.lastDate)}`].filter(Boolean).join(", ")],
    ].filter(l => l && l[1]) };
}

// ─── The sentence ────────────────────────────────────────────────────────────
// Hit: the price fell and the data agree. Feared: the price fell and the data don't show it yet,
// this month's falls first and only failing those the ones still standing from three months.
// A fall whose data have not loaded is still a fall, and a group whose prices have not is not fine.
function headlineOf(rows, econ) {
  if (!rows.length) return null;
  const big = r => r.size || (r.f ? 0 : Math.abs(r.month)), whole = rows.length === GROUPS.length;
  const down = rows.filter(r => r.dir < 0).sort((a, b) => big(b) - big(a)), hit = down.filter(r => r.f === "yes"), open = down.filter(r => r.f !== "yes");
  const now = open.filter(r => r.month <= -1), feared = now.length ? now : open;
  const say = r => FEARED[r.id], have = rs => `${cap(listOf(rs.map(say)))} ${rs.length > 1 || /s$/.test(say(rs[0])) ? "have" : "has"}`;
  const first = !hit.length ? ""
    : hit.length === 1 && hit[0].id === "housing" ? (hit[0].rate >= 0.25 ? "Rates have hit housing." : "Housing has turned down.")
      : `${have(hit)} turned down, in the data too.`;
  const end = econ?.recession ? ", and a recession" : ", not a recession";
  const second = feared.length ? `Markets expect ${hit.length ? `${listOf(feared.map(say))} next` : `trouble for ${listOf(feared.map(say))}`}${econ ? end : ""}.` : econ ? (econ.recession ? "Markets price a recession." : whole ? "Markets don't expect it to spread." : "") : "";
  const unread = feared.filter(r => !r.f), note = !unread.length ? "" : `The data ${unread.length === feared.length && !hit.length ? "to check that" : `on ${listOf(unread.map(say))}`} have not loaded.`;
  if (!hit.length && !feared.length) {
    const blind = rows.filter(r => r.f === "no");
    return [blind.length ? `${have(blind)} weakened in the data, and shares don't show it.` : whole ? "No part of the economy looks weak to the market." : `No weak spot in the ${count(rows.length)} share ${plural(rows.length, "group")} that ${rows.length > 1 ? "have" : "has"} loaded.`, econ?.recession ? "Yet credit and rates price a recession." : ""].filter(Boolean).join(" ");
  }
  return [first, second, note].filter(Boolean).join(" ");
}

// ─── What settles it ─────────────────────────────────────────────────────────
const SEASON = { chips: "chip results", banks: "bank results", housing: "builder results", shoppers: "retail results", factories: "industrial results" };
const span = (a, b) => (a === b ? dayMon(a) : a.slice(0, 7) === b.slice(0, 7) ? `${Number(a.slice(8))}–${dayMon(b)}` : `${dayMon(a)}–${dayMon(b)}`);
function settleOf(rows, fulcrum, dates, today) {
  const s = fulcrum ? seasonOf(fulcrum, dates, today) : [];
  const season = s.length ? [{ date: s[0].date, on: s[0].date === today && s.length === 1 ? "today" : span(s[0].date, s.at(-1).date), label: s.length === 1 ? `${s[0].name} results` : SEASON[fulcrum], main: true }] : [];
  const macro = keyDates(today, 40).filter(e => ["jobs", "cpi", "fed"].includes(e.tag)).slice(0, 4 - season.length).map(e => ({ date: e.date, on: e.date === today ? "today" : dayMon(e.date), label: e.label, main: false }));
  const lead = rows.find(r => r.id === fulcrum), who = lead ? SHARES[lead.id].say : "shares";
  const ifs = !lead || lead.dir === 0 ? [["Good results, shares rise", "Expectations were low"], ["Good results, shares don't", "Good news is already in the price"]]
    : lead.dir < 0 ? [[`Good results, ${who} rise`, "Fear was overdone"], [`Good results, ${who} don't`, "Believe the market"]]
      : [[`Poor results, ${who} fall`, "Hope was overdone"], [`Poor results, ${who} don't`, "Believe the market"]];
  return { events: [...season, ...macro].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)), ifs };
}

// ─── The card ────────────────────────────────────────────────────────────────
export function economyView({ S, paths = {}, dates = null, today }) {
  const moves = Object.fromEntries(PERIODS.map(p => [p.id, shareMoves(S, p.id)]));
  const captions = Object.fromEntries(PERIODS.map(p => [p.id, shareCaption(S, moves, p.id)]));
  const shares = GROUPS.map(id => shareRow(S, moves, id)).filter(Boolean).map(r => ({ ...r, lines: r.lines.filter(Boolean) }));
  const econ = economyRow(S, paths, today);
  const order = [...shares].sort((a, b) => b.size - a.size), lead = order[0]?.size >= 0.5 ? order[0] : null;
  if (lead) {
    const rest = order.slice(1).filter(r => r.size >= 0.1).map(r => `${ROW_LABEL[r.id]} ${r.size.toFixed(1)}`);
    lead.lines.push(["Fulcrum", `Moved ${lead.size.toFixed(1)} times its usual month, the most of any group the data don't confirm yet${rest.length ? `. ${rest.join(", ")}` : ""}`]);
  }
  return {
    asOf: S.rsp?.lastDate || null, headline: headlineOf(shares, econ), moves, captions,
    rows: [...shares, ...(econ ? [econ] : [])], fulcrum: lead?.id || null, settle: settleOf(shares, lead?.id || null, dates, today),
  };
}
