// Quotes, gauges, watchlist levels and alerts.
import test from "node:test";
import assert from "node:assert/strict";
import { parseQuotes, movesOf } from "../api/quote.js";
import { relayJson } from "../api/_relay.js";
import { parseYahooSpark } from "../api/macro.js";
import { sameCompany } from "../src/sameCompany.js";
import { evalGauge } from "../src/topicDials.js";
import { MARKET_GAUGES } from "../src/data/taxonomy.js";
import { MACRO_SERIES } from "../src/data/macroSeries.js";
import { levelsFor, evaluateWatchAlerts, isMet } from "../src/watchCalc.js";

test("quotes: both sources give the same shape, and gaps are skipped", () => {
  assert.deepEqual(parseQuotes({ quoteResponse: { result: [{ symbol: "AAA", regularMarketChangePercent: 1.5, regularMarketPrice: 10, currency: "USD", longName: "Alpha" }, { symbol: "BBB" }] } }),
    { AAA: { pct: 1.5, price: 10, ccy: "USD", name: "Alpha" } });
  assert.deepEqual(parseQuotes(null), {});
  const m = movesOf({ AAA: { points: [["2026-12-22", 100], ["2026-12-23", 98]], currency: "SGD" }, BBB: { points: [["2026-12-23", 5]] } });
  assert.ok(Math.abs(m.AAA.pct + 2) < 1e-9);
  assert.equal(m.BBB, undefined);
});

test("a quote is shown only for the company the brief names", () => {
  assert.ok(sameCompany("Google", "GOOGL", "Alphabet Inc."));
  assert.ok(sameCompany("TSMC", "TSM", "Taiwan Semiconductor Manufacturing Company Limited"));
  assert.ok(!sameCompany("Commonwealth Bank", "CBA", "ClearBridge Energy MLP Fund"));
  assert.ok(!sameCompany("Northwind", "NW", null));
});

test("every gauge reads a series the app downloads", () => {
  for (const g of MARKET_GAUGES) assert.ok(MACRO_SERIES[g.id], g.id);
});

test("a gauge fires on size of move and goes blank when its price is old", () => {
  const now = Date.parse("2026-12-24T00:00:00Z"), g = { threshold: 2, unit: "%" };
  assert.equal(evalGauge(g, { chg1d: -2.5, lastDate: "2026-12-23" }, now).triggered, true);
  assert.equal(evalGauge({ ...g, upOnly: true }, { chg1d: -2.5, lastDate: "2026-12-23" }, now).triggered, false);
  assert.equal(evalGauge(g, { chg1d: -2.5, lastDate: "2026-11-01" }, now), null);
  assert.equal(evalGauge(g, undefined, now), null);
});

test("levels: sides, and a price in the wrong unit is never compared", () => {
  const lv = levelsFor({ thesis: { price_currency: "USD", entry_price: 80, exit_price: 120, invalidation_trigger_price: 60 } }, "USD", 100);
  assert.deepEqual(lv.map(l => [l.key, l.side, isMet(l, 100)]), [["entry", "buy", false], ["exit", "sell", false], ["inval", "risk", false]]);
  assert.equal(levelsFor({ thesis: { price_currency: "USD", exit_price: 12000 } }, "USD", 100)[0].ccyOk, false);
  assert.equal(levelsFor({ thesis: { price_currency: "JPY", exit_price: 120 } }, "USD", 100)[0].ccyOk, false);
});

test("a level fires once when crossed, not on the first run and not again while it hovers", () => {
  const row = last => [{ ticker: "ZZZB", name: "Northwind", levels: levelsFor({ thesis: { price_currency: "USD", exit_price: 120 } }, "USD", last), q: { last, currency: "USD", chg1d: 0.5, z1d: 0.2, lastDate: "2026-12-23" } }];
  const now = Date.parse("2026-12-24T00:00:00Z");
  const a = evaluateWatchAlerts(null, row(121), { now });
  assert.equal(a.fresh.length, 0);
  const b = evaluateWatchAlerts(evaluateWatchAlerts(null, row(110), { now }).state, row(121), { now });
  assert.equal(b.fresh.length, 1);
  assert.match(b.fresh[0].title, /reached your exit/);
  const c = evaluateWatchAlerts(b.state, row(119.5), { now });
  assert.equal(evaluateWatchAlerts(c.state, row(121), { now }).fresh.length, 0);
});

test("quotes: a region Yahoo has refused is asked again elsewhere, a bad request is not", async t => {
  const asked = [];
  let bad = r => !r;
  t.mock.method(globalThis, "fetch", async (_, o) => { const r = o.headers["x-region"] || ""; asked.push(r); return bad(r) ? new Response("{}", { status: typeof bad(r) === "number" ? bad(r) : 401 }) : new Response('{"ok":1}'); });
  assert.deepEqual(await relayJson("https://query1.finance.yahoo.com/x"), { ok: 1 });
  assert.equal(asked.length, 2);
  bad = () => 401; asked.length = 0;
  await assert.rejects(relayJson("https://query1.finance.yahoo.com/x"), /HTTP 401/);
  assert.equal(new Set(asked).size, 3);
  bad = () => 400; asked.length = 0;
  await assert.rejects(relayJson("https://query1.finance.yahoo.com/x"), /HTTP 400/);
  assert.equal(asked.length, 1);
});

test("quotes: the backup price source carries the company's name", () => {
  const { series } = parseYahooSpark({ spark: { result: [{ symbol: "ZZZB", response: [{ meta: { currency: "USD", longName: "Northwind Chips Corporation" }, timestamp: [1798000000, 1798086400], indicators: { quote: [{ close: [100, 102] }] } }] }] } });
  assert.equal(movesOf(series).ZZZB.name, "Northwind Chips Corporation");
});
