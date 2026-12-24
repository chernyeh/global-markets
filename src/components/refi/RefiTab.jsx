import { useState, useMemo, useEffect } from "react";
import { Dots } from "../helpers.jsx";
import BottomLine from "../macro/BottomLine.jsx";
import SeriesTable, { InfoTip } from "../macro/SeriesTable.jsx";
import { IndRow, ManualRow, StatusChip, COLS } from "../macro/StressLayers.jsx";
import { TONE, ST } from "../macro/layerTokens.js";
import Tip from "../macro/Tip.jsx";
import { C, MONO, SERIF, card, kickerStyle, smallMono, useFs, useNarrow, chipBtn, TIER_COLOR } from "../macro/macroStyles.js";
import { fmtDate, fmtStamp } from "../../macroFormat.js";
import { REGIONS, ASSETS, REFI_CALENDAR, WALL_REVIEWED, PAID_SOURCES } from "../../data/refiWall.js";
import { evaluateWall, refiBottomLine } from "../../refiWall.js";
import { WallCharts, StockCharts, ImpactCard } from "./RefiCharts.jsx";

// 🧱 Refi wall: who has to refinance, where, and whether it is getting done.
// Conclusions first (bottom line), then the map — asset class × region, each
// cell the size of the wall (static, sourced, re-read on the report calendar)
// coloured by its live gauges — then the gauges themselves (stress-layer
// indicators, the same objects the Macro tab shows), the price tables behind
// them, and the report calendar. No data of its own: everything live comes
// from the Macro monitor's registry and layer engine.

const localDay = ms => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const TIER_SHORT = { PRIMARY: "P", "SECONDARY-reliable": "R", "SECONDARY-unverified": "U" };
const cellName = key => { const [a, r] = key.split(":"); return `${REGIONS.find(x => x.id === r)?.label || r} ${ASSETS.find(x => x.id === a)?.short || a}`; };

const PANELS = [
  { id: "us", label: "US · CRE AND LENDERS", ids: ["creDq", "creSloos", "usOffice", "usCreLend", "kre", "usDc"],
    more: [{ id: "usm", label: "Members", ids: ["bxp", "vno", "slg", "bxmt", "ari", "stwd", "eqix", "dlr"] }],
    note: { t: "US commercial real estate", d: "Bank CRE delinquency and lending standards (Fed, quarterly, via FRED); office owners, CRE mortgage REITs, regional banks and data-centre REITs (Yahoo, equal-weight baskets).",
      r: "Quarterly rows: the 1M column is the change on the previous quarter. Baskets = 100 at the start of the 13-month window." } },
  { id: "eu", label: "EUROPE", ids: ["euHyOas", "euProp", "euAlts"],
    more: [{ id: "eum", label: "Members", ids: ["vna", "at1", "leg", "sbb", "urw", "land", "icg", "cvc", "eqt", "tko"] }],
    note: { t: "Europe", d: "Euro high-yield spread (ICE BofA via FRED); listed landlords and private-markets managers (Yahoo).",
      r: "Baskets are equal weight in local currency — each member's own daily return — so FX moves are left out." } },
  { id: "apac", label: "ASIA-PACIFIC", ids: ["asiaOas", "emHyOas", "hkProp", "jreit", "auPc", "apacDc"],
    more: [{ id: "apm", label: "Members", ids: ["nwd", "hld", "shkp", "hlp", "mxt", "qri", "kdc", "dcru", "nxt"] }],
    note: { t: "Asia-Pacific", d: "Asia EM corporate and EM high-yield spreads (ICE BofA via FRED); Hong Kong property, J-REITs, Australian listed private credit and SGX/ASX data-centre owners (Yahoo).",
      r: "Baskets are equal weight in local currency." } },
];


// One cell of the map, kept to what the market watches: the size of the wall,
// the one reading that matters (with its perspective), and the cell's gauges as
// icon counts. Hover the size for the context; click for the facts, sources
// and gauges below.
function Cell({ c, fs, active, onPick }) {
  const t = TONE[c.tone] || TONE.na;
  const tip = { t: `${c.region.label} · ${c.asset.label}`, d: [c.ctx, ...c.points.slice(0, 2)], r: "Click for all the facts, sources and live gauges." };
  const live = c.items.filter(x => x.ind.feed !== "manual");
  const n = k => live.filter(x => x.status === k).length;
  const manual = c.items.length - live.length;
  const counts = [["▼", n("bearish"), ST.bearish?.color], ["▲", n("all_clear"), ST.all_clear?.color], ["○", n("neutral"), C.mute], ["◇", manual, C.goldDark]].filter(([, k]) => k);
  return (
    <div onClick={onPick} role="button" tabIndex={0} aria-pressed={active} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(); } }}
      style={{ borderStyle: "solid", borderColor: active ? C.ink : C.line, borderWidth: 1, boxShadow: `inset 3px 0 0 ${t.color}`, paddingLeft: 10, borderRadius: 6, paddingTop: 6, paddingRight: 8, paddingBottom: 6, background: active ? C.cream : C.card,
        cursor: "pointer", minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
      <Tip tip={tip}>
        <span style={{ fontFamily: SERIF, fontSize: fs(12.5), fontWeight: 600, color: C.ink, lineHeight: 1.3 }}>{c.size}</span>
      </Tip>
      <span style={{ fontFamily: SERIF, fontSize: fs(11.5), color: C.sub, lineHeight: 1.35 }}>{c.stress}</span>
      <span style={{ display: "flex", justifyContent: "space-between", gap: 6, flexWrap: "wrap", marginTop: "auto", paddingTop: 2, fontFamily: MONO, fontSize: fs(10) }}>
        <span title="live gauges: ▼ bearish · ▲ all-clear · ○ neutral · ◇ by hand">
          {counts.length ? counts.map(([ic, k, col]) => <span key={ic} style={{ marginRight: 7 }}><span style={{ color: col }}>{ic}</span> {k}</span>) : <span style={{ color: C.faint }}>no gauge</span>}
        </span>
        {c.due && <span style={{ color: C.red, whiteSpace: "nowrap" }}>⏰ re-read {c.next.approx ? "≈" : ""}{fmtDate(c.next.date)}</span>}
      </span>
    </div>
  );
}

// The picked cell's facts: context, supporting points, sources, next re-read.
function CellDetail({ c, fs }) {
  return (
    <div style={{ background: C.cream, borderRadius: 6, padding: "7px 10px", margin: "4px 0 6px" }}>
      <div style={{ fontFamily: SERIF, fontSize: fs(12), color: C.ink, lineHeight: 1.4 }}><b>{c.size}.</b> {c.ctx}</div>
      <ul style={{ margin: "3px 0 0", paddingLeft: 16, fontFamily: SERIF, fontSize: fs(11.5), color: C.sub, lineHeight: 1.4 }}>
        {c.points.map((p, i) => <li key={i}>{p}</li>)}
      </ul>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
        <span style={{ display: "inline-flex", flexWrap: "wrap", gap: "0 10px" }}>
          {c.refs.map((r, i) => (
            <a key={i} href={r.url} target="_blank" rel="noopener noreferrer" style={{ fontFamily: MONO, fontSize: fs(10), color: TIER_COLOR[r.tier] || C.mute, textDecoration: "none" }}>
              [{i + 1}·{TIER_SHORT[r.tier] || "?"}] {r.t}
            </a>
          ))}
        </span>
        <span style={{ ...smallMono(fs, c.due ? C.red : C.mute) }}>{c.due ? "⏰ re-read: " : "next: "}{c.next.approx ? "≈" : ""}{fmtDate(c.next.date)} · {c.next.what}</span>
      </div>
    </div>
  );
}

function WallMap({ wall, pick, setPick, fs, narrow }) {
  const head = R => {
    const t = TONE[wall.regions[R.id].tone] || TONE.na, n = wall.regions[R.id].counts;
    return (
      <span key={R.id} style={{ fontFamily: MONO, fontSize: fs(10), letterSpacing: "0.06em", color: C.ink, fontWeight: 600 }}>
        <span style={{ color: t.color }}>●</span> {R.label.toUpperCase()}
        <span style={{ color: C.faint, fontWeight: 400 }}> {n.live ? `${n.bearish}/${n.live} bearish` : "no live data"}</span>
      </span>
    );
  };
  const assetLabel = A => <Tip tip={A.tip}><span style={{ fontFamily: SERIF, fontSize: fs(12), fontWeight: 600, color: C.ink }}>{A.label}</span></Tip>;
  const toggle = key => setPick(p => (p === key ? null : key));
  if (narrow) {
    return (
      <div style={{ display: "grid", gap: 10 }}>
        {ASSETS.map(A => (
          <div key={A.id}>
            <div style={{ marginBottom: 3 }}>{assetLabel(A)}</div>
            <div style={{ display: "grid", gap: 5 }}>
              {REGIONS.map(R => { const c = wall.cells[`${A.id}:${R.id}`]; return c && (
                <div key={R.id}>{head(R)}<Cell c={c} fs={fs} active={pick === c.key} onPick={() => toggle(c.key)} /></div>); })}
            </div>
          </div>
        ))}
      </div>
    );
  }
  const grid = { display: "grid", gridTemplateColumns: "118px repeat(3,minmax(0,1fr))", gap: 6, alignItems: "stretch" };
  return (
    <div role="table" aria-label="Refinancing wall by asset class and region">
      <div role="row" style={{ ...grid, alignItems: "baseline", paddingBottom: 3 }}>
        <span />{REGIONS.map(head)}
      </div>
      {ASSETS.map(A => (
        <div role="row" key={A.id} style={{ ...grid, marginBottom: 6 }}>
          <span role="rowheader" style={{ paddingTop: 6 }}>{assetLabel(A)}</span>
          {REGIONS.map(R => { const c = wall.cells[`${A.id}:${R.id}`]; return c ? <Cell key={R.id} c={c} fs={fs} active={pick === c.key} onPick={() => toggle(c.key)} /> : <span key={R.id} />; })}
        </div>
      ))}
    </div>
  );
}

// The gauges behind the map, by region and asset class: the stress-layer rows
// (live) and the hand-entered ones. Clicking a cell narrows the list to it.
function Gauges({ wall, pick, setPick, region, setRegion, fs, narrow }) {
  const cells = Object.values(wall.cells).filter(c => (pick ? c.key === pick : region === "all" || c.region.id === region));
  const groups = cells.filter(c => c.items.length || pick);
  return (
    <div style={{ ...card, padding: "12px 14px", marginBottom: 14 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap", marginBottom: 4 }}>
        <span style={kickerStyle(fs)}>LIVE GAUGES<InfoTip tip={{ t: "Live gauges", d: "The readings behind the map's colours — stress-layer indicators evaluated once for both tabs (src/macroLayers.js). Rows that were already on the Macro card (US high-yield and IG spreads, BIZD, alt managers, neoclouds) and two promoted from this tab (Euro high yield, US bank CRE delinquency) count towards the layers and signal 19; the other rows added for this tab are Layer 1–2 detail and do not.",
          r: "Bearish and all-clear rules are written out on each row; the thresholds for the new rows are this build's judgement, illustrative. ◇ = entered by hand (Phase B), shown with its last public reading." }} /></span>
        <span style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {[{ id: "all", label: "All" }, ...REGIONS].map(R => (
            <button key={R.id} onClick={() => { setRegion(R.id); setPick(null); }} style={chipBtn(!pick && region === R.id, C.ink)}>{R.label}</button>
          ))}
          {pick && <button onClick={() => setPick(null)} style={chipBtn(true, C.red)}>{wall.cells[pick].region.label} · {wall.cells[pick].asset.short} ×</button>}
        </span>
      </div>
      {!narrow && (
        <div role="row" style={{ display: "grid", gridTemplateColumns: COLS, gap: 10, fontFamily: MONO, fontSize: fs(10), letterSpacing: "0.06em", color: C.faint,
          borderBottom: `1px solid ${C.line2}`, padding: "2px 0" }}>
          <span>INDICATOR</span><span>NOW</span><span>6M</span><span>STATUS</span><span style={{ color: C.red }}>▼ BEARISH WHEN</span><span style={{ color: C.green }}>▲ ALL-CLEAR WHEN</span>
        </div>
      )}
      {pick && <CellDetail c={wall.cells[pick]} fs={fs} />}
      {groups.map(c => {
        const live = c.items.filter(x => x.ind.feed !== "manual"), manual = c.items.filter(x => x.ind.feed === "manual");
        const t = TONE[c.tone] || TONE.na;
        return (
          <div key={c.key} role="rowgroup" aria-label={`${c.region.label} ${c.asset.label}`}>
            <div style={{ fontFamily: MONO, fontSize: fs(10), letterSpacing: "0.06em", color: C.sub, padding: "6px 0 1px", borderBottom: `1px solid ${C.line2}` }}>
              <span style={{ color: t.color }}>●</span> {c.region.label.toUpperCase()} · {c.asset.label.toUpperCase()}
              {c.counts.live > 0 && <span style={{ color: C.faint }}> · {c.counts.bearish} bearish, {c.counts.clear} all-clear, {c.counts.neutral} neutral</span>}
            </div>
            {live.map(x => <IndRow key={x.id} x={x} fs={fs} narrow={narrow} />)}
            {manual.map(x => <ManualRow key={x.id} x={x} fs={fs} narrow={narrow} />)}
            {!c.items.length && <div style={{ ...smallMono(fs, C.faint), padding: "3px 0" }}>{c.none || "No gauge for this cell."}</div>}
          </div>
        );
      })}
      <div style={{ ...smallMono(fs), marginTop: 6 }}>
        <StatusChip status="bearish" fs={fs} /> · <StatusChip status="all_clear" fs={fs} /> · <StatusChip status="neutral" fs={fs} /> · <StatusChip status="stale" fs={fs} /> · <span style={{ color: C.goldDark }}>◇ by hand</span> · hover a name for its source and rules
      </div>
    </div>
  );
}

function Calendar({ today, fs, narrow }) {
  return (
    <div style={{ ...card, padding: "12px 14px", marginBottom: 14 }}>
      <div style={{ ...kickerStyle(fs), marginBottom: 4 }}>REPORT CALENDAR · WHEN TO RE-READ THE MAP<InfoTip tip={{ t: "Report calendar", d: "The releases that revise the static map. ≈ = estimated from last year's release pattern; check the publisher's calendar nearer the date.", r: PAID_SOURCES }} /></div>
      <div role="table" aria-label="Report calendar">
        {REFI_CALENDAR.map((e, i) => {
          const past = e.date < today;
          return (
            <div role="row" key={i} style={{ display: "grid", gridTemplateColumns: `${Math.max(58, fs(58))}px minmax(0,1fr)${narrow ? "" : " auto"}`, gap: 8, alignItems: "baseline", padding: "2px 0", borderBottom: `1px solid ${C.line2}`, opacity: past ? 0.45 : 1 }}>
              <span role="cell" style={{ fontFamily: MONO, fontSize: fs(10), color: C.sub, whiteSpace: "nowrap" }}>{e.approx ? "≈" : ""}{fmtDate(e.date)} {e.date.slice(2, 4)}</span>
              <span role="cell" style={{ fontFamily: SERIF, fontSize: fs(12), color: C.ink, minWidth: 0 }}>{e.what}</span>
              <span role="cell" style={{ fontFamily: MONO, fontSize: fs(10), color: C.faint, ...(narrow ? { gridColumn: 2 } : { whiteSpace: "nowrap" }) }}>
                {e.cells.map(cellName).join(", ")}
              </span>
            </div>
          );
        })}
      </div>
      <div style={{ ...smallMono(fs), marginTop: 6 }}>
        Source tiers: <span style={{ color: TIER_COLOR.PRIMARY }}>P = PRIMARY</span> · <span style={{ color: TIER_COLOR["SECONDARY-reliable"] }}>R = SECONDARY-reliable</span> · <span style={{ color: TIER_COLOR["SECONDARY-unverified"] }}>U = SECONDARY-unverified</span> · {PAID_SOURCES}
      </div>
    </div>
  );
}

export default function RefiTab({ m }) {
  const fs = useFs();
  const narrow = useNarrow(820);
  const [pick, setPick] = useState(null);
  const [region, setRegion] = useState("all");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 60 * 1000); return () => clearInterval(id); }, []);
  const today = localDay(now);
  const { layers, series: S, results } = m;
  const wall = useMemo(() => evaluateWall(layers?.indicators || {}, today), [layers, today]);
  const rows = useMemo(() => refiBottomLine({ wall, S, results, today }), [wall, S, results, today]);

  if (!m.ready) return <div style={{ textAlign: "center", padding: 60, fontFamily: MONO, fontSize: 11, color: C.mute }}><Dots /> loading the refinancing wall…</div>;
  const dataTo = S.hyOas?.lastDate || S.spx?.lastDate;

  return (
    <div className="gm-macro" style={{ animation: "fadeIn 0.4s ease" }}>
      <style>{`.gm-macro *{font-family:inherit}`}</style>
      <div style={{ ...card, padding: "14px 16px", marginBottom: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, flexWrap: "wrap", marginBottom: 6 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
              <span style={{ fontFamily: SERIF, fontSize: fs(16), color: C.ink, fontWeight: 700 }}>Refinancing Wall</span>
              <span style={{ fontFamily: SERIF, fontSize: fs(12.5), color: C.sub }}>Who has to refinance, where — and whether it is getting done</span>
            </div>
            <div style={{ ...smallMono(fs), marginTop: 1 }}>
              map reviewed {fmtDate(WALL_REVIEWED)} · live data to {dataTo ? fmtDate(dataTo) : "—"} · refreshed {fmtStamp(m.fetchedAt)} · same feeds as the Macro tab
            </div>
          </div>
          <button onClick={m.refresh} disabled={m.loading} style={{ ...chipBtn(false, C.ink), padding: "4px 10px", fontSize: 10, opacity: m.loading ? 0.6 : 1 }}>
            {m.loading ? <Dots /> : "⟳ refresh"}
          </button>
        </div>
        <BottomLine rows={rows} />
      </div>

      <ImpactCard S={S} indicators={layers?.indicators || {}} today={today} fs={fs} />
      <WallCharts fs={fs} />
      <StockCharts S={S} fs={fs} />

      <div style={{ ...card, padding: "12px 14px", marginBottom: 14 }}>
        <div style={{ ...kickerStyle(fs), marginBottom: 6 }}>THE WALL · ASSET CLASS × REGION<InfoTip tip={{ t: "The map",
          d: ["First line: what is due, from the latest published study (static — re-read on the report calendar below)", "Second line: the reading the market is watching, with its perspective",
            "Counts: the cell's live gauges (▼ bearish · ▲ all-clear · ○ neutral · ◇ by hand)"],
          r: "The left border is the cell's colour from its live gauges. Hover the size for context; click a cell for the facts, sources (coloured by tier) and its gauges below." }} /></div>
        <WallMap wall={wall} pick={pick} setPick={setPick} fs={fs} narrow={narrow} />
      </div>

      <Gauges wall={wall} pick={pick} setPick={setPick} region={region} setRegion={setRegion} fs={fs} narrow={narrow} />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(340px,100%),1fr))", gap: 14, marginBottom: 14, alignItems: "start" }}>
        {PANELS.map(p => <SeriesTable key={p.id} label={p.label} ids={p.ids} more={p.more} series={S} note={p.note} />)}
      </div>

      <Calendar today={today} fs={fs} narrow={narrow} />
    </div>
  );
}
