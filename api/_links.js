// Which watchlist names follow which part of the market (src/watchLinks.js), measured from
// three years of daily closes and US rates. Public market data only; the answer is worked out
// to the last complete week, so it changes once a week.
import { fetchYahooDaily, fetchSourceDirect } from "./macro.js";
import { despike } from "../src/priceClean.js";
import { LINK_TICKERS, RATES, homeOf, lastWeek, lineOf, measureLinks } from "../src/watchLinks.js";

const clean = s => despike((s?.points || []).filter(p => p[1] > 0));

export async function linksFor(tickers, signal, now = Date.now()) {
  const end = lastWeek(new Date(now).toISOString().slice(0, 10));
  const start = new Date(now - 1150 * 86400000).toISOString().slice(0, 10);
  const ids = [...LINK_TICKERS, ...tickers.flatMap(t => [lineOf(t), homeOf(t)])].filter(Boolean);
  const [px, fr] = await Promise.all([
    fetchYahooDaily(ids, "3y", signal),
    fetchSourceDirect("fred", Object.values(RATES), start, signal).catch(e => ({ series: {}, errors: { fred: e.message } })),
  ]);
  const series = Object.fromEntries(Object.entries(px.series).map(([k, s]) => [k, clean(s)]));
  const rates = Object.fromEntries(Object.entries(RATES).map(([id, src]) => [id, (fr.series[src]?.points || []).filter(p => Number.isFinite(p[1]))]));
  // Whole when every group, every rate and nearly every name could be read; a partial answer
  // is asked for again soon and never replaces a whole one.
  const names = tickers.filter(t => series[lineOf(t)]?.length).length;
  const complete = LINK_TICKERS.every(t => series[t]?.length) && Object.values(rates).every(p => p.length) && names >= tickers.length * 0.9;
  return { end, complete, ...measureLinks({ series, rates, tickers, end }), errors: { ...px.errors, ...fr.errors } };
}
