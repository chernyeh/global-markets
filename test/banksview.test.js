// The Macro page's first card: what is priced, what the other banks do, what officials say.
import test from "node:test";
import assert from "node:assert/strict";
import { banksView, noStatements } from "../src/banksView.js";
import { rateNow, sameWay } from "../src/bankRates.js";
import { BOJ_RATES, DECISION_DAYS, MAS_DECISIONS } from "../src/data/bankDates.js";
import { addDays } from "../src/moves.js";

const TODAY = "2026-12-28";
// A policy rate that steps on the given days, one point a day, as the BIS publishes it.
function steps(start, rate, moves, end = TODAY) {
  const out = []; let v = rate;
  for (let d = start; d <= end; d = addDays(d, 1)) { const m = moves.find(x => x[0] === d); if (m) v = Math.round((v + m[1] / 100) * 1e4) / 1e4; out.push([d, v]); }
  return { points: out, last: v, lastDate: end, srcUsed: "bis" };
}
const ramp = (from, a, to, b) => { const n = (Date.parse(to) - Date.parse(from)) / 864e5; return Array.from({ length: n + 1 }, (_, k) => [addDays(from, k), a + (b - a) * k / n]); };
const S1 = points => ({ points, last: points.at(-1)[1], lastDate: points.at(-1)[0] });
const START = "2025-01-01";
const world = (over = {}) => ({
  ffLo: steps(START, 3.5, [["2026-09-17", 25], ["2026-12-10", 25]]), ffHi: steps(START, 3.75, [["2026-09-17", 25], ["2026-12-10", 25]]),
  dfr: steps(START, 2, [["2026-06-17", 25], ["2026-09-16", 25], ["2026-12-23", 25]]),
  ezFwd1y: S1([...ramp("2026-06-01", 2.4, "2026-09-28", 3.3), ...ramp("2026-09-29", 3.3, "2026-11-28", 3.03), ...ramp("2026-11-29", 3.03, TODAY, 3)]),
  jgb2: S1([...ramp("2026-06-01", 1.2, "2026-11-28", 1.5), ...ramp("2026-11-29", 1.5, TODAY, 1.66)]),
  prCA: steps(START, 2.25, [["2026-10-29", 25], ["2026-12-10", 25]]), prGB: steps(START, 4.25, [["2025-08-07", -25], ["2025-12-18", -25], ["2026-11-05", 25]]),
  prAU: steps(START, 3.6, [["2026-02-04", 25], ["2026-05-06", 25], ["2026-11-04", 25]]), prCH: steps(START, 0.25, [["2025-06-20", -25]]),
  prNO: steps(START, 4, [["2026-05-08", 25], ["2026-09-25", 25]]), prBR: steps(START, 15, [["2026-08-06", -25], ["2026-09-17", -25]]),
  ...over,
});
const meet = (date, stepBp, level, dist) => ({ date, stepBp, level, ...(dist && { dist, higher: 0 }) });
const PATHS = {
  fed: { distLevel: 4.13, baseRate: 4.12, currentRate: 4, meetings: [meet("2027-01-27", 20.9, 4.33, { 4.13: 16.5, 4.38: 83.5 }), meet("2027-03-17", 18.1, 4.51), meet("2027-09-15", 8, 4.72), meet("2027-11-17", -7, 4.65)] },
  ecb: { distLevel: 2.75, baseRate: 2.75, currentRate: 2.75, asOf: TODAY, meetings: [meet("2027-02-04", -2, 2.73, { 2.75: 92, 2.5: 8 }), meet("2027-03-18", 15.8, 2.89), meet("2027-12-16", 2, 3)] },
  boj: { distLevel: 1.5, baseRate: 1.5, currentRate: 1.5, asOf: TODAY, meetings: [meet("2027-01-22", 0.2, 1.5, { 1.5: 99, 1.75: 1 }), meet("2027-03-18", 14.2, 1.64), meet("2027-12-17", 3, 1.99)] },
  boe: { baseRate: 4, totalBp: 56, meetings: [{ date: "2027-02-04", stepBp: 20, pct: 83, level: 4.2 }] },
  rba: { baseRate: 4.35, totalBp: -12, meetings: [{ date: "2027-02-09", stepBp: -2, pct: 8, level: 4.33 }] },
  snb: { baseRate: -0.01, totalBp: 53, meetings: [{ date: "2027-03-18", stepBp: 10, pct: 40, level: 0.1 }] },
};
const say = (bank, speaker, date, stance, more = {}) => ({ id: `${bank}-${speaker}-${date}-${more.outlet || ""}`, bank, speaker, date, ts: Date.parse(`${date}T12:00:00Z`), stance, relevant: true, trusted: true, kind: "news", outlet: "Reuters",
  title: `A headline about ${speaker}`, gist: "sees more hikes", quote: "", venue: "speech", lang: "en", ...more });
const view = (x = {}) => banksView({ S: world(), paths: PATHS, today: TODAY, items: [], ...x });
const big = (v, id) => v.big.rows.find(r => r.bank === id), other = (v, id) => v.others.rows.find(r => r.bank.id === id), signal = (v, k) => v.others.signals.find(s => s.k === k)?.text;

test("the headline counts who moved in 90 days, then what is priced, joining banks priced alike", () => {
  assert.equal(view().headline, "Six of ten central banks raised rates in 90 days and none cut. Markets price two more hikes each from the Fed and the BoJ, and one from the ECB in 2027.");
  const cuts = { ...PATHS, ecb: { ...PATHS.ecb, meetings: [meet("2027-02-04", -20, 2.55), meet("2027-12-16", -30, 2.25)] } };
  assert.match(view({ paths: cuts }).headline, /Markets price two more hikes each from the Fed and the BoJ, but two cuts from the ECB in 2027\.$/);
  const still = { ...Object.fromEntries(Object.entries(world()).map(([k, s]) => [k, /^(pr|ff|dfr)/.test(k) ? steps(START, 2, []) : s])), prJP: steps(START, 1.5, []) };
  assert.match(view({ S: still }).headline, /^None of ten central banks moved in the past 90 days\. /);
  const split = { ...still, prCA: steps(START, 2, [["2026-10-29", 25]]), prGB: steps(START, 2, [["2026-11-05", 25]]), prAU: steps(START, 2, [["2026-11-04", -25]]), prNO: steps(START, 2, [["2026-12-04", -25]]) };
  assert.match(view({ S: split }).headline, /^Central banks are split: in the past 90 days two raised rates and two cut\. /);
});

test("priced against today's rate: the next two decisions, the end of the year, and how it moved", () => {
  const v = view(), ecb = big(v, "ecb"), boj = big(v, "boj");
  assert.deepEqual(ecb.calls.map(c => [c.on, c.act, Math.round(c.p)]), [["2027-02-04", "hold", 92], ["2027-03-18", "hike", 63]]);
  assert.deepEqual([Math.round(ecb.by.bp), ecb.by.when, ecb.rate], [25, "Dec-27", "2.75%"]);
  assert.equal(Math.round(ecb.moved.m1), -3); assert.equal(Math.round(ecb.moved.m3), -30);
  assert.equal(ecb.line, "4 Feb hold 92%, 18 Mar hike 63%. +25bp by Dec-27, flat in 1M");
  assert.equal(boj.line, "22 Jan hold 99%, 18 Mar hike 57%. +49bp by Dec-27, up 16bp in 1M");
  assert.equal(v.big.caption, "In a month the rates markets expect rose 16bp for the BoJ, and barely moved for the ECB. The ECB's is down 30bp over three months.");
  const fed = big(v, "fed"), path = Object.fromEntries(fed.lines);
  assert.equal(fed.rate, "4.00–4.25%"); assert.match(path.Path, /^Peaks at 4\.72% in Sep-27, then 4\.65% by Nov-27$/); assert.match(path.Rate, /since 10 December, the second hike in 12 months$/);
});

test("without its range the Fed's rate is read from the pricing table's own base, not the bottom of the range", () => {
  assert.equal(rateNow("fed", world(), PATHS), 4.125);
  assert.equal(rateNow("fed", {}, PATHS), 4.13);
  assert.equal(rateNow("boj", {}, {}), BOJ_RATES.at(-1)[1]);
  assert.equal(sameWay("fed", 1, world(), PATHS, TODAY), true); assert.equal(sameWay("fed", -1, world(), PATHS, TODAY), false);
});

test("the other banks: who turned, who is stopping, paused or starting, and who decides next", () => {
  const v = view();
  assert.equal(signal(v, "Turned"), "BoE in November: first hike after cuts");
  assert.equal(signal(v, "Stopping"), "RBA: three hikes in 12 months, but −12bp priced from here");
  assert.match(signal(v, "Paused"), /^Norges since September, after two hikes\. BCB since September, after two cuts/);
  assert.equal(signal(v, "Starting"), "SNB: +53bp priced after 18 months without a move");
  assert.equal(signal(v, "Next"), "Norges 21 Jan, BoC and BCB 27 Jan, Riksbank 3 Feb, BoE 4 Feb");
  assert.equal(other(v, "rbnz").known, false); assert.equal(other(v, "rbnz").rate, "—");          // not loaded: never counted as a hold
  assert.equal(other(v, "snb").rate, "0.00%"); assert.equal(other(v, "boe").ahead, "+56bp priced"); assert.equal(other(v, "boc").ahead, "next 27 Jan");
  assert.deepEqual(other(v, "boc").moves.map(m => [m.date, m.dir]), [["2026-10-29", 1], ["2026-12-10", 1]]);
  assert.equal(v.others.caption, "Tightening is spreading: three of the seven in the past 90 days, up from two in the 90 days before. None eased.");
});

test("no trend is read from a few banks while the rest are still loading", () => {
  const S = world(), first = Object.fromEntries(Object.entries(S).filter(([k]) => !k.startsWith("pr"))), v = view({ S: first });
  assert.equal(v.others.caption, "Rates for only one of the ten other banks have loaded: too few to show a trend.");
  assert.doesNotMatch(JSON.stringify(v.lines), /Tightening|Easing/);
  assert.match(view({ S: { ...first, prCA: S.prCA, prGB: S.prGB, prAU: S.prAU, prNO: S.prNO } }).others.caption, /^Tightening is \w+: three of the five /);
});

test("Singapore moves a slope, not a rate, and drops out of the count once a decision is missing", () => {
  const mas = other(view(), "mas");
  assert.equal(mas.rate, "S$NEER"); assert.equal(mas.known, true); assert.equal(mas.ahead, "next in Jan");
  assert.equal(mas.moves.length, MAS_DECISIONS.filter(d => d.dir && d.date > addDays(TODAY, -366)).length);
  const later = other(view({ today: "2027-05-02" }), "mas");
  assert.equal(later.known, false); assert.equal(later.ahead, `as of 14 Oct`);
  for (const [id, days] of Object.entries(DECISION_DAYS)) assert.deepEqual(days, [...days].sort(), id);
});

test("the chart holds a year of steps, then the priced path", () => {
  const { chart } = view(), fed = chart.banks.find(b => b.id === "fed");
  assert.equal(chart.from, "2025-12-28"); assert.equal(chart.to, "2027-12-17");
  assert.deepEqual(fed.past.map(p => p[1]), [3.625, 3.875, 4.125, 4.125]); assert.deepEqual(fed.path[0], [TODAY, 4.125]); assert.equal(fed.path.at(-1)[1], 4.65);
});

test("officials: one mark each for their latest words, and a lesser outlet never moves the average", () => {
  const items = [
    say("fed", "Waller", "2026-11-25", -1), say("fed", "Waller", "2026-12-20", 1, { gist: "now sees two more hikes" }), say("fed", "Bowman", "2026-12-16", 0), say("fed", "Jefferson", "2026-12-01", 1),
    say("fed", "Hammack", "2026-12-22", 2, { trusted: false, outlet: "Example Blog" }), say("fed", "Goolsbee", "2026-10-01", -2),      // too long ago to stand
    say("fed", "FOMC", "2026-12-09", 1, { venue: "decision", kind: "official", outlet: "Federal Reserve" }), say("boe", "Bailey", "2026-12-18", 0, { role: "Governor" }),
  ];
  const { say: s, lines } = view({ items }), fed = s.banks.find(b => b.id === "fed");
  assert.equal(fed.words, "3 of 4 hawkish"); assert.deepEqual(fed.marks.map(m => [m.stance, m.soft]), [[2, true], [1, false], [1, false], [0, false]]);
  assert.equal(fed.firm, 3); assert.ok(fed.lean > 0.5 && fed.lean < 1);
  assert.equal(s.banks.find(b => b.id === "others").words, "1 of 1 neutral");
  const row = who => s.list.find(it => it.who === who);
  assert.equal(row("Waller").post, "Fed Governor"); assert.equal(row("Waller").text, "Now sees two more hikes"); assert.equal(row("Waller").shift, 2);
  assert.equal(row("Hammack").post, "Cleveland Fed, non-voter"); assert.equal(row("Goolsbee").post, "Chicago Fed, 2027 voter"); assert.equal(row("Hammack").counted, false);
  assert.equal(row("Fed decision").all, true); assert.equal(row("Bailey").post, "BoE Governor");
  assert.deepEqual(s.changed.map(c => c.text), ["Waller (Fed) more hawkish on 20 Dec than on 25 Nov"]);
  assert.equal(lines.find(l => l.id === "cb-say").text, "Fed: 3 of 4 hawkish. Waller (Fed), 20 Dec: Now sees two more hikes");          // Hammack's is later, but unverified
  // Today has no hollow marks, so it says when half or more of a count is unverified.
  const soft = { trusted: false, outlet: "Example Blog" }, line = list => view({ items: list }).lines.find(l => l.id === "cb-say").text;
  assert.match(line([...items, say("fed", "Schmid", "2026-12-22", 1, soft)]), /^Fed: 4 of 5 hawkish \(2 unverified\)\. Waller/);
  assert.equal(line([say("ecb", "Lane", "2026-12-26", 1, soft)]), "Lane (ECB), 26 Dec, unverified: Sees more hikes");
});

test("officials against the market, and the quiet before a decision", () => {
  const soft = ["Lagarde", "Lane", "Nagel"].map((n, i) => say("ecb", n, `2027-01-1${i}`, -1)), left = say("ecb", "Schnabel", "2026-12-24", 2);       // Schnabel's term ends on 3 January
  assert.equal(view({ items: [...soft, left], today: "2027-01-18" }).say.banks.find(b => b.id === "ecb").words, "3 of 3 dovish");
  const v = view({ items: soft, today: "2027-01-18" }), ecb = v.say.banks.find(b => b.id === "ecb"), fed = v.say.banks.find(b => b.id === "fed");
  assert.equal(ecb.gap, "sound softer than the market prices"); assert.equal(ecb.quiet, "quiet from 28 Jan");
  assert.equal(fed.words, "no statements"); assert.equal(fed.quiet, "quiet until 28 Jan");
  assert.equal(view({ items: soft.slice(0, 2), today: "2027-01-18" }).say.banks.find(b => b.id === "ecb").gap, null);          // two voices are not enough
});

test("Today gets a line for each bank, the others and the officials, and nothing before the data loads", () => {
  assert.deepEqual(view({ items: [say("boj", "Ueda", "2026-12-24", 1)] }).lines.map(l => l.id), ["cb-fed", "cb-ecb", "cb-boj", "cb-others", "cb-say"]);
  const empty = banksView({ S: {}, today: TODAY });
  assert.deepEqual([empty.headline, empty.lines, empty.chart, empty.say.list], [null, [], null, []]);
  const unpriced = view({ paths: {} });
  assert.match(unpriced.headline, /Market pricing has not loaded\.$/); assert.equal(big(unpriced, "ecb").calls.length, 0); assert.match(big(unpriced, "ecb").line, /^2\.75% now/);
});

test("a reader that failed says nothing was read, not that nothing was found", () => {
  assert.match(noStatements(undefined, true), /^Reading/);
  assert.match(noStatements({ lastRun: 0, items: {} }, false), /^The first read starts/);
  assert.equal(noStatements({ lastRun: 1, items: {}, error: "The AI reader stopped: error 503" }, false), "Nothing read yet: the last try failed.");
  assert.match(noStatements({ lastRun: 1, items: { a: {} }, error: "2 of 28 feeds did not answer" }, false), /^No views on policy found/);
  assert.match(noStatements({ lastRun: 1, items: {}, error: null }, false), /^No views on policy found/);
});
