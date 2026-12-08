import { useState } from "react";
import { LAYER_RULES } from "../../data/macroLayers.js";
import { SIGNAL_MAP } from "../../data/macroSignals.js";
import { sourceTitle, fmtLevel } from "../../macroFormat.js";
import { C, MONO, SERIF, card, kickerStyle, smallMono, useFs, useNarrow, TIER_COLOR } from "./macroStyles.js";
import Spark from "./Spark.jsx";
import Tip from "./Tip.jsx";
import { InfoTip } from "./SeriesTable.jsx";

// Stress layers (Market Stress Monitor spec, 27 Nov 2026): six layers by lead
// time, each a count of its indicators' statuses; a row opens to the indicators
// with their reading, 6-month line and the rules in words. The three rules built
// on the layers are signals 19–21 on the board; their state heads the card.

const TONE = {
  red:   { color: C.red,   word: "red" },
  amber: { color: C.gold, text: C.goldDark, word: "amber" },
  green: { color: C.green, word: "green" },
  na:    { color: C.ghost, word: "no live data" },
};
const ST = {
  bearish:   { icon: "▼", word: "bearish",   color: C.red },
  all_clear: { icon: "▲", word: "all-clear", color: C.green },
  neutral:   { icon: "○", word: "neutral",   color: C.faint },
  stale:     { icon: "!", word: "stale",     color: C.amber },
  na:        { icon: "–", word: "no data",   color: C.ghost },
  unset:     { icon: "◇", word: "your call", color: C.goldDark },
};
const RULE_ICON = { met: "●", partial: "◐", not: "○", na: "–" };
const fmtD = d => (d ? new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : "");

function StatusChip({ status, fs }) {
  const s = ST[status] || ST.na;
  return <span style={{ fontFamily: MONO, fontSize: fs(9), color: s.color, whiteSpace: "nowrap", fontWeight: status === "bearish" || status === "all_clear" ? 600 : 400 }}>{s.icon} {s.word}</span>;
}

function tipFor(x) {
  const i = x.ind;
  return { t: `${i.name} · ${i.id}`, d: i.note || null,
    r: `Bearish when ${i.bearText}. All-clear when ${i.clearText}. Both or neither = neutral.`,
    src: x.series ? sourceTitle(x.series) : i.src || null };
}

const COLS = "minmax(0,1.15fr) minmax(0,1.25fr) 64px 76px minmax(0,1fr) minmax(0,1fr)";

function IndRow({ x, fs, narrow }) {
  const i = x.ind;
  const name = <Tip tip={tipFor(x)}>{i.name}</Tip>;
  const now = <span style={{ fontFamily: MONO, fontSize: fs(10), color: x.status === "na" ? C.faint : C.ink }}>{x.now || "—"}
    {x.asOf && x.freq !== "monthly" && <span style={{ color: x.status === "stale" ? C.amber : C.faint }}> · {fmtD(x.asOf)}</span>}</span>;
  const rule = (txt, col, hit) => <span style={{ fontFamily: SERIF, fontSize: fs(11), color: hit ? col : C.sub, fontWeight: hit ? 600 : 400, lineHeight: 1.35 }}>{txt}</span>;
  if (narrow) {
    return (
      <div style={{ borderBottom: `1px solid ${C.line2}`, padding: "4px 0" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
          <span style={{ fontFamily: SERIF, fontSize: fs(12), color: C.ink, minWidth: 0 }}>{name}</span>
          <StatusChip status={x.status} fs={fs} />
        </div>
        <div>{now}</div>
        <div style={{ ...smallMono(fs), lineHeight: 1.45 }}>
          <span style={{ color: C.red }}>▼</span> {i.bearText} · <span style={{ color: C.green }}>▲</span> {i.clearText}
        </div>
      </div>
    );
  }
  return (
    <div role="row" style={{ display: "grid", gridTemplateColumns: COLS, gap: 10, alignItems: "baseline", padding: "3px 0", borderBottom: `1px solid ${C.line2}` }}>
      <span role="cell" style={{ fontFamily: SERIF, fontSize: fs(12), color: C.ink, minWidth: 0 }}>{name}</span>
      <span role="cell" style={{ minWidth: 0 }}>{now}</span>
      <span role="cell" style={{ alignSelf: "center" }}>
        {x.spark?.length > 1 && <Spark points={x.spark} width={64} height={18} monthly={x.sparkMonthly}
          fmt={v => (x.sparkMonthly ? `${v.toFixed(1)}%` : fmtLevel(x.series, v))} />}
      </span>
      <span role="cell"><StatusChip status={x.status} fs={fs} /></span>
      <span role="cell" style={{ minWidth: 0 }}>{rule(i.bearText, C.red, x.status === "bearish")}</span>
      <span role="cell" style={{ minWidth: 0 }}>{rule(i.clearText, C.green, x.status === "all_clear")}</span>
    </div>
  );
}

function ManualRow({ x, fs, narrow }) {
  const i = x.ind, b = i.baseline;
  const base = b ? <span style={{ fontFamily: MONO, fontSize: fs(9.5), color: C.sub }}>{b.v}{b.date ? ` · ${fmtD(b.date)}` : ""}
    {b.tag && <span style={{ color: TIER_COLOR[b.tag] || C.faint }}> · {b.tag}</span>}</span> : <span style={smallMono(fs, C.faint)}>no baseline</span>;
  return (
    <div style={{ display: narrow ? "block" : "grid", gridTemplateColumns: "minmax(0,1.15fr) minmax(0,1.6fr) minmax(0,1.6fr)", gap: 10, alignItems: "baseline",
      padding: "3px 0", borderBottom: `1px solid ${C.line2}` }}>
      <span style={{ fontFamily: SERIF, fontSize: fs(11.5), color: C.sub, display: "block", minWidth: 0 }}>
        <Tip tip={{ t: `${i.name} · ${i.id}`, d: i.note || null, r: `Bearish when ${i.bearText}. All-clear when ${i.clearText}.`, src: i.src ? `Source: ${i.src}` : null }}>{i.name}</Tip>
      </span>
      <span style={{ display: "block", minWidth: 0 }}>{base}</span>
      <span style={{ ...smallMono(fs), display: "block", lineHeight: 1.45, minWidth: 0 }}>
        <span style={{ color: C.red }}>▼</span> {i.bearText} · <span style={{ color: C.green }}>▲</span> {i.clearText}
      </span>
    </div>
  );
}

function Fold({ label, n, fs, children }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(o => !o)} aria-expanded={open}
        style={{ display: "block", width: "100%", textAlign: "left", background: "none", border: "none", borderBottom: `1px solid ${C.line2}`, cursor: "default",
          fontFamily: MONO, fontSize: fs(8.5), letterSpacing: "0.06em", color: C.sub, padding: "6px 0 2px" }}>
        {open ? "▾" : "▸"} {label} ({n})
      </button>
      {open && children}
    </>
  );
}

function LayerBody({ L, fs, narrow }) {
  const main = L.items.filter(x => !x.ind.detail && x.ind.feed !== "manual");
  const detail = L.items.filter(x => x.ind.detail);
  const manual = L.items.filter(x => x.ind.feed === "manual");
  return (
    <div style={{ margin: "2px 0 8px", paddingLeft: narrow ? 0 : 22 }}>
      {!narrow && (
        <div role="row" style={{ display: "grid", gridTemplateColumns: COLS, gap: 10, fontFamily: MONO, fontSize: fs(8), letterSpacing: "0.06em", color: C.faint,
          borderBottom: `1px solid ${C.line2}`, padding: "2px 0" }}>
          <span>INDICATOR</span><span>NOW</span><span>6M</span><span>STATUS</span><span style={{ color: C.red }}>▼ BEARISH WHEN</span><span style={{ color: C.green }}>▲ ALL-CLEAR WHEN</span>
        </div>
      )}
      <div role="table" aria-label={`Layer ${L.n} indicators`}>{main.map(x => <IndRow key={x.id} x={x} fs={fs} narrow={narrow} />)}</div>
      {detail.length > 0 && (
        <Fold label="CPI COMPONENTS · DETAIL, NOT COUNTED IN THE COLOUR" n={detail.length} fs={fs}>
          {detail.map(x => <IndRow key={x.id} x={x} fs={fs} narrow={narrow} />)}
        </Fold>
      )}
      {manual.length > 0 && (
        <Fold label="NO FREE FEED · ENTERED BY HAND FROM PHASE B · SPEC BASELINE 27 NOV · NOT COUNTED" n={manual.length} fs={fs}>
          {manual.map(x => <ManualRow key={x.id} x={x} fs={fs} narrow={narrow} />)}
        </Fold>
      )}
    </div>
  );
}

function LayerRow({ L, open, onToggle, fs, narrow }) {
  const t = TONE[L.tone] || TONE.na;
  const c = L.counts;
  const hot = L.items.filter(x => !x.ind.detail && (x.status === "bearish" || x.status === "all_clear"));
  const counts = c.live ? `${c.bearish} bearish · ${c.clear} clear · ${c.neutral} neutral` : "no live data";
  const extra = [c.stale && `${c.stale} stale`, c.na && `${c.na} no data`, c.unset && `${c.unset} your call`, c.manual && `${c.manual} by hand`].filter(Boolean).join(" · ");
  return (
    <div style={{ borderBottom: `1px solid ${C.line2}` }}>
      <button onClick={onToggle} aria-expanded={open}
        style={{ display: "grid", gridTemplateColumns: narrow ? "14px minmax(0,1fr)" : "14px minmax(170px,0.9fr) minmax(0,1.5fr) auto", gap: "0 8px", width: "100%",
          textAlign: "left", background: "none", border: "none", padding: "5px 0", cursor: "default", alignItems: "baseline" }}>
        <span aria-label={t.word} title={t.word} style={{ color: t.color, fontSize: fs(12), lineHeight: 1.2 }}>●</span>
        <span style={{ minWidth: 0 }}>
          <Tip tip={L.tip} underline={false}>
            <span style={{ fontFamily: MONO, fontSize: fs(9.5), fontWeight: 600, color: C.ink, marginRight: 6 }}>L{L.n}</span>
            <span style={{ fontFamily: SERIF, fontSize: fs(12.5), fontWeight: 600, color: C.ink }}>{L.name}</span>
          </Tip>
          <span style={{ ...smallMono(fs), display: "block" }}>{L.lead}</span>
        </span>
        <span style={{ minWidth: 0, gridColumn: narrow ? "2" : "auto" }}>
          <span style={{ fontFamily: MONO, fontSize: fs(10), color: t.text || t.color, fontWeight: 600 }}>{counts}</span>
          {extra && <span style={smallMono(fs)}> · {extra}</span>}
          {hot.length > 0 && (
            <span style={{ display: "block", fontFamily: SERIF, fontSize: fs(11.5), color: C.sub, lineHeight: 1.35 }}>
              {hot.map((x, k) => <span key={x.id}>{k ? " · " : ""}<span style={{ color: ST[x.status].color }}>{ST[x.status].icon}</span> {x.ind.name.replace(/ \(EW\)$/, "")}</span>)}
            </span>
          )}
        </span>
        {!narrow && <span style={{ ...smallMono(fs), whiteSpace: "nowrap" }}>{open ? "▾ hide" : "▸ indicators"}</span>}
      </button>
      {open && <LayerBody L={L} fs={fs} narrow={narrow} />}
    </div>
  );
}

// The three rules (signals 19–21): status and count, as on the board.
function RulesStrip({ results, fs }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "2px 14px", margin: "2px 0 6px" }}>
      {LAYER_RULES.map(R => {
        const r = results?.[R.id] || { status: "na" };
        const sig = SIGNAL_MAP[R.id];
        const down = sig.group === "defence";
        const col = r.status === "met" || r.status === "partial" ? (down ? C.red : C.green) : C.mute;
        return (
          <Tip key={R.id} underline={false} tip={{ t: `${R.code} · signal ${sig.n}: ${sig.label}`, d: sig.threshold, w: sig.action, r: r.value || null }}>
            <span style={{ fontFamily: MONO, fontSize: fs(9.5), color: col, whiteSpace: "nowrap" }}>
              <span style={{ fontWeight: 600 }}>{RULE_ICON[r.status] || "–"} {down ? "▼" : "▲"} {R.code}</span> <span style={{ color: C.faint }}>#{sig.n}</span> {r.short ? r.short.split(" · ")[0] : r.value || "—"}
            </span>
          </Tip>
        );
      })}
    </div>
  );
}

export default function StressLayers({ layers, results }) {
  const fs = useFs();
  const narrow = useNarrow(720);
  const [open, setOpen] = useState(null);
  if (!layers?.layers?.length) return null;
  const toggle = n => setOpen(o => (o === n ? null : n));
  return (
    <div style={{ ...card, padding: "12px 14px", marginBottom: 14 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
        <span style={kickerStyle(fs)}>STRESS LAYERS · BY LEAD TIME<InfoTip tip={{ t: "Stress layers (Market Stress Monitor spec, 27 Nov)",
          d: "Six layers ranked by how far ahead they lead: AI credit, private credit, the price of money, AI demand, market internals, event risk. Each indicator reads bearish, neutral or all-clear by the spec's rules (illustrative thresholds, judgement).",
          w: "The layers feed three rules on the board: 19 (cut or hedge on a cluster of Layer 1–2 stress), 20 (first tranche on a money all-clear plus an AI all-clear) and 21 (the rest once capex holds and a lower low comes on less fear).",
          r: "Colour: red when a third or more of the live indicators are bearish; green when a third or more are all-clear and none bearish; amber otherwise. Stale, no-data and hand-entered rows are left out of the count. Click a layer for its indicators." }} /></span>
      </div>
      <RulesStrip results={results} fs={fs} />
      <div style={{ borderTop: `2px solid ${C.ink}` }}>
        {layers.layers.map(L => <LayerRow key={L.n} L={L} open={open === L.n} onToggle={() => toggle(L.n)} fs={fs} narrow={narrow} />)}
      </div>
      <div style={{ ...smallMono(fs), marginTop: 6 }}>▼ bearish · ▲ all-clear · ○ neutral · ! stale · ◇ your call (set on the board) · thresholds are the spec's, illustrative · hover a name for its source</div>
    </div>
  );
}
