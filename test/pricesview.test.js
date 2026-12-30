// The commodities and inflation card on Macro: its moves, its CPI months and its words.
import test from "node:test";
import assert from "node:assert/strict";
import { pricesView, PRICE_GROUPS, CPI_ROWS } from "../src/pricesView.js";
import { MACRO_SERIES } from "../src/data/macroSeries.js";
import { addDays } from "../src/moves.js";

const daily = (from, to, x = {}) => {
  const points = Array.from({ length: 401 }, (_, i) => [addDays("2025-11-23", i), i < 310 ? from : from + (to - from) * (i - 309) / 91]);
  return { points, last: to, lastDate: points.at(-1)[0], ...x };
};
// A monthly index whose yearly rate is rate(ym); October 2025 was not collected.
const index = rate => {
  const ym = k => new Date(Date.UTC(2024, k, 1)).toISOString().slice(0, 10), v = {};
  const points = [];
  for (let k = 0; k < 35; k++) { const d = ym(k); v[d] = k < 12 ? 100 : v[ym(k - 12)] * (1 + rate(d.slice(0, 7)) / 100); if (d !== "2025-10-01") points.push([d, v[d]]); }
  return { points, last: points.at(-1)[1], lastDate: points.at(-1)[0], freq: "M" };
};

test("every row reads a series the app fetches", () => {
  for (const id of [...PRICE_GROUPS.flatMap(g => g.rows.map(r => r[0])), ...CPI_ROWS.map(r => r.id)]) assert.ok(MACRO_SERIES[id], id);
});

test("moves over one month, three months and a year; the headline names oil and food", () => {
  const ffpi = { freq: "M", points: Array.from({ length: 14 }, (_, i) => [new Date(Date.UTC(2025, 9 + i, 1)).toISOString().slice(0, 10), i === 13 ? 110 : 100]) };
  const v = pricesView({ brent: daily(100, 80), ffpi }), [oil] = v.groups[0].rows, food = v.groups[2].rows[0];
  assert.ok(Math.abs(oil.m3 + 20) < 0.5 && Math.abs(oil.y1 + 20) < 0.5 && oil.m1 > -10 && oil.m1 < -5);
  assert.deepEqual([food.m1, food.m3, food.y1].map(Math.round), [10, 10, 10]);
  assert.equal(v.headline, "Brent is down 20% in three months. World food prices are up 10% on the year.");
});

test("a year of closes that starts a day late still gives a yearly move, and the headline says when it runs the other way", () => {
  const full = daily(100, 80), points = full.points.slice(-365).map(([d, v], i) => [d, i < 5 ? 50 : v]);
  const v = pricesView({ brent: { ...full, points } });
  assert.equal(Math.round(v.groups[0].rows[0].y1), 60);
  assert.equal(v.headline, "Brent is down 20% in three months but up 60% on the year.");
  assert.equal(pricesView({ brent: { ...full, points: points.slice(60) } }).groups[0].rows[0].y1, null);
});

test("a stale price shows no moves and stays out of the headline", () => {
  const v = pricesView({ brent: daily(100, 80, { stale: true }) });
  assert.deepEqual([v.groups[0].rows[0].stale, v.groups[0].rows[0].m3, v.headline], [true, null, null]);
});

test("CPI: now against three and six months earlier, and which groups sped up or slowed", () => {
  const step = (a, b) => index(ym => (ym >= "2026-09" ? b : a));
  const v = pricesView({ cpiNsa: step(3.4, 3.7), foodHome: step(2.7, 2.8), energyNsa: step(16, 14), goodsNsa: step(1, 1), servNsa: step(3, 3.6) });
  assert.deepEqual(v.cpi.months, ["2026-05", "2026-08", "2026-11"]);
  assert.equal(v.headline, "US inflation is 3.7%, up from 3.4% in August.");
  assert.equal(v.cpi.caption, "Faster than in August: core services, 3.0% to 3.6%. Slower: energy, 16.0% to 14.0%.");
  assert.ok(!v.cpi.rows[0].points.some(p => p[0] === "2026-10-01"));
  assert.deepEqual(v.cpi.rows.find(r => r.id === "usedNsa").values, [null, null, null]);
});

test("a column that would land on October 2026 uses September", () => {
  const s = index(() => 3); s.points.push(["2026-12-01", s.points.at(-1)[1]], ["2027-01-01", s.points.at(-1)[1]]);
  assert.deepEqual(pricesView({ cpiNsa: s }).cpi.months, ["2026-07", "2026-09", "2027-01"]);
});

test("nothing loaded, and too little loaded to compare, make no claim", () => {
  assert.deepEqual([pricesView({}).headline, pricesView({}).cpi.caption], [null, null]);
  assert.equal(pricesView({ cpiNsa: index(() => 3) }).cpi.caption, null);
});
