// The day's move for the stocks named in a brief: "NVIDIA (NVDA)" gets "+1.5%".
//
// GET /api/quote?symbols=NVDA,0700.HK → { quotes: { NVDA: { pct, price, ccy, name }, … } }
//
// Asks Yahoo through the Supabase relay (api/_relay.js), as the Watchlist's valuations do.
// If that fails, the moves come from the Macro page's price source instead. A symbol Yahoo doesn't
// know is left out. The browser checks the name before showing a move, because a ticker
// written without its exchange can belong to another company.

import { fetchSourceDirect } from "./macro.js";
import { relayJson } from "./_relay.js";

const SYMBOL_RE = /^[A-Z0-9^=.-]{1,15}$/;
const MAX_SYMBOLS = 40;
const FIELDS = "regularMarketChangePercent,regularMarketPrice,shortName,longName,currency";

export function parseQuotes(json) {
  return Object.fromEntries((json?.quoteResponse?.result || []).filter(q => q?.symbol && Number.isFinite(q.regularMarketChangePercent))
    .map(q => [q.symbol, { pct: q.regularMarketChangePercent, price: q.regularMarketPrice ?? null, ccy: q.currency || null, name: q.longName || q.shortName || null }]));
}
export function movesOf(series) {
  const out = {};
  for (const [sym, s] of Object.entries(series || {})) {
    const p = (s.points || []).filter(x => x[1] > 0);
    if (p.length > 1) out[sym] = { pct: (p[p.length - 1][1] / p[p.length - 2][1] - 1) * 100, price: p[p.length - 1][1], ccy: s.currency || null, name: s.name || null };
  }
  return out;
}

export default async function handler(req, res) {
  const symbols = [...new Set(String(req.query.symbols || "").toUpperCase().split(",").map(s => s.trim()).filter(s => SYMBOL_RE.test(s)))].slice(0, MAX_SYMBOLS);
  if (!symbols.length) { res.status(400).json({ error: "symbols query param required" }); return; }
  const signal = AbortSignal.timeout(15000);
  let quotes = null, error = null;
  try {
    const u = `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${symbols.map(encodeURIComponent).join(",")}&fields=${FIELDS}`;
    quotes = parseQuotes(await relayJson(u, { signal, timeoutMs: 6000 }));
  } catch (e) { error = e.message; }
  if (!quotes) {
    try { quotes = movesOf((await fetchSourceDirect("yahoo", symbols, null, signal)).series); }
    catch (e) { error = `${error}; ${e.message}`; }
  }
  if (!quotes) { res.status(502).json({ error: error || "no quotes" }); return; }
  res.setHeader("Cache-Control", Object.keys(quotes).length ? "s-maxage=300, stale-while-revalidate=600" : "s-maxage=60");
  res.status(200).json({ quotes });
}
