import { useState, useMemo, useEffect, Fragment } from "react";
import Tip from "../macro/Tip.jsx";
import { C, MONO, SERIF, card, kickerStyle, smallMono, chipBtn, inputStyle, useFs } from "../macro/macroStyles.js";
import { fmtPx, fmtPct, fmtBig, fmtDay, fmtNcPct, netCashTip } from "./watchFormat.js";
import { Chg, RangeBar } from "./watchUi.jsx";
import RadarDetail from "./RadarDetail.jsx";
import { arrow, dirColor, fmtDrv, statusColor } from "./radarFormat.js";
import { CHANGE_CATS, DRIVER_STATUS, RADAR_RULES } from "../../radarCalc.js";
import { RADAR_MARKETS } from "../../radarMonitor.js";

// Columns: name · last · off high · 3M vs index · 52-week position · change events · macro driver ·
// balance sheet · liquidity · tier · decision. Widths follow the A/A/A font scale, as the Names board.
const FIXED = [62, 56, 60, 54, 220, 120, 92, 56, 98, 70];
const NAME_MIN = 170;
const GAP = 6;
function layout(k) {
  const px = FIXED.map(w => Math.round(w * k));
  return { cols: `minmax(${NAME_MIN}px,1.5fr) ${px.map(w => `${w}px`).join(" ")}`, minW: NAME_MIN + px.reduce((a, b) => a + b, 0) + GAP * FIXED.length };
}

const TIERS = {
  candidate: { label: "CANDIDATE", color: C.green, bg: C.greenBg, tip: "All four gates pass: in the pool, a confirmed positive change, macro driver no longer worsening, balance sheet passes. Decide within 14 days." },
  watching: { label: "WATCHING", color: C.ink, bg: C.cream, tip: "In the pool with a positive change; one gate is still open — the row says which." },
  trap: { label: "TRAP", color: C.red, bg: C.redBg, tip: "In the pool, but the change is net negative or the balance sheet fails." },
  pool: { label: "POOL", color: C.mute, bg: "#fff", tip: "Near a low and behind its index, with no qualifying change found (or not scanned yet)." },
  none: { label: "", color: C.mute, bg: "#fff", tip: null },
};
const TIER_ORDER = { candidate: 0, watching: 1, trap: 2, pool: 3, none: 4 };

const HEAD = [
  { k: "name", label: "NAME", tip: { t: "Name", d: "English name (Yahoo) with the Japanese name JPX lists for Tokyo names; H = you hold it, W = on your watchlist.", r: "Click a row for the change timeline, macro drivers, balance sheet and your decision." } },
  { k: "last", label: "LAST", right: true, tip: { t: "Last price", d: "Latest Yahoo close in the listing's currency.", src: "Yahoo Finance · SECONDARY-reliable" } },
  { k: "offHi", label: "OFF HIGH", right: true, tip: "Below the 52-week high." },
  { k: "rel3m", label: "3M vs IDX", right: true, tip: { t: "Against the home index, 3 months", d: "The name's 3-month change minus TOPIX (1306 ETF), the S&P 500 or the ASX 200, in percentage points.", r: `The pool needs ${RADAR_RULES.rel3mPp}pp or worse (or ${RADAR_RULES.rel6mPp}pp over 6 months): the fall is the company's, not the market's.` } },
  { k: "pos52", label: "52W", center: true, tip: { t: "52-week range", d: "Where the price sits between the 52-week low (left) and high (right).", r: "Red dot = at a 52-week low." } },
  { k: "change", label: "CHANGE · 12M", tip: { t: "Change events, last 12 months", d: "Dated changes at the company found in English and (for Tokyo names) Japanese headlines and tagged by a model: management, board, activists, bids, strategy, capital, policy, plus guidance and results.",
    r: "▲ improves / ▼ worsens the medium-term outlook; ✓ = confirmed by a company release or 2+ outlets. The newest two show; hover for all. R10 = Rule 10: good results that failed to lift the price (▼) or bad results that didn't hurt (▲)." } },
  { k: "macro", label: "MACRO", tip: { t: "Macro driver (Gate 3)", d: "The sector's main driver from the Macro tab's series, or the one you set in the row. ↑ / ↓ = the direction that helps the stock.",
    r: "turning and tailwind pass; stalled (no longer getting worse) passes; worsening holds a name at watching." } },
  { k: "trap", label: "BAL. SHEET", tip: { t: "Balance sheet (Gate 4)", d: `cash N% = net cash as a share of market cap (cash and short-term investments less total debt, latest balance sheet). Otherwise net debt ÷ EBITDA (latest balance sheet ÷ last full year), operating cash flow ÷ operating profit (3 years), share count (3 years). Fails above ${RADAR_RULES.ndEbitdaFail}× net debt/EBITDA, on negative EBITDA, or when OCF is under ${RADAR_RULES.convFail * 100}% of OP; amber above ${RADAR_RULES.ndEbitdaWarn}× or with share count up ${RADAR_RULES.dilutionWarn}%+.`,
    r: "Consolidated figures: groups with a finance arm (carmakers, equipment lenders) carry its debt — check those by hand. n/a for banks, insurers and brokers.", src: "Yahoo fundamentals timeseries · SECONDARY-reliable" } },
  { k: "adv", label: "ADV $", right: true, tip: { t: "Average daily value traded (3 months), USD", d: "Shares a day (Yahoo) × last price, at the Macro tab's USD/JPY and AUD/USD.", r: `Amber = thin (under USD ${RADAR_RULES.thinUsd / 1e6}m a day): a slow exit — use a higher hurdle rate and a smaller size.` } },
  { k: "tier", label: "TIER", tip: { t: "Tier", d: "Candidate · watching · trap · pool — see the bottom line above for each." } },
  { k: "due", label: "DECIDE", tip: { t: "Decision", d: `A candidate gets a decision within ${RADAR_RULES.decideDays} days of first being flagged: + watchlist, watch (with what you're waiting for and a review date) or pass (with the reason).`, r: "Red = past the date with no decision, or a watch whose review date has passed." } },
];

const MACRO_ORDER = { turning: 0, tailwind: 1, stalling: 2, fading: 3, worsening: 4, na: 5 };
const sortVal = (r, k) => {
  switch (k) {
    case "name": return r.name.toLowerCase();
    case "last": return r.st?.last ?? null;
    case "offHi": return r.st?.offHi ?? null;
    case "rel3m": return r.pool?.rel3m ?? null;
    case "pos52": return r.st?.pos52 ?? null;
    case "change": return r.change.status === "unscanned" ? null : r.change.pos - r.change.neg;
    case "macro": return r.macro[0] ? MACRO_ORDER[r.macro[0].status] : null;
    case "trap": return r.nc?.status === "cash" ? -1000 - r.nc.pct : r.bs?.ndEbitda ?? null;
    case "adv": return r.adv;
    case "tier": return TIER_ORDER[r.tier] * 1000 - (r.score || 0);
    case "due": return r.due || (r.dec ? "z" : null);
    default: return null;
  }
};

const VIEWS = [
  { id: "radar", label: "radar", tip: "Candidates, watching, traps and trim prompts" },
  { id: "candidate", label: "candidates" }, { id: "watching", label: "watching" }, { id: "trap", label: "traps" },
  { id: "trim", label: "trim prompts", tip: "Your names near a 52-week high with a negative change" },
  { id: "pool", label: "whole pool", tip: "Every name that passes Gate 1, scanned or not" },
  { id: "removed", label: "removed", tip: "Names you took off the radar. Each comes back by itself when a new change of materiality 2+ is dated after the day you removed it; or restore it here." },
];
// Which rows a view shows. Removed names appear only under "removed" (and in the whole pool, marked).
const inView = (r, id) => (id === "removed" ? r.removed
  : id === "pool" ? !!r.pool?.pass
  : r.removed ? false
  : id === "radar" ? ["candidate", "watching", "trap"].includes(r.tier) || !!r.trim
  : id === "trim" ? !!r.trim : r.tier === id);


function ChangeCell({ r, fs }) {
  const c = r.change;
  if (c.status === "unscanned") return <span style={smallMono(fs, C.faint)}>not scanned yet</span>;
  if (!c.events.length) return <span style={smallMono(fs, C.faint)}>{r.ev?.err && !r.ev?.n ? "⚠ search failed" : "none found"}</span>;
  const shown = c.events.slice(0, 2);
  const tip = { t: `${r.name} — change events, 12 months`, d: c.events.map(e => `${e.d} ${arrow(e.dir)} ${CHANGE_CATS[e.cat]?.label || e.cat}: ${e.what}${e.conf ? " ✓" : ""}`),
    r: `Net: +${c.pos} / −${c.neg} (materiality × recency) · ${c.confirmed} confirmed positive` };
  return (
    <Tip tip={tip} underline={false}>
      <span style={{ display: "flex", gap: 6, overflow: "hidden", whiteSpace: "nowrap" }}>
        {shown.map((e, i) => (
          <span key={i} style={{ fontFamily: MONO, fontSize: fs(10), color: dirColor(e.dir), overflow: "hidden", textOverflow: "ellipsis" }}>
            {arrow(e.dir)} {e.cat === "R10" ? "R10" : (CHANGE_CATS[e.cat]?.label || e.cat).split(" ")[0]} {fmtDay(e.d)}{e.conf ? " ✓" : ""}
          </span>
        ))}
        {c.events.length > 2 && <span style={smallMono(fs)}>+{c.events.length - 2}</span>}
      </span>
    </Tip>
  );
}

function MacroCell({ r, fs }) {
  const d = r.macro[0];
  if (!d) return <Tip underline={false} tip="No driver set for this sector — set one in the row if a macro series drives it."><span style={smallMono(fs, C.faint)}>—</span></Tip>;
  const tip = { t: "Macro drivers", d: r.macro.map(x => `${fmtDrv(x)}: ${DRIVER_STATUS[x.status]?.label}${x.d1 !== undefined && x.d1 !== null ? ` · 1M ${fmtPct(x.d1)} 3M ${fmtPct(x.d3)} 6M ${fmtPct(x.d6)}`.replace(/%/g, x.unit === "bp" ? "bp" : "%") : ""}`),
    r: `${r.drvSrc === "yours" ? "Set by you." : "Default for the sector — set your own in the row."} ${DRIVER_STATUS[d.status]?.tip || ""}` };
  return (
    <Tip tip={tip} underline={false}>
      <span style={{ fontFamily: MONO, fontSize: fs(10), color: statusColor(d.status), whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", display: "block" }}>
        {fmtDrv(d)} {DRIVER_STATUS[d.status]?.label}{r.macro.length > 1 ? ` +${r.macro.length - 1}` : ""}
      </span>
    </Tip>
  );
}

function TrapCell({ r, fs }) {
  const t = r.trap;
  const color = t.status === "fail" ? C.red : t.status === "warn" ? C.amber : t.status === "pass" ? C.ink : C.faint;
  // Net cash shows as its share of market cap; net debt as net debt ÷ EBITDA.
  const cashPct = r.nc?.status === "cash" ? `cash ${fmtNcPct(r.nc.pct)}` : null;
  const label = cashPct || (t.status === "na" ? "n/a" : t.status === "pending" ? "…"
    : r.bs?.ebitdaNeg ? "EBITDA<0" : r.bs?.ndEbitda !== null && r.bs?.ndEbitda !== undefined ? (r.bs.ndEbitda <= 0 ? "net cash" : `${r.bs.ndEbitda.toFixed(1)}×`) : "?");
  const nc = netCashTip(r);
  return (
    <Tip underline={false} tip={{ t: `Balance sheet${r.bs?.bsDate ? ` (${fmtDay(r.bs.bsDate)} ${r.bs.bsInterim ? "interim" : "year-end"})` : ""}`,
      d: [...(r.nc?.status === "cash" || r.nc?.status === "debt" ? nc.d : []), ...t.notes], r: t.status === "pending" ? "Loading." : null }}>
      <span style={{ fontFamily: MONO, fontSize: fs(10), color, fontWeight: t.status === "fail" ? 700 : 400 }}>{label}{t.status === "fail" ? " ✗" : t.status === "warn" ? " !" : ""}</span>
    </Tip>
  );
}

function Row({ r, fs, cols, open, onToggle, today }) {
  const s = r.st, T = TIERS[r.tier] || TIERS.none;
  const thin = r.adv !== null && r.adv !== undefined && r.adv < RADAR_RULES.thinUsd;
  const decLabel = r.dec ? (r.dec.d === "add" ? "added" : r.dec.d === "watch" ? `watch${r.dec.review ? ` · ${fmtDay(r.dec.review)}` : ""}` : "pass") : r.due ? `by ${fmtDay(r.due)}` : "";
  return (
    <div role="row" onClick={onToggle} aria-expanded={open}
      style={{ display: "grid", gridTemplateColumns: cols, gap: GAP, alignItems: "center", padding: "4px 0", borderBottom: `1px solid ${C.line2}`, cursor: "default", background: open ? C.cream : "transparent" }}>
      <span role="cell" style={{ minWidth: 0, display: "flex", alignItems: "baseline", gap: 5, overflow: "hidden" }}>
        <span style={{ fontFamily: SERIF, fontSize: fs(12.5), color: C.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }} title={`${r.name}${r.nl && r.nl !== r.name ? ` · ${r.nl}` : ""} · ${r.sec || ""}`}>{r.name}</span>
        <span style={{ ...smallMono(fs), whiteSpace: "nowrap" }}>{r.t}</span>
        {r.m === "JP" && r.nl && r.nl !== r.name && <span style={{ ...smallMono(fs, C.sub), whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.nl}</span>}
        {r.held && <span style={{ fontFamily: MONO, fontSize: fs(10), fontWeight: 600, color: C.green, border: `1px solid ${C.green}66`, borderRadius: 3, padding: "0 3px", lineHeight: 1.3 }}>H</span>}
        {r.own && !r.held && <span style={{ fontFamily: MONO, fontSize: fs(10), fontWeight: 600, color: C.blue, border: `1px solid ${C.blue}66`, borderRadius: 3, padding: "0 3px", lineHeight: 1.3 }}>W</span>}
        {r.trim && <Tip underline={false} tip={{ t: "Trim prompt", d: r.trim.why, r: "Near a 52-week high with a change for the worse: re-underwrite the position." }}><span style={{ ...smallMono(fs, C.amber), fontWeight: 700 }}>trim?</span></Tip>}
      </span>
      <span role="cell" style={{ fontFamily: MONO, fontSize: fs(10.5), textAlign: "right", color: C.ink }}><Tip underline={false} tip={s ? `${s.ccy || ""} ${fmtPx(s.last)} · ${s.lastDate}` : "no price"}>{s ? fmtPx(s.last) : "—"}</Tip></span>
      <span role="cell" style={{ textAlign: "right" }}><Chg v={s?.offHi} fs={fs} /></span>
      <span role="cell" style={{ textAlign: "right" }}><Chg v={r.pool?.rel3m} fs={fs} pp /></span>
      <span role="cell" style={{ display: "flex", justifyContent: "center" }}>{s ? <Tip underline={false} tip={`52-week range ${fmtPx(s.lo52)} – ${fmtPx(s.hi52)} · ${fmtPct(s.upLo)} above the low · high ${s.dHi} sessions ago`}><RangeBar pos={s.pos52} /></Tip> : <RangeBar pos={null} />}</span>
      <span role="cell" style={{ minWidth: 0 }} onClick={e => e.stopPropagation()}><ChangeCell r={r} fs={fs} /></span>
      <span role="cell" style={{ minWidth: 0 }} onClick={e => e.stopPropagation()}><MacroCell r={r} fs={fs} /></span>
      <span role="cell" onClick={e => e.stopPropagation()}><TrapCell r={r} fs={fs} /></span>
      <span role="cell" style={{ fontFamily: MONO, fontSize: fs(10), textAlign: "right", color: thin ? C.amber : r.adv ? C.ink : C.faint, fontWeight: thin ? 700 : 400 }}>
        {r.adv ? `${fmtBig(r.adv)}` : "—"}
      </span>
      <span role="cell" style={{ whiteSpace: "nowrap" }}>
        {r.removed ? (
          <Tip underline={false} tip={{ t: "Removed by you", d: `${r.hide.at ? `On ${fmtDay(r.hide.at)}` : ""}${r.hide.why ? ` — ${r.hide.why}` : ""}`, r: "It comes back by itself when a new change of materiality 2+ is dated after that day. Open the row to restore it." }}>
            <span style={{ fontFamily: MONO, fontSize: fs(10), fontWeight: 700, letterSpacing: "0.06em", color: C.mute, border: `1px solid ${C.line}`, borderRadius: 3, padding: "1px 5px" }}>REMOVED</span>
          </Tip>
        ) : T.label && <Tip underline={false} tip={{ t: `${T.label.toLowerCase()}${r.pin ? " — put here by you" : ""}`, d: r.missing?.length ? r.missing : r.why ? [r.why] : [T.tip],
          r: r.pin ? `You moved it here${r.pin.at ? ` on ${fmtDay(r.pin.at)}` : ""}${r.pin.why ? ` (${r.pin.why})` : ""}. The gates alone say: ${r.gate === "none" ? "not in the pool" : r.gate}.` : null }}>
          <span style={{ fontFamily: MONO, fontSize: fs(10), fontWeight: 700, letterSpacing: "0.06em", color: T.color, background: T.bg, border: `1px ${r.pin ? "dashed" : "solid"} ${T.color}${r.pin ? "99" : "44"}`, borderRadius: 3, padding: "1px 5px" }}>{T.label}{r.pin ? " · YOU" : ""}</span>
        </Tip>}
        {r.back && <Tip underline={false} tip={`Back on the radar: a new change is dated after you removed it on ${fmtDay(r.hide.at)}.`}><span style={{ ...smallMono(fs, C.amber), fontWeight: 700, marginLeft: 4 }}>back</span></Tip>}
      </span>
      <span role="cell" style={{ fontFamily: MONO, fontSize: fs(10), color: r.overdue ? C.red : r.dec ? C.sub : C.ink, fontWeight: r.overdue ? 700 : 400, whiteSpace: "nowrap" }}>
        {decLabel}{r.overdue && r.due && r.due < today && !r.dec ? " !" : ""}
      </span>
    </div>
  );
}

export default function RadarBoard({ R, w, m, today }) {
  const fs = useFs();
  const { cols, minW } = useMemo(() => layout(Math.max(1, fs(100) / 100)), [fs]);
  const [view, setView] = useState("radar");
  const [mkt, setMkt] = useState("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState({ k: "tier", dir: 1 });
  const [open, setOpen] = useState(null);

  const shown = useMemo(() => {
    const s = search.trim().toLowerCase();
    return R.rows.filter(r => (mkt === "all" || r.m === mkt) && inView(r, view)
      && (!s || r.name.toLowerCase().includes(s) || r.t.toLowerCase().includes(s) || (r.nl || "").includes(search.trim()) || (r.sec || "").toLowerCase().includes(s)));
  }, [R.rows, view, mkt, search]);

  const groups = useMemo(() => {
    const cmp = (a, b) => {
      const va = sortVal(a, sort.k), vb = sortVal(b, sort.k);
      if (va === null && vb === null) return (b.score || 0) - (a.score || 0) || a.name.localeCompare(b.name);
      if (va === null) return 1;
      if (vb === null) return -1;
      return (va < vb ? -1 : va > vb ? 1 : 0) * sort.dir;
    };
    const keyOf = r => (view === "removed" ? "removed" : r.trim && view !== "pool" && !["candidate", "watching", "trap"].includes(r.tier) ? "trim" : r.tier);
    const mp = new Map();
    for (const r of shown) { const k = keyOf(r); if (!mp.has(k)) mp.set(k, []); mp.get(k).push(r); }
    const order = { candidate: 0, watching: 1, trap: 2, trim: 3, pool: 4, none: 5, removed: 6 };
    return [...mp.entries()].map(([k, rs]) => [k, rs.sort(cmp)]).sort((a, b) => order[a[0]] - order[b[0]]);
  }, [shown, sort, view]);

  const headClick = k => setSort(s => (s.k === k ? { k, dir: -s.dir } : { k, dir: ["name", "tier", "due", "offHi", "rel3m", "pos52", "macro", "trap"].includes(k) ? 1 : -1 }));
  const count = id => R.rows.filter(r => (mkt === "all" || r.m === mkt) && inView(r, id)).length;
  const extra = useMemo(() => R.findUniverse(search), [R, search]);
  const searching = search.trim().length >= 2;
  const { loadNames } = R;
  useEffect(() => { if (searching) loadNames(); }, [searching, loadNames]);
  const GROUP_LABEL = { candidate: "CANDIDATES", watching: "WATCHING", trap: "TRAPS", trim: "TRIM PROMPTS ON YOUR NAMES", pool: "POOL — NO QUALIFYING CHANGE (YET)", none: "YOUR NAMES", removed: "REMOVED BY YOU" };

  return (
    <div style={{ ...card, padding: "12px 14px", marginBottom: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
        <span style={kickerStyle(fs)}>NAMES · {shown.length}</span>
        <span style={smallMono(fs)}>show</span>
        {VIEWS.map(v => <Tip key={v.id} underline={false} tip={v.tip}><button onClick={() => setView(v.id)} style={chipBtn(view === v.id, C.ink)}>{v.label} {count(v.id)}</button></Tip>)}
        <span style={{ ...smallMono(fs), marginLeft: 6 }}>market</span>
        {[{ id: "all", label: "all" }, ...RADAR_MARKETS.map(x => ({ id: x.id, label: x.label }))].map(x => <button key={x.id} onClick={() => setMkt(x.id)} style={chipBtn(mkt === x.id, C.ink)}>{x.label}</button>)}
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="find a name or sector…" aria-label="Find a name" style={{ ...inputStyle, width: 150, marginLeft: "auto" }} />
      </div>
      <div style={{ overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
        <div role="table" aria-label="Watchlist Screen" translate="no" className="notranslate" style={{ minWidth: minW }}>
          <div role="row" style={{ display: "grid", gridTemplateColumns: cols, gap: GAP, padding: "0 0 3px", borderBottom: `1px solid ${C.line2}` }}>
            {HEAD.map(h => (
              <span key={h.k} role="columnheader" aria-sort={sort.k === h.k ? (sort.dir > 0 ? "ascending" : "descending") : undefined} onClick={() => headClick(h.k)}
                style={{ ...smallMono(fs, sort.k === h.k ? C.ink : C.faint), fontSize: fs(10), letterSpacing: "0.06em", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0,
                  textAlign: h.right ? "right" : h.center ? "center" : "left", cursor: "default", fontWeight: sort.k === h.k ? 700 : 400 }}>
                <Tip tip={h.tip} underline={false}>{h.label}{sort.k === h.k ? (sort.dir > 0 ? " ↑" : " ↓") : ""}</Tip>
              </span>
            ))}
          </div>
          {groups.map(([k, rs]) => (
            <div key={k} role="rowgroup">
              <div role="row" style={{ padding: "7px 0 3px", borderBottom: `1px solid ${C.line}` }}>
                <span role="cell" style={{ ...kickerStyle(fs), color: k === "candidate" ? C.green : k === "trap" ? C.red : C.ink }}>
                  {GROUP_LABEL[k]} <span style={{ color: C.mute, fontWeight: 400 }}>· {rs.length}</span>
                  {k === "candidate" && rs.filter(r => !r.dec).length > RADAR_RULES.weeklyCap && <span style={{ color: C.mute, fontWeight: 400 }}> · the top {RADAR_RULES.weeklyCap} first</span>}
                </span>
              </div>
              {rs.map((r, i) => (
                <Fragment key={r.t}>
                  {k === "candidate" && i === RADAR_RULES.weeklyCap && <div style={{ ...smallMono(fs), padding: "4px 0", borderBottom: `1px dashed ${C.line}` }}>Held back until the five above are decided — one decision at a time beats a long list.</div>}
                  <Row r={r} fs={fs} cols={cols} open={open === r.t} onToggle={() => setOpen(o => (o === r.t ? null : r.t))} today={today} />
                  {open === r.t && <RadarDetail r={r} R={R} w={w} m={m} today={today} />}
                </Fragment>
              ))}
            </div>
          ))}
          {extra.length > 0 && (
            <div style={{ borderTop: `1px solid ${C.line}`, marginTop: 6, paddingTop: 6 }}>
              <Tip underline={false} tip="Index names that match your search but aren't on the radar (not in the pool). Put one on a list to keep it here, scanned for changes, whatever its price does.">
                <span style={{ ...kickerStyle(fs), color: C.ink }}>NOT ON THE RADAR · {extra.length}</span>
              </Tip>
              {extra.map(n => (
                <div key={n.t} style={{ display: "flex", alignItems: "baseline", gap: 8, padding: "3px 0", borderBottom: `1px solid ${C.line2}`, flexWrap: "wrap" }}>
                  <span style={{ fontFamily: SERIF, fontSize: fs(12.5), color: C.ink }}>{n.name}</span>
                  <span style={smallMono(fs)}>{n.t}{n.nl && n.nl !== n.name ? ` · ${n.nl}` : ""} · {n.sec || "—"}{n.st ? ` · ${fmtPct(n.st.offHi)} off high` : ""}</span>
                  <span style={{ marginLeft: "auto", display: "flex", gap: 4 }}>
                    <button onClick={() => R.pinTo(n.t, "watching")} style={chipBtn(false, C.ink)}>→ watching</button>
                    <button onClick={() => R.pinTo(n.t, "trap")} style={chipBtn(false, C.ink)}>→ traps</button>
                  </span>
                </div>
              ))}
            </div>
          )}
          {searching && R.namesBusy && <div style={{ ...smallMono(fs), padding: "4px 0" }}>Fetching English names for the index lists to search…</div>}
          {!shown.length && !extra.length && <div style={{ ...smallMono(fs), padding: "14px 0", textAlign: "center" }}>
            {R.rows.length ? (view === "candidate" ? "No candidates this run — that is an answer, not a gap." : "Nothing here.") : R.screenMeta.busy ? "Pricing the universe…" : "Waiting for prices."}
          </div>}
        </div>
      </div>
    </div>
  );
}
