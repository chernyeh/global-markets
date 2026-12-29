// Reading a brief's text: citation markers, the articles a bullet cites, and the tickers
// it names with their day's move. Drawn by components/BriefRenderer.jsx.
import { ask } from "./api.js";

// ─── Citation markers ─────────────────────────────────────────────────────────
// Models are told to cite with [REF:N], but they drift: lowercase [Ref:3],
// parentheses (REF: 3,4), "article" phrasing (article 3), the un-substituted
// placeholder [REF:N], or a bare trailing "Ref: 3". Match all of these so they
// get stripped from the rendered text and parsed for links — one shared pattern
// keeps every briefing tab consistent.
const CITE_RE = /[[(]\s*(?:refs?|articles?)\b\s*:?\s*[\dnm]+(?:\s*(?:,|&|and)\s*[\dnm]+)*\s*[\])]|\brefs?\.?\s*:\s*[\dnm]+(?:\s*(?:,|&|and)\s*[\dnm]+)*/gi;

// Remove every citation marker from a string.
export function stripRefs(s) {
  return (s || "").replace(CITE_RE, "").replace(/\s{2,}/g, " ").trim();
}

// ─── REF-link resolver ────────────────────────────────────────────────────────
export function findLinksForBullet(bulletText, articles) {
  if (!articles?.length || !bulletText) return [];
  const cites = bulletText.match(CITE_RE);
  if (cites) {
    const nums = cites.join(" ").match(/\d+/g);
    if (nums) {
      const arts = nums.map(n=>articles[parseInt(n,10)]).filter(Boolean);
      if (arts.length) return arts;
    }
  }
  const words = bulletText.toLowerCase().replace(/[^a-z0-9\s]/g," ").split(/\s+/).filter(w=>w.length>4);
  return articles
    .map(a=>{
      const haystack=((a.translatedTitle||a.title)+" "+(a.source||"")).toLowerCase();
      const hits=words.filter(w=>haystack.includes(w)).length;
      return {art:a,score:hits};
    })
    .filter(x=>x.score>=2).sort((a,b)=>b.score-a.score).slice(0,3).map(x=>x.art);
}

// ─── Stock quote helpers ──────────────────────────────────────────────────────
const QUOTE_CACHE = {};
const QUOTE_TTL = 5 * 60 * 1000;

export const SKIP_TICKERS = new Set([
  "REF","US","EU","UK","HK","JP","CN","KR","TW","IN","AU","DE","SG","CA","IL","IR","ME",
  "USD","EUR","GBP","JPY","CNY","SGD","HKD","AUD","CAD","KRW","TWD","INR","SAR","AED",
  "GDP","CEO","CFO","CTO","IPO","ETF","ESG","AI","API","EPS","QOQ","YOY","MOM","PE",
  "FED","ECB","IMF","BOJ","RBI","MAS","PBOC","BOK","RBA","BOC","SNB","BOE",
  "NYSE","NASDAQ","HKEX","SGX","TSE","KSE","ASX","BSE","NSE","LSE",
  "OPEC","NATO","UN","WTO","BIS","SWIFT","G7","G20","ASEAN","GCC",
]);

export function extractTickers(text) {
  const re = /\(([A-Z0-9][A-Z0-9.-]{1,8})\)/g;
  const found = new Set();
  let m;
  while ((m = re.exec(text)) !== null) {
    const t = m[1];
    if (!SKIP_TICKERS.has(t)) found.add(t);
  }
  return [...found];
}

export async function fetchQuotes(tickers) {
  if (!tickers.length) return {};
  const now = Date.now();
  const needFetch = tickers.filter(t => !QUOTE_CACHE[t] || now - QUOTE_CACHE[t].ts > QUOTE_TTL);
  const fromCache = Object.fromEntries(
    tickers
      .filter(t => QUOTE_CACHE[t] && now - QUOTE_CACHE[t].ts <= QUOTE_TTL)
      .map(t => [t, QUOTE_CACHE[t].data])
  );
  if (!needFetch.length) return fromCache;
  try {
    const r = await ask(`/api/quote?symbols=${encodeURIComponent(needFetch.join(","))}`);
    if (!r.ok) return fromCache;
    const { quotes = {} } = await r.json();
    const fresh = Object.fromEntries(needFetch.map(t => [t, quotes[t] || null]));
    for (const t of needFetch) QUOTE_CACHE[t] = { data: fresh[t], ts: now };
    return { ...fromCache, ...fresh };
  } catch {
    return fromCache;
  }
}
