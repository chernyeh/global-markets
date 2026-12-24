// Results reactions for the watchlist and holdings (?kind=results in api/watch.js): the
// latest report's headlines from Google News, and what the shares did against their index.
// src/resultsCheck.js holds the logic. Nothing here is private: names arrive in the request.

import { fetchSourceDirect } from "./macro.js";
import { parseRss } from "../src/macroSpeech.js";
import { matchTerms, termRegex, gnUrl, marketOf } from "../src/data/watchMarkets.js";
import { searchesFor, plain } from "../src/filings.js";
import { closesOf } from "../src/radarCalc.js";
import { RESULT_WORDS, RESULTS_DAYS, resultHeadlines, latestEvent, reaction, verdictOf } from "../src/resultsCheck.js";

async function headlines(p, signal) {
  const re = termRegex(matchTerms({ ticker: p.t, name: plain(p.n), local: p.l, localShort: p.ls, aliases: p.a.map(plain) }));
  const lists = await Promise.all(searchesFor(p, RESULT_WORDS, RESULTS_DAYS).map(async s => {
    const r = await fetch(gnUrl(s.q, s.m), { signal: AbortSignal.any([signal, AbortSignal.timeout(9000)]), headers: { "User-Agent": "GlobalMarketsWire/1.0 (results)", Accept: "application/rss+xml" } });
    if (!r.ok) throw new Error(`Google News HTTP ${r.status}`);
    const xml = await r.text();
    if (!/<rss[\s>]|<channel[\s>]/i.test(xml)) throw new Error("Google News did not return a feed (may be throttling)");
    return parseRss(xml).map(it => ({ ...it, lang: s.lang }));
  }));
  return resultHeadlines(lists.flat(), re, p.t);
}

export async function resultsFor(names, signal) {
  const out = {};
  const bench = p => p.b || marketOf(p.t).bench;
  const px = fetchSourceDirect("yahoo", [...new Set(names.flatMap(p => [p.t, bench(p)]).filter(Boolean))], null, signal).then(r => r.series || {}, () => ({}));
  let i = 0;
  const worker = async () => {
    while (i < names.length) {
      const p = names[i++];
      try {
        const ev = latestEvent(await headlines(p, signal));
        if (!ev) { out[p.t] = { none: true }; continue; }
        const s = await px;
        const r = reaction(closesOf(s[p.t]), closesOf(s[bench(p)]), ev.d);
        out[p.t] = { ...ev, r, bench: bench(p), verdict: verdictOf(ev.dir, r) };
      } catch (e) { out[p.t] = { error: e.name === "TimeoutError" || e.name === "AbortError" ? "timeout" : e.message }; }
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return out;
}
