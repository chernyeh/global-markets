// ═══════════════════════════════════════════════════════════════════════════════
// WATCHLIST BOTTOM LINE — what your list rides on, and what its links don't explain (pure)
// ═══════════════════════════════════════════════════════════════════════════════
// The links come from the server once a week (src/watchLinks.js); this sets the latest moves
// against them. `groups` is what the names board and the other two pages build on. A name's move is against its home index, as the links were measured; "implied"
// is the group's own move times the name's gearing; a gap is unusual at twice its usual size.
// Macro and Today take their "Yours" lines from here too, so the three pages agree.

import { coreName } from "./data/watchMarkets.js";
import { BELLWETHERS } from "./data/bellwethers.js";
import { PERIODS, addDays } from "./moves.js";
import { cap, count, dayMon, has, listOf, plural, signed } from "./words.js";
import { GROUPS, homeOf, lineOf } from "./watchLinks.js";

const FIELD = { m1: "chg1m", m3: "chg3m", m6: "chg6m" };
const ODD = 2;                     // twice the usual gap
const NAME_MAX = 20, TITLE_MAX = 62;

// label: the row · of: in the headline · follows: what the link is to · than: the same, short ·
// yours: the names as the subject of a sentence · to: the rows it leads to on the other pages
export const GROUP_WORDS = {
  chips:     { label: "AI chips", of: "AI chips", follows: "US chip shares", than: "chip shares", yours: "Your AI names", to: [["AI chips", "today", "chips"], ["Credit", "macro", "credit"]] },
  shoppers:  { label: "Shoppers", of: "shoppers", follows: "US retailers", than: "US retailers", yours: "Your consumer names", to: [["Shoppers", "today", "shoppers"]] },
  housing:   { label: "Housing", of: "housing", follows: "US homebuilders", than: "homebuilders", yours: "Your housing names", to: [["Housing", "today", "housing"], ["10-year", "macro", "ten"]] },
  banks:     { label: "Banks", of: "US banks", follows: "US regional banks", than: "US regional banks", yours: "Your US bank names", to: [["Banks", "today", "banks"], ["Credit", "macro", "credit"]] },
  factories: { label: "Factories", of: "factories", follows: "US industrial shares", than: "US industrials", yours: "Your industrial names", to: [["Factories", "today", "factories"]] },
  jpbanks:   { label: "Japan banks", of: "Japanese banks", follows: "Japanese bank shares", than: "Japanese banks", yours: "Your Japanese banks", to: [["10-year", "macro", "ten"]] },
  oil:       { label: "Oil", of: "oil", follows: "Brent crude", than: "oil", yours: "Your oil names", to: [["Commodities", "macro", "commodities"]] },
  miners:    { label: "Gold", of: "gold", follows: "gold miners", than: "gold miners", yours: "Your gold names", to: [["Commodities", "macro", "commodities"]] },
};
const MACRO = new Set(["jpbanks", "oil", "miners"]);

// A name short enough for a narrow column: its legal form dropped, then a name headlines use, then fewer words.
export function nameOf(r) {
  const core = coreName(String(r.name || r.ticker).replace(/\s*[（(].*$/, ""));
  if (core.length <= NAME_MAX) return core;
  const alias = (r.meta?.aliases || []).filter(a => a.length >= 3 && a.length < core.length).sort((a, b) => a.length - b.length)[0];
  if (alias) return alias;
  const words = core.split(" ");
  let s = words[0];
  for (const w of words.slice(1)) { if (`${s} ${w}`.length > NAME_MAX) break; s += ` ${w}`; }
  return s;
}

const chg = (quotes, t, h) => (has(quotes?.[t]?.[FIELD[h]]) ? quotes[t][FIELD[h]] : null);
const against = (a, b) => (a === null || b === null ? null : ((1 + a / 100) / (1 + b / 100) - 1) * 100);
const mean = a => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null);
const each = f => Object.fromEntries(PERIODS.map(p => [p.id, f(p.id)]));
const driverMove = (quotes, k, h) => { const g = GROUPS[k], a = chg(quotes, g.a, h); return g.b ? against(a, chg(quotes, g.b, h)) : a; };
const sizes = (act, b, drv, gap) => { const imp = drv === null || !has(b) ? null : b * drv; return { act, imp, z: act !== null && imp !== null && gap ? (act - imp) / gap : null }; };

// Every linked name with its moves, and the groups they form (most names first).
export function linkedGroups({ rows, quotes, links }) {
  const drv = Object.fromEntries(Object.keys(GROUPS).map(k => [k, each(h => driverMove(quotes, k, h))]));
  const names = (rows || []).filter(r => links?.links?.[r.ticker]).map(r => {
    const L = links.links[r.ticker];
    return { t: r.ticker, name: nameOf(r), row: r, k: L.k, b: L.b, basket: !!L.basket,
      moves: each(h => sizes(against(chg(quotes, lineOf(r.ticker), h), chg(quotes, homeOf(r.ticker), h)), L.b, drv[L.k][h], L.gap?.[h])) };
  });
  return Object.keys(GROUPS).map(k => {
    const own = names.filter(n => n.k === k).sort((a, b) => Math.abs(b.b) - Math.abs(a.b)), g = links?.groups?.[k];
    const luxury = own.length > 1 && own.every(n => n.basket), W = GROUP_WORDS[k];
    return { id: k, ...W, ...(luxury ? { of: "luxury", yours: "Your luxury names" } : {}), luxury, macro: MACRO.has(k), names: own, drv: drv[k],
      moves: each(h => sizes(mean(own.map(n => n.moves[h].act).filter(v => v !== null)), g?.b, drv[k][h], g?.gap?.[h])) };
  }).filter(g => g.names.length).sort((a, b) => b.names.length - a.names.length);
}
const isOdd = m => m.z !== null && Math.abs(m.z) >= ODD;
const who = g => (g.names.length === 1 ? g.names[0].name : g.yours);

function headlineOf(groups, fulcrum) {
  if (!groups.length) return "No name on your list shows a steady link to one group.";
  const top = groups.filter(g => g.names.length >= 3).slice(0, 3), lead = top.length ? top : groups.slice(0, 1);
  const first = `Your list rides on ${listOf(lead.map(g => g.of))}.`;
  const F = GROUP_WORDS[fulcrum];
  if (!F) return first;
  if (lead.some(g => g.id === fulcrum)) return `${first} ${cap(F.of)} ${/s$/.test(F.of) ? "are" : "is"} where prices and facts disagree most.`;
  const n = groups.find(g => g.id === fulcrum)?.names.length || 0;
  return `${first} ${cap(count(n))} ${n > 1 ? "names follow" : "name follows"} ${F.of}.`;
}

// Which groups moved by more or less than their link implies.
function captionOf(groups, h) {
  const read = groups.filter(g => g.moves[h].z !== null), odd = read.filter(g => isOdd(g.moves[h])).sort((a, b) => Math.abs(b.moves[h].z) - Math.abs(a.moves[h].z));
  if (!read.length) return "";
  if (!odd.length) return read.length === 1 ? `${who(read[0])} moved about as the link implies.` : "Every group moved about as its link implies.";
  const say = odd.slice(0, 2).map(g => `${who(g)} did ${g.moves[h].z > 0 ? "better" : "worse"} than ${g.than} ${/s$/.test(g.than) ? "imply" : "implies"}.`);
  const rest = odd.length - say.length;
  return [...say, rest > 0 ? `${cap(count(rest))} more ${plural(rest, "group")} strayed too.` : read.length > odd.length ? "No other gap is unusual." : ""].filter(Boolean).join(" ");
}

// Why a name strayed: its results if they fell in the window, else the newest headline naming it.
function reasonOf(n, results, today) {
  const res = results?.[n.t], from = addDays(today, -32);
  if (res?.d && res.d >= from) return { text: `Results ${dayMon(res.d)}${res.basis ? `: ${res.basis.split(", ")[0]}` : ""}`, link: res.head?.link || null };
  const items = n.row.newsItems || [], it = items.find(x => x.lang === "en") || items[0];
  if (it) return { text: it.title.length > TITLE_MAX ? `${it.title.slice(0, TITLE_MAX - 2).replace(/\s+\S*$/, "")}…` : it.title, link: it.link, src: it.outlet || null };
  return n.row.newsState || n.row.skipNews ? { text: "No headline names it this week", link: null } : { text: "", link: null };
}

// The first results date in each group still to come: whoever reports first tests the rest, a
// bellwether before a name of yours on the same day.
function testsOf(groups, dates, today) {
  const end = addDays(today, 60);
  return groups.map(g => {
    const own = g.names.map(n => ({ name: n.name, date: n.row.nextResults?.date, est: !!n.row.nextResults?.est }));
    const bell = g.luxury ? [] : Object.entries(BELLWETHERS[g.id] || {}).map(([t, name]) => ({ name, date: dates?.[t]?.earn, est: !!dates?.[t]?.earnEst }));
    const first = [...(g.names.length > 1 ? bell : []), ...own].filter(x => x.date && x.date >= today && x.date <= end).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))[0];
    return first ? { ...first, g } : null;
  }).filter(Boolean);
}
function settleOf(groups, dates, today) {
  const tests = testsOf(groups, dates, today).slice(0, 5), by = {};
  for (const x of tests) (by[x.date] ||= []).push(x);
  const n = xs => xs.reduce((s, x) => s + x.g.names.length, 0);
  const days = Object.entries(by).sort((a, b) => n(b[1]) - n(a[1])).slice(0, 4).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const most = Math.max(0, ...days.map(([, xs]) => n(xs)));
  const main = days.find(([, xs]) => n(xs) === most)?.[0];
  // "Alpha tests 9 AI names, Beta 4 housing names. Yahoo's dates, not yet confirmed."
  const key = tests.filter(x => x.g.names.length > 1 && days.some(([d]) => d === x.date)).slice(0, 2);
  const kind = g => (g.luxury ? "luxury" : g.id === "chips" ? "AI" : g.of);
  const say = key.map((x, i) => `${x.name}${i ? "" : " tests"} ${x.g.names.length} ${kind(x.g)} names`).join(", ");
  const unsure = key.filter(x => x.est).length;
  return { events: days.map(([date, xs]) => ({ date, on: dayMon(date), label: listOf(xs.map(x => x.name)), main: date === main })),
    say: say ? `${say}.${unsure ? ` ${unsure === key.length && unsure > 1 ? "Both dates are Yahoo’s estimates" : `${key.find(x => x.est).name}’s date is Yahoo’s estimate`}.` : ""}` : "" };
}

// What the tap opens under a group: what it follows, and each name with its move and gearing.
function noteOf(g, rates) {
  const tied = g.names.map(n => rates?.[n.t]?.ust10y).filter(Boolean), half = g.names.length / 2;
  const down = tied.filter(r => r < 0).length >= half, up = tied.filter(r => r > 0).length >= half;
  const loose = g.luxury ? `, loosely: the link holds only for the ${count(g.names.length)} together` : "";
  return `Follows ${g.follows}${loose}${down ? ". Also falls when the 10-year rises" : up ? ". Also rises with the 10-year" : ""}`;
}

// What stands in for the conclusion until the links are in.
export function linksStatus({ rows, err = null }) {
  return !rows?.length ? "No names on the list yet." : err ? "What your names follow did not load. It is tried again every hour." : "Working out what your names follow. This takes a few seconds.";
}

export function linksView({ rows, quotes, links, results = null, dates = null, fulcrum = null, today }) {
  const total = (rows || []).length, asOf = (rows || []).map(r => r.q?.lastDate).filter(Boolean).sort().pop() || null;
  if (!links?.links) return { ready: false, total, asOf, groups: [] };
  const groups = linkedGroups({ rows, quotes, links });
  const linked = groups.reduce((s, g) => s + g.names.length, 0);
  const thin = (links.thin || []).filter(t => rows.some(r => r.ticker === t)).length, rest = total - linked;
  const bars = groups.map(g => ({ id: g.id, label: g.label, sub: g.names.length === 1 ? g.names[0].name : `${g.names.length} ${g.luxury ? "luxury " : ""}names`, macro: g.macro,
    note: noteOf(g, links.rates), to: g.to.map(([text, view, row]) => ({ text, view, row })), moves: each(h => ({ ...g.moves[h], odd: isOdd(g.moves[h]) })),
    names: g.names.map((n, i) => ({ t: n.t, name: n.name, b: n.b, lead: i === 0 && g.names.length > 2 && n.b > 1.1, moves: n.moves })) }));
  const stray = groups.flatMap(g => g.names).filter(n => isOdd(n.moves.m1)).sort((a, b) => Math.abs(b.moves.m1.z) - Math.abs(a.moves.m1.z)).slice(0, 4)
    .map(n => ({ t: n.t, name: n.name, act: n.moves.m1.act, imp: n.moves.m1.imp, why: reasonOf(n, results, today) }));
  return {
    ready: true, total, linked, asOf, groups, headline: headlineOf(groups, fulcrum),
    economy: bars.filter(b => !b.macro), macro: bars.filter(b => b.macro), captions: each(h => captionOf(groups, h)),
    stray, settle: settleOf(groups, dates, today),
    closing: `${linked} of ${total} ${plural(total, "name")} ${linked === 1 ? "follows" : "follow"} something here.${rest ? ` The other ${rest} ${rest === 1 ? "shows" : "show"} no steady link${thin ? `; ${count(thin)} ${thin === 1 ? "is" : "are"} too new to measure` : ""}.` : ""}`,
  };
}

// ── "Yours" lines for the other two pages ────────────────────────────────────
// Today: what the names in a group did over a month, against the link.
export function groupLine(groups, id) {
  const g = groups.find(x => x.id === id);
  if (!g) return null;
  const n = g.names.length, m = g.moves.m1, link = m.imp === null ? "" : ` The link implies ${signed(m.imp)}.`;
  const moves = g.names.filter(x => x.moves.m1.act !== null).map(x => `${x.name} ${signed(x.moves.m1.act)}`);
  if (!moves.length) return { n, text: `${n} ${plural(n, "name")}` };
  return { n, text: n > 6 ? `Against index: ${signed(m.act)}% on average.${link}` : `Against index: ${moves.join(", ")}.${n === 1 ? link : ""}` };
}
// Macro: which names usually fall, and which gain, when a yield or a spread rises.
const RISES = { ust2y: ["Fall when the 2-year rises", "Gain"], bei10y: ["Fall when it rises", "Gain"], hyOas: ["Fall when spreads widen", "Hold up"], ust10y: ["Fall when it rises", "Gain"] };
export function rateLine({ rows, links }, id) {
  const all = (rows || []).map(r => ({ name: nameOf(r), r: links?.rates?.[r.ticker]?.[id] })).filter(x => has(x.r)).sort((a, b) => Math.abs(b.r) - Math.abs(a.r));
  if (!all.length || !RISES[id]) return null;
  const list = xs => listOf([...xs.slice(0, 4).map(x => x.name), ...(xs.length > 4 ? [`${count(xs.length - 4)} more`] : [])]);
  const down = all.filter(x => x.r < 0), up = all.filter(x => x.r > 0), [fall, gain] = RISES[id];
  return { n: all.length, text: [down.length ? `${fall}: ${list(down)}.` : "", up.length ? `${down.length ? gain : fall.replace(/^Fall/, gain)}: ${list(up)}.` : ""].filter(Boolean).join(" ") };
}
