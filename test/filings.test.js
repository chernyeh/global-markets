// Filings: how announcements are sorted, and how each source is read. Names are invented.
import test from "node:test";
import assert from "node:assert/strict";
import { typeOf, parseEdgar, parseTdnet, parseHkex, fromSearch, subject, searchesFor } from "../src/filings.js";

test("announcements are sorted by what they are", () => {
  const cases = [["Profit warning", "guidance"], ["業績予想の修正に関するお知らせ", "guidance"], ["Third quarter results", "results"], ["Acquisition of a logistics property", "deal"],
    ["自己株式の取得状況に関するお知らせ", "buyback"], ["Proposed rights issue", "capital"], ["Appointment of chief executive officer", "people"], ["Notice of annual general meeting", "meeting"]];
  for (const [t, want] of cases) assert.equal(typeOf(t), want, t);
});

test("SEC feed: the form and item numbers become plain words, routine forms are dropped", () => {
  const entry = (form, items) => `<entry><category term="${form}"/><content><filing-type>${form}</filing-type><filing-date>2026-12-01</filing-date><filing-href>https://www.sec.gov/x?a=1&amp;b=2</filing-href><items-desc>${items}</items-desc></content><updated>2026-12-01T16:00:00-05:00</updated></entry>`;
  const out = parseEdgar(`<feed>${entry("8-K", "items 2.02 and 9.01")}${entry("4", "")}</feed>`);
  assert.equal(out.length, 1);
  assert.equal(out[0].type, "results");
  assert.equal(out[0].tier, "PRIMARY");
  assert.equal(out[0].link, "https://www.sec.gov/x?a=1&b=2");
  assert.equal(parseEdgar("<html>blocked</html>"), null);
});

test("Tokyo and Hong Kong feeds give a primary document link and the local date", () => {
  const [t] = parseTdnet({ items: [{ Tdnet: { title: "決算短信", pubdate: "2026-11-05 15:00:00", document_url: "https://webapi.yanoshin.jp/rd.php?https://www.release.tdnet.info/a.pdf" } }] });
  assert.equal(t.d, "2026-11-05");
  assert.equal(t.link, "https://www.release.tdnet.info/a.pdf");
  assert.equal(new Date(t.ts).toISOString(), "2026-11-05T06:00:00.000Z");
  assert.deepEqual(parseHkex({}), []);
});

test("the company must be the subject of the headline", () => {
  const re = /northwind/i;
  assert.ok(subject("Northwind to acquire rival", re, true));
  assert.ok(subject("Singapore's Northwind raises guidance", re, true));
  assert.ok(!subject("Analysts say Northwind raises guidance", re, true));
});

test("commentary and content farms are not filings", () => {
  const it = (title, outlet) => ({ title, outlet, ts: Date.parse("2026-12-01T00:00:00Z"), link: "https://example.com" });
  assert.equal(fromSearch(it("Northwind reports third-quarter results", "Zacks"), /northwind/i, "en"), null);
  assert.equal(fromSearch(it("Northwind reports third-quarter results", "Example Wire"), /northwind/i, "en")?.type, "results");
});

test("a Japanese name is searched in Japanese as well as English", () => {
  const qs = searchesFor({ t: "1111.T", n: "Kita Electronics", l: "北電子", ls: "", a: [] });
  assert.ok(qs.some(q => q.q.includes("北電子")) && qs.some(q => q.q.includes("Kita")));
});
