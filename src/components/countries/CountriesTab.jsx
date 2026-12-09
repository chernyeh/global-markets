import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import Tip from "../macro/Tip.jsx";
import { C, MONO, SERIF, card, kickerStyle, smallMono, chipBtn, inputStyle, useFs, useNarrow } from "../macro/macroStyles.js";
import { fmtPct, fmtPp, fmtBig, fmtDayY, ok } from "../watch/watchFormat.js";
import { timeAgo } from "../helpers.jsx";
import { SK, sGet, sSet } from "../../storage.js";
import { isStale } from "../../watchCalc.js";
import { COUNTRY_ETFS, US_BOND_ETFS, REGIONS, TYPES, BOND_TYPES, FEE_SRC, FEES_CHECKED } from "../../data/countryEtfs.js";
import { ASIA_ETFS, EXCHANGES } from "../../data/asiaEtfs.js";

// 🌐 Countries tab, in two views (the same table each time):
//  · US-listed — the Carson-style country ETF table plus regional funds and a
//    curated set of US bond ETFs; price return in USD.
//  · Asia-listed — liquid equity and bond ETFs on SGX, HKEX and TSE, priced in
//    Asian hours; price return in each fund's trading currency.
// Returns for the day, week, month, quarter and year to date, tinted
// green/red by size within each column. Sort by any column; filter by asset
// (stocks / bonds), fund type, bond segment, region, exchange or a search;
// group by region, country, asset or exchange. Yield and fee sit quietly at
// the end. Prices and fees reuse the Watchlist's public endpoints
// (/api/watch kind=quotes and kind=fund) — no app key, no personal data.

const VIEWS = [
  { id: "us", label: "US-listed" },
  { id: "asia", label: "Asia-listed", more: " · SGX, HKEX, TSE" },
];

const CFG = {
  us: {
    id: "us", list: [...COUNTRY_ETFS, ...US_BOND_ETFS], cacheKey: SK.countryQuotes, viewKey: SK.countryView,
    title: "COUNTRY ETF PERFORMANCE", sub: "Price return in USD", bench: true, label: "Country ETF performance",
    view: { asset: "equity", regions: [], type: "core", btype: "all", exch: [], groupBy: "none", rel: false, sort: { k: "chg1d", dir: -1 } },
  },
  asia: {
    id: "asia", list: ASIA_ETFS, cacheKey: SK.asiaQuotes, viewKey: SK.asiaView,
    title: "ASIA-LISTED ETF PERFORMANCE", sub: "Price return in each fund's trading currency", bench: false, label: "Asia-listed ETF performance",
    view: { asset: "all", regions: [], type: "all", btype: "all", exch: [], groupBy: "exchange", rel: false, sort: { k: "chg1d", dir: -1 } },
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
      <EtfTable key={sub} cfg={CFG[sub]} />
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
const HOME_CCY = { SGX: "SGD", HKEX: "HKD", TSE: "JPY" };
// Rough USD rates, used only to apply the $1m-a-day "thin" test to funds that
// trade in other currencies — not for any figure shown.
const USD_PER = { USD: 1, SGD: 0.77, HKD: 0.128, JPY: 0.0066, CNY: 0.14 };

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
const typeInfo = r => (isBond(r) ? BOND_TYPES : TYPES).find(t => t.id === r.k);
const typeLabel = r => typeInfo(r)?.label || r.k;
// A country's funds on one exchange (US-listed funds have no exchange field).
const mkt = r => `${r.xc || ""}|${r.c}`;
const ccyOf = r => r.fd?.ccy || r.ccy || "USD";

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
// assets, yield, volume and the 3-year change twice a day. The last answer is kept in this
// browser so the table draws at once on the next visit.
function useEtfData(symbols, cacheKey) {
  const [quotes, setQuotes] = useState({});
  const [fund, setFund] = useState({});
  const [long, setLong] = useState({});
  const [meta, setMeta] = useState({ qAt: null, fAt: null, qErr: null, fErr: null, lErr: null, loading: false, loaded: false });
  const fAtRef = useRef(0), lAtRef = useRef(0);

  const loadQuotes = useCallback(async () => {
    setMeta(m => ({ ...m, loading: true }));
    try {
      const { out, at } = await fetchAll("quotes", symbols);
      setQuotes(out);
      setMeta(m => ({ ...m, qAt: at, qErr: Object.keys(out).length ? null : "Yahoo returned no prices", loading: false, loaded: true }));
      const prev = (await sGet(cacheKey)) || {};
      sSet(cacheKey, { ...prev, quotes: out, qAt: at });
    } catch (e) { setMeta(m => ({ ...m, qErr: e.message, loading: false })); }
  }, [symbols, cacheKey]);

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
      if (c?.long) { setLong(c.long); lAtRef.current = c.lAt || 0; }
      if (Date.now() - lAtRef.current > FUND_MS) loadLong();
    })();
    const id = setInterval(() => {
      loadQuotes();
      if (Date.now() - fAtRef.current > FUND_MS) loadFund();
      if (Date.now() - lAtRef.current > FUND_MS) loadLong();
    }, QUOTES_MS);
    const onFocus = () => { if (document.visibilityState === "visible") loadQuotes(); };
    document.addEventListener("visibilitychange", onFocus);
    return () => { live = false; clearInterval(id); document.removeEventListener("visibilitychange", onFocus); };
  }, [symbols, cacheKey, loadQuotes, loadFund, loadLong]);

  return { quotes, fund, long, meta, refresh: () => { loadQuotes(); loadFund(); loadLong(); } };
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
  const fx = USD_PER[f?.ccy || e.ccy || "USD"] ?? null;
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
  asset: "Stocks, then bonds.", exchange: "SGX, HKEX, then TSE — each in its own currency and time zone.",
};

function EtfTable({ cfg }) {
  const fs = useFs();
  const narrow = useNarrow();
  const symbols = useMemo(() => cfg.list.map(e => e.t), [cfg]);
  const { quotes, fund, long, meta, refresh } = useEtfData(symbols, cfg.cacheKey);
  const [view, setView] = useState(cfg.view);
  const [search, setSearch] = useState("");
  const [showHidden, setShowHidden] = useState(false);
  const [regionsOpen, setRegionsOpen] = useState(false);
  const asia = cfg.id === "asia";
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
      all.push({ ...e, q: lq, fd: f, fee: feeOf(e, f), yld: yldOf(f), thin: thinness(e, q, f) });
    }
    // Each equity variant knows its country's core fund (on the same exchange), for the fee comparison.
    const core = Object.fromEntries(all.filter(r => r.k === "core" && !isBond(r)).map(r => [mkt(r), r]));
    for (const r of all) if (!isBond(r) && r.k !== "core" && core[mkt(r)]) r.core = { t: core[mkt(r)].code || core[mkt(r)].t, fee: core[mkt(r)].fee.v };
    return { all, hidden };
  }, [cfg.list, quotes, fund, long, meta.loaded]);

  const spy = cfg.bench ? all.find(r => r.bench)?.q || null : null;
  const rel = cfg.bench && view.rel;
  const hasBonds = all.some(isBond);
  const showEq = view.asset !== "bond" || !hasBonds, showBd = view.asset !== "equity" && hasBonds;
  const regions = REGIONS.filter(rg => rg !== APXJ && all.some(r => r.r === rg && (isBond(r) ? showBd : showEq)));
  const types = TYPES.filter(t => t.id === "core" || all.some(r => !isBond(r) && r.k === t.id));
  const btypes = BOND_TYPES.filter(t => all.some(r => isBond(r) && r.k === t.id));
  const groupOpts = ["none", "region", "country", ...(showEq && showBd ? ["asset"] : []), ...(asia ? ["exchange"] : [])];
  const groupBy = groupOpts.includes(view.groupBy) ? view.groupBy : "none";

  const shown = useMemo(() => {
    const s = search.trim().toLowerCase();
    const match = r => !s || [r.c, r.t, r.code || "", r.n, r.i, r.tag || ""].some(x => x.toLowerCase().includes(s));
    const eq = all.filter(r => !isBond(r)), bd = all.filter(isBond);
    let rows = [];
    if (showEq) {
      if (view.type === "core") rows = eq.filter(r => r.k === "core");
      else if (view.type === "all") rows = eq;
      else if (view.type === "regional") rows = eq.filter(r => r.k === "regional");
      else {
        // A variant type brings its country's core fund along, marked, for comparison.
        const picked = eq.filter(r => r.k === view.type);
        const cs = new Set(picked.map(mkt));
        rows = [...picked, ...eq.filter(r => r.k === "core" && cs.has(mkt(r))).map(r => ({ ...r, ref: true }))];
      }
    }
    if (showBd) rows = rows.concat(view.btype === "all" ? bd : bd.filter(r => r.k === view.btype));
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
  }, [all, showEq, showBd, view.type, view.btype, view.regions, view.exch, rel, search, spy]);

  const scales = useMemo(() => Object.fromEntries(COLS.map(c => [c.k, scaleOf(shown.filter(r => !r.bench), c.k)])), [shown]);

  const groups = useMemo(() => {
    const { k, dir } = view.sort;
    const val = r => (k === "name" ? r.c.toLowerCase() : k === "region" ? r.r : k === "fee" ? r.fee.v : k === "yld" ? r.yld : r.v[k]);
    const none = v => v === null || v === undefined;
    const cmp = (a, b) => {
      const va = val(a), vb = val(b);
      if (none(va) || none(vb)) return none(va) - none(vb) || a.c.localeCompare(b.c);
      return (va < vb ? -1 : va > vb ? 1 : 0) * dir || a.c.localeCompare(b.c) || (a.k === "core" ? -1 : b.k === "core" ? 1 : 0);
    };
    if (groupBy === "none") return [["", [...shown].sort(cmp)]];
    const keyOf = r => (groupBy === "region" ? r.r : groupBy === "asset" ? (isBond(r) ? "Bonds" : "Stocks") : groupBy === "exchange" ? r.xc
      : isBond(r) ? `Bonds · ${typeLabel(r)}` : r.c);
    const m = new Map();
    for (const r of shown) { const g = keyOf(r); if (!m.has(g)) m.set(g, []); m.get(g).push(r); }
    const rank = groupBy === "region" ? g => REGIONS.indexOf(g) : groupBy === "asset" ? g => (g === "Stocks" ? 0 : 1)
      : groupBy === "exchange" ? g => EXCHANGES.findIndex(x => x.id === g) : null;
    const order = rank ? (a, b) => rank(a[0]) - rank(b[0])
      : (a, b) => a[0].startsWith("Bonds") - b[0].startsWith("Bonds") || b[1].length - a[1].length || a[0].localeCompare(b[0]);
    // Within a country: core first, then the variants in the chosen order.
    const inner = groupBy === "country" ? (a, b) => (a.k === "core" && !isBond(a) ? -1 : b.k === "core" && !isBond(b) ? 1 : cmp(a, b)) : cmp;
    return [...m.entries()].map(([g, rs]) => [g, rs.sort(inner)]).sort(order);
  }, [shown, view.sort, groupBy]);

  const headClick = k => set({ sort: view.sort.k === k ? { k, dir: -view.sort.dir } : { k, dir: k === "name" || k === "region" || k === "fee" ? 1 : -1 } });

  const zoom = fs(100) / 100;
  const figW = Math.round((narrow ? 47 : 60) * zoom), feeW = Math.round((narrow ? 34 : 40) * zoom), regW = Math.round(96 * zoom);
  const nameMin = narrow ? 104 : 170;
  const cols = `minmax(${nameMin}px,1.6fr)${narrow ? "" : ` ${regW}px`} ${COLS.map(() => `${figW}px`).join(" ")} ${feeW}px ${feeW}px`;
  const minW = nameMin + (narrow ? 0 : regW) + figW * COLS.length + feeW * 2 + 6 * (COLS.length + 3);

  const lastDate = spy?.lastDate || Object.values(quotes).map(q => q.lastDate).sort().pop();
  const counted = shown.filter(r => !r.ref && !(rel && r.bench));
  const regionTip = APXJ_TIP + APXJ_TIP_REGIONAL[cfg.id];

  const head = (key, label, tip, align = "right") => (
    <span key={key} role="columnheader" aria-sort={view.sort.k === key ? (view.sort.dir > 0 ? "ascending" : "descending") : undefined} onClick={() => headClick(key)}
      style={{ ...smallMono(fs, view.sort.k === key ? C.ink : C.faint), fontSize: fs(8), letterSpacing: "0.06em", whiteSpace: "nowrap", textAlign: align, cursor: "default",
        fontWeight: view.sort.k === key ? 700 : 400, ...(key === "name" ? { position: "sticky", left: 0, background: C.card, zIndex: 1 } : {}) }}>
      <Tip tip={tip} underline={false}>{label}{view.sort.k === key ? (view.sort.dir > 0 ? " ↑" : " ↓") : ""}</Tip>
    </span>
  );
  const typeChipTip = t => (t.id === "regional" ? t.tip : `${t.tip} The country's core fund is shown alongside, marked "base".`);

  return (
    <div style={{ ...card, padding: "12px 14px", marginBottom: 14, maxWidth: 1000 }}>
      {/* Title and source */}
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap", marginBottom: 2 }}>
        <span style={kickerStyle(fs)}>{cfg.title} · {counted.length}</span>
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

      {/* Controls — chips on a wide screen, drop-downs on a phone */}
      {narrow ? (
        <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap", margin: "8px 0" }}>
          {hasBonds && (
            <select value={view.asset} onChange={e => set({ asset: e.target.value })} aria-label="Asset" style={inputStyle}>
              {ASSETS.map(a => <option key={a.id} value={a.id}>{a.label}</option>)}
            </select>
          )}
          {showEq && (
            <select value={view.type} onChange={e => set({ type: e.target.value })} aria-label="Stock funds" style={inputStyle}>
              <option value="core">core funds</option><option value="all">all stock funds</option>
              {types.filter(t => t.id !== "core").map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          )}
          {showBd && (
            <select value={view.btype} onChange={e => set({ btype: e.target.value })} aria-label="Bond segment" style={inputStyle}>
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
          {hasBonds && <>
            <span style={smallMono(fs)}>asset</span>
            <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
              {ASSETS.map(a => <Tip key={a.id} underline={false} tip={a.tip}><button onClick={() => set({ asset: a.id })} style={chipBtn(view.asset === a.id, C.ink)}>{a.label}</button></Tip>)}
            </div>
          </>}
          {showEq && <>
            <span style={smallMono(fs)}>{hasBonds ? "stock funds" : "funds"}</span>
            <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
              <Tip underline={false} tip={asia ? "The main fund for each market." : "Carson's set: one standard fund per country."}><button onClick={() => set({ type: "core" })} style={chipBtn(view.type === "core", C.ink)}>core</button></Tip>
              <Tip underline={false} tip="Every stock fund."><button onClick={() => set({ type: "all" })} style={chipBtn(view.type === "all", C.ink)}>all</button></Tip>
              {types.filter(t => t.id !== "core").map(t => (
                <Tip key={t.id} underline={false} tip={typeChipTip(t)}>
                  <button onClick={() => set({ type: t.id })} style={chipBtn(view.type === t.id, C.ink)}>{t.label}</button>
                </Tip>
              ))}
            </div>
          </>}
          {showBd && <>
            <span style={smallMono(fs)}>bond funds</span>
            <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
              <Tip underline={false} tip="Every bond fund."><button onClick={() => set({ btype: "all" })} style={chipBtn(view.btype === "all", C.ink)}>all</button></Tip>
              {btypes.map(t => (
                <Tip key={t.id} underline={false} tip={t.tip}><button onClick={() => set({ btype: t.id })} style={chipBtn(view.btype === t.id, C.ink)}>{t.label}</button></Tip>
              ))}
            </div>
          </>}
          {asia && <>
            <span style={smallMono(fs)}>exchange</span>
            <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
              <button onClick={() => toggleIn("exch", "all")} style={chipBtn(!view.exch.length, C.ink)}>all</button>
              {EXCHANGES.map(x => (
                <Tip key={x.id} underline={false} tip={x.tip}><button onClick={() => toggleIn("exch", x.id)} aria-pressed={view.exch.includes(x.id)} style={chipBtn(view.exch.includes(x.id), C.ink)}>{x.label}</button></Tip>
              ))}
            </div>
          </>}
          <Tip underline={false} tip="Click several regions to combine them; ‘all’ clears the choice."><span style={smallMono(fs)}>region</span></Tip>
          <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
            <RegionChips regions={regions} sel={view.regions} toggle={toggleRegion} tip={regionTip} />
          </div>
          <span style={smallMono(fs)}>group</span>
          <div style={{ display: "flex", gap: 5, flexWrap: "wrap", alignItems: "center" }}>
            {groupOpts.map(g => <Tip key={g} underline={false} tip={GROUP_TIP[g]}><button onClick={() => set({ groupBy: g })} style={chipBtn(groupBy === g, C.ink)}>{g}</button></Tip>)}
            {cfg.bench && (
              <Tip underline={false} tip={{ t: "Against SPY", d: "Each figure minus SPY's over the same period, in percentage points — which markets are beating the US, and by how much.", r: "Footer counts how many beat SPY." }}>
                <button onClick={() => set({ rel: !view.rel })} style={{ ...chipBtn(view.rel, C.blue), marginLeft: 8 }}>vs SPY</button>
              </Tip>
            )}
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="find a market, fund or ticker…" aria-label="Find a market, fund or ticker"
              style={{ ...inputStyle, ...searchFont(fs), width: 210, marginLeft: "auto" }} />
          </div>
        </div>
      )}

      {/* Table */}
      <div style={{ overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
        <div role="table" aria-label={cfg.label} translate="no" className="notranslate" style={{ minWidth: minW }}>
          <div role="row" style={{ display: "grid", gridTemplateColumns: cols, gap: 6, padding: "0 0 3px", borderBottom: `1px solid ${C.ink}` }}>
            {head("name", asia ? "MARKET (ETF)" : "COUNTRY (ETF)", {
              t: asia ? "Market and fund" : "Country and fund",
              d: [asia ? "Each fund's code and exchange; the currency is shown where it differs from the exchange's own" : "Core funds are Carson's set; variants carry a type tag",
                "Bond funds carry their segment in blue", "‘thin’ = under $50m of assets or under $1m traded a day"],
              r: "Hover a row's name for the fund, issuer and index." }, "left")}
            {!narrow && head("region", "REGION", "Carson's regional labels: Dev. = developed, EM = emerging. Bond funds sit where their borrowers are.", "left")}
            {COLS.map(c => head(c.k, c.label, c.tip))}
            {head("yld", "YIELD", { t: "Distribution yield, %", d: ["Trailing 12 months of distributions ÷ price (Yahoo)", "For bond funds, the income the price columns leave out; for money-market funds, close to the whole return", "Zero for funds that reinvest rather than pay out"] })}
            {head("fee", "FEE", { t: "Expense ratio, % a year", d: "Yahoo's live net expense ratio where it carries one; otherwise the figure checked for this tab.", src: `Checked ${asia ? "Dec 2026" : FEES_CHECKED} · hover a fee for its source` })}
          </div>
          {groups.map(([g, rs]) => (
            <div key={g || "all"} role="rowgroup">
              {g && <GroupRow label={g} rows={rs} cols={cols} narrow={narrow} fs={fs} byRegion={groupBy === "region"} rel={rel} />}
              {rs.map(r => <Row key={r.t + (r.ref ? "-ref" : "")} r={r} cols={cols} narrow={narrow} fs={fs} scales={scales} rel={rel} asia={asia} />)}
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
              <span role="cell" /><span role="cell" />
            </div>
          )}
        </div>
      </div>

      {/* Footnote: source, hidden funds */}
      <div style={{ ...smallMono(fs), marginTop: 8, lineHeight: 1.6 }}>
        Prices: Yahoo Finance · SECONDARY-reliable{asia ? "; during Asian sessions the latest price is delayed (typically 15–20 minutes)" : ""}.
        {" "}{asia ? "Codes checked Dec 2026; fees where found (Japanese fees before consumption tax)." : `Fees checked ${FEES_CHECKED}; Yahoo's live figure used where it has one.`}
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
    </div>
  );
}

function GroupRow({ label, rows, cols, narrow, fs, byRegion, rel }) {
  // A region line is the equal-weighted average of its core equity funds; other lines carry no figures.
  const core = rows.filter(r => r.k === "core" && !isBond(r) && !r.bench);
  const avg = k => { const v = core.map(r => r.v[k]).filter(ok); return byRegion && v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  return (
    <div role="row" style={{ display: "grid", gridTemplateColumns: cols, gap: 6, alignItems: "center", padding: "7px 0 3px", borderBottom: `1px solid ${C.line}` }}>
      <span role="cell" style={{ ...kickerStyle(fs), color: C.ink, position: "sticky", left: 0, background: C.card }}>
        <Tip underline={false} tip={byRegion && core.length ? `${core.length} core equity fund${core.length === 1 ? "" : "s"}; figures on this line are their equal-weighted average.` : null}>
          {label.toUpperCase()} <span style={{ color: C.mute, fontWeight: 400 }}>· {rows.length}</span>
        </Tip>
      </span>
      {!narrow && <span role="cell" />}
      {COLS.map(c => {
        const v = avg(c.k);
        return <span key={c.k} role="cell" style={{ fontFamily: MONO, fontSize: fs(10), textAlign: "right", color: C.sub }}>{ok(v) ? (rel ? fmtPp(v) : fmtPct(v)) : ""}</span>;
      })}
      <span role="cell" /><span role="cell" />
    </div>
  );
}

function Row({ r, cols, narrow, fs, scales, rel, asia }) {
  const bench = r.bench;
  const fee = r.fee;
  const ccy = ccyOf(r);
  const code = r.code || r.t;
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
  const nameTip = {
    t: r.n,
    d: [`${r.i} · index: ${r.x}`, ...(r.notes || []),
      asia ? `Trades on ${r.xc} in ${ccy}${r.other ? ` · other counters: ${r.other}` : ""}` : null,
      !isBond(r) && r.k !== "core" ? `Fee ${fmtFee(r.fee.v)}%${r.core && ok(r.core.fee) ? ` vs ${fmtFee(r.core.fee)}% for ${r.core.t}` : ""}` : null,
      ok(r.yld) ? `Distribution yield ${fmtYld(r.yld)}% (trailing 12 months)` : null,
      ok(r.fd?.aum) ? `Assets ${money(r.fd.aum)}` : null, ok(r.fd?.adv) && ok(r.q?.last) ? `Trades ~${money(r.fd.adv * r.q.last)} a day (3-month average)` : null,
      asia && r.fd?.name ? `Yahoo's name: ${r.fd.name}` : null,
      r.extra ? "Not in Carson's 46" : null].filter(Boolean),
    r: [isBond(r) ? info?.tip : info?.how, r.thin ? `Thin (${r.thin}): wider spreads and a slow exit — demand a higher hurdle and keep the position small.` : null].filter(Boolean).join(" ") || null,
    src: r.q ? `Last price ${r.q.lastDate} · Yahoo Finance` : null,
  };
  const bg = bench ? C.cream : C.card;
  const showType = r.k !== "core" || isBond(r);
  return (
    <div role="row" style={{ display: "grid", gridTemplateColumns: cols, gap: 6, alignItems: "stretch", borderBottom: `1px solid ${C.line2}`, lineHeight: 1.25,
      ...(bench ? { borderTop: `1px solid ${C.ink}`, borderBottom: `1px solid ${C.ink}`, background: C.cream } : {}), opacity: r.ref ? 0.72 : 1 }}>
      <span role="cell" style={{ display: "flex", alignItems: "baseline", gap: 5, minWidth: 0, overflow: "hidden", padding: "3px 0", position: "sticky", left: 0, background: bg, zIndex: 1 }}>
        <Tip underline={false} tip={nameTip}>
          <span style={{ fontFamily: SERIF, fontSize: fs(12.5), color: C.ink, fontWeight: bench ? 600 : 400, whiteSpace: "nowrap" }}>{r.c}</span>
        </Tip>
        <span style={{ ...smallMono(fs), whiteSpace: "nowrap" }}>{code}</span>
        {asia && <span style={{ ...smallMono(fs, C.faint), fontSize: fs(8), whiteSpace: "nowrap" }}>{r.xc}{ccy !== HOME_CCY[r.xc] ? ` · ${ccy}` : ""}</span>}
        {showType && <span style={{ ...smallMono(fs, C.blue), fontSize: fs(8), whiteSpace: "nowrap" }}>{typeLabel(r)}</span>}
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
      <span role="cell" style={{ fontFamily: MONO, fontSize: fs(9.5), color: isBond(r) ? C.sub : C.faint, textAlign: "right", alignSelf: "center" }}>{fmtYld(r.yld)}</span>
      <span role="cell" style={{ fontFamily: MONO, fontSize: fs(9), color: C.faint, textAlign: "right", alignSelf: "center" }}>
        <Tip underline={false} tip={feeTip}>{fmtFee(fee.v)}</Tip>
      </span>
    </div>
  );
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
