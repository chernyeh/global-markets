import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import Tip from "../macro/Tip.jsx";
import { C, MONO, SERIF, card, kickerStyle, smallMono, chipBtn, inputStyle, useFs, useNarrow } from "../macro/macroStyles.js";
import { fmtPct, fmtPp, fmtBig, fmtDayY, ok } from "../watch/watchFormat.js";
import { timeAgo } from "../helpers.jsx";
import { SK, sGet, sSet } from "../../storage.js";
import { isStale } from "../../watchCalc.js";
import { COUNTRY_ETFS, REGIONS, TYPES, FEE_SRC, FEES_CHECKED } from "../../data/countryEtfs.js";

// 🌐 Countries tab: the Carson-style country ETF table, live. US-listed ETFs,
// price return in USD for the day, week, month, quarter and year to date,
// tinted green/red by size within each column. Sort by any column; filter by
// region, fund type (core / small cap / hedged / …) or a search; group by
// region or country; read every figure against SPY. Fees sit quietly at the
// end. Prices and fees reuse the Watchlist's public endpoints (/api/watch
// kind=quotes and kind=fund) — no app key, no personal data.

const QUOTES_MS = 10 * 60 * 1000, FUND_MS = 12 * 60 * 60 * 1000;
const SYMBOLS = COUNTRY_ETFS.map(e => e.t);
const COLS = [
  { k: "chg1d", label: "1D", tip: { t: "Daily", d: "Latest session's close against the previous close." } },
  { k: "wtd", label: "WTD", tip: { t: "Week to date", d: "Against the last close before this week began (Monday)." } },
  { k: "mtd", label: "MTD", tip: { t: "Month to date", d: "Against the last close of the previous month." } },
  { k: "qtd", label: "QTD", tip: { t: "Quarter to date", d: "Against the last close of the previous quarter." } },
  { k: "ytd", label: "YTD", tip: { t: "Year to date", d: "Against the last close of the previous year." } },
];
const DEFAULT_VIEW = { regions: [], type: "core", groupBy: "none", rel: false, sort: { k: "chg1d", dir: -1 } };

// A region of our own on top of Carson's labels: every Asia-Pacific market but
// Japan, developed and emerging. MSCI's AC Asia Pacific ex Japan leaves out
// Vietnam (frontier); it is in here as an Asia-Pacific market.
const APXJ = "Asia-Pac ex Japan";
const APXJ_TIP = "Every Asia-Pacific market except Japan: Australia, New Zealand, Hong Kong and Singapore, plus emerging Asia (China, India, Korea, Taiwan, ASEAN) and Vietnam. MSCI's AC Asia Pacific ex Japan index leaves out Vietnam (frontier).";
const APXJ_TIP_REGIONAL = " Regional funds: AAXJ and AIA (Asia ex Japan), EPP (developed Pacific ex Japan), EEMA and GMF (emerging Asia).";
// Regional funds belong by their own region or the further regions they list (`zones`).
const inApxj = r => (r.k === "regional" ? r.r === APXJ || !!r.zones?.includes(APXJ)
  : r.c !== "Japan" && (r.r === "Dev. Asia-Pac" || r.r === "EM Asia-Pac" || r.c === "Vietnam"));
// The find box types in the same face and size as the fund names it searches.
const searchFont = fs => ({ fontFamily: SERIF, fontSize: fs(12.5), padding: "2px 8px" });
const inRegions = (r, sel) => !sel.length || sel.some(rg => (rg === APXJ ? inApxj(r) : r.r === rg || !!r.zones?.includes(rg)));

async function getJson(url) {
  const r = await fetch(url);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}

// Prices every 10 minutes while the tab is open (the CDN holds them 5); fees,
// assets and volume twice a day. The last answer is kept in this browser so
// the table draws at once on the next visit.
function useCountryData() {
  const [quotes, setQuotes] = useState({});
  const [fund, setFund] = useState({});
  const [meta, setMeta] = useState({ qAt: null, fAt: null, qErr: null, fErr: null, loading: false, loaded: false });
  const fAtRef = useRef(0);

  const loadQuotes = useCallback(async () => {
    setMeta(m => ({ ...m, loading: true }));
    try {
      const j = await getJson(`/api/watch?kind=quotes&symbols=${SYMBOLS.join(",")}`);
      const at = j.fetchedAt || Date.now();
      setQuotes(j.quotes || {});
      setMeta(m => ({ ...m, qAt: at, qErr: Object.keys(j.quotes || {}).length ? null : "Yahoo returned no prices", loading: false, loaded: true }));
      const prev = (await sGet(SK.countryQuotes)) || {};
      sSet(SK.countryQuotes, { ...prev, quotes: j.quotes || {}, qAt: at });
    } catch (e) { setMeta(m => ({ ...m, qErr: e.message, loading: false })); }
  }, []);

  const loadFund = useCallback(async () => {
    try {
      const j = await getJson(`/api/watch?kind=fund&symbols=${SYMBOLS.join(",")}`);
      const at = j.fetchedAt || Date.now();
      fAtRef.current = at;
      setFund(j.fund || {});
      setMeta(m => ({ ...m, fAt: at, fErr: Object.keys(j.fund || {}).length ? null : "Yahoo returned no fund data" }));
      const prev = (await sGet(SK.countryQuotes)) || {};
      sSet(SK.countryQuotes, { ...prev, fund: j.fund || {}, fAt: at });
    } catch (e) { setMeta(m => ({ ...m, fErr: e.message })); }
  }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      const c = await sGet(SK.countryQuotes);
      if (!live) return;
      if (c?.quotes) { setQuotes(c.quotes); setMeta(m => ({ ...m, qAt: c.qAt || null })); }
      if (c?.fund) { setFund(c.fund); setMeta(m => ({ ...m, fAt: c.fAt || null })); fAtRef.current = c.fAt || 0; }
      loadQuotes();
      if (Date.now() - fAtRef.current > FUND_MS) loadFund();
    })();
    const id = setInterval(() => { loadQuotes(); if (Date.now() - fAtRef.current > FUND_MS) loadFund(); }, QUOTES_MS);
    const onFocus = () => { if (document.visibilityState === "visible") loadQuotes(); };
    document.addEventListener("visibilitychange", onFocus);
    return () => { live = false; clearInterval(id); document.removeEventListener("visibilitychange", onFocus); };
  }, [loadQuotes, loadFund]);

  return { quotes, fund, meta, refresh: () => { loadQuotes(); loadFund(); } };
}

// Fee shown: Yahoo's live net expense ratio where it has one, else the figure
// checked for this tab. Both go in the tooltip when they differ.
function feeOf(e, f) {
  const live = ok(f?.er) && f.er > 0 ? f.er : null;
  return { v: live ?? e.er, live, checked: e.er, src: live !== null ? "yahoo" : e.src };
}
const fmtFee = v => (!ok(v) ? "—" : v < 0.1 ? v.toFixed(3) : v.toFixed(2));

// Thin: under $50m of assets or under $1m traded a day — wide spreads, and an
// exit can take days. A higher hurdle and a smaller position.
function thinness(q, f) {
  const aum = f?.aum, adv = ok(f?.adv) && ok(q?.last) ? f.adv * q.last : null;
  const why = [];
  if (ok(aum) && aum < 50e6) why.push(`assets $${fmtBig(aum)}`);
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

const typeLabel = id => TYPES.find(t => t.id === id)?.label || id;

export default function CountriesTab() {
  const fs = useFs();
  const narrow = useNarrow();
  const { quotes, fund, meta, refresh } = useCountryData();
  const [view, setView] = useState(DEFAULT_VIEW);
  const [search, setSearch] = useState("");
  const [showHidden, setShowHidden] = useState(false);
  const [regionsOpen, setRegionsOpen] = useState(false);
  useEffect(() => {
    sGet(SK.countryView).then(v => {
      if (!v || typeof v !== "object") return;
      // Earlier versions kept one region as a string.
      const { region, ...rest } = v;
      const regions = Array.isArray(rest.regions) ? rest.regions : region && region !== "all" ? [region] : [];
      setView(x => ({ ...x, ...rest, regions }));
    });
  }, []);
  const set = patch => setView(v => { const n = { ...v, ...patch }; sSet(SK.countryView, n); return n; });
  const toggleRegion = rg => set({ regions: rg === "all" ? [] : view.regions.includes(rg) ? view.regions.filter(x => x !== rg) : [...view.regions, rg] });

  // Every fund with its prices; ones Yahoo can't price (or hasn't for 5+ days) go to "not shown".
  const { all, hidden } = useMemo(() => {
    const all = [], hidden = [];
    for (const e of COUNTRY_ETFS) {
      const q = quotes[e.t] || null, f = fund[e.t] || null;
      const dead = meta.loaded && (!q || isStale(q));
      if (dead) { hidden.push({ ...e, why: q ? `last price ${q.lastDate}` : "no price from Yahoo" }); continue; }
      if (!q && e.k !== "core") continue;
      if (!q && e.extra) continue;
      all.push({ ...e, q, fd: f, fee: feeOf(e, f), thin: thinness(q, f) });
    }
    // Each variant knows its country's core fund, for the fee comparison.
    const core = Object.fromEntries(all.filter(r => r.k === "core").map(r => [r.c, r]));
    for (const r of all) if (r.k !== "core" && core[r.c]) r.core = { t: core[r.c].t, fee: core[r.c].fee.v };
    return { all, hidden };
  }, [quotes, fund, meta.loaded]);

  const spy = all.find(r => r.bench)?.q || null;
  const regions = REGIONS.filter(rg => rg !== APXJ && all.some(r => r.r === rg));
  const types = TYPES.filter(t => t.id === "core" || all.some(r => r.k === t.id));

  const shown = useMemo(() => {
    const s = search.trim().toLowerCase();
    const match = r => !s || [r.c, r.t, r.n, r.i, r.tag || ""].some(x => x.toLowerCase().includes(s));
    let rows;
    if (view.type === "core") rows = all.filter(r => r.k === "core");
    else if (view.type === "regional") rows = all.filter(r => r.k === "regional");
    else if (view.type === "all") rows = all;
    else {
      // A variant type brings its country's core fund along, marked, for comparison.
      const picked = all.filter(r => r.k === view.type);
      const cs = new Set(picked.map(r => r.c));
      rows = [...picked, ...all.filter(r => r.k === "core" && cs.has(r.c)).map(r => ({ ...r, ref: true }))];
    }
    rows = rows.filter(r => inRegions(r, view.regions) && match(r));
    // Figures as shown: absolute, or minus SPY's over the same period.
    return rows.map(r => {
      const v = {};
      for (const c of COLS) {
        const x = r.q?.[c.k];
        v[c.k] = !ok(x) ? null : view.rel ? (ok(spy?.[c.k]) ? x - spy[c.k] : null) : x;
      }
      return { ...r, v };
    });
  }, [all, view.type, view.regions, view.rel, search, spy]);

  const scales = useMemo(() => Object.fromEntries(COLS.map(c => [c.k, scaleOf(shown.filter(r => !r.bench), c.k)])), [shown]);

  const groups = useMemo(() => {
    const { k, dir } = view.sort;
    const val = r => (k === "name" ? r.c.toLowerCase() : k === "region" ? r.r : k === "fee" ? r.fee.v : r.v[k]);
    const none = v => v === null || v === undefined;
    const cmp = (a, b) => {
      const va = val(a), vb = val(b);
      if (none(va) || none(vb)) return none(va) - none(vb) || a.c.localeCompare(b.c);
      return (va < vb ? -1 : va > vb ? 1 : 0) * dir || a.c.localeCompare(b.c) || (a.k === "core" ? -1 : b.k === "core" ? 1 : 0);
    };
    if (view.groupBy === "none") return [["", [...shown].sort(cmp)]];
    const keyOf = r => (view.groupBy === "region" ? r.r : r.c);
    const m = new Map();
    for (const r of shown) { const g = keyOf(r); if (!m.has(g)) m.set(g, []); m.get(g).push(r); }
    const order = view.groupBy === "region" ? (a, b) => REGIONS.indexOf(a[0]) - REGIONS.indexOf(b[0]) : (a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]);
    // Within a country: core first, then the variants in the chosen order.
    const inner = view.groupBy === "country" ? (a, b) => (a.k === "core" ? -1 : b.k === "core" ? 1 : cmp(a, b)) : cmp;
    return [...m.entries()].map(([g, rs]) => [g, rs.sort(inner)]).sort(order);
  }, [shown, view.sort, view.groupBy]);

  const headClick = k => set({ sort: view.sort.k === k ? { k, dir: -view.sort.dir } : { k, dir: k === "name" || k === "region" || k === "fee" ? 1 : -1 } });

  const zoom = fs(100) / 100;
  const figW = Math.round((narrow ? 47 : 60) * zoom), feeW = Math.round((narrow ? 34 : 40) * zoom), regW = Math.round(96 * zoom);
  const nameMin = narrow ? 104 : 170;
  const cols = `minmax(${nameMin}px,1.6fr)${narrow ? "" : ` ${regW}px`} ${COLS.map(() => `${figW}px`).join(" ")} ${feeW}px`;
  const minW = nameMin + (narrow ? 0 : regW) + figW * COLS.length + feeW + 6 * (COLS.length + 2);

  const lastDate = spy?.lastDate || Object.values(quotes).map(q => q.lastDate).sort().pop();
  const counted = shown.filter(r => !r.ref && !(view.rel && r.bench));

  const head = (key, label, tip, align = "right") => (
    <span key={key} role="columnheader" aria-sort={view.sort.k === key ? (view.sort.dir > 0 ? "ascending" : "descending") : undefined} onClick={() => headClick(key)}
      style={{ ...smallMono(fs, view.sort.k === key ? C.ink : C.faint), fontSize: fs(8), letterSpacing: "0.06em", whiteSpace: "nowrap", textAlign: align, cursor: "pointer",
        fontWeight: view.sort.k === key ? 700 : 400, ...(key === "name" ? { position: "sticky", left: 0, background: C.card, zIndex: 1 } : {}) }}>
      <Tip tip={tip} underline={false}>{label}{view.sort.k === key ? (view.sort.dir > 0 ? " ↑" : " ↓") : ""}</Tip>
    </span>
  );

  return (
    <div style={{ ...card, padding: "12px 14px", marginBottom: 14, maxWidth: 1000 }}>
      {/* Title and source */}
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap", marginBottom: 2 }}>
        <span style={kickerStyle(fs)}>COUNTRY ETF PERFORMANCE · {counted.length}</span>
        <span style={{ fontFamily: SERIF, fontSize: fs(12.5), color: C.sub }}>
          Price return in USD{lastDate ? `, as of ${fmtDayY(lastDate)}` : ""}{view.rel ? " — against SPY, in percentage points" : ""}
        </span>
        <span style={{ ...smallMono(fs), marginLeft: "auto" }}>
          {meta.loading ? "updating…" : meta.qAt ? `prices ${timeAgo(meta.qAt)}` : ""}
          <button onClick={refresh} disabled={meta.loading} title="Fetch prices and fees again" aria-label="Refresh"
            style={{ border: "none", background: "none", cursor: meta.loading ? "wait" : "pointer", color: C.mute, fontSize: fs(11), marginLeft: 4 }}>⟳</button>
        </span>
      </div>
      {(meta.qErr || meta.fErr) && (
        <div style={{ ...smallMono(fs, C.red), marginBottom: 4 }}>⚠ {meta.qErr ? `Prices: ${meta.qErr}` : ""}{meta.qErr && meta.fErr ? " · " : ""}{meta.fErr ? `Fees: ${meta.fErr} — showing the checked figures` : ""}</div>
      )}

      {/* Controls — chips on a wide screen, three drop-downs on a phone */}
      {narrow ? (
        <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap", margin: "8px 0" }}>
          <select value={view.type} onChange={e => set({ type: e.target.value })} aria-label="Funds" style={inputStyle}>
            <option value="core">core funds</option><option value="all">all funds</option>
            {types.filter(t => t.id !== "core").map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          <button onClick={() => setRegionsOpen(o => !o)} aria-expanded={regionsOpen} style={{ ...inputStyle, cursor: "pointer" }}>
            {view.regions.length ? `${view.regions.length} region${view.regions.length > 1 ? "s" : ""}` : "all regions"} ▾
          </button>
          <select value={view.groupBy} onChange={e => set({ groupBy: e.target.value })} aria-label="Group by" style={inputStyle}>
            {["none", "region", "country"].map(g => <option key={g} value={g}>{g === "none" ? "no groups" : `by ${g}`}</option>)}
          </select>
          <button onClick={() => set({ rel: !view.rel })} style={chipBtn(view.rel, C.blue)}>vs SPY</button>
          {regionsOpen && <div style={{ display: "flex", gap: 5, flexWrap: "wrap", width: "100%" }}><RegionChips regions={regions} sel={view.regions} toggle={toggleRegion} /></div>}
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="find a country or ticker…" aria-label="Find a country or ticker"
            style={{ ...inputStyle, ...searchFont(fs), width: "100%" }} />
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", columnGap: 8, rowGap: 5, alignItems: "baseline", margin: "8px 0" }}>
          <span style={smallMono(fs)}>funds</span>
          <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
            <Tip underline={false} tip="Carson's set: one standard fund per country."><button onClick={() => set({ type: "core" })} style={chipBtn(view.type === "core", C.ink)}>core</button></Tip>
            <Tip underline={false} tip="Core funds and every variant."><button onClick={() => set({ type: "all" })} style={chipBtn(view.type === "all", C.ink)}>all</button></Tip>
            {types.filter(t => t.id !== "core").map(t => (
              <Tip key={t.id} underline={false} tip={t.id === "regional" ? t.tip : `${t.tip} The country's core fund is shown alongside, marked "base".`}>
                <button onClick={() => set({ type: t.id })} style={chipBtn(view.type === t.id, C.ink)}>{t.label}</button>
              </Tip>
            ))}
          </div>
          <Tip underline={false} tip="Click several regions to combine them; ‘all’ clears the choice."><span style={smallMono(fs)}>region</span></Tip>
          <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
            <RegionChips regions={regions} sel={view.regions} toggle={toggleRegion} />
          </div>
          <span style={smallMono(fs)}>group</span>
          <div style={{ display: "flex", gap: 5, flexWrap: "wrap", alignItems: "center" }}>
            {["none", "region", "country"].map(g => <button key={g} onClick={() => set({ groupBy: g })} style={chipBtn(view.groupBy === g, C.ink)}>{g}</button>)}
            <Tip underline={false} tip={{ t: "Against SPY", d: "Each figure minus SPY's over the same period, in percentage points — which markets are beating the US, and by how much.", r: "Footer counts how many beat SPY." }}>
              <button onClick={() => set({ rel: !view.rel })} style={{ ...chipBtn(view.rel, C.blue), marginLeft: 8 }}>vs SPY</button>
            </Tip>
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="find a country or ticker…" aria-label="Find a country or ticker"
              style={{ ...inputStyle, ...searchFont(fs), width: 190, marginLeft: "auto" }} />
          </div>
        </div>
      )}

      {/* Table */}
      <div style={{ overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
        <div role="table" aria-label="Country ETF performance" translate="no" className="notranslate" style={{ minWidth: minW }}>
          <div role="row" style={{ display: "grid", gridTemplateColumns: cols, gap: 6, padding: "0 0 3px", borderBottom: `1px solid ${C.ink}` }}>
            {head("name", "COUNTRY (ETF)", { t: "Country and fund", d: "Core funds are Carson's set; variants carry a type tag. ‘thin’ = under $50m of assets or under $1m traded a day.", r: "Hover a row's name for the fund, issuer and index." }, "left")}
            {!narrow && head("region", "REGION", "Carson's regional labels: Dev. = developed, EM = emerging.", "left")}
            {COLS.map(c => head(c.k, c.label, c.tip))}
            {head("fee", "FEE", { t: "Expense ratio, % a year", d: "Yahoo's live net expense ratio where it carries one; otherwise the figure checked for this tab.", src: `Checked ${FEES_CHECKED} · hover a fee for its source` })}
          </div>
          {groups.map(([g, rs]) => (
            <div key={g || "all"} role="rowgroup">
              {g && <GroupRow label={g} rows={rs} cols={cols} narrow={narrow} fs={fs} byRegion={view.groupBy === "region"} rel={view.rel} />}
              {rs.map(r => <Row key={r.t + (r.ref ? "-ref" : "")} r={r} cols={cols} narrow={narrow} fs={fs} scales={scales} rel={view.rel} />)}
            </div>
          ))}
          {!shown.length && <div style={{ ...smallMono(fs), padding: "14px 0", textAlign: "center" }}>{meta.loading && !all.length ? "Loading prices…" : "No funds match."}</div>}
          {shown.length > 0 && (
            <div role="row" style={{ display: "grid", gridTemplateColumns: cols, gap: 6, padding: "5px 0 0", borderTop: `1px solid ${C.ink}`, marginTop: 2 }}>
              <span role="cell" style={{ ...smallMono(fs, C.ink), fontWeight: 600, position: "sticky", left: 0, background: C.card }}>
                {view.rel ? "Ahead of SPY" : "Number higher"} (of {counted.length})
              </span>
              {!narrow && <span role="cell" />}
              {COLS.map(c => (
                <span key={c.k} role="cell" style={{ fontFamily: MONO, fontSize: fs(10.5), textAlign: "right", color: C.ink, fontWeight: 600 }}>
                  {counted.filter(r => ok(r.v[c.k]) && r.v[c.k] > 0).length}
                </span>
              ))}
              <span role="cell" />
            </div>
          )}
        </div>
      </div>

      {/* Footnote: source, hidden funds */}
      <div style={{ ...smallMono(fs), marginTop: 8, lineHeight: 1.6 }}>
        Prices: Yahoo Finance · SECONDARY-reliable.
        {" "}Fees checked {FEES_CHECKED}; Yahoo's live figure used where it has one.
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
          Not priced by Yahoo in the last 5 days (closed, renamed or delisted — or a Yahoo gap): {hidden.map(h => `${h.t} (${h.c}${h.k !== "core" ? `, ${typeLabel(h.k)}` : ""}: ${h.why})`).join(" · ")}
        </div>
      )}
    </div>
  );
}

function GroupRow({ label, rows, cols, narrow, fs, byRegion, rel }) {
  // A region line is the equal-weighted average of its core funds; a country line carries no figures.
  const core = rows.filter(r => r.k === "core" && !r.bench);
  const avg = k => { const v = core.map(r => r.v[k]).filter(ok); return byRegion && v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  return (
    <div role="row" style={{ display: "grid", gridTemplateColumns: cols, gap: 6, alignItems: "center", padding: "7px 0 3px", borderBottom: `1px solid ${C.line}` }}>
      <span role="cell" style={{ ...kickerStyle(fs), color: C.ink, position: "sticky", left: 0, background: C.card }}>
        <Tip underline={false} tip={byRegion ? `${core.length} core fund${core.length === 1 ? "" : "s"}; figures on this line are their equal-weighted average.` : null}>
          {label.toUpperCase()} <span style={{ color: C.mute, fontWeight: 400 }}>· {rows.length}</span>
        </Tip>
      </span>
      {!narrow && <span role="cell" />}
      {COLS.map(c => {
        const v = avg(c.k);
        return <span key={c.k} role="cell" style={{ fontFamily: MONO, fontSize: fs(10), textAlign: "right", color: C.sub }}>{ok(v) ? (rel ? fmtPp(v) : fmtPct(v)) : ""}</span>;
      })}
      <span role="cell" />
    </div>
  );
}

function Row({ r, cols, narrow, fs, scales, rel }) {
  const bench = r.bench;
  const fee = r.fee;
  const feeSrc = fee.src === "yahoo" ? { label: "Yahoo live net expense ratio", tier: "SECONDARY-reliable" } : FEE_SRC[fee.src];
  const differ = ok(fee.live) && ok(fee.checked) && Math.abs(fee.live - fee.checked) >= 0.015;
  const feeTip = ok(fee.v) ? {
    t: `${r.t} · ${fmtFee(fee.v)}% a year`,
    d: [`${r.n} (${r.i})`, r.core && ok(r.core.fee) ? `Core fund ${r.core.t}: ${fmtFee(r.core.fee)}%` : null,
      differ ? `Checked figure ${fmtFee(fee.checked)}% (${FEE_SRC[r.src]?.label || ""}); Yahoo now shows ${fmtFee(fee.live)}%` : null,
      ok(r.fd?.aum) ? `Assets $${fmtBig(r.fd.aum)}` : null].filter(Boolean),
    src: feeSrc ? `${feeSrc.label} · ${feeSrc.tier}` : null,
  } : `${r.n} — no fee figure yet; Yahoo has not returned one.`;
  const nameTip = {
    t: r.n,
    d: [`${r.i} · index: ${r.x}`, ...(r.notes || []),
      r.k !== "core" ? `Fee ${fmtFee(r.fee.v)}%${r.core && ok(r.core.fee) ? ` vs ${fmtFee(r.core.fee)}% for ${r.core.t}` : ""}` : null,
      ok(r.fd?.aum) ? `Assets $${fmtBig(r.fd.aum)}` : null, ok(r.fd?.adv) && ok(r.q?.last) ? `Trades ~$${fmtBig(r.fd.adv * r.q.last)} a day (3-month average)` : null,
      r.extra ? "Not in Carson's 46" : null].filter(Boolean),
    r: [TYPES.find(t => t.id === r.k)?.how, r.thin ? `Thin (${r.thin}): wider spreads and a slow exit — demand a higher hurdle and keep the position small.` : null].filter(Boolean).join(" ") || null,
    src: r.q ? `Last price ${r.q.lastDate} · Yahoo Finance` : null,
  };
  const bg = bench ? C.cream : C.card;
  return (
    <div role="row" style={{ display: "grid", gridTemplateColumns: cols, gap: 6, alignItems: "stretch", borderBottom: `1px solid ${C.line2}`, lineHeight: 1.25,
      ...(bench ? { borderTop: `1px solid ${C.ink}`, borderBottom: `1px solid ${C.ink}`, background: C.cream } : {}), opacity: r.ref ? 0.72 : 1 }}>
      <span role="cell" style={{ display: "flex", alignItems: "baseline", gap: 5, minWidth: 0, overflow: "hidden", padding: "3px 0", position: "sticky", left: 0, background: bg, zIndex: 1 }}>
        <Tip underline={false} tip={nameTip}>
          <span style={{ fontFamily: SERIF, fontSize: fs(12.5), color: C.ink, fontWeight: bench ? 600 : 400, whiteSpace: "nowrap" }}>{r.c}</span>
        </Tip>
        <span style={{ ...smallMono(fs), whiteSpace: "nowrap" }}>{r.t}</span>
        {r.k !== "core" && <span style={{ ...smallMono(fs, C.blue), fontSize: fs(8), whiteSpace: "nowrap" }}>{typeLabel(r.k)}</span>}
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
      <span role="cell" style={{ fontFamily: MONO, fontSize: fs(9), color: C.faint, textAlign: "right", alignSelf: "center" }}>
        <Tip underline={false} tip={feeTip}>{fmtFee(fee.v)}</Tip>
      </span>
    </div>
  );
}

// Carson's regions, then our Asia-Pac ex Japan; any number can be on at once.
function RegionChips({ regions, sel, toggle }) {
  return (
    <>
      <button onClick={() => toggle("all")} style={chipBtn(!sel.length, C.ink)}>all</button>
      {regions.map(rg => <button key={rg} onClick={() => toggle(rg)} aria-pressed={sel.includes(rg)} style={chipBtn(sel.includes(rg), C.ink)}>{rg}</button>)}
      <Tip underline={false} tip={APXJ_TIP + APXJ_TIP_REGIONAL}>
        <button onClick={() => toggle(APXJ)} aria-pressed={sel.includes(APXJ)} style={{ ...chipBtn(sel.includes(APXJ), C.ink), marginLeft: 6 }}>{APXJ}</button>
      </Tip>
    </>
  );
}
