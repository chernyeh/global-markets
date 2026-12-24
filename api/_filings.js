// Filings for the watchlist and holdings (?kind=filings in api/watch.js): one list per
// name, from its home market's filings feed where there is one (SEC EDGAR, TDnet,
// HKEXnews), else Google News searches for company announcements. src/filings.js holds
// the parsing and wording. Nothing here is private: names arrive in the request.

import { parseRss } from "../src/macroSpeech.js";
import { suffixOf, matchTerms, termRegex, gnUrl } from "../src/data/watchMarkets.js";
import { DIRECT, FILING_DAYS, searchesFor, parseEdgar, parseTdnet, parseHkex, fromSearch } from "../src/filings.js";

const DAY = 86400000;
const SEC_UA = "GlobalMarketsWire/1.0 (investment-research-aggregator; contact@globalmarketswire.com)"; // SEC's fair-access policy asks tools to identify themselves
const UA = "GlobalMarketsWire/1.0 (filings)";

async function read(url, { signal, ua = UA, accept = "*/*", ms = 9000 } = {}) {
  const r = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(ms)].filter(Boolean)), headers: { "User-Agent": ua, Accept: accept } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
}

async function edgar(t, signal) {
  const xml = await read(`https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${encodeURIComponent(t)}&type=&dateb=&owner=exclude&count=40&output=atom`,
    { signal, ua: SEC_UA, accept: "application/atom+xml" });
  return parseEdgar(xml);   // null: not an SEC filer (most over-the-counter ADRs)
}
const tdnet = async (t, signal) => parseTdnet(JSON.parse(await read(`https://webapi.yanoshin.jp/webapi/tdnet/list/${t.slice(0, -2)}.json?limit=30`, { signal })));
const ymd = ms => new Date(ms).toISOString().slice(0, 10).replace(/-/g, "");
async function hkex(t, signal) {
  const code = t.replace(".HK", "").padStart(5, "0");
  const js = await read(`https://www1.hkexnews.hk/search/prefix.do?callback=callback&lang=EN&type=A&name=${code}&market=SEHK`, { signal });
  const info = JSON.parse(js.replace(/^[^(]*\(/, "").replace(/\);?\s*$/, ""));
  const stock = (info.stockInfo || []).find(s => s.code === code);
  if (!stock) throw new Error("stock code not found");
  const now = Date.now();
  return parseHkex(JSON.parse(await read(`https://www1.hkexnews.hk/search/titleSearchServlet.do?sortDir=0&sortByOptions=DateTime&category=0&market=SEHK&stockId=${stock.stockId}` +
    `&documentType=-1&fromDate=${ymd(now - FILING_DAYS * DAY)}&toDate=${ymd(now)}&title=&searchType=0&t1code=-2&t2Gcode=-2&t2code=-2&rowRange=40&lang=E`, { signal })));
}

async function search(p, signal) {
  const re = termRegex(matchTerms({ ticker: p.t, name: p.n, local: p.l, localShort: p.ls, aliases: p.a }));
  const lists = await Promise.all(searchesFor(p).map(async s => {
    const xml = await read(gnUrl(s.q, s.m), { signal, accept: "application/rss+xml,application/xml" });
    if (!/<rss[\s>]|<channel[\s>]/i.test(xml)) throw new Error("Google News did not return a feed (may be throttling)");
    return parseRss(xml).map(it => fromSearch(it, re, s.lang)).filter(Boolean);
  }));
  return lists.flat();
}

// The same announcement often arrives from several outlets over a few days: one per type
// within three days, the company's own release first. Exchange filings are all kept.
function tidy(items) {
  const cut = Date.now() - FILING_DAYS * DAY;
  const rank = { PRIMARY: 0, RELEASE: 1, PRESS: 2 };
  const out = [];
  for (const x of items.filter(i => i.ts >= cut).sort((a, b) => rank[a.tier] - rank[b.tier] || b.ts - a.ts)) {
    const twin = x.tier === "PRIMARY" ? out.some(y => y.link === x.link && y.d === x.d) : out.some(y => y.type === x.type && Math.abs(y.ts - x.ts) <= 3 * DAY);
    if (!twin) out.push(x);
  }
  return out.sort((a, b) => b.ts - a.ts).slice(0, 25);
}

// p: { t, n, l, ls, a[] } → { items, via, error? }
async function one(p, signal) {
  const direct = DIRECT[suffixOf(p.t)];
  let note = null;
  if (direct) {
    try {
      const items = await { sec: edgar, tdnet, hkex }[direct.id](p.t, signal);
      if (items) return { items: tidy(items), via: direct.id };
      note = "not an SEC filer";
    } catch (e) { note = `${direct.label}: ${e.name === "TimeoutError" || e.name === "AbortError" ? "timeout" : e.message}`; }
  }
  try { return { items: tidy(await search(p, signal)), via: "search", ...(note ? { note } : {}) }; }
  catch (e) { return { items: [], via: "search", error: [note, e.message].filter(Boolean).join(" · ") }; }
}

export const MAX_NAMES = 8;
export async function filingsFor(names, signal) {
  const out = {};
  let i = 0;
  const worker = async () => { while (i < names.length) { const p = names[i++]; out[p.t] = await one(p, signal); } };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return out;
}
