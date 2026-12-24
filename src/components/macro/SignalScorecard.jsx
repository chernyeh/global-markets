import { useEffect, useMemo, useState } from "react";
import { SIGNALS, SIGNAL_MAP } from "../../data/macroSignals.js";
import { EXPECT, HORIZONS, MAIN, MIN_SAMPLE, replay, scoreLog, summarise } from "../../signalScore.js";
import { storeApi } from "../../macroSync.js";
import { fmtDate } from "../../macroFormat.js";
import { C, MONO, SERIF, card, chipBtn, kickerStyle, smallMono, useFs, useNarrow } from "./macroStyles.js";
import Tip from "./Tip.jsx";
import { InfoTip } from "./SeriesTable.jsx";

// Were past signals right? One row per trigger or stress layer that has fired:
// the latest call the app raised and what followed, then the same rule replayed
// over the past year. Scoring rules are in src/signalScore.js.

const NAME = { ust10y: "10-yr yield", spx: "S&P 500", brent: "Brent", sox: "Semis (SOX)" };
const VERDICT = {
  few: { text: "too few to judge", color: C.mute },
  "lean+": { text: "leaning right", color: C.green }, "lean-": { text: "leaning wrong", color: C.red },
  "judge+": { text: "better than usual", color: C.green }, "judge-": { text: "no better than usual", color: C.red },
};
const COLS = "minmax(170px,1.2fr) minmax(104px,0.6fr) minmax(200px,1.2fr) minmax(200px,1.1fr) minmax(150px,0.8fr) minmax(118px,0.6fr)";
const HEAD = ["TRIGGER", "SHOULD LEAD TO", "LATEST CALL · MOVE SINCE", "PAST YEAR · RIGHT", "AVG 1-MONTH MOVE", "READ"];

const fmtMove = (s, v) => {
  if (v === null || v === undefined) return "—";
  const bp = s?.chg === "bp", dp = bp ? 0 : 1;
  return `${Number(Math.abs(v).toFixed(dp)) === 0 ? "±" : v > 0 ? "+" : "−"}${Math.abs(v).toFixed(dp)}${bp ? "bp" : "%"}`;
};
const arrow = dir => (dir > 0 ? "↑" : "↓");
const pct = x => `${Math.round(x * 100)}%`;
const WORD = { met: "met", partial: "partly met", red: "turned red", green: "turned green" };

// The log comes from the server once every half hour at most; without the app
// key, this browser's own alerts stand in.
let cached = { at: 0, log: null };
function useSignalLog(m) {
  const [log, setLog] = useState(cached.log);
  const ok = m.sync?.authorised;
  useEffect(() => {
    if (!ok || (cached.log && Date.now() - cached.at < 30 * 60 * 1000)) return;
    let live = true;
    storeApi("signals").then(r => {
      cached = { at: Date.now(), log: (r.log || []).map(a => ({ ...a, at: Date.parse(a.at) })) };
      if (live) setLog(cached.log);
    }).catch(() => { /* the browser's own alerts stay in use */ });
    return () => { live = false; };
  }, [ok]);
  return ok && log ? { alerts: [...log, ...m.alerts], server: true } : { alerts: m.alerts, server: false };
}

function Since({ c, s, fs }) {
  if (!c) return <span style={smallMono(fs, C.faint)}>none yet</span>;
  const known = c.since !== null && c.since !== 0;
  const right = known && c.since * c.dir > 0;
  return (
    <span style={{ fontFamily: MONO, fontSize: fs(10), color: C.ink }}>
      {WORD[c.status]} {fmtDate(c.day)} · {c.since === null ? "no close since" : <>
        <span style={{ color: known ? (right ? C.green : C.red) : C.mute, fontWeight: 600 }}>{fmtMove(s, c.since)} {known ? (right ? "✓" : "✗") : ""}</span>
        <span style={{ color: C.mute }}> in {c.sessions} session{c.sessions > 1 ? "s" : ""}</span></>}
    </span>
  );
}

// Every case behind a row: what the market did after 1 week, 1 month and 3 months.
function Cases({ row, s, fs }) {
  const list = [...row.log.map(c => ({ ...c, from: "alert" })), ...row.met.map(c => ({ ...c, status: "met", from: "replay" })),
    ...row.partial.map(c => ({ ...c, status: "partial", from: "replay" }))].sort((a, b) => (a.day < b.day ? 1 : -1));
  const cols = "minmax(86px,0.8fr) minmax(120px,1fr) repeat(3,minmax(58px,0.6fr))";
  return (
    <div style={{ margin: "2px 0 8px", maxWidth: 620 }}>
      <div style={{ display: "grid", gridTemplateColumns: cols, gap: 8, ...smallMono(fs, C.sub), borderBottom: `1px solid ${C.line}`, padding: "2px 0" }}>
        <span>DATE</span><span>CASE</span>{HORIZONS.map(h => <span key={h.n} style={{ textAlign: "right" }}>{h.label.toUpperCase()}</span>)}
      </div>
      {list.map((c, i) => (
        <div key={i} style={{ display: "grid", gridTemplateColumns: cols, gap: 8, fontFamily: MONO, fontSize: fs(10), color: C.ink, borderBottom: `1px solid ${C.line2}`, padding: "2px 0" }}>
          <span>{fmtDate(c.day)}</span><span>{WORD[c.status]} <span style={{ color: C.mute }}>· {c.from}</span></span>
          {HORIZONS.map(({ n }) => {
            const o = c.h?.[n];
            return <span key={n} style={{ textAlign: "right", color: !o ? C.faint : o.right ? C.green : C.red }}>{o ? fmtMove(s, o.v) : "open"}</span>;
          })}
        </div>
      ))}
      {row.rule && <div style={{ fontFamily: SERIF, fontSize: fs(11.5), color: C.sub, lineHeight: 1.4, marginTop: 3 }}>Rule: {row.rule}</div>}
    </div>
  );
}

function Row({ row, S, open, onToggle, fs, narrow }) {
  const s = S[row.on];
  const { met: a, partial: b } = row.sum;
  const best = a?.done ? a : b;                 // the average quoted: fully met cases when there are any
  const v = VERDICT[row.verdict] || VERDICT.few;
  const label = <span style={{ fontFamily: SERIF, fontSize: fs(12), fontWeight: 600, color: C.ink }}>{row.label}</span>;
  const expect = <span style={{ fontFamily: MONO, fontSize: fs(10), color: C.sub }}>{NAME[row.on]} {arrow(row.dir)}</span>;
  const year = !row.replayed ? <span style={smallMono(fs, C.faint)}>alerts only</span> : (
    <span style={{ fontFamily: MONO, fontSize: fs(10), color: C.ink }}>
      {a.cases ? `met ${a.done ? `${a.right} of ${a.done}` : "0 done"}${a.open ? ` +${a.open} open` : ""}` : "never met"}
      {b.done > 0 && <span style={{ color: C.mute }}> · partly {b.right} of {b.done}</span>}
    </span>
  );
  const avg = best?.done ? (
    <span style={{ fontFamily: MONO, fontSize: fs(10), color: C.ink }}>{fmtMove(s, best.avg)} <span style={{ color: C.mute }}>vs {fmtMove(s, best.usual?.avg)} any day</span></span>
  ) : <span style={smallMono(fs, C.faint)}>—</span>;
  const read = <span style={{ fontFamily: MONO, fontSize: fs(10), color: v.color, fontWeight: row.verdict === "few" ? 400 : 600 }}>{v.text}</span>;
  return (
    <div style={{ borderBottom: `1px solid ${C.line2}` }}>
      <div role="button" tabIndex={0} aria-expanded={open} onClick={onToggle}
        onKeyDown={e => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onToggle())}
        style={narrow ? { display: "grid", gap: 1, padding: "5px 0", lineHeight: 1.4, cursor: "default" }
          : { display: "grid", gridTemplateColumns: COLS, gap: 10, alignItems: "baseline", padding: "4px 0", lineHeight: 1.4, cursor: "default" }}>
        {narrow ? <>
          <span style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>{label}{read}</span>
          <span>{expect}<span style={smallMono(fs)}> · </span><Since c={row.log[0]} s={s} fs={fs} /></span>
          {row.replayed && <span>{year}{best?.done ? <><span style={smallMono(fs)}> · </span>{avg}</> : null}</span>}
        </> : <><span style={{ minWidth: 0 }}>{label}</span>{expect}<Since c={row.log[0]} s={s} fs={fs} />{year}{avg}{read}</>}
      </div>
      {open && <Cases row={row} s={s} fs={fs} />}
    </div>
  );
}

export default function SignalScorecard({ m }) {
  const fs = useFs();
  const narrow = useNarrow(860);
  const [open, setOpen] = useState(null);
  const [all, setAll] = useState(false);
  const S = m.series;
  const { alerts, server } = useSignalLog(m);
  const past = useMemo(() => replay(S), [S]);
  const log = useMemo(() => scoreLog(alerts, S), [alerts, S]);

  const { rows, idle, total } = useMemo(() => {
    const ids = [...SIGNALS.map(s => s.id).filter(id => EXPECT[id]), ...new Set(log.filter(c => c.id.startsWith("L")).map(c => c.id))];
    const list = ids.map(id => {
      const r = past[id];
      const calls = log.filter(c => c.id === id);
      const x = EXPECT[id] || { on: calls[0]?.on, dir: calls[0]?.dir };
      const met = r?.met || [], partial = r?.partial || [];
      const sum = r ? { met: summarise(id, met, S), partial: summarise(id, partial, S) } : { met: null, partial: null };
      const verdict = sum.met?.done >= MIN_SAMPLE ? sum.met.verdict : sum.partial?.verdict || "few";
      return { id, on: x.on, dir: x.dir, isLayer: id.startsWith("L"), label: SIGNAL_MAP[id]?.label || calls[0]?.label || id, rule: SIGNAL_MAP[id]?.threshold || null,
        log: calls, met, partial, sum, replayed: !!r && !r.missing, verdict };
    });
    const live = list.filter(r => r.log.length || r.met.length || r.partial.length);
    const done = live.flatMap(r => [r.sum.met]).filter(x => x?.done);
    const early = live.flatMap(r => [r.sum.partial]).filter(x => x?.done);
    const add = xs => xs.reduce((o, x) => ({ n: o.n + x.done, right: o.right + x.right, usual: o.usual + x.done * (x.usual?.right ?? 0.5) }), { n: 0, right: 0, usual: 0 });
    // Fired calls first (newest call on top), then triggers seen only in the replay.
    live.sort((a, b) => (b.log[0]?.at || 0) - (a.log[0]?.at || 0));
    return { rows: live, idle: list.filter(r => !live.includes(r)), total: { met: add(done), partial: add(early) } };
  }, [S, past, log]);

  const metCalls = log.filter(c => c.status === "met");
  const judged = metCalls.filter(c => c.h?.[MAIN]);
  const since = log.length ? log[log.length - 1].day : null;
  const logged = (m.decisions || []).length;
  const shown = all ? rows : rows.slice(0, 6);
  const { met: tm, partial: tp } = total;

  return (
    <div style={{ ...card, padding: "12px 14px", marginBottom: 14 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
        <span style={kickerStyle(fs)}>SIGNAL SCORECARD · WERE THEY RIGHT?<InfoTip tip={{ t: "How the scorecard works",
          d: ["Latest call: what the app's own alerts said, and what the market it points to has done since. ✓ = moved the expected way so far.",
            "Past year: the same rule replayed day by day over the prices on this page, scored one month (21 sessions) after each case. “Partly” = the early-warning stage (WATCH).",
            "Avg 1-month move is set against the average over any 21 sessions in the window — a signal only helps if it beats that."],
          w: "A trigger you act on should have a record. This shows which ones have earned it and which haven't been tested.",
          r: `Under ${MIN_SAMPLE} completed cases there is no verdict; 5–9 is a lean; 10 or more is a verdict. The thresholds were set in Nov 2026 with the past year in view, so the replay flatters them. In the replay, Brent's curve test uses today's far contract. Triggers built on monthly or hand-set data are scored from alerts only.` }} /></span>
      </div>
      <div style={{ border: `1px solid ${C.line}`, background: "#fcfbf8", borderRadius: 6, padding: "5px 10px 6px", margin: "4px 0 8px" }}>
        <div style={{ fontFamily: SERIF, fontSize: fs(13.5), fontWeight: 600, color: C.ink }}>
          {judged.length >= MIN_SAMPLE ? `${judged.filter(c => c.h[MAIN].right).length} of ${judged.length} fully met triggers were right a month later`
            : `Too early to judge: ${metCalls.length ? `${metCalls.length} trigger${metCalls.length > 1 ? "s" : ""} fully met` : "no trigger fully met"}${since ? ` since ${fmtDate(since)}` : ""}, ${judged.length || "none"} old enough to score`}
        </div>
        <div style={{ fontFamily: MONO, fontSize: fs(10), color: C.sub, lineHeight: 1.5 }}>
          {tm.n + tp.n > 0 ? <>Past year replayed, one month on: fully met {tm.right} of {tm.n} right · partly met {tp.right} of {tp.n} right{tp.n > 0 ? ` (any day: ${pct(tp.usual / tp.n)})` : ""}</>
            : "Past-year replay needs the daily series to load (FRED and Yahoo)"}
        </div>
        {metCalls.length > logged && (
          <div style={{ fontFamily: SERIF, fontSize: fs(12), color: C.amber, lineHeight: 1.4 }}>
            {metCalls.length} trigger{metCalls.length > 1 ? "s" : ""} met, {logged} decision{logged === 1 ? "" : "s"} logged. Log what you did, or chose not to do, on the alert: a call you don't record can't teach you anything.
          </div>
        )}
      </div>
      {rows.length > 0 && <>
        {narrow ? <div style={{ borderBottom: `2px solid ${C.ink}` }} /> : (
          <div style={{ display: "grid", gridTemplateColumns: COLS, gap: 10, borderBottom: `2px solid ${C.ink}`, padding: "2px 0" }}>
            {HEAD.map(h => <span key={h} style={{ fontFamily: MONO, fontSize: fs(10), fontWeight: 600, letterSpacing: "0.06em", color: C.sub }}>{h}</span>)}
          </div>
        )}
        {shown.map(r => <Row key={r.id} row={r} S={S} open={open === r.id} onToggle={() => setOpen(o => (o === r.id ? null : r.id))} fs={fs} narrow={narrow} />)}
        {rows.length > 6 && <button onClick={() => setAll(x => !x)} style={{ ...chipBtn(false, C.ink), marginTop: 6 }}>{all ? "show fewer" : `show all ${rows.length}`}</button>}
      </>}
      <div style={{ ...smallMono(fs), marginTop: 6, lineHeight: 1.5 }}>
        {server ? "alerts from the server log" : "alerts from this browser only — enter the app key in Setup for the full log"} · click a row for every case
        {idle.length > 0 && <> · <Tip tip={{ t: "No case yet", d: idle.map(r => r.label) }}>{idle.length} triggers with no case yet</Tip></>}
      </div>
    </div>
  );
}
