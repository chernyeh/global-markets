// The Macro page's bottom line: moves, what they price in, and the words chosen for them.
import test from "node:test";
import assert from "node:assert/strict";
import { setupAnswer } from "../src/macroSync.js";
import { macroView, fedPath, moveCaption } from "../src/macroView.js";
import { moveOver, moveAgainst, sizeOf, indexAt, addDays, PERIODS } from "../src/moves.js";
import { rateMoves, points, signed, listOf } from "../src/words.js";
import { keyDates, buildCalendar } from "../src/data/macroCalendar.js";
import { USUAL } from "../src/data/usualMoves.js";

const TODAY = "2026-12-28";
// A daily series drawn as straight lines between dated values.
function line(...pts) {
  const out = [];
  for (let i = 1; i < pts.length; i++) {
    const [d0, v0] = pts[i - 1], [d1, v1] = pts[i], n = (Date.parse(d1) - Date.parse(d0)) / 86400000;
    for (let k = i === 1 ? 0 : 1; k <= n; k++) out.push([addDays(d0, k), v0 + (v1 - v0) * k / n]);
  }
  return out;
}
const S1 = (points, x = {}) => ({ points, last: points.at(-1)[1], lastDate: points.at(-1)[0], ...x });
const flat = (v, x) => S1(line(["2025-12-01", v], [TODAY, v]), x);
// A monthly index whose last months rise by the given percentages.
function monthly(last, moms) {
  const pts = [[last, 100]];
  for (const m of [...moms].reverse()) { const [d, v] = pts[0]; const p = new Date(`${d}T00:00:00Z`); p.setUTCMonth(p.getUTCMonth() - 1); pts.unshift([p.toISOString().slice(0, 10), v / (1 + m / 100)]); }
  return S1(pts);
}
const year = m => Array.from({ length: 13 }, () => m);

// The market as it stood in late December 2026, rounded.
function world(over = {}) {
  return {
    ffLo: S1([["2026-06-01", 3.75], ["2026-12-10", 4]]), ffHi: S1([["2026-06-01", 4], ["2026-12-10", 4.25]]),
    fedMed: S1([["2026-01-01", 4.1], ["2027-01-01", 4.6], ["2028-01-01", 4.1], ["2029-01-01", 3.6]]), fedMedLr: S1([["2026-12-09", 3.4]]),
    ust2y: S1(line(["2025-12-01", 3.6], ["2026-06-28", 4.1], ["2026-09-28", 4.9], ["2026-11-28", 4.69], [TODAY, 4.85])),
    ust10y: S1(line(["2025-12-01", 4.2], ["2026-06-28", 4.38], ["2026-10-05", 5.31], ["2026-11-28", 4.94], [TODAY, 5.04])),
    tp10y: S1([["2026-12-18", 0.88]]), impl10y: S1([["2026-12-18", 4.1]]),
    bei10y: S1(line(["2026-06-01", 2.22], ["2026-09-28", 2.34], [TODAY, 2.17])),
    coreCpi: monthly("2026-11-01", [0.21, 0.29, 0.33, 0.3, 0.2]), cpiNsa: monthly("2026-11-01", year(0.302)),
    hyOas: S1(line(["2026-06-01", 278], ["2026-08-28", 260], ["2026-12-15", 391], [TODAY, 353])), baa10y: S1([[TODAY, 1.58]]),
    lateSmall: S1([["2025-07-01", 1.37], ["2025-10-01", 1.41], ["2026-01-01", 1.46], ["2026-04-01", 1.47], ["2026-07-01", 1.5]]),
    lossSmall: S1([["2025-07-01", 0.33], ["2025-10-01", 0.32], ["2026-01-01", 0.34], ["2026-04-01", 0.3], ["2026-07-01", 0.34]]),
    dxy: S1(line(["2026-06-01", 101], ["2026-09-28", 101], [TODAY, 106])), brent: flat(90),
    gold: S1(line(["2026-06-01", 4000], ["2026-09-28", 4300], [TODAY, 3650])), copper: S1(line(["2026-06-01", 6.1], ["2026-09-28", 6.6], [TODAY, 5.4])),
    unrate: S1([["2026-11-01", 4]]), payrolls: S1([["2026-10-01", 159215], ["2026-11-01", 159209]], { chg1m: -6 }),
    ...over,
  };
}
const PATHS = { fed: { distLevel: 4.13, meetings: [{ date: "2027-01-27", stepBp: 20.9, level: 4.33, dist: { 4.13: 16.5, 4.38: 83.5 } }, { date: "2027-03-17", stepBp: 18.1, level: 4.51 }, { date: "2027-11-17", stepBp: 16, level: 4.67 }] } };
const view = (over, x = {}) => macroView({ S: world(over), results: { s2: { status: "partial" } }, paths: PATHS, today: TODAY, ...x });
const row = (v, id) => v.rows.find(r => r.id === id);

test("a move is measured between dates, in basis points or percent, and a gap in the data is not a move", () => {
  const p = line(["2026-09-01", 100], ["2026-12-01", 110]);
  assert.equal(indexAt(p, "2026-08-31"), -1);
  assert.equal(Math.round(moveOver(p, 91)), 10);
  assert.equal(moveOver([["2026-09-01", 4], ["2026-12-01", 4.5]], 91, { bp: true }), 50);
  assert.equal(moveOver([["2026-06-01", 100], ["2026-12-01", 110]], 91), null);           // nothing within 10 days of the start
  assert.equal(moveOver(p, 182), null);
  const up = line(["2026-09-01", 100], ["2026-12-01", 120]);
  assert.equal(Math.round(moveAgainst([up, p], p, 91) * 10) / 10, 4.5);                    // average +15% against +10%
  assert.equal(moveAgainst([up, []], p, 91), null);
});

test("unusual means the top or bottom 5% of a series' own history", () => {
  for (const id of Object.keys(USUAL)) for (const { id: h } of PERIODS) {
    const u = USUAL[id][h];
    assert.ok(u.lo < 0 && u.hi > 0 && u.usual > 0, `${id} ${h}`);
    assert.ok(sizeOf(id, h, u.lo).odd && sizeOf(id, h, u.hi).odd && !sizeOf(id, h, 0).odd);
  }
  assert.deepEqual(sizeOf("gold", "m3", null), { z: null, odd: false });
});

test("words: rate moves, gaps, signs and lists", () => {
  assert.equal(rateMoves(2.16, { more: true }), "two more hikes");
  assert.equal(rateMoves(2.6), "two to three hikes");
  assert.equal(rateMoves(-1), "one cut");
  assert.equal(rateMoves(0.6, { more: true }), "perhaps one more hike");
  assert.equal(rateMoves(0.2), "no change");
  assert.equal(points(0.46), "half a point");
  assert.equal(points(-1.4), "1.4 points");
  assert.equal(signed(-0.04, 1), "0.0");
  assert.equal(signed(-16), "−16");
  assert.equal(listOf(["gold", "copper", "oil"]), "gold, copper and oil");
});

test("the Fed's own path: its medians, a year to the longer run, then flat for ten years in all", () => {
  const p = fedPath(world(), TODAY);
  assert.ok(Math.abs(p.average - 3.645) < 0.01, String(p.average));
  assert.equal(fedPath(world({ fedMed: undefined }), TODAY), null);
});

test("late December 2026: the 10-year is the fulcrum, and the headline says why and what to do", () => {
  const v = view();
  assert.equal(v.fulcrum, "ten");
  assert.equal(v.headline, "If the Fed is right, the 10-year is half a point too high. Wait for CPI on 13 January.");
  assert.equal(v.asOf, TODAY);
  assert.deepEqual([row(v, "fed").priced, row(v, "fed").f, row(v, "fed").why], ["Two more hikes", "yes", "The Fed projects two"]);
  assert.deepEqual([row(v, "infl").priced, row(v, "infl").f, row(v, "infl").why], ["Back to 2.2% a year", "early", "One soft month, CPI 3.7%"]);
  assert.deepEqual([row(v, "credit").priced, row(v, "credit").f, row(v, "credit").why], ["More defaults, no crisis", "early", "Late payments rising, losses flat"]);
  assert.deepEqual([row(v, "ten").f, row(v, "ten").why], ["no", "The Fed's own path averages 3.6%"]);
  assert.match(row(v, "credit").lines[0][1], /353bp, from 260bp on 28 August\. It peaked at 391bp on 15 December/);
  assert.match(row(v, "fed").lines[0][1], /A hike on 27 January 84% likely/);
  assert.deepEqual(v.settle.events.map(e => `${e.on} ${e.label}`), ["8 Jan US jobs", "13 Jan US CPI", "22 Jan BoJ", "27 Jan Fed"]);
  assert.deepEqual(v.settle.events.filter(e => e.main).map(e => e.tag), ["cpi"]);
  assert.equal(v.settle.ifs[0][1], "Buy the first third of long bonds");
  assert.match(v.captions.m3, /^Gold and copper fell unusually far\. The dollar rose and credit spreads widened more than usual\./);
});

test("the headline turns when the facts do", () => {
  const agree = view({ impl10y: S1([["2026-12-18", 3.7]]) });
  assert.equal(row(agree, "ten").f, "yes");
  assert.equal(agree.fulcrum, "credit");
  assert.match(agree.headline, /^Credit prices more defaults, no crisis\. Late payments are rising, losses are not yet\./);
  const low = view({ impl10y: S1([["2026-12-18", 2.9]]) });
  assert.match(low.headline, /the 10-year is three-quarters of a point too low\./);
  const calm = view({ impl10y: S1([["2026-12-18", 3.7]]), hyOas: flat(280) });
  assert.equal(row(calm, "credit").priced, "Few defaults");
  assert.equal(calm.fulcrum, null);
  assert.match(calm.headline, /^The 10-year already agrees with the Fed's own path\./);
});

test("credit: falling spreads against rising losses disagree, and a crisis level is called one", () => {
  const bad = { lateSmall: S1([["2025-07-01", 1.2], ["2025-10-01", 1.3], ["2026-01-01", 1.4], ["2026-04-01", 1.5], ["2026-07-01", 1.6]]), lossSmall: S1([["2025-07-01", 0.3], ["2025-10-01", 0.3], ["2026-01-01", 0.4], ["2026-04-01", 0.4], ["2026-07-01", 0.5]]) };
  assert.equal(row(view({ hyOas: flat(280), ...bad }), "credit").f, "no");
  const crash = row(view({ hyOas: S1(line(["2026-06-01", 300], [TODAY, 820])), ...bad }), "credit");
  assert.deepEqual([crash.priced, crash.f], ["A credit crisis", "yes"]);
});

test("the action follows the playbook's own verdict", () => {
  const say = results => macroView({ S: world(), results, paths: PATHS, today: TODAY });
  assert.match(say({ s2: { status: "met" } }).headline, /The playbook's first third of long bonds is due\.$/);
  assert.match(say({ s2: { status: "not" } }).headline, /Wait for CPI on 13 January, the first of two soft ones needed\.$/);
  assert.match(say({ s10: { status: "met" }, s2: { status: "met" } }).headline, /Hold off long bonds: a warning is on \(breakevens\)\.$/);
  assert.match(say({ s1: { status: "met" }, s2: { status: "met" }, s3: { status: "met" }, s4: { status: "met" } }).headline, /buy long bonds in thirds\.$/);
});

test("missing data drops a line, never the page", () => {
  const none = macroView({ S: {}, results: {}, paths: {}, today: TODAY });
  assert.deepEqual([none.rows.length, none.headline, none.fulcrum], [0, null, null]);
  assert.equal(none.captions.m1, "Prices not loaded.");
  assert.deepEqual([none.settle.events.length, none.settle.ifs], [4, []]);      // the dates stand; no advice without core CPI
  const v = view({ lateSmall: undefined, fedMed: undefined, cpiNsa: undefined, payrolls: undefined, unrate: undefined });
  assert.equal(row(v, "credit").f, null);
  assert.equal(row(v, "ten").f, null);
  assert.equal(row(v, "fed").f, null);
  assert.ok(v.rows.every(r => r.lines.every(l => l[1] && !/undefined|NaN|null/.test(l[1]))), JSON.stringify(v.rows.map(r => r.lines)));
});

test("any one feed missing, empty or a single reading long never stops the page", () => {
  const W = world();
  for (const id of Object.keys(W)) for (const s of [undefined, { points: [] }, S1(W[id].points.slice(-1))]) {
    const v = view({ [id]: s }), said = JSON.stringify([v.headline, v.captions, v.rows.map(r => [r.priced, r.why, r.lines]), v.settle, v.detail]);
    assert.ok(!/undefined|NaN|Infinity/.test(said), `${id}: ${said}`);
  }
  // A close, so it can't be read as the playbook's 5.36%, which is the intraday high of 7 October.
  assert.equal(row(view(), "ten").lines.find(l => l[0] === "Price")[1], "5.04%, 27bp below its highest close in a year, on 5 October");
  assert.equal(row(view(), "ten").lines.find(l => l[0] === "Implies")[1], "4.1% for the Fed plus 0.9% for risk (Fed Board model, 18 Dec)");
  assert.equal(row(view({ tp10y: undefined }), "ten").lines.find(l => l[0] === "Implies")[1], "4.1% for the Fed (Fed Board model, 18 Dec)");
});

test("a quiet market is called quiet, and the caption points to where the move was", () => {
  const r = (id, v, h) => ({ id, v, ...sizeOf(id, h, v) });
  const all = { m1: [r("gold", 1, "m1"), r("dxy", 0.5, "m1")], m3: [r("gold", -20, "m3")], m6: [r("gold", 1, "m6")] };
  assert.equal(moveCaption(all, "m1"), "Nothing unusual in a month. The unusual moves show over three months.");
  assert.equal(moveCaption(all, "m3"), "Gold fell unusually far.");
  assert.equal(moveCaption({ ...all, m3: all.m1 }, "m1"), "Nothing unusual in a month.");
  assert.equal(moveCaption({ ...all, m1: [...all.m1, { id: "brent", v: null, z: null, odd: false }] }, "m1"), "Nothing unusual in the prices that have loaded.");
});

test("calendar: jobs and CPI dates are there all year, once each, and the deciding release always shows", () => {
  const cal = buildCalendar().filter(e => e.tag);
  assert.equal(new Set(cal.map(e => `${e.tag}${e.date}`)).size, cal.length);
  assert.equal(cal.filter(e => e.tag === "cpi" && e.date.startsWith("2027")).length, 12);
  assert.equal(keyDates("2027-01-13", 1)[0].tag, "cpi");
  const after = macroView({ S: world(), results: {}, paths: PATHS, today: "2027-01-14" });
  assert.deepEqual(after.settle.events.map(e => e.tag), ["boj", "fed", "ecb", "cpi"]);
});

test("the Setup row says whether alerts reach you and whether the key works", () => {
  const linked = { env: { TELEGRAM_BOT_TOKEN: true }, telegram: { linked: true } };
  assert.equal(setupAnswer({ appKey: "k", sync: { status: linked, authorised: true } }), "Telegram alerts on, app key accepted");
  assert.equal(setupAnswer({ appKey: "", sync: { status: linked, authorised: false } }), "Telegram alerts on, app key not entered");
  assert.equal(setupAnswer({ appKey: "k", sync: { status: { ...linked, telegram: { linked: true, paused: true } }, authorised: false } }), "Telegram alerts off, app key not accepted");
  assert.equal(setupAnswer({ appKey: "k", sync: { status: null, authorised: false } }), "Telegram alerts off, app key being checked");
});
