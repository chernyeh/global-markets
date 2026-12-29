/* global process */
// Macro monitor: alerts, the signal scorecard, data releases, holdings impact, BIS parser, FRED's limit.
import { Buffer } from "node:buffer";
import test from "node:test";
import assert from "node:assert/strict";
import { updateAlerts, unreadCount } from "../src/macroAlerts.js";
import { scoreLog, readCall, usual, summarise, EXPECT, MIN_SAMPLE } from "../src/signalScore.js";
import { releaseOutcomes } from "../src/macroRule10.js";
import { MACRO_EVENTS, releaseKey } from "../src/data/macroCalendar.js";
import { SIGNAL_MAP } from "../src/data/macroSignals.js";
import { holdingsImpact, exposureOf } from "../src/holdingExposure.js";
import { holdingWeights } from "../src/watchCalc.js";
import { deflateRawSync } from "node:zlib";
import macroApi, { parseBisCsv, parseBisWide, unzipFirst } from "../api/macro.js";

const day = i => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
const series = (n, f, x = {}) => ({ points: Array.from({ length: n }, (_, i) => [day(i), f(i)]), ...x });

test("alerts: the first run sets a baseline, a change fires once, a data gap is not a change", () => {
  const id = Object.keys(SIGNAL_MAP).find(k => SIGNAL_MAP[k].auto);
  const run = (prev, status) => updateAlerts(prev, { results: { [id]: { status, detail: "" } }, series: {}, now: Date.parse("2026-12-24T00:00:00Z") });
  const a = run(null, "not");
  assert.equal(a.newAlerts.length, 0);
  const b = run(a, "met");
  assert.equal(b.newAlerts.length, 1);
  assert.match(b.newAlerts[0].title, /now met/);
  assert.equal(unreadCount(b), 1);
  assert.equal(run(b, "na").newAlerts.length, 0);
  assert.equal(run(run(b, "na"), "met").newAlerts.length, 0);
});

test("scorecard: every trigger it scores exists, and news about a call is not a call", () => {
  for (const id of Object.keys(EXPECT)) assert.ok(SIGNAL_MAP[id], id);
  assert.equal(readCall({ kind: "signal", ref: "s7", title: "Signal 7 now met: x" }).status, "met");
  assert.equal(readCall({ kind: "signal", ref: "s7", title: "Signal 7 no longer met: x" }), null);
  assert.equal(readCall({ kind: "layer", ref: "L3", title: "Stress layer 3 (Price of money) turned green" }).dir, -1);
});

test("scorecard: a call is measured from the close known when it was raised", () => {
  const S = { brent: series(60, i => 100 - i, { chg: "pct" }) };
  const at = Date.parse(`${day(10)}T12:00:00Z`);             // before that day's US close
  const [c] = scoreLog([{ kind: "signal", ref: "s7", title: "Signal 7 now met: x", at }, { kind: "signal", ref: "s7", title: "Signal 7 now met: x", at: at + 3600000 }], S);
  assert.equal(c.start, 91);                                 // day 9's close, not day 10's
  assert.ok(c.h[21].right);
  assert.equal(scoreLog([], S).length, 0);
});

test("scorecard: results sit beside the usual move, with no verdict on a small sample", () => {
  const S = { brent: series(60, i => 100 - i, { chg: "pct" }) };
  assert.equal(usual(S.brent, 5, -1).right, 1);
  const r = summarise("s7", scoreLog([{ kind: "signal", ref: "s7", title: "Signal 7 now met: x", at: Date.parse(`${day(10)}T12:00:00Z`) }], S), S);
  assert.ok(r.done < MIN_SAMPLE && r.verdict === "few");
});

test("a soft inflation print that fails to lift prices is flagged", () => {
  const e = MACRO_EVENTS.find(x => x.release?.id === "corePce" && x.release.kind === "mom");
  const months = Array.from({ length: 14 }, (_, i) => new Date(Date.UTC(+e.release.ref.slice(0, 4), +e.release.ref.slice(5) - 14 + i, 1)).toISOString().slice(0, 10));
  const S = { corePce: { points: months.map((d, i) => [d, 100 * 1.002 ** i]) },
    spx: { points: [["2026-01-01", 100], [e.date, 99]] }, ust10y: { points: [["2026-01-01", 5], [e.date, 5.05]] } };
  const out = c => releaseOutcomes(S, { [releaseKey(e)]: { v: c } }, "2027-12-31").find(o => o.event === e);
  assert.equal(out(0.3).verdict, "good-failed");
  assert.equal(out(0.1).verdict, "bad-hurt");
  assert.equal(releaseOutcomes(S, {}, "2027-12-31").find(o => o.event === e).verdict, "no-consensus");
});

test("holdings: a REIT leans against rising yields, and a holding with no sector says so", () => {
  const reit = { ticker: "MOCK1.SI", name: "Harbour Industrial REIT", assetType: "REIT", sector: "Real Estate", hold: {}, currency: "SGD" };
  const x = exposureOf(reit);
  assert.ok(x.drivers.some(d => d.id === "ust10y" && d.s < 0));
  assert.match(exposureOf({ ticker: "ZZZA", name: "Orchard Devices" }).basis, /no sector/);
  const S = { ust10y: series(200, i => 4 + i * 0.01, { chg: "bp", unit: "%", label: "UST 10y" }) };
  const out = holdingsImpact([reit, { ...reit, ticker: "MOCK2.SI", hold: null }], S, {}, "2026-07-19");
  const g = out.groups.find(k => k.id === "ust10y");
  assert.equal(g.members.length, 1);                         // only names you hold
  assert.equal(g.hurt, 1);
  assert.equal(holdingsImpact([reit], {}, {}, "2026-07-19").holdings[0].net, "nodata");   // a feed that is down is not "steady"
});

test("holdings: exposures rank by the money behind them, and only shares are worked out", () => {
  const day = (d, t, v) => ({ snapshot_date: d, ticker: t, value_sgd: v });
  const w = holdingWeights([day("2026-12-26", "MOCK1.SI", "300"), day("2026-12-26", "1111.T", 600), day("2026-12-26", "1111.T", 100), day("2026-12-26", "SOLD", 5000), day("2026-12-25", "MOCK1.SI", 9)], ["MOCK1.SI", "1111.T", "NEW"]);
  assert.deepEqual(w, { date: "2026-12-26", pct: { "MOCK1.SI": 30, "1111.T": 70 } });   // the latest day, both lots of 1111.T, nothing already sold
  assert.equal(holdingWeights([], ["X"]), null);

  const reit = (t, weight, cap) => ({ ticker: t, name: `Harbour REIT ${t}`, assetType: "REIT", sector: "Real Estate", hold: { weight, currency: "SGD" }, thesis: cap ? { suggested_max_weight_pct: cap } : null });
  const maker = { ticker: "1111.T", name: "Kita Electronics", sector: "Industrials", hold: { weight: 80, currency: "JPY" } };
  const S = { ust10y: series(200, i => 4 + i * 0.01, { chg: "bp", unit: "%", label: "UST 10y" }) };
  const x = holdingsImpact([reit("MOCK1.SI", 5), reit("MOCK2.SI", 15, 10), maker], S, {}, "2026-12-26");
  assert.equal(x.groups[0].id, "usdjpy");                                    // one holding, but 80% of the money
  const ten = x.groups.find(g => g.id === "ust10y");
  assert.deepEqual([ten.weight, ten.hurtW, ten.members[0].h.r.ticker], [20, 20, "MOCK2.SI"]);
  assert.deepEqual([x.weights.hurt, x.counts.hurt, x.fx[0].weight], [20, 2, 80]);
  assert.deepEqual(x.size.over.map(h => h.r.ticker), ["MOCK2.SI"]);          // 15% against the 10% most in its thesis
  const bare = holdingsImpact([reit("MOCK1.SI"), maker].map(r => ({ ...r, hold: {} })), S, {}, "2026-12-26");
  assert.deepEqual([bare.size, bare.weights.hurt, bare.counts.hurt], [null, null, 1]);   // no snapshot: back to counting
});

test("BIS file: columns are found by name, with or without labels, and monthly rows are skipped", () => {
  const a = parseBisCsv("FREQ,REF_AREA,TIME_PERIOD,OBS_VALUE\nD,CA,2026-12-01,2.25\nD,CA,2026-12-02,2.5\nM,CA,2026-12,2.5\nD,GB,2026-12-01,3.75");
  assert.deepEqual(a.CA.points, [["2026-12-01", 2.25], ["2026-12-02", 2.5]]);
  assert.equal(a.GB.points.length, 1);
  const b = parseBisCsv('"FREQ:Frequency","REF_AREA:Reference area","TIME_PERIOD:Period","OBS_VALUE:Value"\n"D: Daily","CA: Canada","2026-12-01","2.25"');
  assert.equal(b.CA.points[0][1], 2.25);
  assert.throws(() => parseBisCsv("<html>blocked</html>"), /unexpected BIS format/);
});

const WIDE = 'FREQ,Frequency,REF_AREA,Reference area,COMPILATION,2026-11,2026-11-30,2026-12-01,2026-12-02\nD,Daily,CA,Canada,"Target, overnight",,2.25,2.25,2.5\nM,Monthly,CA,Canada,x,2.25,,,\nD,Daily,NZ,New Zealand,x,,2,2,NaN\nD,Daily,US,United States,x,,4,4,4';
test("BIS bulk file: one row a country, one column a day; other countries and monthly columns are left out", () => {
  const s = parseBisWide(WIDE, ["CA", "NZ"], "2026-12-01");
  assert.deepEqual(s.CA.points, [["2026-12-01", 2.25], ["2026-12-02", 2.5]]);
  assert.equal(s.NZ.asOf, "2026-12-01");
  assert.equal(s.US, undefined);
  assert.throws(() => parseBisWide("<html>", ["CA"]), /unexpected BIS bulk format/);
});

test("zip: the first file is read whether packed or stored, and anything else is refused", () => {
  const zip = method => {
    const name = Buffer.from("a.csv"), raw = Buffer.from(WIDE), body = method ? deflateRawSync(raw) : raw;
    const local = Buffer.alloc(30), dir = Buffer.alloc(46), end = Buffer.alloc(22);
    local.writeUInt32LE(0x04034b50); local.writeUInt16LE(method, 8); local.writeUInt16LE(name.length, 26);
    dir.writeUInt32LE(0x02014b50); dir.writeUInt16LE(method, 10); dir.writeUInt32LE(body.length, 20); dir.writeUInt16LE(name.length, 28);
    end.writeUInt32LE(0x06054b50); end.writeUInt32LE(30 + name.length + body.length, 16);
    return Buffer.concat([local, name, body, dir, name, end]);
  };
  for (const m of [0, 8]) assert.equal(unzipFirst(zip(m)).toString("utf8"), WIDE);
  assert.throws(() => unzipFirst(Buffer.from("<html>blocked</html>")), /not a zip/);
});

test("FRED: a refusal for asking too often stops the rest, and the cut-short answer is kept for a minute only", async t => {
  const key = process.env.FRED_API_KEY, ids = Array.from({ length: 22 }, (_, i) => `SERIES${i}`), head = {};
  t.after(() => { if (key === undefined) delete process.env.FRED_API_KEY; else process.env.FRED_API_KEY = key; });
  process.env.FRED_API_KEY = "test";
  let asked = 0, allowed = 8, refusal = 429;
  t.mock.method(globalThis, "fetch", async () => (++asked > allowed ? new Response("", { status: refusal }) : Response.json({ observations: [{ date: "2026-12-01", value: "1.5" }] })));
  const ask = async () => {
    let body; asked = 0;
    await macroApi({ query: { src: "fred", ids: ids.join(",") } }, { setHeader: (k, v) => { head[k] = v; }, status() { return this; }, json(b) { body = b; } });
    return { got: Object.keys(body.series).length, missed: Object.keys(body.errors).length, keep: head["Cache-Control"].split(",")[0], body };
  };
  const cut = await ask();
  assert.deepEqual([cut.got, cut.missed, cut.keep], [8, 14, "s-maxage=60"]);
  assert.ok(asked <= allowed + 5, `${asked} asked`);                        // no more than the five already on their way
  assert.ok(!("cut" in cut.body));
  allowed = 99;
  const whole = await ask();
  assert.deepEqual([whole.got, whole.missed, whole.keep, asked], [22, 0, "s-maxage=3600", 22]);
  allowed = 20; refusal = 404;                                              // a series FRED doesn't have is no reason to ask again sooner
  const gap = await ask();
  assert.deepEqual([gap.got, gap.missed, gap.keep, asked], [20, 2, "s-maxage=3600", 22]);
});
