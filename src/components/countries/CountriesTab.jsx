import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import Tip from "../macro/Tip.jsx";
import { C, MONO, SERIF, card, kickerStyle, smallMono, chipBtn, inputStyle, useFs, useNarrow } from "../macro/macroStyles.js";
import { fmtPct, fmtPp, fmtBig, fmtDayY, ok } from "../watch/watchFormat.js";
import { timeAgo } from "../helpers.jsx";
import { SK, sGet, sSet } from "../../storage.js";
import { isStale } from "../../watchCalc.js";
import { COUNTRY_ETFS, US_BOND_ETFS, REGIONS, TYPES, BOND_TYPES, FEE_SRC, FEES_CHECKED } from "../../data/countryEtfs.js";
import { ASIA_ETFS, EXCHANGES } from "../../data/asiaEtfs.js";
import { US_CEFS, CEF_TYPES } from "../../data/usCefs.js";
import { LSE_FUNDS } from "../../data/londonFunds.js";
import { DOMS, DOM_ORDER, TIERS, ESTATE_NOTE, CEF_WHT, DOM_CHECKED } from "../../data/domicile.js";
import { peOk, peCheck, rangeOf, PE_MIN, PE_MAX, EPS_JUMP } from "../../valuation.js";

// 🌐 Countries tab, in two views (the same table each time):
//  · US-listed — the Carson-style country ETF table plus regional funds, a
//    curated set of US bond ETFs and, as an option, US closed-end funds (CEFs)
//    with their premium/discount to NAV; price return in USD.
//  · For SG investors — listed funds for a Singapore-based investor: ETFs on
//    SGX, HKEX, TSE and LSE (Irish UCITS), and closed-end funds (S-REITs and
//    business trusts, HK REITs, London investment companies), each tagged
//    with its domicile — which, not the exchange, decides withholding and
//    estate tax (src/data/domicile.js). Price return in each trading currency.
// Returns for the day, week, month, quarter and year to date, tinted
// green/red by size within each column. Sort by any column; filter by
// structure (ETF / CEF), asset (stocks / bonds), fund type, bond segment,
// region, exchange, domicile or a search; group by region, country, asset,
// structure or exchange. Valuation against each fund's own history: P/E for
// equity ETFs, P/NAV for closed-end funds, and a RANGE bar of where each sits
// in its 1- or 3-year band (src/valuation.js). Yield and fee sit quietly at the end. Prices and fees
// reuse the Watchlist's public endpoints (/api/watch kind=quotes and
// kind=fund) — no app key, no personal data.

const VIEWS = [
  { id: "us", label: "US-listed", more: " · ETFs & CEFs" },
  { id: "asia", label: "For SG investors", more: " · SGX, HKEX, TSE, LSE" },
];

const CFG = {
  us: {
    id: "us", list: [...COUNTRY_ETFS, ...US_BOND_ETFS, ...US_CEFS], cacheKey: SK.countryQuotes, viewKey: SK.countryView,
    title: "COUNTRY ETF PERFORMANCE", titleAll: "US-LISTED FUND PERFORMANCE", sub: "Price return in USD", bench: true, label: "US-listed fund performance",
    view: { asset: "equity", struct: "etf", dom: "all", regions: [], type: "core", btype: "all", exch: [], groupBy: "none", rel: false, sort: { k: "chg1d", dir: -1 } },
  },
  asia: {
    id: "asia", list: [...ASIA_ETFS, ...LSE_FUNDS], cacheKey: SK.asiaQuotes, viewKey: SK.asiaView, sg: true,
    title: "LISTED FUNDS FOR SINGAPORE INVESTORS", sub: "Price return in each fund's trading currency", bench: false, label: "Listed funds for Singapore investors",
    view: { asset: "all", struct: "all", dom: "all", regions: [], type: "all", btype: "all", exch: [], groupBy: "exchange", rel: false, sort: { k: "chg1d", dir: -1 } },
  },
};

export default function CountriesTab() {
  const narrow = useNarrow();
  const [sub, setSub] = useState("us");
  useEffect(() => { sGet(SK.countrySub).then(v => { if (VIEWS.some(x => x.id === v)) setSub(v); }); }, []);
  const choose = v => { setSub(v); sSet(SK.countrySub, v); };
  return (
    <>
      <div style={{ display: "flex", marginBottom: 14, background: "#fff", border: "1px solid #e8e2d6", borderRadius: 8, overflow: "hidden", maxWidth: 1000 }}>
        {VIEWS.map(v => (
          <button key={v.id} onClick={() => choose(v.id)}
            style={{ fontFamily: "'DM Mono',monospace", fontSize: 11, padding: "8px 18px", border: "none", flex: 1,
              borderBottom: sub === v.id ? "2px solid #c0392b" : "2px solid transparent",
              background: sub === v.id ? "#fdecea" : "none", color: sub === v.id ? "#c0392b" : "#555",
              fontWeight: sub === v.id ? 600 : 400, cursor: "pointer", transition: "all 0.15s" }}>
            {v.label}{!narrow && v.more}
          </button>
        ))}
      </div>
      <EtfTable key={sub} cfg={CFG[sub]} onSg={() => choose("asia")} />
    </>
  );
}

const QUOTES_MS = 10 * 60 * 1000, FUND_MS = 12 * 60 * 60 * 1000;
const COLS = [
  { k: "chg1d", label: "1D", tip: { t: "Daily", d: "Latest session's close against the previous close (during a session, the latest price)." } },
  { k: "wtd", label: "WTD", tip: { t: "Week to date", d: "Against the last close before this week began (Monday)." } },
  { k: "mtd", label: "MTD", tip: { t: "Month to date", d: "Against the last close of the previous month." } },
  { k: "qtd", label: "QTD", tip: { t: "Quarter to date", d: "Against the last close of the previous quarter." } },
  { k: "ytd", label: "YTD", tip: { t: "Year to date", d: "Against the last close of the previous year." } },
  { k: "chg1y", label: "1Y", tip: { t: "One year", d: "Against the close a year ago — the start of Yahoo's one-year daily history (about 252 sessions). Blank for a fund with under a year of prices." } },
  { k: "chg3y", label: "3Y", tip: { t: "Three years", d: ["Cumulative price change over three years — not annualised", "From weekly closes (Yahoo, five years of history), refreshed twice a day", "Blank for a fund with under three years of prices"] } },
];
const HOME_CCY = { SGX: "SGD", HKEX: "HKD", TSE: "JPY", LSE: "GBP" };
// Rough USD rates, used only to apply the $1m-a-day "thin" test to funds that
// trade in other currencies — not for any figure shown.
// Rates to the dollar, fetched with the prices, for a reported NAV in another currency than the price.
const FX_SYMS = ["GBPUSD=X", "SGDUSD=X", "HKDUSD=X", "EURUSD=X", "JPYUSD=X"];
const USD_PER = { USD: 1, SGD: 0.77, HKD: 0.128, JPY: 0.0066, CNY: 0.14, GBP: 1.33, EUR: 1.16 };
// London prices come from Yahoo in pence (GBp); the quotes are already in pounds.
const major = c => (c === "GBp" ? "GBP" : c);

// A region of our own on top of Carson's labels: every Asia-Pacific market but
// Japan, developed and emerging. MSCI's AC Asia Pacific ex Japan leaves out
// Vietnam (frontier); it is in here as an Asia-Pacific market.
const APXJ = "Asia-Pac ex Japan";
const APXJ_TIP = "Every Asia-Pacific market except Japan: Australia, New Zealand, Hong Kong and Singapore, plus emerging Asia (China, India, Korea, Taiwan, ASEAN) and Vietnam. MSCI's AC Asia Pacific ex Japan index leaves out Vietnam (frontier).";
const APXJ_TIP_REGIONAL = { us: " Regional funds: AAXJ and AIA (Asia ex Japan), EPP (developed Pacific ex Japan), EEMA and GMF (emerging Asia).", asia: " Includes the Asia ex Japan REIT, ASEAN and Asian credit funds." };
// Regional funds belong by their own region or the further regions they list
// (`zones`); single-market funds (and bond funds, by the market they lend to) by place.
const inApxj = r => r.r === APXJ || !!r.zones?.includes(APXJ)
  || (r.k !== "regional" && (r.geo || r.c) !== "Japan" && (r.r === "Dev. Asia-Pac" || r.r === "EM Asia-Pac" || r.c === "Vietnam"));
const inRegions = (r, sel) => !sel.length || sel.some(rg => (rg === APXJ ? inApxj(r) : r.r === rg || !!r.zones?.includes(rg)));
// The find box types in the same face and size as the fund names it searches.
const searchFont = fs => ({ fontFamily: SERIF, fontSize: fs(12.5), padding: "2px 8px" });

const isBond = r => r.a === "bond";
const isCef = r => r.s === "cef";
const typeInfo = r => (isBond(r) ? BOND_TYPES : isCef(r) ? CEF_TYPES : TYPES).find(t => t.id === r.k);
const typeLabel = r => typeInfo(r)?.label || r.k;
// A country's funds on one exchange (US-listed funds have no exchange field).
const mkt = r => `${r.xc || ""}|${r.c}`;
const ccyOf = r => major(r.q?.currency || r.fd?.ccy || r.ccy || "USD");
const TIER_C = { clean: C.green, caution: C.amber, avoid: C.red };
const domTier = r => DOMS[r.dom]?.tier;
const domLine = d => (DOMS[d] ? `Domicile ${DOMS[d].name} (${d}) — US dividends inside the fund: ${DOMS[d].us}; paid out to Singapore: ${DOMS[d].out}; estate tax: ${DOMS[d].estate}` : null);

async function getJson(url) {
  const r = await fetch(url);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}

// The endpoint takes up to 150 symbols a call; the lists go out in chunks of
// 100, side by side, and the answers are merged.
const chunks = (a, n = 100) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
async function fetchAll(kind, symbols) {
  const res = await Promise.allSettled(chunks(symbols).map(c => getJson(`/api/watch?kind=${kind}&symbols=${c.map(encodeURIComponent).join(",")}`)));
  const out = {};
  let at = 0, err = null;
  for (const r of res) {
    if (r.status === "fulfilled") { Object.assign(out, r.value[kind] || {}); at = Math.max(at, r.value.fetchedAt || 0); }
    else err = r.reason?.message || "failed";
  }
  if (!Object.keys(out).length && err) throw new Error(err);
  return { out, at: at || Date.now() };
}

// Prices every 10 minutes while the tab is open (the CDN holds them 5); fees,
// assets, yield, volume, the 3-year change and reported NAVs twice a day. The last answer is
// kept in this browser so the table draws at once on the next visit. extraSyms ride along with
// the prices (daily NAV series, FX); rnavSyms are the closed-end funds with no daily NAV.
// histSyms: the funds whose valuation history is asked for — closed-end funds with a daily
// NAV (kind=disc) and equity ETFs (kind=val, the recorded P/E).
function useEtfData(symbols, cacheKey, extraSyms = [], rnavSyms = [], histSyms = { disc: [], val: [] }) {
  const [quotes, setQuotes] = useState({});
  const [fund, setFund] = useState({});
  const [long, setLong] = useState({});
  const [rnav, setRnav] = useState({});
  const [hist, setHist] = useState({ disc: {}, val: {} });
  const [meta, setMeta] = useState({ qAt: null, fAt: null, qErr: null, fErr: null, lErr: null, loading: false, loaded: false });
  const fAtRef = useRef(0), lAtRef = useRef(0), nAtRef = useRef(0), hAtRef = useRef(0);

  const loadQuotes = useCallback(async () => {
    setMeta(m => ({ ...m, loading: true }));
    try {
      const { out, at } = await fetchAll("quotes", [...symbols, ...extraSyms]);
      setQuotes(out);
      setMeta(m => ({ ...m, qAt: at, qErr: Object.keys(out).length ? null : "Yahoo returned no prices", loading: false, loaded: true }));
      const prev = (await sGet(cacheKey)) || {};
      sSet(cacheKey, { ...prev, quotes: out, qAt: at });
    } catch (e) { setMeta(m => ({ ...m, qErr: e.message, loading: false })); }
  }, [symbols, cacheKey, extraSyms]);

  const loadFund = useCallback(async () => {
    try {
      const { out, at } = await fetchAll("fund", symbols);
      fAtRef.current = at;
      setFund(out);
      setMeta(m => ({ ...m, fAt: at, fErr: Object.keys(out).length ? null : "Yahoo returned no fund data" }));
      const prev = (await sGet(cacheKey)) || {};
      sSet(cacheKey, { ...prev, fund: out, fAt: at });
    } catch (e) { setMeta(m => ({ ...m, fErr: e.message })); }
  }, [symbols, cacheKey]);

  const loadLong = useCallback(async () => {
    try {
      const { out, at } = await fetchAll("long", symbols);
      lAtRef.current = at;
      setLong(out);
      setMeta(m => ({ ...m, lErr: Object.keys(out).length ? null : "Yahoo returned no history" }));
      const prev = (await sGet(cacheKey)) || {};
      sSet(cacheKey, { ...prev, long: out, lAt: at });
    } catch (e) { setMeta(m => ({ ...m, lErr: e.message })); }
  }, [symbols, cacheKey]);

  const loadNav = useCallback(async () => {
    if (!rnavSyms.length) return;
    try {
      const { out, at } = await fetchAll("nav", rnavSyms);
      nAtRef.current = at;
      setRnav(out);
      const prev = (await sGet(cacheKey)) || {};
      sSet(cacheKey, { ...prev, rnav: out, nAt: at });
    } catch { /* the column shows — for these funds */ }
  }, [rnavSyms, cacheKey]);

  // Valuation history, twice a day like the fees; either half failing leaves the other.
  const loadHist = useCallback(async () => {
    const kinds = ["disc", "val"].filter(k => histSyms[k].length);
    if (!kinds.length) return;
    const got = await Promise.allSettled(kinds.map(k => fetchAll(k, histSyms[k])));
    const next = { disc: {}, val: {} };
    kinds.forEach((k, i) => { if (got[i].status === "fulfilled") next[k] = got[i].value.out; });
    hAtRef.current = Date.now();
    setHist(h => ({ disc: Object.keys(next.disc).length ? next.disc : h.disc, val: Object.keys(next.val).length ? next.val : h.val }));
    const prev = (await sGet(cacheKey)) || {};
    sSet(cacheKey, { ...prev, hist: { disc: Object.keys(next.disc).length ? next.disc : prev.hist?.disc || {}, val: Object.keys(next.val).length ? next.val : prev.hist?.val || {} }, hAt: hAtRef.current });
  }, [histSyms, cacheKey]);

  useEffect(() => {
    let live = true;
    (async () => {
      const c = await sGet(cacheKey);
      if (!live) return;
      if (c?.quotes) { setQuotes(c.quotes); setMeta(m => ({ ...m, qAt: c.qAt || null })); }
      if (c?.fund) { setFund(c.fund); setMeta(m => ({ ...m, fAt: c.fAt || null })); fAtRef.current = c.fAt || 0; }
      loadQuotes();
      // Funds added since the last fetch (the bond list) have no fee or yield yet: fetch again.
      const missing = symbols.some(s => !c?.fund?.[s]) && Date.now() - fAtRef.current > 30 * 60 * 1000;
      if (missing || Date.now() - fAtRef.current > FUND_MS) loadFund();
      // Same for the 3-year change and reported NAVs: a fund missing from the cached answer
      // (added to a list since) is fetched again rather than left blank for 12 hours.
      if (c?.long) { setLong(c.long); lAtRef.current = c.lAt || 0; }
      const missingL = symbols.some(s => !c?.long?.[s]) && Date.now() - lAtRef.current > 30 * 60 * 1000;
      if (missingL || Date.now() - lAtRef.current > FUND_MS) loadLong();
      if (c?.rnav) { setRnav(c.rnav); nAtRef.current = c.nAt || 0; }
      const missingN = rnavSyms.some(s => !c?.rnav?.[s]) && Date.now() - nAtRef.current > 30 * 60 * 1000;
      if (missingN || Date.now() - nAtRef.current > FUND_MS) loadNav();
      if (c?.hist) { setHist({ disc: c.hist.disc || {}, val: c.hist.val || {} }); hAtRef.current = c.hAt || 0; }
      const missingH = histSyms.disc.some(s => !c?.hist?.disc?.[s]) && Date.now() - hAtRef.current > 30 * 60 * 1000;
      if (missingH || Date.now() - hAtRef.current > FUND_MS) loadHist();
    })();
    const id = setInterval(() => {
      if (document.visibilityState !== "visible") return; // no calls while the page is hidden
      loadQuotes();
      if (Date.now() - fAtRef.current > FUND_MS) loadFund();
      if (Date.now() - lAtRef.current > FUND_MS) loadLong();
      if (Date.now() - nAtRef.current > FUND_MS) loadNav();
      if (Date.now() - hAtRef.current > FUND_MS) loadHist();
    }, QUOTES_MS);
    const onFocus = () => { if (document.visibilityState === "visible") loadQuotes(); };
    document.addEventListener("visibilitychange", onFocus);
    return () => { live = false; clearInterval(id); document.removeEventListener("visibilitychange", onFocus); };
  }, [symbols, rnavSyms, histSyms, cacheKey, loadQuotes, loadFund, loadLong, loadNav, loadHist]);

  return { quotes, fund, long, rnav, hist, meta, refresh: () => { loadQuotes(); loadFund(); loadLong(); loadNav(); loadHist(); } };
}

// Fee shown: Yahoo's live net expense ratio where it has one, else the figure
// checked for this tab. Both go in the tooltip when they differ.
function feeOf(e, f) {
  const live = ok(f?.er) && f.er > 0 ? f.er : null;
  return { v: live ?? e.er, live, checked: e.er, src: live !== null ? "yahoo" : e.src };
}
const fmtFee = v => (!ok(v) ? "—" : v < 0.1 ? v.toFixed(3) : v.toFixed(2));
// Yield: Yahoo's trailing-12-month distribution yield (older cached answers only carry dy).
const yldOf = f => (ok(f?.yld) ? f.yld : ok(f?.dy) ? f.dy : null);
const fmtYld = v => (!ok(v) ? "—" : v.toFixed(2));

// Thin: under $50m of assets or under $1m traded a day — wide spreads, and an
// exit can take days. A higher hurdle and a smaller position.
function thinness(e, q, f) {
  const fx = USD_PER[major(f?.ccy || e.ccy || "USD")] ?? null;
  const usd = v => (ok(v) && fx ? v * fx : null);
  const aum = usd(f?.aum), adv = ok(f?.adv) && ok(q?.last) ? usd(f.adv * q.last) : null;
  const why = [];
  if (ok(aum) && aum < 50e6) why.push(`assets ~$${fmtBig(aum)}`);
  if (ok(adv) && adv < 1e6) why.push(`~$${fmtBig(adv)} traded a day`);
  return why.length ? why.join(" · ") : null;
}

// Tint by size within the column: the 90th-percentile move gets the full shade.
function scaleOf(rows, k) {
  const a = rows.map(r => Math.abs(r.v[k])).filter(ok).sort((x, y) => x - y);
  if (!a.length) return 1;
  return Math.max(a[Math.floor(a.length * 0.9)] || a[a.length - 1], 0.5);
}
function tint(v, s) {
  if (!ok(v) || v === 0) return "transparent";
  const a = 0.07 + 0.38 * Math.min(1, Math.abs(v) / s);
  return v > 0 ? `rgba(27,122,62,${a.toFixed(3)})` : `rgba(192,57,43,${a.toFixed(3)})`;
}

const ASSETS = [
  { id: "equity", label: "stocks", tip: "Equity funds only." },
  { id: "bond", label: "bonds", tip: "Bond funds only. Returns are price only; the income shows in the YIELD column." },
  { id: "all", label: "both", tip: "Equity and bond funds together; group by asset to keep them apart." },
];
const GROUP_TIP = {
  none: null, region: "Region lines carry the equal-weighted average of their core equity funds.", country: "Equity funds by country (core fund first); bond funds by segment.",
  asset: "Stocks, then bonds.", structure: "ETFs, then closed-end funds.",
  exchange: "SGX, HKEX, TSE, then LSE — each in its own currency and time zone; ETFs and closed-end funds apart within each.",
};
const STRUCTS = [
  { id: "etf", label: "ETFs", tip: "Exchange-traded funds: open-ended — units are created and redeemed every day, so the price stays close to the value of the holdings." },
  { id: "cef", label: "CEFs", tip: "Closed-end funds: a fixed pool of shares, so the price floats at a discount or premium to NAV; many borrow to raise income. On SGX and HKEX: REITs and business trusts." },
  { id: "all", label: "both", tip: "ETFs and closed-end funds together; group by structure (or by exchange) to keep them apart." },
];
// Closed-end discount to NAV: a negative figure is a discount.
const fmtDisc = v => (!ok(v) ? "" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(1)}`);
const fmtPe = v => (!ok(v) ? "—" : v.toFixed(1));

// A row's valuation and where it sits in its own history (src/valuation.js).
//  · Closed-end fund: P/NAV now against its 1- and 3-year record (daily NAV series).
//  · Equity ETF: Yahoo's trailing P/E (outside 5–100× it is held back) against its history:
//    World PE Ratio's month-ends (back to the 1990s for ~50 funds) plus the app's own daily
//    record. Where Yahoo's figure implies trailing earnings moved over 10% since the last month-end
//    (a break, not a re-rating), the month-end P/E moved with the price is shown instead, marked ≈.
//    With no history, the bar shows the
//    52-week price range at today's trailing earnings instead — dashed, as it assumes earnings stood still.
function valuationOf(e, q, f, disc, nav, hist) {
  if (isBond(e)) return null;
  if (isCef(e)) {
    const h = hist.disc[e.t];
    if (!h) return null;
    const now = ok(disc) && !nav?.reported ? disc : h.now;
    return { kind: "disc", h, now, rng: rangeOf(h, now) };
  }
  const raw = ok(f?.pe) ? f.pe : null;
  const h = hist.val[e.t] || null;
  const chk = peCheck(peOk(raw) ? raw : null, h, q?.mtd);
  // Yahoo's figure where it holds together; else the month-end P/E moved with the price (≈).
  const est = chk?.broken && peOk(chk.est) ? chk : null;
  const pe = est ? est.est : peOk(raw) ? raw : null;
  const band = pe !== null && ok(q?.hi52) && ok(q?.lo52) && ok(q?.last) && q.hi52 > q.lo52 ? { lo: pe * q.lo52 / q.last, hi: pe * q.hi52 / q.last } : null;
  let rng = pe !== null ? rangeOf(h, pe) : null;
  if (!rng && band) rng = { ...band, now: pe, avg: null, in1: null, z: null, pct: (pe - band.lo) / (band.hi - band.lo), label: "52W", approx: true };
  return { kind: "pe", pe, raw, est, chk, bad: raw !== null && !peOk(raw) && !est, pb: ok(f?.pb) && f.pb > 0 ? f.pb : null, h, band, now: pe, rng };
}
const zWord = z => (z <= -1 ? "cheaper than usual" : z >= 1 ? "dearer than usual" : "within its usual band");
const zCol = z => (!ok(z) ? C.ink : z <= -1 ? C.green : z >= 1 ? C.red : C.ink);

function EtfTable({ cfg, onSg }) {
  const fs = useFs();
  const narrow = useNarrow();
  const symbols = useMemo(() => cfg.list.map(e => e.t), [cfg]);
  // Daily NAV series (US CEFs) and, where a reported NAV may be in another currency than
  // the price (London trusts that report in dollars), each currency's rate to the dollar.
  const rnavSyms = useMemo(() => cfg.list.filter(e => isCef(e) && !e.nav).map(e => e.t), [cfg]);
  const extraSyms = useMemo(() => [...cfg.list.filter(e => e.nav).map(e => e.nav), ...(rnavSyms.length ? FX_SYMS : [])], [cfg, rnavSyms]);
  // Valuation history: CEFs with a daily NAV series; equity ETFs (their recorded P/E).
  const histSyms = useMemo(() => ({ disc: cfg.list.filter(e => isCef(e) && e.nav).map(e => e.t),
    val: cfg.list.filter(e => !isCef(e) && !isBond(e)).map(e => e.t) }), [cfg]);
  const { quotes, fund, long, rnav, hist, meta, refresh } = useEtfData(symbols, cfg.cacheKey, extraSyms, rnavSyms, histSyms);
  const [view, setView] = useState(cfg.view);
  const [search, setSearch] = useState("");
  const [showHidden, setShowHidden] = useState(false);
  const [regionsOpen, setRegionsOpen] = useState(false);
  const asia = cfg.id === "asia";
  const sg = !!cfg.sg;
  useEffect(() => {
    sGet(cfg.viewKey).then(v => {
      if (!v || typeof v !== "object") return;
      // Earlier versions kept one region as a string.
      const { region, ...rest } = v;
      const regions = Array.isArray(rest.regions) ? rest.regions : region && region !== "all" ? [region] : [];
      setView(x => ({ ...x, ...rest, regions }));
    });
  }, [cfg.viewKey]);
  const set = patch => setView(v => { const n = { ...v, ...patch }; sSet(cfg.viewKey, n); return n; });
  const toggleIn = (key, id) => set({ [key]: id === "all" ? [] : view[key].includes(id) ? view[key].filter(x => x !== id) : [...view[key], id] });
  const toggleRegion = rg => toggleIn("regions", rg);
  // Switching to closed-end funds: there is no "core" CEF, so the type opens at "all";
  // back to ETFs, a CEF-only type gives way to the view's default.
  const setStruct = id => set({ struct: id,
    ...(id !== "etf" && view.type === "core" ? { type: "all" } : {}),
    ...(id === "etf" && CEF_TYPES.some(t => t.id === view.type) ? { type: cfg.view.type } : {}) });

  // Every fund with its prices; ones Yahoo can't price (or hasn't for 5+ days) go to "not shown".
  const { all, hidden } = useMemo(() => {
    const all = [], hidden = [];
    for (const e of cfg.list) {
      const q = quotes[e.t] || null, f = fund[e.t] || null;
      const dead = meta.loaded && (!q || isStale(q));
      if (dead) { hidden.push({ ...e, why: q ? `last price ${q.lastDate}` : "no price from Yahoo" }); continue; }
      if (!q && (e.k !== "core" || e.extra || isBond(e))) continue;
      // The 3-year change comes from its own weekly series (kind=long).
      const lq = q && long[e.t] ? { ...q, chg3y: long[e.t].chg3y, from3y: long[e.t].from3y } : q;
      // Closed-end funds: price against NAV on the same day — or, while today's NAV
      // isn't out, the previous close against the latest NAV (within a long weekend).
      let disc = null, nav = null;
      const nq = e.nav ? quotes[e.nav] : null;
      if (q && nq && ok(nq.last) && !isStale(nq)) {
        const lag = (Date.parse(q.lastDate) - Date.parse(nq.lastDate)) / 86400000;
        const px = lag === 0 ? q.last : lag > 0 && lag <= 4 && ok(q.prev) ? q.prev : null;
        if (ok(px)) { disc = (px / nq.last - 1) * 100; nav = { v: nq.last, at: nq.lastDate, px, prior: lag > 0 }; }
      }
      // No daily NAV: the last one in the accounts (equity ÷ shares), converted where it is in
      // another currency than the price (PSH: dollars against a sterling price).
      const rn = !e.nav && isCef(e) ? rnav[e.t] : null;
      if (q && rn && ok(rn.nav) && ok(q.last)) {
        const pc = major(q.currency || e.ccy || "USD");
        const fxP = pc === "USD" ? 1 : quotes[`${pc}USD=X`]?.last, fxN = rn.ccy === "USD" ? 1 : quotes[`${rn.ccy}USD=X`]?.last;
        const conv = pc !== rn.ccy;
        if (!conv || (ok(fxP) && ok(fxN))) {
          const navPx = conv ? rn.nav * fxN / fxP : rn.nav;
          disc = (q.last / navPx - 1) * 100;
          nav = { v: navPx, at: rn.date, px: q.last, reported: true, ccy: pc, raw: conv ? `${rn.ccy} ${rn.nav.toFixed(rn.nav < 10 ? 3 : 2)}` : null,
            old: (Date.parse(q.lastDate) - Date.parse(rn.date)) / 86400000 > 200 };
        }
      }
      all.push({ ...e, q: lq, fd: f, fee: feeOf(e, f), yld: yldOf(f), thin: thinness(e, q, f), disc, nav, val: valuationOf(e, lq, f, disc, nav, hist) });
    }
    // Each equity ETF variant knows its country's core fund (on the same exchange), for the fee comparison.
    // A regional factor fund names its comparison fund in `base` (e.g. EFV → EFA), as there is no core.
    const core = Object.fromEntries(all.filter(r => r.k === "core" && !isBond(r)).map(r => [mkt(r), r]));
    const byT = Object.fromEntries(all.map(r => [r.t, r]));
    for (const r of all) {
      if (isBond(r) || isCef(r) || r.k === "core") continue;
      const c = core[mkt(r)] || byT[r.base];
      if (c) r.core = { t: c.code || c.t, fee: c.fee.v };
    }
    return { all, hidden };
  }, [cfg.list, quotes, fund, long, rnav, hist, meta.loaded]);

  const spy = cfg.bench ? all.find(r => r.bench)?.q || null : null;
  const rel = cfg.bench && view.rel;
  const hasCef = all.some(isCef), hasEtf = all.some(r => !isCef(r));
  const struct = hasCef && hasEtf ? view.struct || "etf" : "all";
  // The funds the structure and domicile choices leave in play; everything below works from these.
  const base = useMemo(() => all.filter(r => (struct === "all" || (struct === "cef") === isCef(r))
    && (!sg || !view.dom || view.dom === "all" || domTier(r) === view.dom)), [all, struct, sg, view.dom]);
  const mixed = base.some(isCef) && base.some(r => !isCef(r));
  const hasBonds = base.some(isBond);
  const showEq = view.asset !== "bond" || !hasBonds, showBd = view.asset !== "equity" && hasBonds;
  const regions = REGIONS.filter(rg => rg !== APXJ && base.some(r => r.r === rg && (isBond(r) ? showBd : showEq)));
  const types = [...TYPES, ...CEF_TYPES].filter(t => base.some(r => !isBond(r) && r.k === t.id));
  const hasCore = types.some(t => t.id === "core");
  const vtype = view.type === "all" || types.some(t => t.id === view.type) ? view.type : "all";
  const btypes = BOND_TYPES.filter(t => base.some(r => isBond(r) && r.k === t.id));
  const vbtype = btypes.some(t => t.id === view.btype) ? view.btype : "all";
  const groupOpts = ["none", "region", "country", ...(showEq && showBd ? ["asset"] : []), ...(mixed ? ["structure"] : []), ...(asia ? ["exchange"] : [])];
  const groupBy = groupOpts.includes(view.groupBy) ? view.groupBy : "none";
  // P/NAV wherever closed-end funds are on.
  const showDisc = struct !== "etf" && cfg.list.some(isCef);
  // P/E wherever equity ETFs are on; the RANGE bar with either.
  const showPe = struct !== "cef" && showEq && base.some(r => !isCef(r) && !isBond(r));
  const showRng = showPe || showDisc;

  const shown = useMemo(() => {
    const s = search.trim().toLowerCase();
    const match = r => !s || [r.c, r.t, r.code || "", r.n, r.i, r.tag || "", r.dom || ""].some(x => x.toLowerCase().includes(s));
    const eq = base.filter(r => !isBond(r)), bd = base.filter(isBond);
    let rows = [];
    if (showEq) {
      if (vtype === "core") rows = eq.filter(r => r.k === "core");
      else if (vtype === "all") rows = eq;
      else if (vtype === "regional") rows = eq.filter(r => r.k === "regional");
      else {
        // A variant type brings its country's core fund (or its `base` fund) along, marked, for comparison.
        const picked = eq.filter(r => r.k === vtype);
        const cs = new Set(picked.map(mkt)), bs = new Set(picked.map(r => r.base).filter(Boolean));
        rows = [...picked, ...eq.filter(r => (r.k === "core" && cs.has(mkt(r))) || bs.has(r.t)).map(r => ({ ...r, ref: true }))];
      }
    }
    if (showBd) rows = rows.concat(vbtype === "all" ? bd : bd.filter(r => r.k === vbtype));
    rows = rows.filter(r => inRegions(r, view.regions) && (!view.exch.length || view.exch.includes(r.xc)) && match(r));
    // Figures as shown: absolute, or minus SPY's over the same period.
    return rows.map(r => {
      const v = {};
      for (const c of COLS) {
        const x = r.q?.[c.k];
        v[c.k] = !ok(x) ? null : rel ? (ok(spy?.[c.k]) ? x - spy[c.k] : null) : x;
      }
      return { ...r, v };
    });
  }, [base, showEq, showBd, vtype, vbtype, view.regions, view.exch, rel, search, spy]);

  const scales = useMemo(() => Object.fromEntries(COLS.map(c => [c.k, scaleOf(shown.filter(r => !r.bench), c.k)])), [shown]);

  const groups = useMemo(() => {
    const { k, dir } = view.sort;
    const val = r => (k === "name" ? r.c.toLowerCase() : k === "region" ? r.r : k === "fee" ? r.fee.v : k === "yld" ? r.yld : k === "disc" ? r.disc : k === "pe" ? r.val?.pe : k === "rng" ? r.val?.rng?.z : r.v[k]);
    const none = v => v === null || v === undefined;
    const cmp = (a, b) => {
      const va = val(a), vb = val(b);
      if (none(va) || none(vb)) return none(va) - none(vb) || a.c.localeCompare(b.c);
      return (va < vb ? -1 : va > vb ? 1 : 0) * dir || a.c.localeCompare(b.c) || (a.k === "core" ? -1 : b.k === "core" ? 1 : 0);
    };
    if (groupBy === "none") return [["", [...shown].sort(cmp)]];
    const kind = r => (isCef(r) ? "CEFs" : "ETFs");
    const keyOf = r => (groupBy === "region" ? r.r : groupBy === "asset" ? (isBond(r) ? "Bonds" : "Stocks")
      : groupBy === "structure" ? (isCef(r) ? "Closed-end funds (CEFs)" : "ETFs")
      : groupBy === "exchange" ? (mixed ? `${r.xc} · ${kind(r)}` : r.xc)
      : isBond(r) ? `Bonds · ${typeLabel(r)}` : r.c);
    const m = new Map();
    for (const r of shown) { const g = keyOf(r); if (!m.has(g)) m.set(g, []); m.get(g).push(r); }
    const rank = groupBy === "region" ? g => REGIONS.indexOf(g) : groupBy === "asset" ? g => (g === "Stocks" ? 0 : 1)
      : groupBy === "structure" ? g => (g === "ETFs" ? 0 : 1)
      : groupBy === "exchange" ? g => EXCHANGES.findIndex(x => x.id === g.split(" · ")[0]) * 2 + (g.endsWith("CEFs") ? 1 : 0) : null;
    const order = rank ? (a, b) => rank(a[0]) - rank(b[0])
      : (a, b) => a[0].startsWith("Bonds") - b[0].startsWith("Bonds") || b[1].length - a[1].length || a[0].localeCompare(b[0]);
    // Within a country: core first, then the variants in the chosen order.
    const inner = groupBy === "country" ? (a, b) => (a.k === "core" && !isBond(a) ? -1 : b.k === "core" && !isBond(b) ? 1 : cmp(a, b)) : cmp;
    return [...m.entries()].map(([g, rs]) => [g, rs.sort(inner)]).sort(order);
  }, [shown, view.sort, groupBy, mixed]);

  const headClick = k => set({ sort: view.sort.k === k ? { k, dir: -view.sort.dir } : { k, dir: ["name", "region", "fee", "disc", "pe", "rng"].includes(k) ? 1 : -1 } });

  const zoom = fs(100) / 100;
  const figW = Math.round((narrow ? 47 : 60) * zoom), feeW = Math.round((narrow ? 34 : 40) * zoom), regW = Math.round((showPe || showDisc ? 88 : 96) * zoom), discW = Math.round((narrow ? 40 : 46) * zoom);
  const peW = Math.round(34 * zoom), rngW = Math.round((narrow ? 48 : 52) * zoom);
  const valCols = `${showPe ? ` ${peW}px` : ""}${showDisc ? ` ${discW}px` : ""}${showRng ? ` ${rngW}px` : ""}`;
  const valW = (showPe ? peW + 6 : 0) + (showDisc ? discW + 6 : 0) + (showRng ? rngW + 6 : 0);
  const nameMin = narrow ? 104 : 170;
  const cols = `minmax(${nameMin}px,1.6fr)${narrow ? "" : ` ${regW}px`} ${COLS.map(() => `${figW}px`).join(" ")}${valCols} ${feeW}px ${feeW}px`;
  const minW = nameMin + (narrow ? 0 : regW) + figW * COLS.length + valW + feeW * 2 + 6 * (COLS.length + 3);

  const lastDate = spy?.lastDate || Object.values(quotes).map(q => q.lastDate).sort().pop();
  const counted = shown.filter(r => !r.ref && !(rel && r.bench));
  const regionTip = APXJ_TIP + APXJ_TIP_REGIONAL[cfg.id];
  const title = cfg.titleAll && struct !== "etf" ? cfg.titleAll : cfg.title;
  const nameHead = asia ? "MARKET (FUND)" : struct === "etf" ? "COUNTRY (ETF)" : "COUNTRY (FUND)";

  const head = (key, label, tip, align = "right") => (
    <span key={key} role="columnheader" aria-sort={view.sort.k === key ? (view.sort.dir > 0 ? "ascending" : "descending") : undefined} onClick={() => headClick(key)}
      style={{ ...smallMono(fs, view.sort.k === key ? C.ink : C.faint), fontSize: fs(8), letterSpacing: "0.06em", whiteSpace: "nowrap", textAlign: align, cursor: "default",
        fontWeight: view.sort.k === key ? 700 : 400, ...(key === "name" ? { position: "sticky", left: 0, background: C.card, zIndex: 1 } : {}) }}>
      <Tip tip={tip} underline={false}>{label}{view.sort.k === key ? (view.sort.dir > 0 ? " ↑" : " ↓") : ""}</Tip>
    </span>
  );
  const typeChipTip = t => (t.id === "regional" || CEF_TYPES.includes(t) ? t.tip : `${t.tip} The country's core fund is shown alongside, marked "base".`);
  const cefTypes = types.filter(t => CEF_TYPES.includes(t)), etfTypes = types.filter(t => !CEF_TYPES.includes(t));
  const typeChip = t => (
    <Tip key={t.id} underline={false} tip={typeChipTip(t)}>
      <button onClick={() => set({ type: t.id })} style={chipBtn(vtype === t.id, C.ink)}>{t.label}</button>
    </Tip>
  );
  const coreTip = sg ? "The main fund for each market, on each exchange." : "Carson's set: one standard fund per country.";
  const chipRow = (label, kids, tip) => <>
    {tip ? <Tip underline={false} tip={tip}><span style={smallMono(fs)}>{label}</span></Tip> : <span style={smallMono(fs)}>{label}</span>}
    <div style={{ display: "flex", gap: 5, flexWrap: "wrap", alignItems: "center" }}>{kids}</div>
  </>;

  return (
    <div style={{ ...card, padding: "12px 14px", marginBottom: 14, maxWidth: 1000 }}>
      {/* Title and source */}
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap", marginBottom: 2 }}>
        <span style={kickerStyle(fs)}>{title} · {counted.length}</span>
        <span style={{ fontFamily: SERIF, fontSize: fs(12.5), color: C.sub }}>
          {cfg.sub}{lastDate ? `, as of ${fmtDayY(lastDate)}` : ""}{rel ? " — against SPY, in percentage points" : ""}
        </span>
        <span style={{ ...smallMono(fs), marginLeft: "auto" }}>
          {meta.loading ? "updating…" : meta.qAt ? `prices ${timeAgo(meta.qAt)}` : ""}
          <button onClick={refresh} disabled={meta.loading} title="Fetch prices and fees again" aria-label="Refresh"
            style={{ border: "none", background: "none", cursor: meta.loading ? "wait" : "pointer", color: C.mute, fontSize: fs(11), marginLeft: 4 }}>⟳</button>
        </span>
      </div>
      {(meta.qErr || meta.fErr || meta.lErr) && (
        <div style={{ ...smallMono(fs, C.red), marginBottom: 4 }}>⚠ {[meta.qErr && `Prices: ${meta.qErr}`, meta.fErr && `Fees: ${meta.fErr} — showing the checked figures`, meta.lErr && `3Y: ${meta.lErr}`].filter(Boolean).join(" · ")}</div>
      )}
      {!sg && (
        <div style={{ ...smallMono(fs, C.sub), margin: "3px 0 0", lineHeight: 1.5 }}>
          <span style={{ color: C.amber, fontWeight: 600 }}>All US-domiciled</span> — for a Singapore investor: 30% withholding on dividends (less on some bond interest); US estate tax above US$60k of all US assets <b>combined</b>.{" "}
          <button onClick={onSg} style={{ border: "none", background: "none", padding: 0, cursor: "pointer", fontFamily: MONO, fontSize: fs(9), color: C.blue, textDecoration: "underline dotted" }}>Irish equivalents →</button>
        </div>
      )}

      {/* Controls — chips on a wide screen, drop-downs on a phone */}
      {narrow ? (
        <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap", margin: "8px 0" }}>
          {hasCef && hasEtf && (
            <select value={struct} onChange={e => setStruct(e.target.value)} aria-label="Fund structure" style={inputStyle}>
              {STRUCTS.map(x => <option key={x.id} value={x.id}>{x.id === "all" ? "ETFs & CEFs" : x.label}</option>)}
            </select>
          )}
          {hasBonds && (
            <select value={view.asset} onChange={e => set({ asset: e.target.value })} aria-label="Asset" style={inputStyle}>
              {ASSETS.map(a => <option key={a.id} value={a.id}>{a.label}</option>)}
            </select>
          )}
          {showEq && (
            <select value={vtype} onChange={e => set({ type: e.target.value })} aria-label="Stock funds" style={inputStyle}>
              {hasCore && <option value="core">core funds</option>}<option value="all">all stock funds</option>
              {types.filter(t => t.id !== "core").map(t => <option key={t.id} value={t.id}>{mixed && CEF_TYPES.includes(t) ? `CEF: ${t.label}` : t.label}</option>)}
            </select>
          )}
          {showBd && (
            <select value={vbtype} onChange={e => set({ btype: e.target.value })} aria-label="Bond segment" style={inputStyle}>
              <option value="all">all bond funds</option>
              {btypes.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          )}
          {asia && (
            <select value={view.exch[0] || "all"} onChange={e => set({ exch: e.target.value === "all" ? [] : [e.target.value] })} aria-label="Exchange" style={inputStyle}>
              <option value="all">all exchanges</option>
              {EXCHANGES.map(x => <option key={x.id} value={x.id}>{x.label}</option>)}
            </select>
          )}
          {sg && (
            <select value={view.dom || "all"} onChange={e => set({ dom: e.target.value })} aria-label="Domicile" style={inputStyle}>
              <option value="all">any domicile</option>
              {TIERS.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          )}
          <button onClick={() => setRegionsOpen(o => !o)} aria-expanded={regionsOpen} style={{ ...inputStyle, cursor: "pointer" }}>
            {view.regions.length ? `${view.regions.length} region${view.regions.length > 1 ? "s" : ""}` : "all regions"} ▾
          </button>
          <select value={groupBy} onChange={e => set({ groupBy: e.target.value })} aria-label="Group by" style={inputStyle}>
            {groupOpts.map(g => <option key={g} value={g}>{g === "none" ? "no groups" : `by ${g}`}</option>)}
          </select>
          {cfg.bench && <button onClick={() => set({ rel: !view.rel })} style={chipBtn(view.rel, C.blue)}>vs SPY</button>}
          {regionsOpen && <div style={{ display: "flex", gap: 5, flexWrap: "wrap", width: "100%" }}><RegionChips regions={regions} sel={view.regions} toggle={toggleRegion} tip={regionTip} /></div>}
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="find a market, fund or ticker…" aria-label="Find a market, fund or ticker"
            style={{ ...inputStyle, ...searchFont(fs), width: "100%" }} />
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", columnGap: 8, rowGap: 5, alignItems: "baseline", margin: "8px 0" }}>
          {hasCef && hasEtf && chipRow("structure", STRUCTS.map(x => (
            <Tip key={x.id} underline={false} tip={x.tip}><button onClick={() => setStruct(x.id)} style={chipBtn(struct === x.id, C.ink)}>{x.label}</button></Tip>
          )))}
          {hasBonds && chipRow("asset", ASSETS.map(a => <Tip key={a.id} underline={false} tip={a.tip}><button onClick={() => set({ asset: a.id })} style={chipBtn(view.asset === a.id, C.ink)}>{a.label}</button></Tip>))}
          {showEq && chipRow(hasBonds ? "stock funds" : "funds", <>
            {hasCore && <Tip underline={false} tip={coreTip}><button onClick={() => set({ type: "core" })} style={chipBtn(vtype === "core", C.ink)}>core</button></Tip>}
            <Tip underline={false} tip="Every stock fund."><button onClick={() => set({ type: "all" })} style={chipBtn(vtype === "all", C.ink)}>all</button></Tip>
            {(mixed ? etfTypes : types).filter(t => t.id !== "core").map(typeChip)}
          </>)}
          {/* With ETFs and CEFs both on, the closed-end types get a row of their own. */}
          {showEq && mixed && cefTypes.length > 0 && chipRow("stock CEFs", cefTypes.map(typeChip))}
          {showBd && chipRow("bond funds", <>
            <Tip underline={false} tip="Every bond fund."><button onClick={() => set({ btype: "all" })} style={chipBtn(vbtype === "all", C.ink)}>all</button></Tip>
            {btypes.map(t => (
              <Tip key={t.id} underline={false} tip={t.tip}><button onClick={() => set({ btype: t.id })} style={chipBtn(vbtype === t.id, C.ink)}>{t.label}</button></Tip>
            ))}
          </>)}
          {asia && chipRow("exchange", <>
            <button onClick={() => toggleIn("exch", "all")} style={chipBtn(!view.exch.length, C.ink)}>all</button>
            {EXCHANGES.map(x => (
              <Tip key={x.id} underline={false} tip={x.tip}><button onClick={() => toggleIn("exch", x.id)} aria-pressed={view.exch.includes(x.id)} style={chipBtn(view.exch.includes(x.id), C.ink)}>{x.label}</button></Tip>
            ))}
          </>)}
          {sg && chipRow("domicile", <>
            <button onClick={() => set({ dom: "all" })} style={chipBtn(!view.dom || view.dom === "all", C.ink)}>any</button>
            {TIERS.map(t => (
              <Tip key={t.id} underline={false} tip={t.tip}><button onClick={() => set({ dom: t.id })} style={chipBtn(view.dom === t.id, TIER_C[t.id])}>{t.label}</button></Tip>
            ))}
          </>, "Where the fund is constituted — its ISIN prefix — not where it trades. Tagged on every row.")}
          {chipRow("region", <RegionChips regions={regions} sel={view.regions} toggle={toggleRegion} tip={regionTip} />, "Click several regions to combine them; ‘all’ clears the choice.")}
          {chipRow("group", <>
            {groupOpts.map(g => <Tip key={g} underline={false} tip={GROUP_TIP[g]}><button onClick={() => set({ groupBy: g })} style={chipBtn(groupBy === g, C.ink)}>{g}</button></Tip>)}
            {cfg.bench && (
              <Tip underline={false} tip={{ t: "Against SPY", d: "Each figure minus SPY's over the same period, in percentage points — which markets are beating the US, and by how much.", r: "Footer counts how many beat SPY." }}>
                <button onClick={() => set({ rel: !view.rel })} style={{ ...chipBtn(view.rel, C.blue), marginLeft: 8 }}>vs SPY</button>
              </Tip>
            )}
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="find a market, fund or ticker…" aria-label="Find a market, fund or ticker"
              style={{ ...inputStyle, ...searchFont(fs), width: 210, marginLeft: "auto" }} />
          </>)}
        </div>
      )}

      {/* Table */}
      <div style={{ overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
        <div role="table" aria-label={cfg.label} translate="no" className="notranslate" style={{ minWidth: minW }}>
          <div role="row" style={{ display: "grid", gridTemplateColumns: cols, gap: 6, padding: "0 0 3px", borderBottom: `1px solid ${C.ink}` }}>
            {head("name", nameHead, {
              t: asia ? "Market and fund" : "Country and fund",
              d: [asia ? "Each fund's code and exchange; the currency is shown where it differs from the exchange's own" : "Core funds are Carson's set; variants carry a type tag",
                sg ? "Domicile code after the exchange: green = clean, amber = size it, red = avoid (hover it for the tax)" : null,
                hasCef ? "CEF = closed-end fund" : null,
                "Bond funds carry their segment in blue", "‘thin’ = under $50m of assets or under $1m traded a day"].filter(Boolean),
              r: "Hover a row's name for the fund, issuer and index." }, "left")}
            {!narrow && head("region", "REGION", "Carson's regional labels: Dev. = developed, EM = emerging. Bond funds sit where their borrowers are.", "left")}
            {COLS.map(c => head(c.k, c.label, c.tip))}
            {showPe && head("pe", "P/E", { t: "Price ÷ trailing earnings, ×", d: ["Equity ETFs: the holdings' trailing 12-month earnings, weighted (Yahoo's fund P/E)", "Yahoo's figure breaks often — 18 Dec 2026: EWZ 0.2×, EEM 4.2× against IEMG 13.4×, and about a third of country funds fell 10%+ in two weeks with prices down a few percent. Checked against the last month-end: where it implies trailing earnings moved over 10%, the month-end P/E moved with the price is shown instead, marked ≈. Outside " + PE_MIN + "–" + PE_MAX + "× with no month-end to fall back on: n/a", "Hover a P/E for P/B where Yahoo has it, and the P/E at the 52-week price high and low"],
              r: "A level, not a verdict: compare it with the fund's own history (RANGE) and with the same market's other funds.", src: "Yahoo Finance · SECONDARY-unverified" })}
            {showDisc && head("disc", "P/NAV", { t: "Premium or discount to NAV, %", d: ["Closed-end funds only: price ÷ net asset value per share − 1", "Negative = a discount (buying the assets for less than they are worth); red = a premium", "US funds: Yahoo's daily NAV series, struck at the close; until today's is out, the previous close is used", "In italics: the last NAV in the fund's accounts (equity ÷ shares, via Yahoo) — London trusts, S-REITs, business trusts. It drifts from the true NAV as markets move until the next report; hover for its date. Grey = over 200 days old", "Blank where neither exists"],
              r: "Judge a discount against the fund's own history, not in isolation." })}
            {showRng && head("rng", "RANGE", { t: "Valuation against its own history", d: ["The line: lowest to highest over 3 years where there are 3, else 1 year (the darker stretch is the last year); tick = average; dot = now",
              "CEFs: P/NAV from Yahoo's daily NAV series. ETFs: month-end P/E from World PE Ratio (about 50 funds, back to the 1990s), extended by this app's daily record — Yahoo keeps no P/E history for funds",
              "A fund with no history yet gets a dashed bar: its 52-week price range at today's trailing earnings, which assumes earnings stood still",
              "≈ = Yahoo's P/E implies trailing earnings moved over 10% since the last month-end — a break, not a re-rating; shown instead: the month-end P/E moved with the price since",
              "Green dot = at least one standard deviation below its 1-year average (cheaper than usual); red = one above (dearer)"],
              r: "Sorting puts the cheapest against their own history first (by z-score).", src: "Hover a bar for the averages, the range and the dates" })}
            {head("yld", "YIELD", { t: "Distribution yield, %", d: ["Trailing 12 months of distributions ÷ price (Yahoo)", "For bond funds, the income the price columns leave out; for money-market funds, close to the whole return", "For closed-end funds the payout can include return of capital", "Zero for funds that reinvest rather than pay out (Acc share classes)"] })}
            {head("fee", "FEE", { t: "Expense ratio, % a year", d: "Yahoo's live net expense ratio where it carries one; otherwise the figure checked for this tab. Yahoo rarely has one for closed-end funds.", src: `Checked ${asia ? "Dec 2026" : FEES_CHECKED} · hover a fee for its source` })}
          </div>
          {groups.map(([g, rs]) => (
            <div key={g || "all"} role="rowgroup">
              {g && <GroupRow label={g} rows={rs} cols={cols} narrow={narrow} fs={fs} byRegion={groupBy === "region"} rel={rel} nVal={+showPe + +showDisc + +showRng} />}
              {rs.map(r => <Row key={r.t + (r.ref ? "-ref" : "")} r={r} cols={cols} narrow={narrow} fs={fs} scales={scales} rel={rel} asia={asia} sg={sg} showDisc={showDisc} showPe={showPe} showRng={showRng} rngW={rngW} mixed={mixed} />)}
            </div>
          ))}
          {!shown.length && <div style={{ ...smallMono(fs), padding: "14px 0", textAlign: "center" }}>{meta.loading && !all.length ? "Loading prices…" : "No funds match."}</div>}
          {shown.length > 0 && (
            <div role="row" style={{ display: "grid", gridTemplateColumns: cols, gap: 6, padding: "5px 0 0", borderTop: `1px solid ${C.ink}`, marginTop: 2 }}>
              <span role="cell" style={{ ...smallMono(fs, C.ink), fontWeight: 600, position: "sticky", left: 0, background: C.card }}>
                {rel ? "Ahead of SPY" : "Number higher"} (of {counted.length})
              </span>
              {!narrow && <span role="cell" />}
              {COLS.map(c => (
                <span key={c.k} role="cell" style={{ fontFamily: MONO, fontSize: fs(10.5), textAlign: "right", color: C.ink, fontWeight: 600 }}>
                  {counted.filter(r => ok(r.v[c.k]) && r.v[c.k] > 0).length}
                </span>
              ))}
              {[showPe, showDisc, showRng].filter(Boolean).map((_, i) => <span key={i} role="cell" />)}
              <span role="cell" /><span role="cell" />
            </div>
          )}
        </div>
      </div>

      {/* Footnote: source, hidden funds */}
      <div style={{ ...smallMono(fs), marginTop: 8, lineHeight: 1.6 }}>
        Prices: Yahoo Finance · SECONDARY-reliable{asia ? "; during Asian sessions the latest price is delayed (typically 15–20 minutes)" : ""}.
        {" "}{asia ? "Codes checked Dec 2026; fees where found (Japanese fees before consumption tax)." : `Fees checked ${FEES_CHECKED}; Yahoo's live figure used where it has one.`}
        {showDisc && (rnavSyms.length ? " CEF NAVs: Yahoo's daily NAV series for US funds; for the rest, the last NAV in the accounts (Yahoo fundamentals), shown in italics." : " CEF NAVs: Yahoo's daily NAV series (checked 10 Dec 2026).")}
        {sg && ` Domicile from each fund's ISIN prefix or legal form, checked ${DOM_CHECKED} — confirm on the factsheet before buying. Daily discounts for London trusts: the AIC (theaic.co.uk).`}
        {hidden.length > 0 && (
          <> {" · "}
            <button onClick={() => setShowHidden(x => !x)} aria-expanded={showHidden}
              style={{ border: "none", background: "none", padding: 0, cursor: "pointer", fontFamily: MONO, fontSize: fs(9), color: C.mute, textDecoration: "underline dotted" }}>
              {hidden.length} not shown
            </button>
          </>
        )}
      </div>
      {showHidden && hidden.length > 0 && (
        <div style={{ ...smallMono(fs), marginTop: 4, lineHeight: 1.6 }}>
          Not priced by Yahoo in the last 5 days (closed, renamed or delisted — or a Yahoo gap): {hidden.map(h => `${h.code ? `${h.code} ${h.xc}` : h.t} (${h.c}${h.k !== "core" || isBond(h) ? `, ${typeLabel(h)}` : ""}: ${h.why})`).join(" · ")}
        </div>
      )}
      {sg && <DomicileNote fs={fs} />}
    </div>
  );
}

// The Singapore investor's rule, the estate-tax answer, and the table behind them.
function DomicileNote({ fs }) {
  const [open, setOpen] = useState(false);
  const txt = { fontFamily: SERIF, fontSize: fs(12), color: C.sub, lineHeight: 1.45 };
  const code = d => <b style={{ fontFamily: MONO, fontSize: fs(9.5), color: TIER_C[DOMS[d].tier] }}>{d}</b>;
  const cell = { padding: "3px 8px 3px 0", borderBottom: `1px solid ${C.line2}`, verticalAlign: "top" };
  return (
    <div style={{ margin: "10px 0 2px", padding: "6px 10px", borderLeft: `3px solid ${C.amber}`, background: C.cream, borderRadius: 3 }}>
      <div style={txt}>
        <b style={{ color: C.ink }}>Domicile, not listing, decides the tax.</b> {code("IE")} for US and global equities (Acc share classes), {code("SG")} for Singapore and ASEAN,
        {" "}{code("HK")} for China, {code("GG")}/{code("JE")} for London closed-end funds; {code("GB")} trusts only in size; avoid {code("US")} and {code("JP")}.{" "}
        <button onClick={() => setOpen(o => !o)} aria-expanded={open}
          style={{ border: "none", background: "none", padding: 0, cursor: "pointer", fontFamily: MONO, fontSize: fs(9), color: C.blue, textDecoration: "underline dotted" }}>
          tax by domicile {open ? "▴" : "▾"}
        </button>
      </div>
      <div style={{ ...txt, marginTop: 3 }}>
        <Tip underline tip={{ t: ESTATE_NOTE.head, d: ESTATE_NOTE.lines, src: ESTATE_NOTE.src }}>
          <b style={{ color: C.ink }}>CEF size limits are per estate, cumulative — not per fund.</b>
        </Tip>{" "}
        US$60k covers all your US-situs assets together (US ETFs, US CEFs, US shares); £325k all UK-situs ones (GB investment trusts, UK shares). Four US CEFs at US$20k each = US$80k against one US$60k line.
      </div>
      {open && (
        <div style={{ overflowX: "auto", marginTop: 6 }}>
          <table style={{ borderCollapse: "collapse", width: "100%", minWidth: 640, fontFamily: SERIF, fontSize: fs(11.5), color: C.sub }}>
            <thead>
              <tr>{["Domicile", "US dividends, inside the fund", "Paid out to Singapore", "Estate / inheritance tax", "Best used for"].map(h => (
                <th key={h} style={{ ...smallMono(fs, C.faint), fontSize: fs(8), fontWeight: 400, letterSpacing: "0.06em", textAlign: "left", padding: "0 8px 3px 0", borderBottom: `1px solid ${C.ink}` }}>{h.toUpperCase()}</th>
              ))}</tr>
            </thead>
            <tbody>
              {DOM_ORDER.map(d => (
                <tr key={d}>
                  <td style={{ ...cell, whiteSpace: "nowrap" }}>{code(d)} <span style={{ color: C.ink }}>{DOMS[d].name}</span></td>
                  <td style={cell}>{DOMS[d].us}</td>
                  <td style={cell}>{DOMS[d].out}</td>
                  <td style={{ ...cell, color: DOMS[d].tier === "clean" ? C.sub : TIER_C[DOMS[d].tier] }}>{DOMS[d].estate}</td>
                  <td style={cell}>{DOMS[d].use}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ ...smallMono(fs), marginTop: 4 }}>For a Singapore-resident individual who is not a US citizen or green-card holder (for US persons, non-US funds are PFICs). Singapore: no tax on capital gains or foreign dividends received by individuals; no estate duty. {ESTATE_NOTE.src}.</div>
        </div>
      )}
    </div>
  );
}

function GroupRow({ label, rows, cols, narrow, fs, byRegion, rel, nVal }) {
  // A region line is the equal-weighted average of its core equity funds; other lines carry no figures.
  const core = rows.filter(r => r.k === "core" && !isBond(r) && !r.bench);
  const avg = k => { const v = core.map(r => r.v[k]).filter(ok); return byRegion && v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const text = label.toUpperCase().replace(/\bETFS\b/g, "ETFs").replace(/\bCEFS\b/g, "CEFs");
  return (
    <div role="row" style={{ display: "grid", gridTemplateColumns: cols, gap: 6, alignItems: "center", padding: "7px 0 3px", borderBottom: `1px solid ${C.line}` }}>
      <span role="cell" style={{ ...kickerStyle(fs), color: C.ink, position: "sticky", left: 0, background: C.card }}>
        <Tip underline={false} tip={byRegion && core.length ? `${core.length} core equity fund${core.length === 1 ? "" : "s"}; figures on this line are their equal-weighted average.` : null}>
          {text} <span style={{ color: C.mute, fontWeight: 400 }}>· {rows.length}</span>
        </Tip>
      </span>
      {!narrow && <span role="cell" />}
      {COLS.map(c => {
        const v = avg(c.k);
        return <span key={c.k} role="cell" style={{ fontFamily: MONO, fontSize: fs(10), textAlign: "right", color: C.sub }}>{ok(v) ? (rel ? fmtPp(v) : fmtPct(v)) : ""}</span>;
      })}
      {Array.from({ length: nVal }, (_, i) => <span key={i} role="cell" />)}
      <span role="cell" /><span role="cell" />
    </div>
  );
}

function Row({ r, cols, narrow, fs, scales, rel, asia, sg, showDisc, showPe, showRng, rngW, mixed }) {
  const bench = r.bench;
  const fee = r.fee;
  const ccy = ccyOf(r);
  const code = r.code || r.t;
  const cef = isCef(r);
  const feeSrc = fee.src === "yahoo" ? { label: "Yahoo live net expense ratio", tier: "SECONDARY-reliable" } : FEE_SRC[fee.src];
  const differ = ok(fee.live) && ok(fee.checked) && Math.abs(fee.live - fee.checked) >= 0.015;
  const money = v => (ccy === "USD" ? `$${fmtBig(v)}` : `${ccy} ${fmtBig(v)}`);
  const feeTip = ok(fee.v) ? {
    t: `${code} · ${fmtFee(fee.v)}% a year`,
    d: [`${r.n} (${r.i})`, r.core && ok(r.core.fee) ? `Core fund ${r.core.t}: ${fmtFee(r.core.fee)}%` : null,
      differ ? `Checked figure ${fmtFee(fee.checked)}% (${FEE_SRC[r.src]?.label || ""}); Yahoo now shows ${fmtFee(fee.live)}%` : null,
      ok(r.fd?.aum) ? `Assets ${money(r.fd.aum)}` : null].filter(Boolean),
    src: feeSrc ? `${feeSrc.label} · ${feeSrc.tier}` : null,
  } : `${r.n} — no fee figure yet; Yahoo has not returned one.`;
  const info = typeInfo(r);
  const discLine = !ok(r.disc) ? null : r.nav.reported
    ? `${r.disc < 0 ? "Discount" : "Premium"} to last reported NAV ${Math.abs(r.disc).toFixed(1)}%: price ${r.nav.px.toFixed(2)} vs NAV ${r.nav.v.toFixed(2)}${r.nav.raw ? ` (${r.nav.raw} at today's FX)` : ""}, from the accounts to ${r.nav.at} — markets have moved since`
    : `${r.disc < 0 ? "Discount" : "Premium"} to NAV ${Math.abs(r.disc).toFixed(1)}%: ${r.nav.prior ? "previous close" : "close"} ${r.nav.px.toFixed(2)} vs NAV ${r.nav.v.toFixed(2)} (${r.nav.at})`;
  const nameTip = {
    t: r.n,
    d: [`${r.i} · ${cef ? "strategy" : "index"}: ${r.x}`, ...(r.notes || []),
      asia ? `Trades on ${r.xc} in ${ccy}${r.other ? ` · other counters: ${r.other}` : ""}` : null,
      cef ? "Closed-end: a fixed pool of shares — the price can sit well away from NAV" : null, discLine,
      !isBond(r) && !cef && r.k !== "core" ? `Fee ${fmtFee(r.fee.v)}%${r.core && ok(r.core.fee) ? ` vs ${fmtFee(r.core.fee)}% for ${r.core.t}` : ""}` : null,
      ok(r.yld) ? `Distribution yield ${fmtYld(r.yld)}% (trailing 12 months)` : null,
      ok(r.fd?.aum) ? `Assets ${money(r.fd.aum)}` : null, ok(r.fd?.adv) && ok(r.q?.last) ? `Trades ~${money(r.fd.adv * r.q.last)} a day (3-month average)` : null,
      sg ? domLine(r.dom) : cef ? `US tax for a Singapore investor: ${CEF_WHT[isBond(r) ? r.k : "equity"] || CEF_WHT.equity} US-situs for estate tax.` : null,
      asia && r.fd?.name ? `Yahoo's name: ${r.fd.name}` : null,
      r.extra ? "Not in Carson's 46" : null].filter(Boolean),
    r: [isBond(r) ? info?.tip : info?.how, r.thin ? `Thin (${r.thin}): wider spreads and a slow exit — demand a higher hurdle and keep the position small.` : null].filter(Boolean).join(" ") || null,
    src: r.q ? `Last price ${r.q.lastDate} · Yahoo Finance` : null,
  };
  const val = r.val;
  const valTip = valTipOf(r, val, code, discLine);
  const bg = bench ? C.cream : C.card;
  const showType = r.k !== "core" || isBond(r);
  const tier = domTier(r);
  return (
    <div role="row" style={{ display: "grid", gridTemplateColumns: cols, gap: 6, alignItems: "stretch", borderBottom: `1px solid ${C.line2}`, lineHeight: 1.25,
      ...(bench ? { borderTop: `1px solid ${C.ink}`, borderBottom: `1px solid ${C.ink}`, background: C.cream } : {}), opacity: r.ref ? 0.72 : 1 }}>
      <span role="cell" style={{ display: "flex", alignItems: "baseline", gap: 5, minWidth: 0, overflow: "hidden", padding: "3px 0", position: "sticky", left: 0, background: bg, zIndex: 1 }}>
        <Tip underline={false} tip={nameTip}>
          <span style={{ fontFamily: SERIF, fontSize: fs(12.5), color: C.ink, fontWeight: bench ? 600 : 400, whiteSpace: "nowrap" }}>{r.c}</span>
        </Tip>
        <span style={{ ...smallMono(fs), whiteSpace: "nowrap" }}>{code}</span>
        {asia && <span style={{ ...smallMono(fs, C.faint), fontSize: fs(8), whiteSpace: "nowrap" }}>{r.xc}{ccy !== HOME_CCY[r.xc] ? ` · ${ccy}` : ""}</span>}
        {sg && r.dom && (
          <Tip underline={false} tip={DOMS[r.dom] ? { t: `${DOMS[r.dom].name} (${r.dom})`, d: [`US dividends inside the fund: ${DOMS[r.dom].us}`, `Paid out to Singapore: ${DOMS[r.dom].out}`, `Estate / inheritance tax: ${DOMS[r.dom].estate}`], r: DOMS[r.dom].use } : r.dom}>
            <span style={{ fontFamily: MONO, fontSize: fs(8), fontWeight: 700, color: TIER_C[tier] || C.mute, whiteSpace: "nowrap" }}>{r.dom}</span>
          </Tip>
        )}
        {showType && <span style={{ ...smallMono(fs, C.blue), fontSize: fs(8), whiteSpace: "nowrap" }}>{cef && mixed ? `CEF · ${typeLabel(r)}` : typeLabel(r)}</span>}
        {r.tag && <span style={{ ...smallMono(fs, C.mute), fontSize: fs(8), whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 }}>· {r.tag}</span>}
        {r.ref && <span style={{ ...smallMono(fs, C.faint), fontSize: fs(8), whiteSpace: "nowrap" }}>base</span>}
        {r.thin && <span style={{ ...smallMono(fs, C.amber), fontSize: fs(8), fontWeight: 700, whiteSpace: "nowrap" }}>thin</span>}
      </span>
      {!narrow && <span role="cell" style={{ ...smallMono(fs, C.sub), alignSelf: "center", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.r}</span>}
      {COLS.map(c => {
        const v = r.v[c.k];
        return (
          <span key={c.k} role="cell" style={{ fontFamily: MONO, fontSize: fs(10.5), textAlign: "right", color: ok(v) ? C.ink : C.ghost, padding: "3px 5px 3px 0",
            background: bench && rel ? "transparent" : tint(v, scales[c.k]), display: "flex", alignItems: "center", justifyContent: "flex-end" }}>
            {rel ? fmtPp(v) : fmtPct(v)}
          </span>
        );
      })}
      {showPe && (
        <span role="cell" style={{ fontFamily: MONO, fontSize: fs(10), textAlign: "right", alignSelf: "center", color: val?.pe != null ? C.ink : C.ghost }}>
          {val?.kind === "pe" ? <Tip underline={false} tip={valTip}>{val.bad ? "n/a" : val.est ? <span style={{ color: C.amber }}>≈{fmtPe(val.pe)}</span> : fmtPe(val.pe)}</Tip> : ""}
        </span>
      )}
      {showDisc && (
        <span role="cell" style={{ fontFamily: MONO, fontSize: fs(10), textAlign: "right", alignSelf: "center", fontStyle: r.nav?.reported ? "italic" : "normal",
          color: !ok(r.disc) ? C.ghost : r.nav.old ? C.faint : r.disc > 0 ? C.red : C.ink }}>
          {ok(r.disc) ? <Tip underline={false} tip={val?.kind === "disc" ? valTip : discLine}>{fmtDisc(r.disc)}</Tip> : cef ? "—" : ""}
        </span>
      )}
      {showRng && (
        <span role="cell" style={{ alignSelf: "center", display: "flex", justifyContent: "flex-end" }}>
          {val?.rng ? <Tip underline={false} tip={valTip}><RangeBar g={val.rng} w={rngW} /></Tip> : null}
        </span>
      )}
      <span role="cell" style={{ fontFamily: MONO, fontSize: fs(9.5), color: isBond(r) || cef ? C.sub : C.faint, textAlign: "right", alignSelf: "center" }}>{fmtYld(r.yld)}</span>
      <span role="cell" style={{ fontFamily: MONO, fontSize: fs(9), color: C.faint, textAlign: "right", alignSelf: "center" }}>
        <Tip underline={false} tip={feeTip}>{fmtFee(fee.v)}</Tip>
      </span>
    </div>
  );
}

// Lowest to highest of the fund's record (dashed where it is the 52-week price range at
// today's earnings); darker stretch = the last year inside three; tick = average; dot = now.
function RangeBar({ g, w }) {
  const H = 12, pad = 4, span = g.hi - g.lo || 1;
  const x = v => pad + (w - 2 * pad) * Math.max(0, Math.min(1, (v - g.lo) / span));
  const col = g.approx ? C.mute : zCol(g.z);
  return (
    <svg width={w} height={H} role="img" aria-label={`${g.label} range ${g.lo.toFixed(1)} to ${g.hi.toFixed(1)}, now ${g.now.toFixed(1)}`} style={{ display: "block" }}>
      <line x1={pad} x2={w - pad} y1={H / 2} y2={H / 2} stroke={g.approx ? C.faint : C.line} strokeWidth={2} strokeDasharray={g.approx ? "2 2" : undefined} />
      {g.in1 && <line x1={x(g.in1[0])} x2={x(g.in1[1])} y1={H / 2} y2={H / 2} stroke={C.faint} strokeWidth={2} />}
      {ok(g.avg) && <line x1={x(g.avg)} x2={x(g.avg)} y1={2} y2={H - 2} stroke={C.sub} strokeWidth={1} />}
      <circle cx={x(g.now)} cy={H / 2} r={3} fill={g.approx ? C.card : col} stroke={col} strokeWidth={1.3} />
    </svg>
  );
}

// The valuation tooltip: the figure now, its 1- and 3-year record, and the 52-week high and low.
function valTipOf(r, val, code, discLine) {
  if (!val) return null;
  const x = v => `${v.toFixed(1)}×`, d = v => `${fmtDisc(v)}%`;
  const win = (label, w, f) => w && `${label}: average ${f(w.avg)}; range ${f(w.min)} (${w.minAt}) to ${f(w.max)} (${w.maxAt})`;
  const z = val.rng && !val.rng.approx && ok(val.rng.z) ? `z-score ${val.rng.z > 0 ? "+" : ""}${val.rng.z} against the ${val.h?.y1 ? "year's" : "record's"} spread: ${zWord(val.rng.z)}` : null;
  if (val.kind === "disc") {
    const h = val.h;
    return {
      t: `${code} · ${d(val.now)} to NAV`,
      d: [discLine, win("1 year (daily)", h.y1, d), h.y3 ? win("3 years (weekly)", h.y3, d) : "3 years: the NAV series is shorter than that", z,
        `At the 52-week price high (${h.atHi.d}, ${h.atHi.px}): ${d(h.atHi.v)} · at the 52-week low (${h.atLo.d}, ${h.atLo.px}): ${d(h.atLo.v)}`].filter(Boolean),
      r: "Lower = cheaper. A discount wider than the fund's own average is the classic entry — first check why (a distribution cut, deleveraging, a manager change, an activist leaving).",
      src: "Yahoo daily price and NAV series (X…X symbols): 1 year daily, 3 years weekly · SECONDARY-reliable",
    };
  }
  if (val.bad) return { t: `${code} · P/E not shown`, d: [`Yahoo shows ${val.raw.toFixed(1)}× — outside ${PE_MIN}–${PE_MAX}×, most likely the holdings' earnings in a local currency against a dollar price`], r: "Use the issuer's factsheet for this fund's P/E." };
  if (val.pe === null) return null;
  const h = val.h;
  const mo = h?.monthly ? " (month-ends)" : "";
  const histLines = !h ? ["History: none for this fund yet — the app records its P/E once a day; the 1-year range fills in by Dec 2027"]
    : h.y1 ? [win(`1 year${mo}`, h.y1, x), win(`3 years${mo}`, h.y3, x), win(`5 years${mo}`, h.y5, x), win(`10 years${mo}`, h.y10, x)].filter(Boolean)
    : [win(`Recorded since ${h.first} (${h.n} ${h.monthly ? "months" : "days"})`, h.all, x)];
  return {
    t: `${code} · P/E ${val.est ? "≈" : ""}${x(val.pe)}`,
    d: [val.est ? `Estimate: the ${val.est.from.m} month-end P/E ${x(val.est.from.v)} moved with the price since (${val.est.mtd > 0 ? "+" : ""}${val.est.mtd}%). Yahoo now shows ${val.raw ? x(val.raw) : "none"}${ok(val.est.implied) ? `, which would mean trailing earnings changed ${val.est.implied > 0 ? "+" : ""}${val.est.implied}% in weeks — a break in Yahoo's figure, not a re-rating` : ""}` : null,
      val.chk && !val.est && ok(val.chk.implied) ? `Checked against the ${val.chk.from.m} month-end (${x(val.chk.from.v)}): implied change in trailing earnings ${val.chk.implied > 0 ? "+" : ""}${val.chk.implied}% (within ±${EPS_JUMP * 100}%)` : null,
      "Holdings' trailing 12-month earnings, weighted (Yahoo's fund P/E)", val.pb ? `P/B ${val.pb.toFixed(2)}×` : null,
      val.band ? `At the 52-week price high, on today's earnings: ${x(val.band.hi)}; at the low: ${x(val.band.lo)} — approximate, as earnings moved over the year` : null,
      ...histLines, z].filter(Boolean),
    r: r.k === "core" ? null : "Compare it with the market's core fund: a different index or weighting moves the P/E as much as the market does.",
    src: h?.src === "wpr"
      ? `Now: Yahoo Finance · SECONDARY-unverified. History: World PE Ratio (worldperatio.com/${h.wpr}, read ${h.wprAt}) — an archive of the same Yahoo figure, month-ends · SECONDARY-unverified`
      : "Yahoo Finance (fund P/E) · SECONDARY-unverified; history recorded by this app (/api/alerts)",
  };
}

// Carson's regions, then our Asia-Pac ex Japan; any number can be on at once.
function RegionChips({ regions, sel, toggle, tip }) {
  return (
    <>
      <button onClick={() => toggle("all")} style={chipBtn(!sel.length, C.ink)}>all</button>
      {regions.map(rg => <button key={rg} onClick={() => toggle(rg)} aria-pressed={sel.includes(rg)} style={chipBtn(sel.includes(rg), C.ink)}>{rg}</button>)}
      <Tip underline={false} tip={tip}>
        <button onClick={() => toggle(APXJ)} aria-pressed={sel.includes(APXJ)} style={{ ...chipBtn(sel.includes(APXJ), C.ink), marginLeft: 6 }}>{APXJ}</button>
      </Tip>
    </>
  );
}
