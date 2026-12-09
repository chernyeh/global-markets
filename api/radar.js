/* global process */
// Change radar endpoint (Watchlist tab → Change radar; src/radarMonitor.js).
//
// Public market data (no personal data; CDN-cached):
//   GET ?kind=universe&m=JP|US|AU     index constituents (api/_universe.js), 12 h
//   GET ?kind=screen&symbols=A,B      1y daily closes reduced to the screen's stats (≤150 symbols), 1 h
//   GET ?kind=closes&symbols=A,B      last 260 daily closes (≤40 symbols) for results reactions, 1 h
//   GET ?kind=bs&symbols=A,B          annual debt, cash, EBITDA, OP, OCF, shares, plus the latest quarterly
//                                     (or half-yearly) debt and cash — keys Q… (Yahoo fundamentals
//                                     timeseries, ≤25 symbols), 24 h. Used by both Watchlist views.
//   GET ?kind=changes&t=&n=&nl=       Google News over 12 months for change events (English, plus
//                                     Japanese for Tokyo listings), only headlines naming the company, 6 h
// Private (header x-gm-key = GM_APP_KEY):
//   GET  ?kind=state                  the radar's own state (gm_kv radar_state): change events,
//                                     decisions, drivers you set, when names were first flagged, names
//                                     you moved to a list or removed, and the weighting preset
//   POST ?kind=state                  { ev?, dec?, exp?, seen?, pin?, hide? } — each { TICKER: value | null },
//                                     merged; cfg? { weights } for settings

import { fetchSourceDirect, get } from "./macro.js";
import { supabaseConfigured, kvGet, kvSet } from "./_supabase.js";
import { loadUniverse, UNIVERSE_SOURCES } from "./_universe.js";
import { screenStats, closesOf } from "../src/radarCalc.js";
import { MARKETS, marketOf, coreName, matchTerms, termRegex, gnUrl } from "../src/data/watchMarkets.js";
import { parseRss } from "../src/macroSpeech.js";

export const config = { maxDuration: 30 };

const authorised = req => !!process.env.GM_APP_KEY && req.headers?.["x-gm-key"] === process.env.GM_APP_KEY;
const SYM_RE = /^[A-Za-z0-9^=.&-]{1,20}$/;
const TICKER_RE = /^[A-Z0-9^=.&-]{1,20}$/;
const symbolsOf = (q, max) => [...new Set(String(q || "").split(",").map(s => s.trim()).filter(s => SYM_RE.test(s)))].slice(0, max);
const s80 = v => (v ? String(v).slice(0, 80) : "");
const UA = "GlobalMarketsWire/1.0 (change radar)";

async function prices(symbols, signal, reduce) {
  const out = {}, errors = {};
  for (let i = 0; i < symbols.length; i += 100) {
    const r = await fetchSourceDirect("yahoo", symbols.slice(i, i + 100), null, signal);
    for (const [sym, s] of Object.entries(r.series || {})) {
      const v = reduce(s);
      if (v) out[sym] = v; else errors[sym] = "too few prices";
    }
    Object.assign(errors, r.errors || {});
  }
  return { out, errors };
}

// Yahoo's fundamentals timeseries (no cookie or crumb needed), one call per symbol.
const BS_TYPES = ["TotalDebt", "CashCashEquivalentsAndShortTermInvestments", "CashAndCashEquivalents", "EBITDA", "NormalizedEBITDA",
  "OperatingIncome", "OperatingCashFlow", "OrdinarySharesNumber", "TotalLiabilitiesNetMinorityInterest"];
// The latest interim balance sheet (quarter in Japan, the US and the UK; half-year in Australia and Hong Kong).
// Total liabilities proves a balance sheet exists when Yahoo has no debt line at all (a company with
// no borrowings, e.g. Nintendo): then debt is taken as nil.
const BS_QUARTERLY = ["TotalDebt", "CashCashEquivalentsAndShortTermInvestments", "CashAndCashEquivalents", "TotalLiabilitiesNetMinorityInterest"];
async function balanceSheets(symbols, signal) {
  const out = {}, errors = {};
  const p2 = Math.floor(Date.now() / 1000), p1 = p2 - 6 * 365 * 86400;
  let i = 0;
  const worker = async () => {
    while (i < symbols.length) {
      const sym = symbols[i++];
      try {
        const types = [...BS_TYPES.map(t => `annual${t}`), ...BS_QUARTERLY.map(t => `quarterly${t}`)];
        const url = `https://query2.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/${encodeURIComponent(sym)}?type=${types.join(",")}&period1=${p1}&period2=${p2}`;
        const j = await (await get(url, { signal, timeoutMs: 9000, headers: { Accept: "application/json" } })).json();
        const rows = {};
        let ccy = null;
        for (const res of j?.timeseries?.result || []) {
          const t = res.meta?.type?.[0];
          const vals = (res[t] || []).filter(Boolean).map(x => { ccy = ccy || x.currencyCode || null; return { d: x.asOfDate, v: x.reportedValue?.raw ?? null }; }).filter(x => x.d && x.v !== null);
          if (vals.length) rows[t.replace(/^annual/, "").replace(/^quarterly/, "Q")] = vals;
        }
        if (Object.keys(rows).length) out[sym] = { rows, ccy }; else errors[sym] = "no annual figures";
      } catch (e) { errors[sym] = e.name === "AbortError" ? "timeout" : e.message; }
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return { out, errors };
}

// Change keywords. English: management, shareholders, strategy, capital, bids,
// policy — over 12 months; results and guidance over 4 months (for Rule 10).
// Japanese (Tokyo listings): the same in the press's own words.
const EN_CHANGE = '(CEO OR "chief executive" OR CFO OR chairman OR president OR activist OR stake OR "proxy fight" OR "strategic review" OR restructuring OR "spin-off" OR divest OR buyback OR "medium-term plan" OR takeover OR "tender offer" OR bid OR tariff OR regulator)';
const EN_RESULTS = '(results OR earnings OR guidance OR forecast OR outlook OR "profit warning")';
const JA_CHANGE = "(社長 OR 代表取締役 OR CEO OR アクティビスト OR 物言う株主 OR 大量保有 OR 株主提案 OR 中期経営計画 OR 構造改革 OR 自社株買い OR 政策保有株 OR TOB OR 買収 OR 上方修正 OR 下方修正 OR 業績予想 OR 決算)";

async function changeNews(p, signal) {
  const m = marketOf(p.t);
  const core = p.n ? coreName(p.n) : null;
  const english = m.hl.startsWith("en") ? m : MARKETS[""];
  const qs = [];
  if (core) {
    qs.push({ url: gnUrl(`"${core.replace(/"/g, "")}" ${EN_CHANGE} when:1y`, english), lang: "en", kind: "change" });
    qs.push({ url: gnUrl(`"${core.replace(/"/g, "")}" ${EN_RESULTS} when:120d`, english), lang: "en", kind: "results" });
  }
  if (p.nl && m.script) qs.push({ url: gnUrl(`"${p.nl.replace(/"/g, "")}" ${JA_CHANGE} when:1y`, m), lang: m.hl, kind: "change" });
  if (!qs.length) return { items: [], errors: ["no name to search"] };
  const re = termRegex(matchTerms({ ticker: p.t, name: p.n || "", local: p.nl || null }));
  const errors = [], lists = [];
  const read = async url => {
    const r = await fetch(url, { signal, headers: { "User-Agent": UA, Accept: "application/rss+xml,application/xml" } });
    const xml = await r.text();
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    if (!/<rss[\s>]|<channel[\s>]/i.test(xml)) throw new Error("not a feed (Google News may be throttling)");
    return xml;
  };
  await Promise.all(qs.map(async q => {
    try {
      let xml;
      try { xml = await read(q.url); } catch { await new Promise(r => setTimeout(r, 1500)); xml = await read(q.url); }
      lists.push(parseRss(xml).filter(it => !re || re.test(it.title))
        .map(it => ({ title: it.title.slice(0, 200), link: it.link, outlet: it.outlet, ts: it.ts, d: it.date, lang: q.lang === "en" ? "en" : "local", kind: q.kind })));
    } catch (e) { errors.push(`${q.lang} ${q.kind}: ${e.message}`); }
  }));
  // One entry per headline (the same story can come back from two queries), newest first.
  const seen = new Set(), items = [];
  for (const it of lists.flat().sort((a, b) => b.ts - a.ts)) {
    const k = it.title.toLowerCase().replace(/\W+/g, " ").trim().slice(0, 80);
    if (seen.has(k)) continue;
    seen.add(k); items.push(it);
  }
  return { items: items.slice(0, 60), errors, queries: qs.length };
}

// ─── The radar's own state (gm_kv radar_state) ──────────────────────────────
const STATE_KEY = "radar_state";
const PARTS = ["ev", "dec", "exp", "seen", "pin", "hide"];
const WEIGHTS = new Set(["materiality", "evidence", "reform", "turnaround"]);
const isDay = v => /^\d{4}-\d{2}-\d{2}$/.test(v || "");
const MAX_BYTES = 900000;
const clip = (v, n) => (v === null || v === undefined ? null : String(v).slice(0, n));

function cleanPart(part, v) {
  if (v === null) return null;
  if (part === "ev") {
    return { at: Number(v.at) || Date.now(), n: Math.min(999, Number(v.n) || 0), err: clip(v.err, 200),
      items: (Array.isArray(v.items) ? v.items : []).slice(0, 12).map(e => ({
        d: /^\d{4}-\d{2}-\d{2}$/.test(e.d) ? e.d : null, cat: clip(e.cat, 12), dir: Math.sign(Number(e.dir) || 0), mat: Math.min(3, Math.max(1, Number(e.mat) || 1)),
        what: clip(e.what, 160), conf: !!e.conf, n: Math.min(20, Number(e.n) || 1), title: clip(e.title, 200), link: clip(e.link, 600), outlet: clip(e.outlet, 60),
      })).filter(e => e.d && e.cat) };
  }
  if (part === "dec") {
    const d = ["add", "watch", "pass"].includes(v.d) ? v.d : null;
    return d ? { d, at: clip(v.at, 10), why: clip(v.why, 400), review: /^\d{4}-\d{2}-\d{2}$/.test(v.review || "") ? v.review : null } : null;
  }
  if (part === "exp") return (Array.isArray(v) ? v : []).slice(0, 3).map(x => ({ id: clip(x.id, 20), s: Number(x.s) < 0 ? -1 : 1 })).filter(x => x.id);
  if (part === "seen") return { d: clip(v.d, 10), tier: clip(v.tier, 12), px: Number.isFinite(Number(v.px)) ? Number(v.px) : null };
  // Names you put on a list (watching or traps) or took off the radar, with the date and your reason.
  if (part === "pin") return ["watching", "trap"].includes(v.list) ? { list: v.list, at: isDay(v.at) ? v.at : null, why: clip(v.why, 300) } : null;
  if (part === "hide") return { at: isDay(v.at) ? v.at : null, why: clip(v.why, 300) };
  return null;
}

async function patchState(body) {
  const cur = (await kvGet(STATE_KEY))?.value || {};
  for (const part of PARTS) {
    const patch = body?.[part];
    if (!patch || typeof patch !== "object") continue;
    const into = { ...(cur[part] || {}) };
    for (const [t, v] of Object.entries(patch).slice(0, 600)) {
      const k = String(t).toUpperCase();
      if (!TICKER_RE.test(k)) continue;
      const c = cleanPart(part, v);
      if (c === null || (Array.isArray(c) && !c.length)) delete into[k]; else into[k] = c;
    }
    cur[part] = into;
  }
  // Settings (not per name).
  if (body?.cfg && typeof body.cfg === "object") {
    cur.cfg = { ...(cur.cfg || {}) };
    if (WEIGHTS.has(body.cfg.weights)) cur.cfg.weights = body.cfg.weights;
  }
  // Keep under the size cap: drop the oldest scans first (they are re-run anyway).
  let json = JSON.stringify(cur);
  if (json.length > MAX_BYTES && cur.ev) {
    const order = Object.entries(cur.ev).sort((a, b) => a[1].at - b[1].at).map(([k]) => k);
    while (json.length > MAX_BYTES && order.length) { delete cur.ev[order.shift()]; json = JSON.stringify(cur); }
  }
  cur.savedAt = Date.now();
  await kvSet(STATE_KEY, cur);
  return cur;
}

export default async function handler(req, res) {
  const kind = String(req.query?.kind || "");
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 26000);
  try {
    if (kind === "universe") {
      const m = String(req.query.m || "").toUpperCase();
      if (!UNIVERSE_SOURCES[m]) { res.status(400).json({ error: "m must be JP, US or AU" }); return; }
      const u = await loadUniverse(m, ctl.signal);
      res.setHeader("Cache-Control", u.names.length ? "s-maxage=43200, stale-while-revalidate=604800" : "s-maxage=300");
      res.status(u.names.length ? 200 : 502).json({ ...u, fetchedAt: Date.now() });
      return;
    }
    if (kind === "screen" || kind === "closes" || kind === "bs") {
      const max = kind === "screen" ? 150 : kind === "closes" ? 40 : 25;
      const syms = symbolsOf(req.query.symbols, max);
      if (!syms.length) { res.status(400).json({ error: "symbols query param required" }); return; }
      const { out, errors } = kind === "bs" ? await balanceSheets(syms, ctl.signal)
        : await prices(syms, ctl.signal, kind === "screen" ? screenStats : s => closesOf(s, 260));
      const ok = Object.keys(out).length;
      res.setHeader("Cache-Control", !ok ? "s-maxage=60" : kind === "bs" ? "s-maxage=86400, stale-while-revalidate=604800" : "s-maxage=3600, stale-while-revalidate=21600");
      res.status(200).json({ [kind]: out, errors, fetchedAt: Date.now() });
      return;
    }
    if (kind === "changes") {
      const t = String(req.query.t || "").toUpperCase();
      if (!TICKER_RE.test(t) || !(req.query.n || req.query.nl)) { res.status(400).json({ error: "t (ticker) and n or nl (name) required" }); return; }
      const out = await changeNews({ t, n: s80(req.query.n), nl: s80(req.query.nl) }, ctl.signal);
      res.setHeader("Cache-Control", out.errors.length ? "s-maxage=120" : "s-maxage=21600, stale-while-revalidate=43200");
      res.status(200).json(out);
      return;
    }

    // ── Private: the radar's state ──
    res.setHeader("Cache-Control", "no-store");
    if (!authorised(req)) { res.status(401).json({ error: "app key missing or wrong — enter it in Macro → Setup" }); return; }
    if (!supabaseConfigured()) { res.status(500).json({ error: "SUPABASE_SECRET_KEY is not set in Vercel" }); return; }
    if (kind === "state" && req.method === "GET") { res.status(200).json({ state: (await kvGet(STATE_KEY))?.value || {} }); return; }
    if (kind === "state" && req.method === "POST") {
      const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
      res.status(200).json({ state: await patchState(body) });
      return;
    }
    res.status(400).json({ error: `unknown request "${req.method} ${kind}"` });
  } catch (e) {
    res.status(500).json({ error: e.message });
  } finally {
    clearTimeout(timer);
  }
}
