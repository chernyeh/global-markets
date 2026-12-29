// The statement reader: which headlines are read, whose words count, and what is held to its source.
import test from "node:test";
import assert from "node:assert/strict";
import { BANK_OUTLET, SPEECH_FEEDS, bankOf, votesIn } from "../src/data/macroSpeakers.js";
import { buildClassifyPrompt, collectSpeechItems, consolidate, itemWeight, mergeSpeechStore, namedIn, parseClassifyResponse, pickForClassification, roleOn, rosterFor, speechAlerts, trusted, voteYear, withShifts } from "../src/macroSpeech.js";

const NOW = Date.parse("2026-12-29T06:00:00Z"), DAY = 864e5;
const rss = items => `<rss><channel>${items.map(x => `<item><title>${x.title}</title><link>${x.link}</link><pubDate>${new Date(NOW - x.ago * DAY).toUTCString()}</pubDate><description>${x.about || ""}</description>${x.outlet ? `<source url="https://example.com">${x.outlet}</source>` : ""}</item>`).join("")}</channel></rss>`;
const item = (id, over = {}) => ({ id, bank: "fed", kind: "news", trusted: true, outlet: "Reuters", title: `Headline ${id}`, link: `https://example.com/${id}`, ts: NOW - DAY, date: "2026-12-28", lang: "en", ...over });
const read = (it, answer) => parseClassifyResponse(JSON.stringify([{ id: it.id, relevant: true, speaker: "Waller", stance: 1, ...answer }]), [it])[it.id];

test("only a listed outlet's own name counts as trusted", () => {
  for (const o of ["Reuters", "Bloomberg.com", "BNN Bloomberg", "The Japan Times", "時事通信ニュース"]) assert.equal(trusted(o), true, o);
  for (const o of ["Startup Fortune", "Il Politico Web", "The Times of India", "The Standard", "", undefined]) assert.equal(trusted(o), false, String(o));
  assert.equal(trusted("NZ Herald", "rbnz"), true); assert.equal(trusted("NZ Herald", "fed"), false);          // local papers count for their own bank
});

test("a headline names an official only by a whole surname, and says whether they speak", () => {
  const who = (t, bank) => { const n = namedIn(t, bank); return n && [n.r.name, n.speaks]; };
  assert.deepEqual(who("ECB's Kazaks says some further hikes may be needed", "ecb"), ["Kazāks", true]);
  assert.deepEqual(who("BOJ watches wages as key factor: Ueda", "boj"), ["Ueda", true]);
  assert.deepEqual(who("植田総裁「利上げを続ける」", "boj"), ["Ueda", true]);
  assert.deepEqual(who("Lagarde geht am 7. Februar", "ecb"), ["Lagarde", false]);
  assert.equal(who("Plane makers wait for an embarrassed Fed", "ecb"), null); assert.equal(who("A barrel of oil says little", "fed"), null);
});

test("feeds: the BIS list is sorted by bank and dated by the day spoken; old, repeated and off-topic items stay out", async () => {
  const xml = { fed_speeches: rss([{ title: "Waller, The Outlook", link: "https://example.com/w", ago: 3 }, { title: "Waller, Old news", link: "https://example.com/old", ago: 60 }]),
    fed_news_a: rss([{ title: "Fed's Waller sees more hikes", link: "https://example.com/n1", ago: 1, outlet: "Reuters" }, { title: "Fed's Waller sees more hikes", link: "https://example.com/n2", ago: 1, outlet: "Example Blog" }, { title: "Fed's Waller, two weeks ago", link: "https://example.com/n3", ago: 14, outlet: "Reuters" }]),
    bis_speeches: rss([{ title: "Someone: On inflation", link: "https://example.com/b", ago: 2, about: "Speech by Ms Someone, Governor of the Reserve Bank of Australia, Sydney, 18 December 2026." }, { title: "Someone: The outlook", link: "https://example.com/c", ago: 2, about: "Speech by the Governor of the Bank of England, London, 17 December 2026." },
      { title: "Someone: On rates", link: "https://example.com/x", ago: 2, about: "Speech by the Governor of the Bank of Nowhere, 18 December 2026." }]) };          // the Bank of England has its own feed
  const { items, errors } = await collectSpeechItems(async url => { const f = SPEECH_FEEDS.find(x => x.url === url); if (!xml[f.id]) throw new Error("HTTP 500"); return xml[f.id]; }, { now: NOW });
  assert.deepEqual(items.map(i => [i.bank, i.outlet, i.date, i.trusted]), [["fed", "Reuters", "2026-12-28", true], ["fed", "Federal Reserve", "2026-12-26", true], ["rba", "BIS", "2026-12-18", true]]);
  assert.equal(errors.length, SPEECH_FEEDS.length - 3);
  assert.equal(bankOf("Governor of the Reserve Bank of Australia"), "rba"); assert.equal(bankOf("a company in Sydney"), null);
});

test("a quote or a figure that is not in the source is left out", () => {
  const it = item("a", { text: "The Committee decided to raise the target range to 4 to 4-1/4 percent. Inflation, at 2¾ percent, remains elevated. Payrolls rose by 1,250." });
  assert.equal(read(it, { quote: "remains elevated" }).quote, "remains elevated");
  const bad = read(it, { quote: "inflation is beaten" }); assert.equal(bad.quote, ""); assert.equal(bad.quoteDropped, true);
  const gist = g => read(it, { gist: g }).gist;
  for (const g of ["Raises rates by a quarter point, to 4.25%", "Raises rates by 25 basis points", "Sees inflation at 2.75%", "Notes 1,250 new jobs", "Sees one more hike in 2027"]) assert.equal(gist(g), g);
  for (const g of ["Expects two more hikes", "Sees 3% inflation"]) assert.equal(gist(g), "", g);
  assert.equal(gist("Sees more hikes."), "Sees more hikes"); assert.equal(read(it, { stance: 9 }).stance, 2);
});

test("the reader is told whose bank it is and given the page's own words", () => {
  const p = buildClassifyPrompt([item("a", { bank: "boj", text: "Full text", description: "In Osaka" }), item("b", { description: "Only a summary" })]);
  assert.match(p, new RegExp(`BANK: ${BANK_OUTLET.boj}\\n`)); assert.match(p, /ABOUT: In Osaka\nTEXT: Full text/); assert.match(p, /TEXT: Only a summary/);
});

test("the most telling items are read first, and a lesser outlet only for words no better source has", () => {
  const list = [item("quiet", { title: "Markets await the Fed" }), item("named", { title: "Fed's Waller says hikes work" }), item("page", { kind: "official", title: "Bowman, The Outlook", outlet: "Federal Reserve" }),
    item("blog1", { title: "Hammack says rates must rise", trusted: false, outlet: "Example Blog" }), item("wire", { title: "Hammack: rates must rise", trusted: false, outlet: "investingLive" }),
    item("blog2", { title: "Waller says hikes work", trusted: false, outlet: "Example Blog" }), item("rba", { bank: "rba", title: "RBA holds" })];
  assert.deepEqual(pickForClassification(list, {}).map(i => i.id), ["named", "page", "wire", "quiet", "rba"]);          // blog1 repeats the wire, blog2 repeats Reuters
  assert.deepEqual(pickForClassification(list, { named: { relevant: true, gist: "x" }, page: { relevant: false }, wire: { relevant: true, gist: "" }, rba: { relevant: true } }).map(i => i.id), ["quiet", "rba"]);          // read before gists existed: read again
  const many = Array.from({ length: 90 }, (_, i) => item(`n${i}`, { title: `Fed's Waller says ${i}` }));
  assert.equal(pickForClassification([...many, ...list], {}).length, 40);
});

test("one statement an official a day, and a change of mind only between sources that count", () => {
  const s = (date, stance, over = {}) => item(`${date}${over.outlet || ""}`, { date, ts: Date.parse(`${date}T12:00:00Z`), relevant: true, speaker: "Waller", stance, gist: "sees more", ...over });
  const day = consolidate([s("2026-12-20", 1), s("2026-12-20", 2, { outlet: "Bloomberg" }), s("2026-12-20", -2, { outlet: "Example Blog", trusted: false })]);
  assert.equal(day.length, 1); assert.deepEqual([day[0].reports, day[0].stance, day[0].trusted], [3, 2, true]);
  const shift = withShifts([s("2026-12-01", 1), s("2026-12-10", -2, { outlet: "Example Blog", trusted: false }), s("2026-12-20", 1)]).find(i => i.date === "2026-12-20");
  assert.equal(shift.shift, 0); assert.equal(shift.prev.date, "2026-12-01");
});

test("weights: the chair above a voter, a voter above the rest, an unlisted outlet nothing", () => {
  const w = (speaker, over = {}) => itemWeight({ relevant: true, trusted: true, bank: "fed", date: "2026-12-28", speaker, ...over });
  assert.deepEqual([w("Warsh"), w("Goolsbee"), w("Hammack"), w("FOMC"), w("Nobody")], [3, 1.5, 1, 3, 0.5]);
  assert.equal(w("Warsh", { trusted: false }), 0); assert.equal(w("Bailey", { bank: "boe" }), 1);
  assert.equal(voteYear("2026-12-28"), 2027); assert.equal(votesIn(rosterFor("Hammack", "fed"), 2026), true); assert.equal(votesIn(rosterFor("Hammack", "fed"), 2027), false);
  assert.equal(roleOn(rosterFor("de Cos", "ecb"), "2026-12-28"), "President from 8 Feb"); assert.equal(roleOn(rosterFor("Lagarde", "ecb"), "2027-03-01"), "former President");
});

test("the store keeps what was read, a mark for what was not about policy, and nothing older than 120 days", () => {
  const a = item("a", { text: "long text", description: "d" }), b = item("b"), old = item("old", { ts: NOW - 130 * DAY });
  const store = mergeSpeechStore({ items: { old: { ...old, relevant: true } } }, [a, b], { a: read(a, { gist: "sees more hikes" }), b: { relevant: false } }, NOW);
  assert.deepEqual(Object.keys(store).sort(), ["a", "b"]); assert.equal(store.a.text, undefined); assert.equal(store.a.gist, "sees more hikes");
  assert.deepEqual(store.b, { id: "b", bank: "fed", ts: b.ts, date: b.date, relevant: false });
});

test("alerts: a new text from the big three and a change of mind by someone who votes, never another bank", () => {
  const s = (id, over) => ({ ...item(id), relevant: true, speaker: "Waller", stance: 1, gist: "sees more hikes", quote: "", venue: "speech", endOfHikes: "unclear", ...over });
  const store = Object.fromEntries([s("w1", { stance: -1, ts: NOW - 30 * DAY, date: "2026-11-29" }), s("w2"), s("d", { kind: "official", speaker: "FOMC", venue: "decision", title: "FOMC statement" }), s("r", { bank: "rba", kind: "official", speaker: "Committee", venue: "decision" })].map(i => [i.id, i]));
  const out = speechAlerts(new Set(["w2", "d", "r"]), store);
  assert.deepEqual(out.map(a => [a.ref, a.sev]), [["w2", "watch"], ["d", "info"]]); assert.match(out[1].detail, /^sees more hikes\. Read as hawkish/);
});
