// The results check (Rule 10 for every name). Company names here are invented.
import test from "node:test";
import assert from "node:assert/strict";
import { readHeadline, resultHeadlines, latestEvent, reaction, verdictOf, bySector, RED_FLAG } from "../src/resultsCheck.js";

const read = t => { const r = readHeadline(t); return r && [r.guide, r.beat, r.yoy]; };

test("headlines are read for guidance, consensus and growth", () => {
  const cases = [
    ["Northwind beats estimates as cloud revenue jumps", [0, 1, 1]],
    ["Northwind misses profit expectations", [0, -1, 0]],
    ["Northwind raises full-year guidance after strong quarter", [1, 0, 0]],
    ["Northwind cuts profit forecast", [-1, 0, 0]],
    ["Northwind Q3 net profit falls 12%", [0, 0, -1]],
    ["Northwind narrows quarterly loss", [0, 0, 1]],
    ["北電子、純利益20%増 4〜9月期", [0, 0, 1]],
  ];
  for (const [t, want] of cases) assert.deepEqual(read(t), want, t);
});

test("slower growth is not a direction, and monthly sales are not a report", () => {
  assert.equal(read("Northwind profit growth slows in third quarter")?.[2] ?? 0, 0);
  assert.equal(readHeadline("Northwind November revenue up 30%"), null);
  assert.equal(readHeadline("Catch up: Northwind beats expectations; ministers meet"), null);
});

const at = (d, h = 6) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00Z`);
const item = (title, d, extra = {}) => ({ title, ts: at(d), link: `https://example.com/${d}`, outlet: "Example Wire", lang: "en", ...extra });

test("the report is dated by its busiest day, and a later trickle is not a new report", () => {
  const re = /northwind/i;
  const heads = resultHeadlines([
    item("Northwind Q3 net profit rises 10%", "2026-11-05"), item("Northwind beats estimates in third quarter", "2026-11-05"),
    item("Northwind third-quarter revenue up 8%", "2026-11-05"), item("Northwind posts higher quarterly earnings", "2026-11-06"),
    item("Northwind annual results due", "2026-12-10"),
  ], re, "ZZZB");
  const ev = latestEvent(heads, at("2026-12-20"));
  assert.equal(ev.d, "2026-11-05");
  assert.equal(ev.dir, 1);
  assert.match(ev.basis, /above expectations/);
});

test("stories that only mention the company are left out", () => {
  const heads = resultHeadlines([item("Rival chipmaker sinks as Northwind profit rises", "2026-11-05"), item("Northwind profit rises 9%", "2026-11-05", { outlet: "Simply Wall St" })], /northwind/i, "ZZZB");
  assert.equal(heads.length, 0);
});

const closes = xs => xs.map(([d, v]) => [`2026-11-${d}`, v]);
test("the reaction runs from the close before to the close of the next session, against the index", () => {
  const r = reaction(closes([["04", 100], ["05", 99], ["06", 96], ["09", 98]]), closes([["04", 1000], ["05", 1005], ["06", 1010], ["09", 1010]]), "2026-11-05");
  assert.equal(r.to, "2026-11-06");
  assert.ok(Math.abs(r.abs + 4) < 1e-9);
  assert.ok(Math.abs(r.rel + 5) < 1e-9);
  assert.ok(r.since > 2);
  assert.equal(reaction(closes([["04", 100]]), [], "2026-11-05"), null);
});

test("verdicts follow Rule 10", () => {
  assert.equal(verdictOf(1, { abs: 1, rel: -2.5 }), "failed");     // up, but well behind the index
  assert.equal(verdictOf(1, { abs: -0.5, rel: -0.2 }), "flat");
  assert.equal(verdictOf(1, { abs: 3, rel: 2 }), "lifted");
  assert.equal(verdictOf(-1, { abs: 2, rel: 2.5 }), "shrugged");
  assert.equal(verdictOf(-1, { abs: -3, rel: -2 }), "hurt");
  assert.equal(verdictOf(null, { abs: 1, rel: 1 }), "unread");
  assert.equal(verdictOf(1, null), "unpriced");
  assert.ok(RED_FLAG("failed") && RED_FLAG("flat") && !RED_FLAG("lifted"));
});

test("a sector needs two good reports before it counts as a peer signal", () => {
  const row = (sector, verdict, dir = 1) => ({ sector, res: { dir, verdict } });
  assert.deepEqual(bySector([row("Technology", "failed"), row("Technology", "lifted"), row("Banks", "failed"), row("Banks", "hurt", -1)]), [{ sector: "Technology", good: 2, bad: 1 }]);
});
