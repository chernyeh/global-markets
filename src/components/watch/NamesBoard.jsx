import { useState, useMemo, Fragment } from "react";
import Spark from "../macro/Spark.jsx";
import Tip from "../macro/Tip.jsx";
import { C, MONO, SERIF, card, kickerStyle, smallMono, chipBtn, inputStyle, useFs } from "../macro/macroStyles.js";
import { PURPOSES } from "../../data/watchMarkets.js";
import { basket } from "../../watchCalc.js";
import { fmtPx, fmtPct, fmtPp, fmtX, fmtBig, fmtDay, fmtNcPct, netCashTip } from "./watchFormat.js";
import { Chg, RangeBar } from "./watchUi.jsx";
import NameDetail from "./NameDetail.jsx";
import { PeRangeCell } from "./valHist.jsx";
import { peRange } from "./valHistTip.js";
import { timeAgo } from "../../format.js";
import { RED_FLAG } from "../../resultsCheck.js";
import { VERDICT } from "./resultsFormat.js";

// Columns: name · last · 1D · 1W · 1M · 3M · 6M · YTD · vs index 1M · 1Y line · 52-week position · forward P/E · P/E range · net cash · nearest level · news
// … plus a last narrow column for the remove ×.
// Figure columns grow with the A/A/A font scale so a value never clips; the name column takes
// what is left, down to NAME_MIN on a phone — so at the largest font LAST and 1D still sit on
// screen without scrolling. Wider screens are unchanged: the name's 1.7fr soaks up the room.
const FIXED = [70, 54, 54, 54, 54, 54, 56, 58, 66, 54, 52, 54, 60, 112, 46, 20];
const NAME_MIN = 140;
const GAP = 6;
function layout(k) {
  const px = FIXED.map(w => Math.round(w * k));
  return { cols: `minmax(${NAME_MIN}px,1.7fr) ${px.map(w => `${w}px`).join(" ")}`,
    minW: NAME_MIN + px.reduce((a, b) => a + b, 0) + GAP * FIXED.length };
}

const HEAD = [
  { k: "name", label: "NAME", tip: { t: "Name", d: "H = held in Gloomberg · ◆ has a thesis (number = conviction) · R10 = good results that failed to lift the shares · 🔕 alerts muted.", r: "Click a row for detail, news and editing." } },
  { k: "last", label: "LAST", right: true, tip: { t: "Last price", d: "Latest Yahoo price in the listing's currency (London quotes converted from pence to pounds).", src: "Yahoo Finance · SECONDARY-reliable" } },
  { k: "chg1d", label: "1D", right: true, tip: { t: "1-day change", d: "Latest session against the previous close.", r: "Tinted when the move is 2.5σ or more against the name's previous 60 daily moves." } },
  { k: "chg1w", label: "1W", right: true, tip: "Change over 5 sessions." },
  { k: "chg1m", label: "1M", right: true, tip: "Change over 21 sessions." },
  { k: "chg3m", label: "3M", right: true, tip: "Change over 63 sessions." },
  { k: "chg6m", label: "6M", right: true, tip: "Change over 126 sessions." },
  { k: "ytd", label: "YTD", right: true, tip: "Change since the last close of the previous year." },
  { k: "rel1m", label: "vs IDX", right: true, tip: { t: "Against its index, 1 month", d: "The name's 1-month change minus its benchmark's, in percentage points.",
    r: "Benchmark = home-market index (TOPIX via the 1306 ETF, STI, S&P 500…) unless you set another for the name, e.g. ^SOX for a chip gauge." } },
  { k: "spark", label: "1Y", center: true, tip: "Weekly closes over the past year." },
  { k: "pos52", label: "52W", center: true, tip: { t: "52-week range", d: "Where the price sits between the 52-week low (left) and high (right).", r: "Green dot = at a 52-week high, red = at a low." } },
  { k: "fpe", label: "FWD P/E", right: true, tip: { t: "Forward P/E", d: "Price over the next-12-month consensus EPS Yahoo carries; hover the figure for trailing P/E, P/B, yield, market cap and the next earnings date.",
    src: "Yahoo Finance v7 quote via Gloomberg's proxy · SECONDARY-reliable" } },
  { k: "perng", label: "P/E 3Y", center: true, tip: { t: "Trailing P/E against its own history", d: "Lowest to highest over 3 years (the last year shaded), the average as a tick, the dot = now. Rebuilt from weekly closes and the reported earnings per share in force each week, as Yahoo keeps only five quarter-ends of a stock's P/E. Hover a bar for 1Y and 3Y averages and ranges, the P/E at the 52-week price high and low, P/B and the forward P/E record.",
    r: "Dot green = 1σ or more below its 1-year average (cheaper than usual), red = 1σ above. Click the header to sort by that z-score, cheapest first. Reported earnings: a one-off swings it; loss = no P/E.", src: "Yahoo fundamentals timeseries and weekly closes, rebuilt by this app · SECONDARY-reliable" } },
  { k: "nc", label: "NET CASH", right: true, tip: { t: "Net cash as % of market cap", d: "Cash and short-term investments less total debt (incl. leases where reported), from the latest balance sheet Yahoo has — interim when newer than the year-end — divided by market cap. Converted at the Macro tab's FX where the accounts and the listing are in different currencies.",
    r: "Shown for net-cash companies; debt = net debt (hover for its size); — = a bank, insurer or other financial, a fund, or no data. Hover for the date and the figures.", src: "Yahoo fundamentals timeseries and v7 quote · SECONDARY-reliable" } },
  { k: "level", label: "TO TARGET", tip: { t: "Upside / downside to your nearest target", d: "How far the price must move to reach the nearest of your levels — buy: Gloomberg watchlist alert price, thesis entry and Munger; sell: thesis exit, holding target; risk: thesis invalidation, holding stop.",
    r: "−3.0% to buy = the price must fall 3% to reach your buy level; +12% to exit = 12% upside to your exit. ✓ buy (green) / ✓ exit (amber) = already there; ✗ stop (red) = through a risk level. Blank = no level set, which is fine for a gauge." } },
  { k: "news", label: "NEWS", right: true, tip: { t: "News, 24 hours · 7 days", d: "Google News in English and the home-market language, plus this app's feeds — only headlines that name the company.",
    r: "Amber = unusual flow (≥3 in 24h and 2.5× the usual daily rate). + = more than Google's 100-story page holds for the week." } },
  { k: "rm", label: "", tip: null },
];

// Country first and the default: the company's country in Gloomberg, else the listing's market.
const GROUP_BY = [
  { id: "country", label: "country", tip: "Country in Gloomberg (the company's), else the market the ticker lists on. Each country line is an equal-weighted basket." },
  { id: "group", label: "group", tip: "Your own groups, each read as an equal-weighted basket." },
  { id: "follows", label: "follows", tip: "What each name's shares have followed for two years, measured once a week: the rows of the bottom line above." },
  { id: "purpose", label: "why tracked" }, { id: "sector", label: "sector" }, { id: "none", label: "none" },
];
const FILTERS = [{ id: "all", label: "all" }, { id: "held", label: "held" }, { id: "thesis", label: "thesis" }, ...PURPOSES.map(p => ({ id: p.id, label: p.label, tip: p.tip }))];

const sortVal = (r, k) => {
  switch (k) {
    case "name": return r.name.toLowerCase();
    case "last": return r.q?.last ?? null;
    case "rel1m": return r.rel1m;
    case "pos52": return r.q?.pos52 ?? null;
    case "fpe": return r.f?.fpe > 0 ? r.f.fpe : null;
    case "perng": return peRange(r)?.z ?? null;
    case "nc": return r.nc?.status === "cash" || r.nc?.status === "debt" ? r.nc.pct : null;
    case "level": return r.nearest ? (r.nearest.met ? -1000 + Math.abs(r.nearest.dist) : Math.abs(r.nearest.move)) : null;
    case "news": return r.news.n24 * 1000 + r.news.n7;
    default: return r.q?.[k] ?? null;
  }
};

// Cell labels: Gloomberg's alert price is a target BUY price, so it reads "buy".
const SHORT = { alert: "buy", entry: "entry", munger: "Munger", exit: "exit", inval: "inval.", target: "target", stop: "stop" };

function levelTone(n) {
  if (!n) return C.ghost;
  if (n.met) return n.side === "buy" ? C.green : n.side === "risk" ? C.red : C.amber;
  return Math.abs(n.move) <= 5 ? C.amber : C.sub;
}

function Row({ r, res, fs, cols, open, onToggle, onRemove, busy }) {
  const q = r.q, f = r.f, n = r.nearest;
  const unusual = q?.z1d !== null && q?.z1d !== undefined && Math.abs(q.z1d) >= 2.5;
  const valTip = f ? { t: `${r.name} — valuation`, d: [
    `P/E trailing ${fmtX(f.pe)} · forward ${fmtX(f.fpe)} · P/B ${fmtX(f.pb)}`,
    `Dividend yield ${f.dy !== null && f.dy !== undefined ? `${f.dy.toFixed(1)}%` : "—"} · market cap ${f.ccy || ""} ${fmtBig(f.mcap)}`,
    f.earn ? `Next earnings ${fmtDay(f.earn)}${f.earnEst ? " (Yahoo estimate)" : ""}` : null].filter(Boolean).join(". "),
    src: "Yahoo Finance v7 quote via Gloomberg's proxy · SECONDARY-reliable" } : "No valuation data from Yahoo for this ticker.";
  const lvTip = n ? { t: `${n.label}: ${q?.currency || ""} ${fmtPx(n.value)}`, d: `${n.met ? `Already there — the price is ${Math.abs(n.dist).toFixed(1)}% ${n.side === "sell" ? "above" : "below"} it` : `The price must move ${fmtPct(n.move)} to reach it`}. From ${n.src}.`,
    r: r.levels.length > 1 ? `All levels: ${r.levels.map(l => `${l.label} ${fmtPx(l.value)}${l.unitsOff ? " (check units)" : l.ccyOk ? "" : " (other currency)"}`).join(" · ")}` : null } : null;
  const newsTip = r.newsItems[0] ? { t: "Latest", d: r.newsItems[0].title, src: `${r.newsItems[0].outlet || ""}` } : (r.skipNews ? "News isn't searched for ETFs and funds — set a news query in the row to turn it on." : null);
  const cell = { fontFamily: MONO, fontSize: fs(10.5), textAlign: "right", color: C.ink };
  return (
    <div role="row" className="gm-wrow" onClick={onToggle} aria-expanded={open}
      style={{ display: "grid", gridTemplateColumns: cols, gap: GAP, alignItems: "center", padding: "4px 0", borderBottom: `1px solid ${C.line2}`, cursor: "default",
        background: open ? C.cream : "transparent" }}>
      <span role="cell" style={{ minWidth: 0, display: "flex", alignItems: "baseline", gap: 5, overflow: "hidden" }}>
        <span style={{ fontFamily: SERIF, fontSize: fs(12.5), color: C.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }} title={r.name}>{r.name}</span>
        <span style={{ ...smallMono(fs), whiteSpace: "nowrap" }}>{r.ticker}</span>
        {r.hold && <Tip underline={false} tip="Held in Gloomberg"><span style={{ fontFamily: MONO, fontSize: fs(10), fontWeight: 600, color: C.green, border: `1px solid ${C.green}66`, borderRadius: 3, padding: "0 3px", lineHeight: 1.3 }}>H</span></Tip>}
        {r.thesis && <Tip underline={false} tip={`Thesis ${r.thesis.date_completed || ""}${r.thesis.conviction_score ? ` · conviction ${r.thesis.conviction_score}/10` : ""}`}><span style={{ ...smallMono(fs, C.blue), whiteSpace: "nowrap" }}>◆{r.thesis.conviction_score || ""}</span></Tip>}
        {res && RED_FLAG(res.verdict) && <Tip underline={false} tip={{ t: `Rule 10: ${VERDICT[res.verdict].label}`, d: `Results of ${fmtDay(res.d)} read as good (${res.basis}); the shares then moved ${fmtPct(res.r.abs)}, ${fmtPp(res.r.rel)} against the index.`, r: "Good news that fails to lift the price: over-owned, or already priced in. See Results check." }}>
          <span style={{ fontFamily: MONO, fontSize: fs(10), fontWeight: 700, color: VERDICT[res.verdict].c }}>R10</span></Tip>}
        {r.mute && <Tip underline={false} tip="Alerts muted for this name"><span style={{ fontSize: fs(10) }}>🔕</span></Tip>}
        {r.stale && <Tip underline={false} tip={`Last price ${q?.lastDate} — Yahoo has not updated this ticker for over 5 days`}><span style={{ ...smallMono(fs, C.amber), fontWeight: 700 }}>stale</span></Tip>}
      </span>
      <span role="cell" style={{ ...cell, fontWeight: 500 }}><Tip underline={false} tip={q ? `${q.currency || ""} ${fmtPx(q.last)} · last price ${q.lastDate}` : "no price"}>{q ? fmtPx(q.last) : "—"}</Tip></span>
      <span role="cell" style={{ textAlign: "right" }}>{unusual ? <Tip underline={false} tip={`${Math.abs(q.z1d).toFixed(1)}σ move — against the name's previous 60 daily moves`}><Chg v={q?.chg1d} fs={fs} strong /></Tip> : <Chg v={q?.chg1d} fs={fs} />}</span>
      <span role="cell" style={{ textAlign: "right" }}><Chg v={q?.chg1w} fs={fs} /></span>
      <span role="cell" style={{ textAlign: "right" }}><Chg v={q?.chg1m} fs={fs} /></span>
      <span role="cell" style={{ textAlign: "right" }}><Chg v={q?.chg3m} fs={fs} /></span>
      <span role="cell" style={{ textAlign: "right" }}><Chg v={q?.chg6m} fs={fs} /></span>
      <span role="cell" style={{ textAlign: "right" }}><Chg v={q?.ytd} fs={fs} /></span>
      <span role="cell" style={{ textAlign: "right" }}><Tip underline={false} tip={r.benchQ ? `Against ${r.benchLabel || r.benchSym}: index 1M ${fmtPct(r.benchQ.chg1m)}` : "No benchmark for this market"}><Chg v={r.rel1m} fs={fs} pp /></Tip></span>
      <span role="cell" style={{ textAlign: "center" }} onClick={e => e.stopPropagation()}>
        {q?.spark?.length > 2 ? <Spark points={q.spark} width={62} height={18} days={380} fmt={v => fmtPx(v)} /> : null}
      </span>
      <span role="cell" style={{ display: "flex", justifyContent: "center" }}>{q ? <Tip underline={false} tip={`52-week range ${fmtPx(q.lo52)} – ${fmtPx(q.hi52)} · ${fmtPct(q.offHi)} from the high`}><RangeBar pos={q?.pos52} /></Tip> : <RangeBar pos={null} />}</span>
      <span role="cell" style={{ ...cell, color: f?.fpe > 0 ? C.ink : C.ghost }} onClick={e => e.stopPropagation()}><Tip tip={valTip} underline={false}>{fmtX(f?.fpe)}</Tip></span>
      <span role="cell" style={{ display: "flex", justifyContent: "center" }} onClick={e => e.stopPropagation()}>{r.skipNews ? null : <PeRangeCell r={r} w={Math.round(48 * Math.max(1, fs(100) / 100))} />}</span>
      <span role="cell" style={{ ...cell, color: r.nc?.status === "cash" ? C.ink : C.faint }} onClick={e => e.stopPropagation()}>
        {r.nc ? <Tip tip={netCashTip(r)} underline={false}>{r.nc.status === "cash" ? fmtNcPct(r.nc.pct) : r.nc.status === "debt" ? "debt" : "—"}</Tip> : null}
      </span>
      <span role="cell" style={{ fontFamily: MONO, fontSize: fs(10), color: levelTone(n), whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", paddingLeft: 12,
        ...(n?.met ? { fontWeight: 700 } : {}) }} onClick={e => e.stopPropagation()}>
        {n ? <Tip tip={lvTip} underline={false}>{n.met ? `${n.side === "risk" ? "✗" : "✓"} ${SHORT[n.key] || n.key}` : `${fmtPct(n.move)} to ${SHORT[n.key] || n.key}`}</Tip>
          : r.unitsOff ? <Tip underline={false} tip="A level is more than 20× away from the price — probably pence vs pounds or a split; check it in Gloomberg"><span>units?</span></Tip>
          : r.ccyMismatch ? <Tip underline={false} tip="Levels are in a different currency from the quote"><span>ccy?</span></Tip> : "—"}
      </span>
      <span role="cell" style={{ ...cell, fontSize: fs(10), color: r.news.surge ? C.amber : r.news.n24 ? C.ink : C.faint, fontWeight: r.news.surge ? 700 : 400 }} onClick={e => e.stopPropagation()}>
        <Tip tip={newsTip} underline={false}>{r.skipNews ? "·" : `${r.news.n24}·${r.news.n7}${r.news.capped ? "+" : ""}`}</Tip>
      </span>
      <span role="cell" style={{ textAlign: "center" }} onClick={e => e.stopPropagation()}>
        {r.watch && (
          <button className="gm-wx" onClick={() => onRemove(r)} disabled={busy} aria-label={`Remove ${r.name} from the watchlist`}
            title={`Remove from the watchlist (in Gloomberg too)${r.hold ? " — it stays on the board because you hold it" : ""}. Undo for 15 s.`}
            style={{ border: "none", background: "none", cursor: busy ? "wait" : "pointer", fontSize: fs(14), lineHeight: 1, padding: "0 2px", color: C.faint }}>×</button>
        )}
      </span>
    </div>
  );
}

// Catch-all buckets aren't baskets, so they carry no averages.
const CATCH_ALL = new Set(["No steady link", "Ungrouped", "Untagged", "No sector", "No country", "All names"]);

function GroupRow({ label, rows, fs, cols }) {
  const b = CATCH_ALL.has(label) ? { n: rows.length, priced: rows.filter(r => r.q).length } : basket(rows);
  return (
    <div role="row" style={{ display: "grid", gridTemplateColumns: cols, gap: GAP, alignItems: "center", padding: "7px 0 3px", borderBottom: `1px solid ${C.line}` }}>
      <span role="cell" style={{ ...kickerStyle(fs), color: C.ink }}>
        <Tip tip={{ t: label, d: `${b.n} name${b.n > 1 ? "s" : ""}; ${b.priced} priced.${CATCH_ALL.has(label) ? "" : " Figures on this line are the equal-weighted average of the members — read the group as a basket."}` }} underline={false}>
          {label.toUpperCase()} <span style={{ color: C.mute, fontWeight: 400 }}>· {b.n}</span>
        </Tip>
      </span>
      <span role="cell" />
      {["chg1d", "chg1w", "chg1m", "chg3m", "chg6m", "ytd"].map(k => <span key={k} role="cell" style={{ textAlign: "right" }}>{CATCH_ALL.has(label) ? null : <Chg v={b[k]} fs={fs} size={10} />}</span>)}
      <span role="cell" style={{ textAlign: "right" }}>{CATCH_ALL.has(label) ? null : <Chg v={b.rel1m} fs={fs} pp size={10} />}</span>
      <span role="cell" /><span role="cell" /><span role="cell" /><span role="cell" /><span role="cell" /><span role="cell" /><span role="cell" /><span role="cell" />
    </div>
  );
}

export default function NamesBoard({ w, rows, results, groups: linked }) {
  const fs = useFs();
  const { cols, minW } = useMemo(() => layout(Math.max(1, fs(100) / 100)), [fs]);
  const [groupBy, setGroupBy] = useState("country");
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState({ k: "chg1d", dir: -1 });
  const [open, setOpen] = useState(null);
  const [showRemoved, setShowRemoved] = useState(false);
  const [rmErr, setRmErr] = useState(null);
  const remove = async r => { setRmErr(null); const res = await w.removeName(r); if (!res.ok) setRmErr(`${r.name}: ${res.error}`); };
  const restore = async e => { setRmErr(null); const res = await w.restoreName(e); if (!res.ok) setRmErr(`${e.label}: ${res.error}`); };

  const shown = useMemo(() => {
    const s = search.trim().toLowerCase();
    return rows.filter(r => (filter === "all" || (filter === "held" ? !!r.hold : filter === "thesis" ? !!r.thesis : r.purposes.includes(filter)))
      && (!s || r.name.toLowerCase().includes(s) || r.ticker.toLowerCase().includes(s) || (r.group || "").toLowerCase().includes(s) || (r.country || "").toLowerCase().includes(s)));
  }, [rows, filter, search]);

  const groups = useMemo(() => {
    const cmp = (a, b) => {
      const va = sortVal(a, sort.k), vb = sortVal(b, sort.k);
      if (va === null && vb === null) return a.name.localeCompare(b.name);
      if (va === null) return 1;
      if (vb === null) return -1;
      return (va < vb ? -1 : va > vb ? 1 : 0) * sort.dir;
    };
    const follows = new Map((linked || []).flatMap(g => g.names.map(n => [n.t, g.label])));
    const keyOf = r => groupBy === "follows" ? follows.get(r.ticker) || "No steady link"
      : groupBy === "group" ? r.group || "Ungrouped"
      : groupBy === "purpose" ? (r.purposes.length ? r.purposes.join(" + ") : "Untagged")
      : groupBy === "country" ? r.country || "No country" : groupBy === "sector" ? r.sector || "No sector" : "All names";
    const m = new Map();
    for (const r of shown) { const k = keyOf(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); }
    const last = CATCH_ALL;
    return [...m.entries()].map(([k, rs]) => [k, rs.sort(cmp)])
      .sort((a, b) => (last.has(a[0]) - last.has(b[0])) || b[1].length - a[1].length || a[0].localeCompare(b[0]));
  }, [shown, groupBy, sort, linked]);

  const headClick = k => { if (k === "spark" || k === "rm") return; setSort(s => (s.k === k ? { k, dir: -s.dir } : { k, dir: k === "name" || k === "level" || k === "perng" ? 1 : -1 })); };

  return (
    <div style={{ ...card, padding: "12px 14px", marginBottom: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
        <span style={kickerStyle(fs)}>NAMES · {shown.length}{shown.length !== rows.length ? ` of ${rows.length}` : ""}</span>
        <span style={smallMono(fs)}>group by</span>
        {GROUP_BY.filter(g => g.id !== "follows" || linked?.length).map(g => <Tip key={g.id} underline={false} tip={g.tip}><button onClick={() => setGroupBy(g.id)} style={chipBtn(groupBy === g.id, C.ink)}>{g.label}</button></Tip>)}
        <span style={{ ...smallMono(fs), marginLeft: 6 }}>show</span>
        {FILTERS.map(f => (
          <Tip key={f.id} underline={false} tip={f.tip}><button onClick={() => setFilter(f.id)} style={chipBtn(filter === f.id, C.ink)}>{f.label}</button></Tip>
        ))}
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="find a name…" aria-label="Find a name"
          style={{ ...inputStyle, width: 130, marginLeft: "auto" }} />
        {w.removed.length > 0 && (
          <button onClick={() => setShowRemoved(x => !x)} aria-expanded={showRemoved} style={chipBtn(showRemoved, C.ink)}
            title="Names removed from this browser in the last 30 days — put one back with its notes history">↺ removed ({w.removed.length})</button>
        )}
      </div>
      {/* Remove × shows when the pointer is over a row (always on touch screens). */}
      <style>{`.gm-wrow .gm-wx{opacity:0;transition:opacity .12s}.gm-wrow:hover .gm-wx,.gm-wrow .gm-wx:focus-visible{opacity:1}.gm-wrow .gm-wx:hover{color:${C.red}!important}@media (hover:none){.gm-wrow .gm-wx{opacity:1}}`}</style>
      {rmErr && <div style={{ ...smallMono(fs, C.red), marginBottom: 6 }}>⚠ {rmErr}</div>}
      {showRemoved && w.removed.length > 0 && (
        <div style={{ border: `1px solid ${C.line}`, borderRadius: 6, padding: "6px 10px", marginBottom: 8, background: C.cream }}>
          <div style={{ ...kickerStyle(fs), color: C.ink, marginBottom: 2 }}>RECENTLY REMOVED · LAST 30 DAYS</div>
          {w.removed.map(e => (
            <div key={e.key} style={{ display: "flex", alignItems: "baseline", gap: 8, padding: "3px 0", borderTop: `1px solid ${C.line2}` }}>
              <span style={{ fontFamily: SERIF, fontSize: fs(12.5), color: C.ink }}>{e.label}</span>
              <span style={smallMono(fs)}>{e.ticker} · removed {timeAgo(e.at)}{e.notes?.length ? ` · ${e.notes.length} note${e.notes.length > 1 ? "s" : ""} kept` : ""}</span>
              <button onClick={() => restore(e)} disabled={w.busy} style={{ ...chipBtn(false, C.ink), marginLeft: "auto" }}>put back</button>
              <button onClick={() => w.forgetRemoved(e.key)} title="Drop from this list (it stays removed)" aria-label={`Forget ${e.label}`}
                style={{ border: "none", background: "none", color: C.faint, cursor: "pointer", fontSize: fs(12) }}>×</button>
            </div>
          ))}
        </div>
      )}
      <div style={{ overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
        {/* translate="no": a browser's page translator must not rewrite labels, figures or names
            (Chrome turned "P/E" into "Spring/Summer"); headlines elsewhere stay translatable. */}
        <div role="table" aria-label="Watchlist names" translate="no" className="notranslate" style={{ minWidth: minW }}>
          <div role="row" style={{ display: "grid", gridTemplateColumns: cols, gap: GAP, padding: "0 0 3px", borderBottom: `1px solid ${C.line2}` }}>
            {HEAD.map(h => (
              <span key={h.k} role="columnheader" aria-sort={sort.k === h.k ? (sort.dir > 0 ? "ascending" : "descending") : undefined}
                onClick={() => headClick(h.k)}
                style={{ ...smallMono(fs, sort.k === h.k ? C.ink : C.faint), fontSize: fs(10), letterSpacing: "0.06em", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0,
                  textAlign: h.right ? "right" : h.center ? "center" : "left", paddingLeft: h.k === "level" ? 12 : 0, cursor: "default", fontWeight: sort.k === h.k ? 700 : 400 }}>
                <Tip tip={h.tip} underline={false}>{h.label}{sort.k === h.k ? (sort.dir > 0 ? " ↑" : " ↓") : ""}</Tip>
              </span>
            ))}
          </div>
          {groups.map(([label, rs]) => (
            <div key={label} role="rowgroup">
              {groupBy !== "none" && <GroupRow label={label} rows={rs} fs={fs} cols={cols} />}
              {rs.map(r => (
                <Fragment key={r.ticker}>
                  <Row r={r} res={results?.byT[r.ticker]} fs={fs} cols={cols} open={open === r.ticker} onToggle={() => setOpen(o => (o === r.ticker ? null : r.ticker))} onRemove={remove} busy={w.busy} />
                  {open === r.ticker && <NameDetail r={r} w={w} onRemove={remove} />}
                </Fragment>
              ))}
            </div>
          ))}
          {!shown.length && <div style={{ ...smallMono(fs), padding: "14px 0", textAlign: "center" }}>{rows.length ? "No names match." : "No names yet — use + add name above, or add them in Gloomberg."}</div>}
        </div>
      </div>
    </div>
  );
}
