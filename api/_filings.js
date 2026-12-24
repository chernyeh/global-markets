// Filings for the watchlist and holdings (?kind=filings in api/watch.js): one list per
// name, from its home market's filings feed where there is one (SEC EDGAR, TDnet,
// HKEXnews), else Google News searches for company announcements. src/filings.js holds
// the parsing and wording. Nothing here is private: names arrive in the request.

import { parseRss } from "../src/macroSpeech.js";
import { suffixOf, matchTerms, termRegex, gnUrl } from "../src/data/watchMarkets.js";
import { DIRECT, FILING_DAYS, searchesFor, parseEdgar, parseTdnet, parseHkex, fromSearch, plain } from "../src/filings.js";

const DAY = 86400000;
const SEC_UA = "GlobalMarketsWire/1.0 (investment-research-aggregator; contact@globalmarketswire.com)"; // SEC's fair-access policy asks tools to identify themselves
const UA = "GlobalMarketsWire/1.0 (filings)";

async function read(url, { signal, ua = UA, accept = "*/*", ms = 9000 } = {}) {
  const r = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(ms)].filter(Boolean)), headers: { "User-Agent": ua, Accept: accept } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
}

// The SEC blocks an address that asks more than 10 times a second. The browser runs three
// calls at once, so each keeps to about three requests a second.
let secSlot = 0;
async function secRead(url, accept, signal, tries = 2) {
  const at = Math.max(Date.now(), secSlot);
  secSlot = at + 350;
  await new Promise(r => setTimeout(r, at - Date.now()));
  // Answers take well under a second; now and then one hangs, and asking again works.
  try { return await read(url, { signal, ua: SEC_UA, accept, ms: 5000 }); }
  catch (e) { if (tries > 1 && !signal?.aborted && !/^HTTP/.test(e.message)) return secRead(url, accept, signal, tries - 1); throw e; }
}
// The SEC's own ticker list, read once per instance and only when needed (about 1 MB).
let tickerMap = null;
async function currentCik(t, signal) {
  if (!tickerMap) {
    const rows = Object.values(JSON.parse(await secRead("https://www.sec.gov/files/company_tickers.json", "application/json", signal)));
    tickerMap = new Map(rows.map(r => [r.ticker, String(r.cik_str).padStart(10, "0")]));
  }
  return tickerMap.get(t) || null;
}
const QUIET = 100;   // days: every filer files something other than a stake notice each quarter
async function edgar(t, signal, id = t) {
  const page = (type, count) => secRead(`https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${encodeURIComponent(id)}&type=${type}&dateb=&owner=exclude&count=${count}&output=atom`, "application/atom+xml", signal);
  const xml = await page("", 40);
  const items = parseEdgar(xml);   // null: not an SEC filer (most over-the-counter ADRs)
  if (!items) return null;
  // EDGAR's search can go on pointing a ticker at the old registration after a company
  // reincorporates (Exxon Mobil, 2026): when it has gone quiet, look the ticker up again.
  const own = items.filter(i => i.type !== "stake").map(i => i.ts);
  if (id === t && own.length && Math.max(...own) < Date.now() - QUIET * DAY) {
    const cik = await currentCik(t, signal).catch(() => null);
    if (cik && !xml.includes(cik)) return edgar(t, signal, cik);
  }
  // A big bank files dozens of note prospectuses a day, which fill the page: ask for the
  // forms that matter by name when a full page doesn't reach back over the window.
  const dates = [...xml.matchAll(/<filing-date>([\d-]+)</g)].map(m => Date.parse(m[1]));
  if (dates.length < 40 || Math.min(...dates) < Date.now() - FILING_DAYS * DAY) return items;
  const more = await Promise.all(["8-K", "10-"].map(f => page(f, 40).then(parseEdgar)));
  return [...items, ...more.flat().filter(Boolean)];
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
    `&documentType=-1&fromDate=${ymd(now - FILING_DAYS * DAY)}&toDate=${ymd(now)}&title=&searchType=0&t1code=-2&t2Gcode=-2&t2code=-2&rowRange=200&lang=E`, { signal })));
}

async function search(p, signal) {
  const re = termRegex(matchTerms({ ticker: p.t, name: plain(p.n), local: p.l, localShort: p.ls, aliases: p.a.map(plain) }));
  const lists = await Promise.all(searchesFor(p).map(async s => {
    const xml = await read(gnUrl(s.q, s.m), { signal, accept: "application/rss+xml,application/xml" });
    if (!/<rss[\s>]|<channel[\s>]/i.test(xml)) throw new Error("Google News did not return a feed (may be throttling)");
    return parseRss(xml).map(it => fromSearch(it, re, s.lang)).filter(Boolean);
  }));
  return lists.flat();
}

// The same announcement often arrives from several outlets over a few days: one per type
// within three days, the company's own release first. Exchange filings are all kept, except
// that a run of daily buyback or stake notices becomes its latest one a week, with a count.
function tidy(items) {
  const cut = Date.now() - FILING_DAYS * DAY;
  const rank = { PRIMARY: 0, RELEASE: 1, PRESS: 2 };
  const out = [];
  for (const x of items.filter(i => i.ts >= cut).sort((a, b) => rank[a.tier] - rank[b.tier] || b.ts - a.ts)) {
    const run = x.type === "buyback" || x.type === "stake";
    const twin = out.find(x.tier !== "PRIMARY" ? y => y.type === x.type && Math.abs(y.ts - x.ts) <= 3 * DAY
      : y => y.tier === "PRIMARY" && ((y.link === x.link && y.d === x.d) || (run && y.type === x.type && y.ts - x.ts < 7 * DAY && (y.form || "").replace("/A", "") === (x.form || "").replace("/A", ""))));
    if (!twin) out.push({ ...x });
    else if (run && x.tier === "PRIMARY" && twin.link !== x.link) twin.more = (twin.more || 0) + 1;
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
      // Foreign issuers' 6-Ks don't say what is in them, so the searches fill in the headlines.
      const blind = direct.id === "sec" && items?.length > 0 && items.every(i => /^(6-K|20-F|40-F|SD)/.test(i.form) || i.type === "stake");
      if (items) return { items: tidy(blind ? [...items, ...await search(p, signal).catch(() => [])] : items), via: direct.id };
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
