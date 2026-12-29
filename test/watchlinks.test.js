// Which names follow which part of the market, and the Watchlist card built on it. Invented companies.
import test from "node:test";
import assert from "node:assert/strict";
import { fit, held, homeOf, isLuxury, lastWeek, lineOf, measureLinks, steady, LINK_TICKERS, WEEKS } from "../src/watchLinks.js";
import { groupLine, linkedGroups, linksView, nameOf, rateLine } from "../src/linksView.js";
import { seasonOf } from "../src/data/bellwethers.js";
import { addDays } from "../src/moves.js";

// A repeatable stream of random numbers, so every run sees the same market.
function noise(seed) {
  let a = seed >>> 0;
  const u = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u());
}
const END = "2026-12-25", DAYS = 1150;
const days = Array.from({ length: DAYS }, (_, i) => addDays(END, i - DAYS + 1)).filter(d => ![0, 6].includes(new Date(`${d}T00:00:00Z`).getUTCDay()));
const N = days.length;
const draw = (seed, sd) => { const r = noise(seed); return days.map(() => r() * sd); };
const priced = rets => { let p = 100; return days.map((d, i) => [d, (p *= Math.exp(rets[i] / 100))]); };
const add = (...xs) => days.map((_, i) => xs.reduce((s, x) => s + x[i], 0));
const by = (x, k) => x.map(v => v * k);

const mkt = draw(1, 0.8), jp = draw(2, 0.9);
const rel = Object.fromEntries(["SMH", "XRT", "ITB", "KRE", "XLI"].map((t, i) => [t, draw(10 + i, 1)]));
const brent = draw(20, 1.8), gold = draw(21, 2), jpb = draw(22, 1);
const base = {
  RSP: priced(mkt), ...Object.fromEntries(Object.entries(rel).map(([t, r]) => [t, priced(add(mkt, r))])),
  "1306.T": priced(jp), "1615.T": priced(add(jp, jpb)), "BZ=F": priced(brent), GDX: priced(gold),
};
const late = x => days.map((_, i) => (i ? x[i - 1] : 0));                                  // Asia trades on it the next day
const half = days.findIndex(d => d > addDays(END, -371));
const names = {
  CHIPA: priced(add(mkt, by(rel.SMH, 1.4), draw(31, 1))),
  "7001.T": priced(add(jp, by(late(rel.SMH), 0.8), draw(32, 1))),
  BUILD: priced(add(mkt, by(rel.ITB, 1.2), draw(33, 0.8))),
  LONER: priced(add(mkt, draw(34, 2))),
  TURNS: priced(add(mkt, days.map((_, i) => rel.SMH[i] * (i < half ? 1.5 : -0.4)), draw(35, 0.6))),   // follows for a year, then stops
  AGAINST: priced(add(mkt, by(rel.SMH, -1), draw(36, 1))),
  NEWCO: priced(add(mkt, by(rel.KRE, 1.5), draw(37, 0.4))).slice(-200),
};
const measure = (series, x = {}) => measureLinks({ series: { ...base, ...series }, tickers: Object.keys(series), end: END, ...x });
const R = measure(names);

test("a week counts once it is complete everywhere, Asia's Monday included", () => {
  assert.equal(lastWeek("2026-12-29"), "2026-12-25");     // Tuesday
  assert.equal(lastWeek("2026-12-28"), "2026-12-18");     // Monday: Friday's week isn't in for Asia yet
  assert.equal(lastWeek("2027-01-01"), "2026-12-25");
});

test("names are set against their home index, thin US lines against their home listing", () => {
  assert.equal(homeOf("CHIPA"), "RSP");
  assert.equal(homeOf("7001.T"), "1306.T");
  assert.equal(homeOf("9999.HK"), "^HSI");
  assert.equal(lineOf("LVMUY"), "MC.PA");
  assert.equal(homeOf("LVMUY"), "^FCHI");
  assert.ok(isLuxury("LVMUY") && isLuxury("MC.PA") && !isLuxury("CHIPA"));
});

test("a name is linked to the group it has followed, with its gearing", () => {
  assert.equal(R.links.CHIPA.k, "chips");
  assert.ok(Math.abs(R.links.CHIPA.b - 1.4) < 0.25, `gearing ${R.links.CHIPA.b}`);
  assert.equal(R.links["7001.T"].k, "chips");             // read three days later than the US
  assert.ok(Math.abs(R.links["7001.T"].b - 0.8) < 0.25, `gearing ${R.links["7001.T"].b}`);
  assert.equal(R.links.BUILD.k, "housing");
  assert.ok(R.links.BUILD.gap.m1 > 0 && R.links.BUILD.gap.m3 > 0);
  assert.ok(R.groups.chips.b > 0.8 && R.groups.chips.b < 1.4);
});

test("no link for a name that goes its own way, stopped following, moves the other way or is new", () => {
  for (const t of ["LONER", "TURNS", "AGAINST", "NEWCO"]) assert.equal(R.links[t], undefined, t);
  assert.deepEqual(R.thin, ["NEWCO"]);
});

test("a link has to hold in most of nine weekly readings, each over two years", () => {
  const n = WEEKS + 8, r = noise(5), x = Array.from({ length: n }, () => r()), e = Array.from({ length: n }, () => r());
  const y = x.map((v, i) => v + e[i]);
  assert.ok(held(y, x).r > 0.5);
  assert.equal(held(y.map((v, i) => (i < 52 ? v : e[i])), x), null);                    // nothing in the second year
  assert.equal(steady(y.slice(0, 40), x.slice(0, 40)), null);                           // too short
  assert.deepEqual(fit([1, 2], [1, 2]), { r: null, b: null, n: 2 });
});

test("one bad week, or a missing price, doesn't make or break a link", () => {
  const p = names.CHIPA.map(q => [...q]), i = p.length - 40;
  for (let j = i; j < p.length; j++) p[j][1] *= 0.4;                                    // a split the feed missed
  const L = measure({ CHIPA: p.filter((_, j) => j % 97) }).links.CHIPA;
  assert.equal(L.k, "chips");
  assert.ok(Math.abs(L.b - 1.4) < 0.3, `gearing ${L.b}`);
});

test("luxury houses are tested together when each is too loose alone", () => {
  const lux = { "MC.PA": 41, "RMS.PA": 42, "CFR.SW": 43, "1913.HK": 44 };
  const eu = draw(40, 0.8), index = { "^FCHI": priced(eu), "^SSMI": priced(eu), "^HSI": priced(eu) }, wave = draw(45, 0.9);
  const houses = Object.fromEntries(Object.entries(lux).map(([t, s]) => [t, priced(add(eu, by(late(rel.XRT), 0.5), by(late(wave), 0.4), draw(s, 1.7)))]));
  const r = measureLinks({ series: { ...base, ...index, ...houses }, tickers: Object.keys(houses), end: END });
  assert.equal(Object.values(r.links).filter(l => l.k === "shoppers" && l.basket).length, 4);
  const two = measureLinks({ series: { ...base, ...index, ...houses }, tickers: ["MC.PA", "RMS.PA"], end: END });
  assert.ok(!Object.values(two.links).some(l => l.basket));                             // two houses are not a basket
});

test("names that rise or fall with a yield are found from its daily level", () => {
  const dy = draw(50, 5); let y = 4;
  const level = days.map((d, i) => [d, (y += dy[i] / 100)]);
  const r = measure({ RATEY: priced(add(mkt, by(dy, -0.2), draw(51, 0.8))) }, { rates: { ust10y: level, hyOas: [] } });
  assert.ok(r.rates.RATEY.ust10y < -0.4);
  assert.equal(r.rates.RATEY.hyOas, undefined);
  assert.deepEqual(measure(names, { rates: {} }).rates, {});
});

test("missing prices for a group or a home index leave names unlinked, not wrong", () => {
  const r = measureLinks({ series: { ...names, RSP: base.RSP }, tickers: Object.keys(names), end: END });
  assert.deepEqual(r.links, {});
  assert.ok(r.thin.includes("7001.T"));                                                 // no TOPIX to set it against
  assert.ok(LINK_TICKERS.includes("SMH") && LINK_TICKERS.includes("1306.T"));
});

// ── The card ────────────────────────────────────────────────────────────────
const q = (m1, m3 = 0, m6 = 0, x = {}) => ({ chg1m: m1, chg3m: m3, chg6m: m6, last: 10, lastDate: "2026-12-24", ...x });
const quotes = { RSP: q(0), SMH: q(2), ITB: q(-10, -5), KRE: q(-12), XRT: q(-5), XLI: q(3), "1306.T": q(0), "1615.T": q(-4), "BZ=F": q(5), GDX: q(1),
  AIONE: q(30), AITWO: q(4), AITRE: q(2), HOMEA: q(-12, -6), HOMEB: q(-9, -4), HOMEC: q(-11, -5), BANKA: q(-6), LONE1: q(1), LONE2: q(2) };
const row = (ticker, name, x = {}) => ({ ticker, name, q: quotes[ticker] || null, newsItems: [], newsState: {}, meta: {}, ...x });
const rows = [row("AIONE", "Alpha Networks Inc", { nextResults: { date: "2027-02-10", src: "Yahoo", est: true } }), row("AITWO", "Beta Silicon Corp"), row("AITRE", "Gamma Devices Ltd"),
  row("HOMEA", "Delta Homes Inc", { nextResults: { date: "2027-01-27", src: "thesis" } }), row("HOMEB", "Epsilon Hardware Corporation"), row("HOMEC", "Zeta Paints"),
  row("BANKA", "Eta Cards Co", { nextResults: { date: "2027-01-22", src: "Yahoo" } }), row("LONE1", "Theta Foods"), row("LONE2", "Iota Labs")];
const L = (k, b, gap = 4) => ({ k, r: 0.6, b, gap: { m1: gap, m3: gap * 2, m6: gap * 3 } });
const links = { end: "2026-12-18", thin: ["LONE2"],
  links: { AIONE: L("chips", 1.5), AITWO: L("chips", 0.8), AITRE: L("chips", 1), HOMEA: L("housing", 1.3), HOMEB: L("housing", 0.6), HOMEC: L("housing", 0.5), BANKA: L("banks", 0.5) },
  groups: { chips: { r: 0.8, b: 1.1, gap: { m1: 4, m3: 5, m6: 10 } }, housing: { r: 0.9, b: 0.8, gap: { m1: 3, m3: 4, m6: 6 } }, banks: { r: 0.4, b: 0.5, gap: { m1: 3, m3: 8, m6: 12 } } },
  rates: { HOMEA: { ust10y: -0.5, ust2y: -0.4 }, HOMEB: { ust10y: -0.45 }, BANKA: { hyOas: -0.4 }, LONE1: { hyOas: 0.4, ust10y: 0.36 } } };
const card = (x = {}) => linksView({ rows, quotes, links, fulcrum: "banks", today: "2026-12-28", dates: { TSM: { earn: "2027-01-14", earnEst: true }, DHI: { earn: "2027-01-21" } }, ...x });

test("the card says what the list rides on and who follows the fulcrum", () => {
  const v = card();
  assert.equal(v.headline, "Your list rides on AI chips and housing. One name follows US banks.");
  assert.equal(v.closing, "7 of 9 names follow something here. The other 2 show no steady link; one is too new to measure.");
  assert.equal(v.asOf, "2026-12-24");
  assert.equal(card({ fulcrum: "housing" }).headline, "Your list rides on AI chips and housing. Housing is where prices and facts disagree most.");
  assert.equal(card({ fulcrum: "shoppers" }).headline, "Your list rides on AI chips and housing. No name follows shoppers.");
  assert.equal(card({ fulcrum: null }).headline, "Your list rides on AI chips and housing.");
  assert.equal(card({ links: { links: {}, groups: {}, rates: {}, thin: [] } }).headline, "No name on your list shows a steady link to one group.");
  assert.equal(linksView({ rows, quotes, links: null, today: "2026-12-28" }).ready, false);
});

test("each group's move is set against what its link implies", () => {
  const v = card(), chips = v.economy.find(b => b.id === "chips");
  assert.equal(chips.moves.m1.act.toFixed(6), "12.000000");                             // (30 + 4 + 2) / 3
  assert.ok(Math.abs(chips.moves.m1.imp - 2.2) < 1e-9 && chips.moves.m1.odd);
  assert.equal(chips.sub, "3 names");
  assert.equal(chips.names[0].name, "Alpha Networks");
  assert.ok(chips.names[0].lead && !chips.names[1].lead);
  assert.equal(v.economy.find(b => b.id === "banks").sub, "Eta Cards");
  assert.match(v.economy.find(b => b.id === "housing").note, /^Follows US homebuilders\. Also falls when the 10-year rises$/);
  assert.equal(v.captions.m1, "Your AI names did better than chip shares imply. No other gap is unusual.");
  assert.equal(v.captions.m6, "Every group moved about as its link implies.");
  assert.deepEqual(v.macro, []);
});

test("a move the links don't explain carries its reason: results first, then a headline", () => {
  const [a] = card({ results: { AIONE: { d: "2026-12-09", basis: "above expectations, profit up on the year", head: { link: "https://example.com/r" } } } }).stray;
  assert.equal(a.name, "Alpha Networks");
  assert.equal(a.why.text, "Results 9 Dec: above expectations");
  const items = [{ title: "Alpha Networks wins a very large order from a customer it does not name, says the company today", link: "https://example.com/n", lang: "en", outlet: "Wire" }];
  const news = card({ rows: [row("AIONE", "Alpha Networks Inc", { newsItems: items }), ...rows.slice(1)], results: { AIONE: { d: "2026-10-01" } } }).stray[0];
  assert.ok(news.why.text.endsWith("…") && news.why.text.length <= 74 && news.why.link === "https://example.com/n");
  assert.equal(card().stray[0].why.text, "No headline names it this week");
  assert.equal(card().stray.length, 1);
});

test("the timeline shows who reports first in each group", () => {
  const s = card().settle;
  assert.deepEqual(s.events.map(e => [e.on, e.label, e.main]), [["14 Jan", "TSMC", true], ["21 Jan", "D.R. Horton", false], ["22 Jan", "Eta Cards", false]]);
  assert.equal(s.say, "TSMC tests 3 AI names, D.R. Horton 3 housing names. TSMC’s date is Yahoo’s estimate.");
  assert.deepEqual(card({ dates: null, rows: rows.map(r => ({ ...r, nextResults: null })) }).settle, { events: [], say: "" });
  assert.deepEqual(seasonOf("banks", { MTB: { earn: "2027-01-15" }, KEY: { earn: "2027-01-20", earnEst: true }, RF: { earn: "2027-04-16" }, CFG: { earn: "2026-10-16" } }, "2026-12-28").map(x => x.t), ["MTB", "KEY"]);
});

test("Today and Macro take their lines about your names from the same links", () => {
  const g = linkedGroups({ rows, quotes, links });
  assert.deepEqual(groupLine(g, "banks"), { n: 1, text: "Against index: Eta Cards −6. The link implies −6." });
  assert.deepEqual(groupLine(g, "housing"), { n: 3, text: "Against index: Delta Homes −12, Epsilon Hardware −9, Zeta Paints −11." });
  assert.equal(groupLine(g, "factories"), null);
  assert.deepEqual(rateLine({ rows, links }, "ust10y"), { n: 3, text: "Fall when it rises: Delta Homes and Epsilon Hardware. Gain: Theta Foods." });
  assert.deepEqual(rateLine({ rows, links }, "hyOas"), { n: 2, text: "Fall when spreads widen: Eta Cards. Hold up: Theta Foods." });
  assert.equal(rateLine({ rows, links }, "bei10y"), null);
});

test("long names are cut to what fits a narrow column", () => {
  assert.equal(nameOf({ name: "Delta Homes Corporation" }), "Delta Homes");
  assert.equal(nameOf({ name: "Compagnie Exemple de Grandes Maisons SA", meta: { aliases: ["Exemple"] } }), "Exemple");
  assert.equal(nameOf({ name: "Theta International Precision Machinery" }), "Theta International");
});
