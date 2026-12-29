/* global process */
// Watchlist endpoint (src/components/watch/). One function for every
// watchlist request, to keep the deployment's function count low.
//
// Private (header x-gm-key = GM_APP_KEY, as /api/store):
//   GET    ?kind=list                 Gloomberg watchlist + holdings + theses + this app's settings + 7 days of server alerts
//   POST   ?kind=item                 add a name to Gloomberg's watchlist        → { item }
//   PATCH  ?kind=item&id=             edit it (reason/notes changes logged)      → { item }
//   DELETE ?kind=item&id=             remove it                                  → { removed, notes } (full row + notes history, for undo)
//   POST   ?kind=restore              { snapshot, notes } put a removed row back → { item }
//   POST   ?kind=meta                 { patches: { TICKER: {...} } } why tracked, group, local name, benchmark, mute
//   POST   ?kind=prefs                { tgLevels, tgMoves, sigma }
//   POST   ?kind=desk                 { desk } decisions put off or made (api/_desk.js) → { desk, errors }
//   GET    ?kind=fhist                the watchlist's forward P/E as recorded daily by /api/alerts (gm_kv "watch_fpe")
// Public market data (no personal data; CDN-cached):
//   GET    ?kind=quotes&symbols=A,B   1y daily closes reduced to stats + weekly sparkline (Yahoo, 5 min)
//   GET    ?kind=long&symbols=A,B     3-year price change from 5y weekly closes (Yahoo, 12 h; Countries tab)
//   GET    ?kind=nav&symbols=A,B      last reported NAV per share: equity ÷ shares at the latest balance sheet
//                                     (Yahoo fundamentals timeseries, 12 h; Countries tab, closed-end funds without a daily NAV)
//   GET    ?kind=fund&symbols=A,B     P/E, P/B, yield, market cap, earnings date (Yahoo v7 via Gloomberg's proxy, 4 h)
//   GET    ?kind=disc&symbols=A,B     US closed-end funds' premium/discount history: now vs 1Y and 3Y average and range,
//                                     and on the days of the 52-week price high and low (Yahoo daily NAV series, 12 h)
//   GET    ?kind=val&symbols=A,B      the ETFs' P/E history: World PE Ratio's month-ends (gm_kv "val_wpr") extended by
//                                     the app's own daily record (gm_kv "val_hist"), both kept by /api/alerts (4 h)
//   GET    ?kind=phist&symbols=A,B    stocks' trailing P/E, P/B, EV multiples, FCF and payout yields, tangible book and ROE over
//                                     ~3–4 years, rebuilt from reported accounts and weekly closes (api/_phist.js,
//                                     src/stockValuation.js; max 25 a call, 12 h; v= only steps past an older CDN copy)
//   GET    ?kind=news&t=&n=&l=&ls=&a=&x=  Google News for one name, English + home-market language, filtered to headlines naming it (30 min)
//   GET    ?kind=filings&names=[...]  company announcements for up to 8 names, [[ticker, name, local, short, [aliases]], …]
//                                     (api/_filings.js: SEC EDGAR, TDnet, HKEXnews, else Google News; 30 min)
//   GET    ?kind=results&names=[...]  the latest results' direction and what the shares did, same list with the benchmark
//                                     as a sixth item (api/_results.js: Google News + Yahoo closes; 6 h)
//   GET    ?kind=links&symbols=A,B&w= which part of the market each name follows (api/_links.js), to the last complete
//                                     week; w= is that week, so the CDN's copy lasts exactly as long (Yahoo + FRED, 1 day)
//   GET    ?kind=lookup&symbol=       name and currency for a ticker (add form)

import { fetchSourceDirect, fetchYahooHistory, yahooJson, get } from "./macro.js";
import { supabaseConfigured, kvGet } from "./_supabase.js";
import { syncDesk } from "./_desk.js";
import { loadCoverage, recentWatchAlerts, addItem, updateItem, removeItem, restoreItem, setMeta, setPrefs, fetchFundamentals, TICKER_RE } from "./_watchlist.js";
import { seriesStats, longStats, mergeNews } from "../src/watchCalc.js";
import { MARKETS, marketOf, coreName, matchTerms, termRegex, gnUrl } from "../src/data/watchMarkets.js";
import { parseRss } from "../src/macroSpeech.js";
import { discHistory, peHistory } from "../src/valuation.js";
import { US_CEFS } from "../src/data/usCefs.js";
import { stockHistories } from "./_phist.js";
import { fpeHistory } from "../src/stockValuation.js";
import { isPageTitle } from "../src/headlineJunk.js";
import { filingsFor, MAX_NAMES } from "./_filings.js";
import { resultsFor } from "./_results.js";
import { linksFor } from "./_links.js";

export const config = { maxDuration: 30 };

const authorised = req => !!process.env.GM_APP_KEY && req.headers?.["x-gm-key"] === process.env.GM_APP_KEY;
const SYM_RE = /^[A-Za-z0-9^=.&-]{1,20}$/;
const symbolsOf = q => [...new Set(String(q || "").split(",").map(s => s.trim()).filter(s => SYM_RE.test(s)))].slice(0, 150);
const s80 = v => (v ? String(v).slice(0, 80) : "");
// ?names= for filings and results: [[ticker, name, local, short, [aliases], benchmark], …]
function namesOf(text) {
  let raw = null;
  try { raw = JSON.parse(String(text || "")); } catch { /* an empty list, answered by the caller */ }
  return (Array.isArray(raw) ? raw : []).filter(Array.isArray).slice(0, MAX_NAMES).map(x => ({
    t: String(x[0] || "").toUpperCase(), n: s80(x[1]), l: s80(x[2]), ls: s80(x[3]),
    a: (Array.isArray(x[4]) ? x[4] : []).slice(0, 2).map(s80).filter(Boolean),
    b: SYM_RE.test(String(x[5] || "")) ? String(x[5]) : "",
  })).filter(p => TICKER_RE.test(p.t) && p.n);
}

async function longs(symbols, signal) {
  const out = {}, errors = {};
  for (let i = 0; i < symbols.length; i += 100) {
    const r = await fetchYahooHistory(symbols.slice(i, i + 100), signal);
    for (const [sym, s] of Object.entries(r.series || {})) {
      const st = longStats(s);
      if (st) out[sym] = st; else errors[sym] = "too few prices";
    }
    Object.assign(errors, r.errors || {});
  }
  return { out, errors };
}

// Closed-end vehicles Yahoo carries no daily NAV for (London investment trusts, S-REITs and
// business trusts, Link REIT): shareholders' equity ÷ ordinary shares at the newest balance-sheet
// date that has both (interim where newer than the year-end), in the accounts' currency.
const NAV_TYPES = ["StockholdersEquity", "OrdinarySharesNumber"];
async function navs(symbols, signal) {
  const out = {}, errors = {};
  const p2 = Math.floor(Date.now() / 1000), p1 = p2 - 3 * 365 * 86400;
  const types = ["annual", "quarterly"].flatMap(f => NAV_TYPES.map(t => f + t)).join(",");
  let i = 0;
  const worker = async () => {
    while (i < symbols.length) {
      const sym = symbols[i++];
      try {
        const url = `https://query2.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/${encodeURIComponent(sym)}?type=${types}&period1=${p1}&period2=${p2}`;
        const j = await (await get(url, { signal, timeoutMs: 9000, headers: { Accept: "application/json" } })).json();
        const by = {};
        let ccy = null;
        for (const res of j?.timeseries?.result || []) {
          const t = res.meta?.type?.[0];
          if (!t) continue;
          const key = t.replace(/^(annual|quarterly)/, "");
          for (const x of (res[t] || []).filter(Boolean)) {
            const v = x.reportedValue?.raw;
            if (!x.asOfDate || !Number.isFinite(v)) continue;
            if (key === "StockholdersEquity") ccy = ccy || x.currencyCode || null;
            (by[x.asOfDate] ||= {})[key] = v;
          }
        }
        const d = Object.keys(by).sort().reverse().find(k => by[k].StockholdersEquity > 0 && by[k].OrdinarySharesNumber > 0);
        if (d && ccy) out[sym] = { nav: Number((by[d].StockholdersEquity / by[d].OrdinarySharesNumber).toPrecision(6)), ccy, date: d };
        else errors[sym] = "no reported NAV";
      } catch (e) { errors[sym] = e.name === "AbortError" ? "timeout" : e.message; }
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return { out, errors };
}

// Closed-end funds with a daily NAV series: price and NAV, a year of daily closes and five
// years of weekly ones, paired by date. Only funds in the list (their NAV symbol is ours).
const NAV_OF = Object.fromEntries(US_CEFS.filter(e => e.nav).map(e => [e.t, e.nav]));
async function discs(symbols, signal) {
  const out = {}, errors = {};
  const funds = symbols.filter(s => NAV_OF[s]);
  symbols.filter(s => !NAV_OF[s]).forEach(s => { errors[s] = "no daily NAV series"; });
  for (let i = 0; i < funds.length; i += 50) {
    const ids = funds.slice(i, i + 50).flatMap(s => [s, NAV_OF[s]]);
    const [d, w] = [await fetchSourceDirect("yahoo", ids, null, signal), await fetchYahooHistory(ids, signal)];
    for (const s of funds.slice(i, i + 50)) {
      const pts = (r, k) => r.series?.[k]?.points || [];
      const h = discHistory({ price: pts(d, s), nav: pts(d, NAV_OF[s]) }, { price: pts(w, s), nav: pts(w, NAV_OF[s]) });
      if (h) out[s] = h; else errors[s] = d.errors?.[s] || d.errors?.[NAV_OF[s]] || "too few paired prices";
    }
  }
  return { out, errors };
}

// The recorded P/E history (one Supabase read for every fund asked).
async function vals(symbols) {
  const out = {}, errors = {};
  if (!supabaseConfigured()) { symbols.forEach(s => { errors[s] = "storage not configured"; }); return { out, errors }; }
  const [own, wpr] = await Promise.all([kvGet("val_hist"), kvGet("val_wpr")]);
  const hist = own?.value?.s || {}, monthly = wpr?.value?.s || {};
  const today = Math.floor(Date.now() / 86400000);
  for (const s of symbols) {
    const h = peHistory(hist[s], today, monthly[s]?.pts);
    if (h) out[s] = monthly[s] ? { ...h, wpr: monthly[s].slug, wprAt: new Date(monthly[s].at).toISOString().slice(0, 10) } : h;
    else errors[s] = "not recorded yet";
  }
  return { out, errors };
}

async function quotes(symbols, signal) {
  const out = {}, errors = {};
  for (let i = 0; i < symbols.length; i += 100) {
    const r = await fetchSourceDirect("yahoo", symbols.slice(i, i + 100), null, signal);
    for (const [sym, s] of Object.entries(r.series || {})) {
      const st = seriesStats(s);
      if (st) out[sym] = st; else errors[sym] = "too few prices";
    }
    Object.assign(errors, r.errors || {});
  }
  return { out, errors };
}

// One name's news: the English query (home edition where the home market is
// English-speaking, else the US edition) plus a home-language query, both
// over 7 days, kept only where the headline names the company.
async function news(p, signal) {
  const m = marketOf(p.t);
  const core = coreName(p.n);
  const aliases = String(p.a || "").split("|").map(s => s.trim()).filter(Boolean).slice(0, 6);
  const english = m.hl.startsWith("en") ? m : MARKETS[""];
  // "Full name" OR "short names headlines use" (e.g. OCBC, LVMH), last 7 days.
  const orq = terms => { const t = [...new Set(terms.filter(Boolean))].slice(0, 4).map(x => `"${x.replace(/"/g, "")}"`); return `${t.length > 1 ? `(${t.join(" OR ")})` : t[0]} when:7d`; };
  const qs = [{ url: gnUrl(p.x || orq([core, ...aliases]), english), lang: "en" }];
  if (!m.hl.startsWith("en")) {
    const local = p.l ? [p.l, p.ls] : m.script ? [] : [core, ...aliases];
    if (local.length) qs.push({ url: gnUrl(orq(local), m), lang: m.hl });
  }
  const re = p.x ? null : termRegex(matchTerms({ ticker: p.t, name: p.n, local: p.l, localShort: p.ls, aliases }));
  const lists = [], errors = [], counts = { n24: 0, n7: 0, perDay: 0, capped: false };
  // Google News sometimes answers a burst of requests with a page that isn't a
  // feed; that is an error (short CDN cache, one retry), not "no news".
  const read = async url => {
    const r = await fetch(url, { signal, headers: { "User-Agent": "GlobalMarketsWire/1.0 (watchlist)", Accept: "application/rss+xml,application/xml" } });
    const xml = await r.text();
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    if (!/<rss[\s>]|<channel[\s>]/i.test(xml)) throw new Error("not a feed (Google News may be throttling)");
    return xml;
  };
  await Promise.all(qs.map(async q => {
    try {
      let xml;
      try { xml = await read(q.url); } catch { await new Promise(r => setTimeout(r, 1500)); xml = await read(q.url); }
      const raw = parseRss(xml);
      const kept = raw.filter(it => (!re || re.test(it.title)) && !isPageTitle(it.title, { outlets: [it.outlet] })).sort((a, b) => b.ts - a.ts);
      const now = Date.now();
      const D = 86400000;
      counts.n24 += kept.filter(it => now - it.ts <= D).length;
      counts.n7 += kept.filter(it => now - it.ts <= 7 * D).length;
      // The usual daily rate, from the stories before the last 24h. Google returns at most
      // 100 items, and at the cap it returns a sample spread over the week rather than the
      // newest 100 (checked 25 Nov 2026: "Alphabet" gave 12/15/8/4/18/29/14 by day), so a
      // capped page has no measurable rate: perDay null, and no "unusual" call is made.
      const prior = kept.filter(it => now - it.ts > D && now - it.ts <= 7 * D).length;
      const full = raw.length >= 95;
      if (full) counts.capped = true;
      const rate = full ? null : prior / 6;
      counts.perDay = counts.perDay === null || rate === null ? null : counts.perDay + rate;
      // Newest 30 per language, so a busy home-language press doesn't crowd out English.
      lists.push(kept.slice(0, 30).map(it => ({ title: it.title, link: it.link, outlet: it.outlet, ts: it.ts, lang: q.lang === "en" ? "en" : "local" })));
    } catch (e) { errors.push(`${q.lang}: ${e.message}`); }
  }));
  const cutoff = Date.now() - 7 * 86400000;
  return { items: mergeNews(lists).filter(i => i.ts >= cutoff).slice(0, 60), stats: counts, queries: qs.length, needsLocal: m.script && !p.l, errors };
}

export default async function handler(req, res) {
  const kind = String(req.query?.kind || "");
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 26000);
  try {
    // ── Public market data ──
    if (["quotes", "fund", "long", "nav", "disc", "val", "phist"].includes(kind)) {
      const syms = symbolsOf(req.query.symbols).slice(0, kind === "phist" ? 25 : 150);
      if (!syms.length) { res.status(400).json({ error: "symbols query param required" }); return; }
      const run = { quotes, long: longs, nav: navs, disc: discs, val: vals, fund: fetchFundamentals, phist: stockHistories }[kind];
      const { out, errors } = await run(syms, ctl.signal);
      const ok = Object.keys(out).length;
      res.setHeader("Cache-Control", ok ? (kind === "quotes" ? "s-maxage=300, stale-while-revalidate=900" : kind === "phist" ? "s-maxage=43200, stale-while-revalidate=86400" : "s-maxage=14400, stale-while-revalidate=43200") : "s-maxage=60");
      res.status(200).json({ [kind]: out, errors, fetchedAt: Date.now() });
      return;
    }
    if (kind === "links") {
      const syms = symbolsOf(req.query.symbols);
      if (!syms.length) { res.status(400).json({ error: "symbols query param required" }); return; }
      const out = await linksFor(syms, ctl.signal);
      res.setHeader("Cache-Control", out.complete ? "s-maxage=86400, stale-while-revalidate=604800" : "s-maxage=300");
      res.status(200).json({ ...out, fetchedAt: Date.now() });
      return;
    }
    if (kind === "news") {
      const t = String(req.query.t || "").toUpperCase();
      if (!TICKER_RE.test(t) || !req.query.n) { res.status(400).json({ error: "t (ticker) and n (name) required" }); return; }
      const out = await news({ t, n: s80(req.query.n), l: s80(req.query.l), ls: s80(req.query.ls), a: String(req.query.a || "").slice(0, 300), x: String(req.query.x || "").slice(0, 160) }, ctl.signal);
      res.setHeader("Cache-Control", out.errors.length ? "s-maxage=120" : "s-maxage=1800, stale-while-revalidate=3600");
      res.status(200).json(out);
      return;
    }
    if (kind === "filings" || kind === "results") {
      const names = namesOf(req.query.names);
      if (!names.length) { res.status(400).json({ error: "names must be a JSON list of [ticker, name, …]" }); return; }
      const out = await (kind === "filings" ? filingsFor : resultsFor)(names, ctl.signal);
      const bad = Object.values(out).filter(f => f.error || (f.note && f.note !== "not an SEC filer")).length;
      res.setHeader("Cache-Control", bad ? "s-maxage=180" : kind === "filings" ? "s-maxage=1800, stale-while-revalidate=3600" : "s-maxage=21600, stale-while-revalidate=43200");
      res.status(200).json({ [kind]: out, at: Date.now() });
      return;
    }
    if (kind === "lookup") {
      const sym = String(req.query.symbol || "").toUpperCase().trim();
      if (!SYM_RE.test(sym)) { res.status(400).json({ error: "symbol required" }); return; }
      try {
        const j = await yahooJson(`/v8/finance/chart/${encodeURIComponent(sym)}?range=5d&interval=1d`, { signal: ctl.signal });
        const meta = j?.chart?.result?.[0]?.meta;
        if (!meta) throw new Error(j?.chart?.error?.description || "not found");
        res.setHeader("Cache-Control", "s-maxage=86400");
        res.status(200).json({ symbol: sym, name: meta.longName || meta.shortName || null, currency: meta.currency || null,
          exchange: meta.fullExchangeName || meta.exchangeName || null, type: meta.instrumentType || null, price: meta.regularMarketPrice ?? null });
      } catch (e) {
        res.status(404).json({ error: /404|not found|No data/i.test(e.message) ? "Yahoo doesn't know that ticker — check the suffix (e.g. 7203.T, D05.SI, 0005.HK)" : e.message });
      }
      return;
    }

    // ── Private: your Gloomberg data ──
    res.setHeader("Cache-Control", "no-store");
    if (!authorised(req)) { res.status(401).json({ error: "app key missing or wrong — enter it in Macro → Setup" }); return; }
    if (!supabaseConfigured()) { res.status(500).json({ error: "SUPABASE_SECRET_KEY is not set in Vercel" }); return; }
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const id = String(req.query.id || "");

    if (kind === "list") {
      const [cov, alerts] = await Promise.all([loadCoverage(), recentWatchAlerts(7)]);
      res.status(200).json({ ...cov, alerts, at: Date.now() });
      return;
    }
    if (kind === "item") {
      if (req.method === "POST") { res.status(200).json({ item: await addItem(body) }); return; }
      if (req.method === "PATCH" && id) { res.status(200).json({ item: await updateItem(id, body) }); return; }
      if (req.method === "DELETE" && id) { res.status(200).json(await removeItem(id)); return; }
    }
    if (kind === "restore" && req.method === "POST") { res.status(200).json({ item: await restoreItem(body.snapshot, body.notes) }); return; }
    if (kind === "fhist") {
      const rec = (await kvGet("watch_fpe"))?.value?.s || {};
      res.status(200).json({ fhist: Object.fromEntries(Object.entries(rec).map(([k, pts]) => [k, fpeHistory(pts)]).filter(([, h]) => h)), at: Date.now() });
      return;
    }
    if (kind === "meta" && req.method === "POST") { res.status(200).json({ meta: await setMeta(body.patches) }); return; }
    if (kind === "desk" && req.method === "POST") { res.status(200).json(await syncDesk(body.desk)); return; }
    if (kind === "prefs" && req.method === "POST") { res.status(200).json({ prefs: await setPrefs(body) }); return; }
    res.status(400).json({ error: `unknown request "${req.method} ${kind}"` });
  } catch (e) {
    res.status(/already on|required|not in Yahoo|Nothing to restore/.test(e.message) ? 400 : /Not found|Not on the watchlist/.test(e.message) ? 404 : 500).json({ error: e.message });
  } finally {
    clearTimeout(timer);
  }
}
