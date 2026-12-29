// Today's Economy card (what US shares say about the economy) and the links between the three pages.
import test from "node:test";
import assert from "node:assert/strict";
import { economyView, lossesPriced, sectorGap, ECON_BLOCKS } from "../src/economyView.js";
import { joinPages } from "../src/pageLinks.js";
import { addDays } from "../src/moves.js";

const TODAY = "2026-12-28", FROM = addDays(TODAY, -400);
// A daily series through dated values, drawn as straight lines; flat before the first and after the last.
function line(...pts) {
  const all = [[FROM, pts[0][1]], ...pts, [TODAY, pts.at(-1)[1]]].filter((p, i, a) => !i || p[0] > a[i - 1][0]), out = [[...all[0]]];
  for (let i = 1; i < all.length; i++) {
    const [d0, v0] = all[i - 1], [d1, v1] = all[i], n = (Date.parse(d1) - Date.parse(d0)) / 86400000;
    for (let k = 1; k <= n; k++) out.push([addDays(d0, k), v0 + (v1 - v0) * k / n]);
  }
  return out;
}
const S1 = (points, x = {}) => ({ points, last: points.at(-1)[1], lastDate: points.at(-1)[0], ...x });
const ago = n => addDays(TODAY, -n);
// A share price at 100 until a date, then down (or up) to `to` by today.
const slide = (to, since) => S1(line([ago(since), 100], [TODAY, to]));
const still = () => S1(line([TODAY, 100]));
// A monthly series rising at `yoy` percent a year, with the last three months at another pace.
function monthly(level, yoy, last3 = yoy) {
  const pts = [];
  for (let k = 0; k < 20; k++) { const d = new Date(Date.UTC(2026, 10 - k, 1)).toISOString().slice(0, 10); pts.unshift([d, level / ((1 + (k < 3 ? last3 : yoy) / 100) ** (k / 12))]); }
  return S1(pts);
}
const quarterly = (...v) => S1(v.map((x, i) => [new Date(Date.UTC(2026, 6 - 3 * (v.length - 1 - i), 1)).toISOString().slice(0, 10), x]));
const quiet = {
  rsp: still(), kre: still(), itb: still(), xrt: still(), xli: still(), smh: still(), xlp: still(), xlu: still(), xlv: still(), odfl: still(), jbht: still(), lstr: still(), wern: still(),
  newHomes: monthly(700, 4), mortgage: S1(line([TODAY, 6.2])), lateSmall: quarterly(1.4, 1.4, 1.4, 1.4, 1.4), lossSmall: quarterly(0.34, 0.34, 0.34, 0.34, 0.34),
  realSpend: monthly(17000, 3), aiInvest: quarterly(200, 220, 240, 260, 280, 300), capOrders: monthly(80000, 5),
  claims: S1(line([TODAY, 200000])), claims4w: S1(line([TODAY, 200000])), payrolls: monthly(159000, 1), unrate: monthly(4, 0), hyOas: S1(line([TODAY, 300])),
  ffLo: S1([[FROM, 3.75]]), ffHi: S1([[FROM, 4]]),
};
// Banks and builders fall in the past month, shops a little; chips fell earlier and have held since.
const december = { ...quiet, kre: slide(87, 28), itb: slide(86, 28), xrt: slide(94, 28), smh: S1(line([ago(88), 100], [ago(40), 72])),
  newHomes: monthly(560, -15), mortgage: S1(line([ago(300), 6.1], [TODAY, 7.2])), lateSmall: quarterly(1.37, 1.41, 1.46, 1.47, 1.5) };
const PATHS = { fed: { distLevel: 3.88, meetings: [{ date: "2027-01-27", stepBp: 20, level: 4.08, dist: { 3.88: 20, 4.13: 80 } }, { date: "2027-11-17", stepBp: 5, level: 4.45 }] } };
const DATES = { MTB: { earn: "2027-01-14" }, CFG: { earn: "2027-01-20" }, HBAN: { earn: "2027-01-22", earnEst: true }, TSM: { earn: "2027-01-14" } };
const view = (S, x = {}) => economyView({ S, paths: PATHS, dates: DATES, today: TODAY, ...x });
const row = (v, id) => v.rows.find(r => r.id === id), text = (r, k) => r.lines.find(l => l[0] === k)?.[1];

test("the economy: what fell and is in the data is hit, what fell and isn't yet is expected next", () => {
  const v = view(december);
  assert.equal(v.headline, "Rates have hit housing. Markets expect banks and shops next, not a recession.");
  assert.deepEqual(v.rows.map(r => [r.id, r.f]), [["housing", "yes"], ["banks", "early"], ["shoppers", "notyet"], ["chips", "notyet"], ["factories", "yes"], ["economy", "mixed"]]);
  assert.equal(row(v, "chips").priced, "Slower AI spending");             // the fall three months ago still stands
  assert.equal(v.asOf, TODAY);
  assert.equal(v.moves.m1.find(r => r.id === "banks").v.toFixed(1), "-13.0");
  assert.match(v.captions.m1, /^The weak spot has moved, from chips to (banks|builders), (builders|banks) and shops\.$/);
});

test("the fulcrum is this month's biggest move the data don't confirm, and its results settle it", () => {
  const v = view(december);
  assert.equal(v.fulcrum, "banks");                                         // builders fell as far, but the data already agree
  assert.match(text(row(v, "banks"), "Fulcrum"), /^Moved 2\.2 times its usual month/);
  assert.deepEqual(v.settle.events.find(e => e.main), { date: "2027-01-14", on: "14–22 Jan", label: "bank results", main: true });
  assert.equal(v.settle.events.length, 4);
  assert.ok(v.settle.events.every((e, i, a) => !i || e.date >= a[i - 1].date));
  assert.deepEqual(v.settle.ifs, [["Good results, banks rise", "Fear was overdone"], ["Good results, banks don't", "Believe the market"]]);
  // With no results date yet the card still has its macro dates.
  assert.ok(view(december, { dates: null }).settle.events.length >= 3);
});

test("a fall in bank shares is said as loan losses, with the assumption shown", () => {
  const L = lossesPriced(december, 30);
  assert.equal(L.to.toFixed(3), "0.626");                                  // 0.34% a year, plus a 13% fall in profit of 2.2% of loans
  assert.equal(L.say, "Loan losses up 85%, for good");
  assert.equal(lossesPriced({ ...december, kre: slide(70, 28) }, 30).say, "Loan losses 2.9 times today's, for good");
  assert.equal(lossesPriced({ ...december, kre: slide(98, 28) }, 30), null);
  assert.equal(lossesPriced({ ...december, lossSmall: undefined }, 30), null);
  assert.match(text(row(view(december), "banks"), "Assumes"), /2\.2% of loans before tax, same multiple/);
});

test("the sector warning: rate-sensitive shares 10% behind safe havens over six months, dated from its first day", () => {
  const S = { ...quiet, kre: slide(78, 100), itb: slide(78, 100), xrt: slide(78, 100) }, g = sectorGap(S);
  assert.ok(g.on && Math.abs(g.v + 22) < 0.01);
  assert.equal(g.since, ago(54));                                          // 0.22% a day: past 10% on the 46th day of the slide
  assert.match(text(row(view(S), "economy"), "Record"), /1 time in 3, normally 1 in 9/);
  assert.deepEqual([sectorGap(quiet).on, sectorGap(quiet).since], [false, null]);
  assert.equal(row(view(quiet), "economy").why, "Jobs hold, sector warning off");
  assert.equal(sectorGap({}), null);
});

test("a calm market says so, and weak data the market ignores is pointed out", () => {
  const v = view(quiet);
  assert.equal(v.headline, "No part of the economy looks weak to the market.");
  assert.equal(v.captions.m1, "No group moved far from the average stock this month.");
  assert.equal(v.captions.m6, "Nothing unusual in six months.");
  assert.equal(v.fulcrum, null);
  assert.deepEqual(v.settle.ifs[1], ["Good results, shares don't", "Good news is already in the price"]);
  const blind = view({ ...quiet, capOrders: monthly(80000, -4) });
  assert.equal(blind.headline, "Factories have weakened in the data, and shares don't show it.");
  assert.equal(row(blind, "factories").f, "no");
});

test("what has not loaded is never called healthy", () => {
  const without = (S, ...ids) => Object.fromEntries(Object.entries(S).filter(([k]) => !ids.includes(k))), FACTS = ["newHomes", "mortgage", "lateSmall", "lossSmall", "realSpend", "aiInvest", "capOrders"];
  const blank = view(without(december, ...FACTS));
  assert.equal(blank.headline, "Markets expect trouble for banks, housing and shops, not a recession. The data to check that have not loaded.");
  assert.equal(row(blank, "banks").why, "Data not loaded"); assert.equal(blank.fulcrum, null);
  assert.equal(view(without(december, "lateSmall")).headline, "Rates have hit housing. Markets expect banks and shops next, not a recession. The data on banks have not loaded.");
  const few = view(without(quiet, "xrt", "smh", "xli"));
  assert.equal(few.headline, "No weak spot in the two share groups that have loaded."); assert.deepEqual([few.captions.m1, few.captions.m6], Array(2).fill("Nothing unusual in the share groups that have loaded."));
  assert.equal(view(without({ ...quiet, itb: slide(86, 28), newHomes: monthly(560, -15) }, "smh")).headline, "Housing has turned down.");          // chips unseen: no word on whether it spreads
  const noJobs = row(view(without(quiet, "unrate", "claims", "claims4w", "payrolls")), "economy"); assert.deepEqual([noJobs.f, noJobs.why], [null, "Jobs data not loaded, sector warning off"]);
  assert.equal(row(view(without(quiet, "hyOas"), { paths: {} }), "economy"), undefined);          // neither rates nor credit: nothing says what is priced
});

test("a recession is only named when credit or rates price one, beside what the Fed path really says", () => {
  const crisis = { hyOas: S1(line([TODAY, 820])) };
  const cuts = { fed: { distLevel: 3.88, meetings: ["2027-01-27", "2027-03-17", "2027-04-28", "2027-06-09", "2027-11-17"].map((date, i) => ({ date, stepBp: -25, level: 3.88 - 0.25 * (i + 1) })) } };
  const v = view({ ...december, ...crisis });
  assert.equal(v.headline, "Rates have hit housing. Markets expect banks and shops next, and a recession.");
  assert.equal(row(v, "economy").priced, "A recession, Fed hikes");        // credit says recession while futures still price hikes
  assert.equal(row(v, "economy").f, "mixed");                              // the sector warning agrees, jobs don't yet
  assert.equal(row(view({ ...quiet, ...crisis }), "economy").f, "no");     // neither does
  assert.equal(row(view(quiet, { paths: cuts }), "economy").priced, "A recession, Fed cuts");
  assert.equal(row(view(quiet), "economy").priced, "No recession, Fed hikes");
});

test("a feed that is down leaves its row out, or says so, and never stops the card", () => {
  const v = view({ ...december, xrt: undefined, realSpend: undefined, smh: { points: [] }, capOrders: undefined });
  assert.deepEqual(v.rows.map(r => r.id), ["housing", "banks", "factories", "economy"]);
  assert.equal(row(v, "factories").why, "Data not loaded");
  assert.equal(v.moves.m1.find(r => r.id === "shoppers").v, null);
  for (const S of [{}, { rsp: december.rsp }, { newHomes: december.newHomes }]) {
    const e = view(S, { paths: {}, dates: null });
    assert.equal(e.headline, null);
    assert.equal(e.captions.m1, "Prices not loaded.");
    assert.equal(e.moves.m1.length, ECON_BLOCKS.flatMap(b => b.ids).length);
  }
});

test("any one feed missing, empty or a single reading long never stops the card", () => {
  for (const id of Object.keys(december)) for (const s of [undefined, { points: [] }, S1(december[id].points.slice(-1))]) {
    const v = view({ ...december, [id]: s }), said = JSON.stringify([v.headline, v.captions, v.rows.map(r => [r.priced, r.why, r.lines]), v.settle]);
    assert.ok(!/undefined|NaN|Infinity/.test(said), `${id}: ${said}`);
  }
});

// ── The three pages together ──
const NAMES = { groups: [
  { id: "banks", names: [{ name: "Mock Bank", moves: { m1: { act: -3.2 } } }], moves: { m1: { act: -3.2, imp: -7.1 } } },
  { id: "housing", names: ["Mock Homes", "Mock Paint"].map((name, i) => ({ name, moves: { m1: { act: -8 - i } } })), moves: { m1: { act: -8.5, imp: -9 } } },
] };
const macroStub = { headline: "x", rows: ["fed", "infl", "credit", "ten"].map((id, i) => ({ id, series: ["ust2y", "bei10y", "hyOas", "ust10y"][i], lines: [["Price", "p"], ["Fulcrum", "f"]] })) };
const joined = joinPages({ macro: macroStub, economy: view(december), names: NAMES, rows: [{ ticker: "AAA", name: "Mock Homes" }, { ticker: "BBB", name: "Mock Paint" }], links: { rates: { AAA: { ust10y: -0.4 }, BBB: { ust10y: -0.3 } } } });

test("each row counts your names, says what they did, and links only to groups on your list", () => {
  const banks = joined.economy.rows.find(r => r.id === "banks"), chips = joined.economy.rows.find(r => r.id === "chips");
  assert.equal(banks.names, 1);
  assert.deepEqual(banks.lines.slice(-2).map(l => l[0]), ["Yours", "Fulcrum"]);
  assert.equal(text(banks, "Yours"), "Against index: Mock Bank −3. The link implies −7.");
  assert.deepEqual(banks.links, [{ text: "Your name", view: "names", row: "banks" }, { text: "Credit", view: "macro", row: "credit" }]);
  assert.deepEqual([chips.names, chips.links, text(chips, "Yours")], [0, [], undefined]);
  const ten = joined.macro.rows.find(r => r.id === "ten"), credit = joined.macro.rows.find(r => r.id === "credit");
  assert.equal(ten.names, 2);
  assert.deepEqual(ten.links.map(l => l.text), ["Housing", "Housing names"]);
  assert.deepEqual(credit.links.map(l => l.text), ["Banks"]);             // no AI names on this list
  assert.equal(joined.economy.rows.find(r => r.id === "economy").links[0].row, "fed");
});

test("without a watchlist the two pages stand on their own", () => {
  const j = joinPages({ macro: macroStub, economy: view(december), names: { ready: false, groups: [] }, rows: [], links: null });
  assert.ok(j.economy.rows.every(r => r.names === 0 && !r.lines.some(l => l[0] === "Yours")));
  assert.ok(j.macro.rows.every(r => r.links.every(l => l.view !== "names")));
});
