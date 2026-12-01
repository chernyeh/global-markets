import { useState } from "react";
import { DECISIONS, TRADES } from "../../data/macroSignals.js";
import { PASTE_LIFE_MS } from "../../macroSignals.js";
import { sigOf, resultOf, readingOf, decisionVerdict, sideStatus, boardSummary } from "../../macroDecisions.js";
import { C, MONO, SERIF, card, kickerStyle, smallMono, useFs, useNarrow, chipBtn, inputStyle } from "./macroStyles.js";
import { fmtStamp } from "../../macroFormat.js";
import Tip from "./Tip.jsx";
import { InfoTip } from "./SeriesTable.jsx";

const STATUS = {
  met:     { icon: "●", word: "met" },
  partial: { icon: "◐", word: "partly met" },
  not:     { icon: "○", word: "not met" },
  na:      { icon: "–", word: "no data" },
  unset:   { icon: "◇", word: "not set" },
};
// Colour follows the side a signal sits on: ▲ green, ▼ red.
const statusColor = (status, sideColor) =>
  status === "met" || status === "partial" ? sideColor : status === "unset" ? C.goldDark : status === "na" ? C.ghost : C.faint;
const TONE = {
  good: { color: C.green, bg: C.greenBg, border: `${C.green}44` },
  bad:  { color: C.red, bg: C.redBg, border: `${C.red}44` },
  warn: { color: C.amber, bg: C.amberBg, border: `${C.amber}44` },
  wait: { color: C.sub, bg: "#f4f2ee", border: C.line },
};
// "add nominal duration in thirds — the first third on #2; …": the first clause in bold.
function Then({ text, fs }) {
  const m = text.match(/^(.+?)(\s[—:;]\s|;\s|:\s)(.*)$/);
  return (
    <div style={{ fontFamily: SERIF, fontSize: fs(12), color: C.ink, lineHeight: 1.4, margin: "1px 0 2px" }}>
      → {m ? <><b style={{ fontWeight: 600 }}>{m[1]}</b>{m[2]}{m[3]}</> : <b style={{ fontWeight: 600 }}>{text}</b>}
    </div>
  );
}

function ManualControls({ sig, result, onSet, fs }) {
  const [note, setNote] = useState(result.manual && result.value !== "set by you" && result.value !== sig.preset ? result.value : "");
  const set = status => onSet(sig.id, status ? { status, note: note.trim() || null } : null);
  return (
    <div style={{ marginTop: 6, display: "flex", flexWrap: "wrap", gap: 4, alignItems: "center" }}>
      <span style={smallMono(fs)}>YOUR CALL</span>
      {["met", "partial", "not"].map(st => (
        <button key={st} onClick={() => set(st)} style={chipBtn(result.status === st, C.ink)}>{STATUS[st].icon} {STATUS[st].word}</button>
      ))}
      {result.status !== "unset" && <button onClick={() => set(null)} style={chipBtn(false)}>clear</button>}
      <input value={note} onChange={e => setNote(e.target.value)} placeholder="note (optional), e.g. statement wording"
        onKeyDown={e => { if (e.key === "Enter" && result.status !== "unset") set(result.status); }}
        style={{ ...inputStyle, flex: "1 1 160px", minWidth: 120 }} aria-label={`Note for signal ${sig.n}`} />
    </div>
  );
}

function OatBundPaste({ pasted, setPasted, fs, now }) {
  const p = pasted?.oatBund;
  const [v, setV] = useState("");
  const fresh = p && now - p.at < PASTE_LIFE_MS;
  const save = () => { const n = parseFloat(v); if (Number.isFinite(n)) { setPasted("oatBund", { v: n }); setV(""); } };
  return (
    <div style={{ marginTop: 6, display: "flex", flexWrap: "wrap", gap: 4, alignItems: "center" }}>
      <span style={smallMono(fs)}>DAILY SPREAD</span>
      <input value={v} onChange={e => setV(e.target.value)} onKeyDown={e => e.key === "Enter" && save()} inputMode="decimal"
        placeholder="bp, e.g. 152" style={{ ...inputStyle, width: 90 }} aria-label="Paste today's OAT–Bund 10y spread in basis points" />
      <button onClick={save} style={chipBtn(false, C.ink)}>save</button>
      {p && <span style={smallMono(fs, fresh ? C.sub : C.faint)}>
        pasted {Math.round(p.v)}bp · {fmtStamp(p.at)}{fresh ? "" : " · lapsed (older than 21 days)"}
        <button onClick={() => setPasted("oatBund", null)} style={{ ...chipBtn(false), marginLeft: 4 }}>✕</button>
      </span>}
    </div>
  );
}

// The AI's read of the evidence for a signal you set. Shown, never applied:
// "accept" records it as your call, with the reason as the note.
function AiChip({ sug, fs }) {
  if (!sug) return null;
  const st = STATUS[sug.suggest];
  return (
    <Tip underline={false} tip={{ t: "AI read of the news (not applied)", d: sug.reason, r: "Click the row to see the sources and accept it as your call." }}>
      <span style={{ fontFamily: MONO, fontSize: fs(8.5), color: C.goldDark, border: `1px solid ${C.gold}55`, borderRadius: 3, padding: "0 4px", marginLeft: 5, whiteSpace: "nowrap" }}>
        AI: {st ? `${st.icon} ${st.word}` : "unclear"}
      </span>
    </Tip>
  );
}

function Suggestion({ sig, sug, result, onSetManual, fs }) {
  if (!sug) return null;
  const st = STATUS[sug.suggest];
  const same = result.status === sug.suggest;
  return (
    <div style={{ marginTop: 3, fontFamily: MONO, fontSize: fs(9.5), color: C.sub, lineHeight: 1.45 }}>
      <span style={{ color: C.goldDark, fontWeight: 600 }}>AI READ</span>{" "}
      {st ? <span style={{ color: C.ink }}>{st.icon} {st.word}</span> : <span>unclear</span>}
      {" — "}<span style={{ fontFamily: SERIF, fontSize: fs(11.5) }}>{sug.reason}</span>
      {(sug.evidence || []).map((e, i) => (
        <a key={i} href={e.link} target="_blank" rel="noreferrer" title={e.title} style={{ color: C.blue, marginLeft: 4 }}>{e.outlet || "source"} {e.date?.slice(5)}</a>
      ))}
      {st && !same && (
        <button onClick={() => onSetManual(sig.id, { status: sug.suggest, note: `accepted AI read: ${sug.reason}`.slice(0, 200) })}
          style={{ ...chipBtn(false, C.ink), marginLeft: 6 }} title="Record this as your call (you can change it any time)">accept</button>
      )}
      {same && <span style={{ color: C.green, marginLeft: 6 }}>matches your call</span>}
    </div>
  );
}

// A row's opened view: the test, the action, the guard, the source, and the
// controls for the signals you set (and the OAT–Bund paste box).
function SignalDetail({ sig, result, ctx, color, indent = 38, paste = false }) {
  const { fs, onSetManual, pasted, setPasted, now, suggestions } = ctx;
  return (
    <div style={{ margin: `4px 0 4px ${indent}px`, fontFamily: SERIF, fontSize: fs(11.5), color: C.sub, lineHeight: 1.45 }}>
      {sig.auto === false && <Suggestion sig={sig} sug={suggestions[sig.id]} result={result} onSetManual={onSetManual} fs={fs} />}
      <div><b style={{ color: C.ink }}>Met when:</b> {sig.threshold}</div>
      <div style={{ marginTop: 2 }}><b style={{ color }}>→ If met:</b> {sig.action}</div>
      <div style={{ marginTop: 2 }}><b style={{ color: C.goldDark }}>⚑ No action unless:</b> {sig.guard}</div>
      {sig.parts ? null : (
        <div style={{ ...smallMono(fs), marginTop: 3 }}>
          #{sig.n} · now {result.value}{sig.src ? ` · ${sig.src}` : ""}{result.asOf ? ` · as of ${result.asOf}` : ""}{sig.auto === false && sig.phase ? ` · automated in Phase ${sig.phase}` : ""}
          {result.detail ? ` · ${result.detail}` : ""}
        </div>
      )}
      {sig.auto === false && <ManualControls sig={sig} result={result} onSet={onSetManual} fs={fs} />}
      {paste && <OatBundPaste pasted={pasted} setPasted={setPasted} fs={fs} now={now} />}
    </div>
  );
}

// One signal in a decision block: status, number, name; the reading (now and
// distance to go) on the right — under the name on a phone.
function SignalLine({ id, results, color, open, onToggle, ctx }) {
  const { fs, narrow, today, suggestions } = ctx;
  const sig = sigOf(id);
  const r = resultOf(id, results);
  const st = STATUS[r.status] || STATUS.na;
  const col = statusColor(r.status, color);
  const reading = readingOf(sig, r, today);
  const lapsed = r.status === "unset" && reading.startsWith("was due");
  const readStyle = { fontFamily: MONO, fontSize: fs(9.5), color: lapsed ? C.red : r.status === "met" ? col : C.mute, lineHeight: 1.45 };
  return (
    <div style={{ borderBottom: `1px solid ${C.line2}`, padding: "3px 0" }}>
      <button onClick={onToggle} aria-expanded={open}
        style={{ display: "grid", gridTemplateColumns: narrow ? "14px 24px minmax(0,1fr)" : "14px 24px minmax(0,1fr) auto", gap: "0 4px", width: "100%", textAlign: "left",
          background: "none", border: "none", padding: 0, cursor: "pointer", alignItems: "baseline" }}>
        <span style={{ color: col, fontSize: fs(12), lineHeight: 1.2 }} title={st.word} aria-label={st.word}>{st.icon}</span>
        <span style={{ ...smallMono(fs, C.sub) }}>{sig.n}</span>
        <span style={{ minWidth: 0 }}>
          <span style={{ fontFamily: SERIF, fontSize: fs(12.5), color: C.ink, fontWeight: r.status === "met" ? 700 : 500 }}>{sig.label}</span>
          {sig.auto === false && !open && <AiChip sug={suggestions[sig.id]} fs={fs} />}
          {narrow && <span style={{ ...readStyle, display: "block" }}>{reading}</span>}
        </span>
        {!narrow && <span title={`${st.word} · ${r.value}`} style={{ ...readStyle, textAlign: "right", whiteSpace: "nowrap", paddingLeft: 8 }}>{reading}</span>}
      </button>
      {open && <SignalDetail sig={sig} result={r} ctx={ctx} color={color} />}
    </div>
  );
}

function Side({ side, kind, results, open, toggle, ctx }) {
  const { fs } = ctx;
  const color = kind === "up" ? C.green : C.red;
  return (
    <div style={{ marginTop: 6, borderLeft: `3px solid ${color}`, paddingLeft: 8 }}>
      <div style={{ fontFamily: MONO, fontSize: fs(9.5), fontWeight: 600, letterSpacing: "0.04em", color }}>
        {kind === "up" ? "▲" : "▼"} {side.head} <span style={{ fontWeight: 400 }}>· {side.when}</span>
      </div>
      <Then text={side.then} fs={fs} />
      {side.ids.map(id => (
        <SignalLine key={id} id={id} results={results} color={color} open={open === id} onToggle={() => toggle(id)} ctx={ctx} />
      ))}
    </div>
  );
}

function VerdictChip({ v, fs }) {
  const t = TONE[v.tone] || TONE.wait;
  return (
    <span style={{ fontFamily: MONO, fontSize: fs(9), fontWeight: 600, letterSpacing: "0.05em", color: t.color, background: t.bg, border: `1px solid ${t.border}`,
      borderRadius: 3, padding: "1px 6px", whiteSpace: "nowrap" }}>
      {v.text}<span style={{ fontWeight: 400 }}> · {v.why}</span>
    </span>
  );
}

function DecisionBlock({ dec, results, open, toggle, ctx }) {
  const { fs } = ctx;
  const v = decisionVerdict(dec, results);
  const both = id => ["met", "partial"].includes(results[id]?.status);
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, flexWrap: "wrap", borderBottom: `2px solid ${C.ink}`, paddingBottom: 3 }}>
        <Tip tip={dec.tip} underline={false}>
          <span style={{ fontFamily: MONO, fontSize: fs(10), fontWeight: 600, letterSpacing: "0.06em", color: C.ink }}>{dec.label}</span>
        </Tip>
        <VerdictChip v={v} fs={fs} />
      </div>
      <Side side={dec.up} kind="up" results={results} open={open} toggle={toggle} ctx={ctx} />
      <Side side={dec.down} kind="down" results={results} open={open} toggle={toggle} ctx={ctx} />
      {dec.id === "equity" && both("s13") && both("s16") && (
        <div style={{ ...smallMono(fs), fontSize: fs(9.5), marginTop: 4, lineHeight: 1.45 }}>
          #13 and #16 read the same high-yield widening: ▼ says spreads have widened; ▲ waits for them to come off the peak with breadth improving.
        </div>
      )}
    </div>
  );
}

// France: where the spread sits between the ▲ line (100bp) and the ▼ line (200bp).
function RangeGauge({ range, v, fs }) {
  if (!Number.isFinite(v)) return null;
  const pos = x => `${Math.max(0, Math.min(100, ((x - range.min) / (range.max - range.min)) * 100))}%`;
  return (
    <div aria-label={`${range.of} ${Math.round(v)}${range.unit}: add below ${range.lo}, cut above ${range.hi}`} style={{ position: "relative", height: 18, width: "100%", maxWidth: 200, marginTop: 1 }}>
      <div style={{ position: "absolute", top: 10, left: 0, right: 0, height: 3, background: C.line2, borderRadius: 2 }} />
      <div style={{ position: "absolute", top: 10, left: 0, width: pos(range.lo), height: 3, background: `${C.green}66`, borderRadius: 2 }} />
      <div style={{ position: "absolute", top: 10, left: pos(range.hi), right: 0, height: 3, background: `${C.red}66`, borderRadius: 2 }} />
      <span style={{ position: "absolute", top: 0, left: pos(range.lo), transform: "translateX(-50%)", fontFamily: MONO, fontSize: fs(8), color: C.green }}>{range.lo}</span>
      <span style={{ position: "absolute", top: 0, left: pos(range.hi), transform: "translateX(-50%)", fontFamily: MONO, fontSize: fs(8), color: C.red }}>{range.hi}</span>
      <div style={{ position: "absolute", top: 6, left: pos(v), transform: "translateX(-50%)", width: 10, height: 10, borderRadius: "50%", background: C.ink, border: "2px solid #fff" }} />
    </div>
  );
}

// One cell of a trade: the condition and what to do, with its signal's status.
function TradeSide({ side, kind, results, fs, narrow }) {
  if (!side) return narrow ? null : <span style={{ fontFamily: MONO, fontSize: fs(9.5), color: C.ghost }}>—</span>;
  const color = kind === "up" ? C.green : C.red;
  const status = sideStatus(side, results);
  const st = STATUS[status] || STATUS.na;
  const hit = status === "met";
  return (
    <div style={{ fontFamily: SERIF, fontSize: fs(12), color: C.ink, lineHeight: 1.4, minWidth: 0,
      ...(hit ? { background: kind === "up" ? C.greenBg : C.redBg, borderRadius: 3, padding: "0 4px" } : {}) }}>
      {narrow && <span style={{ fontFamily: MONO, fontSize: fs(9), color, fontWeight: 600 }}>{kind === "up" ? "▲ ADD " : "▼ CUT "}</span>}
      <span style={{ color: statusColor(status, color), marginRight: 3 }} title={st.word}>{st.icon}</span>
      <span style={{ ...smallMono(fs, C.sub) }}>#{sigOf(side.sig).n}</span>{" "}
      <span style={{ color: C.sub }}>{side.when}</span> → <span style={{ fontWeight: hit ? 700 : 500 }}>{side.then}</span>
    </div>
  );
}

const TRADE_COLS = "minmax(120px,0.7fr) minmax(170px,1fr) minmax(0,1.3fr) minmax(0,1.3fr)";

function TradeRow({ t, results, open, onToggle, ctx }) {
  const { fs, narrow, today, suggestions } = ctx;
  const main = t.up?.sig || t.down?.sig;
  const sig = sigOf(main);
  const r = resultOf(main, results);
  const reading = readingOf(sig, r, today);
  const sigs = [...new Set([t.up?.sig, t.down?.sig].filter(Boolean))];
  const now = (
    <div style={{ minWidth: 0 }}>
      <span style={{ fontFamily: MONO, fontSize: fs(9.5), color: reading.startsWith("was due") ? C.red : C.mute }}>
        {t.range && Number.isFinite(r.num) ? `${Math.round(r.num)}${t.range.unit} (${r.src})` : reading}
      </span>
      {sig.auto === false && <AiChip sug={suggestions[main]} fs={fs} />}
      {t.range && <RangeGauge range={t.range} v={r.num} fs={fs} />}
    </div>
  );
  return (
    <div style={{ borderBottom: `1px solid ${C.line2}` }}>
      <div role="button" tabIndex={0} aria-expanded={open} onClick={onToggle} onKeyDown={e => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onToggle())}
        style={narrow ? { display: "grid", gap: 2, padding: "5px 0", cursor: "pointer" }
          : { display: "grid", gridTemplateColumns: TRADE_COLS, gap: 10, alignItems: "baseline", padding: "4px 0", cursor: "pointer" }}>
        <span style={{ fontFamily: SERIF, fontSize: fs(12.5), fontWeight: 600, color: C.ink }}>{t.label}</span>
        {now}
        <TradeSide side={t.up} kind="up" results={results} fs={fs} narrow={narrow} />
        <TradeSide side={t.down} kind="down" results={results} fs={fs} narrow={narrow} />
      </div>
      {/* France's two lines read one spread: one paste box, after both. */}
      {open && sigs.map((id, i) => (
        <SignalDetail key={id} sig={sigOf(id)} result={resultOf(id, results)} ctx={ctx} color={id === t.down?.sig && !t.down?.onNot ? C.red : C.green}
          indent={narrow ? 0 : 12} paste={t.id === "france" && i === sigs.length - 1} />
      ))}
    </div>
  );
}

function Item({ label, color = C.sub, fs, children }) {
  return (
    <span style={{ display: "grid", gridTemplateColumns: `${fs(62)}px minmax(0,1fr)`, gap: 6, alignItems: "baseline", lineHeight: 1.45 }}>
      <span style={{ fontFamily: MONO, fontSize: fs(9), color, whiteSpace: "nowrap" }}>{label}</span>
      <span style={{ fontFamily: MONO, fontSize: fs(10), color: C.ink, minWidth: 0 }}>{children}</span>
    </span>
  );
}

// The line above the board: what is met, what is partly met, which of your calls fall due.
function Verdict({ results, today, fs }) {
  const { fired, closest, due } = boardSummary(results, today);
  // One entry per line, a label column on the left (as in the Bottom line's dates).
  const head = { display: "block", fontFamily: MONO, fontSize: fs(9), fontWeight: 600, letterSpacing: "0.06em", color: C.sub, marginTop: 3 };
  return (
    <div style={{ border: `1px solid ${C.line}`, background: "#fcfbf8", borderRadius: 6, padding: "5px 10px 6px", margin: "2px 0 10px" }}>
      <div style={{ fontFamily: SERIF, fontSize: fs(13.5), fontWeight: 600,
        color: !fired.length ? C.ink : fired.every(f => f.kind === "up") ? C.green : fired.every(f => f.kind === "down") ? C.red : C.amber }}>
        <span aria-hidden="true" style={{ fontSize: fs(10), marginRight: 5, verticalAlign: 1 }}>{fired.length ? "●" : "○"}</span>
        {fired.length ? `${fired.length} met — act subject to the guard (click the row)` : "No trigger met: no change to positioning"}
      </div>
      {fired.map(f => <Item key={f.id} fs={fs} label={`${f.kind === "down" ? "▼" : "▲"} #${f.sig.n}`} color={f.kind === "down" ? C.red : C.green}><b style={{ fontWeight: 500 }}>{f.sig.label}</b> → {f.where}</Item>)}
      {(closest.length > 0 || due.length > 0) && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(330px,100%),1fr))", gap: "0 18px" }}>
          {closest.length > 0 && <div style={{ minWidth: 0 }}>
            <span style={head}>PARTLY MET · CLOSEST</span>
            {closest.map(c => <Item key={c.id} fs={fs} label={`◐ #${c.sig.n}`}>{c.sig.label} <span style={{ color: C.mute }}>· {c.text}</span></Item>)}
          </div>}
          {due.length > 0 && <div style={{ minWidth: 0 }}>
            <span style={head}>YOUR CALLS, BY DATE</span>
            {due.map(d => (
              <Item key={d.id} fs={fs} label={d.due ? `${d.due.past ? "was " : ""}${d.due.label}` : "no date"} color={d.due?.past ? C.red : C.sub}>
                #{d.sig.n} {d.sig.label}{d.due?.past ? <span style={{ color: C.red }}> · overdue — set it</span> : ""}
              </Item>
            ))}
          </div>}
        </div>
      )}
    </div>
  );
}

export default function SignalsBoard({ results, onSetManual, pasted, setPasted, now, today, suggestions = {} }) {
  const fs = useFs();
  const narrow = useNarrow(640);
  const [open, setOpen] = useState(null);
  const toggle = k => setOpen(o => (o === k ? null : k));
  const ctx = { fs, narrow, today, now, suggestions, onSetManual, pasted, setPasted };
  return (
    <div style={{ ...card, padding: "12px 14px", marginBottom: 14 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap", marginBottom: 4 }}>
        <span style={kickerStyle(fs)}>PLAYBOOK TRIGGERS<InfoTip tip={{ t: "What this board is for", d: "The Bear-Market Playbook (rev 54, 20 Nov) names in advance the conditions that would change the portfolio. They are grouped by the position they change: long bonds, overall equity risk, then specific trades. ▲ adds to the position, ▼ cuts it or holds it off; each side says what to do when it fires.",
          r: "● met · ◐ partly · ○ not met · – no data · ◇ your call (no feed decides it; the date it gets decided is shown). * = the playbook's illustrative threshold. Click a row for its test, its \"no action unless\" guard and its source." }} /></span>
        <span style={smallMono(fs)}>what would change each position · ▲ add · ▼ cut or hold off · click a row for its guard</span>
      </div>
      <Verdict results={results} today={today} fs={fs} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(440px,100%),1fr))", gap: "12px 18px" }}>
        {DECISIONS.map(d => <DecisionBlock key={d.id} dec={d} results={results} open={open} toggle={toggle} ctx={ctx} />)}
      </div>
      <div style={{ marginTop: 12 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
          <Tip underline={false} tip={{ t: "Specific trades", d: "Signals that move one sleeve of the portfolio, not the whole book. Each row shows where the signal stands now, what adds to the sleeve (▲) and what cuts it (▼).",
            r: "France is one spread with two lines: below 100bp adds, above 200bp (with no ECB response) cuts. China is one call you set: met = truce durable (▲); not met = controls back (▼)." }}>
            <span style={{ fontFamily: MONO, fontSize: fs(10), fontWeight: 600, letterSpacing: "0.06em", color: C.ink }}>SPECIFIC TRADES</span>
          </Tip>
          <span style={smallMono(fs)}>each signal moves one sleeve, not the whole book</span>
        </div>
        {!narrow && (
          <div style={{ display: "grid", gridTemplateColumns: TRADE_COLS, gap: 10, borderBottom: `2px solid ${C.ink}`, padding: "4px 0 2px", marginTop: 2 }}>
            {[["POSITION", C.sub], ["NOW", C.sub], ["▲ ADD WHEN", C.green], ["▼ CUT WHEN", C.red]].map(([h, c]) => (
              <span key={h} style={{ fontFamily: MONO, fontSize: fs(9), fontWeight: 600, letterSpacing: "0.06em", color: c }}>{h}</span>
            ))}
          </div>
        )}
        {narrow && <div style={{ borderBottom: `2px solid ${C.ink}`, marginTop: 3 }} />}
        {TRADES.map(t => <TradeRow key={t.id} t={t} results={results} open={open === `t:${t.id}`} onToggle={() => toggle(`t:${t.id}`)} ctx={ctx} />)}
      </div>
      <div style={{ ...smallMono(fs), marginTop: 6 }}>● met · ◐ partly · ○ not met · – no data · ◇ your call · * illustrative threshold · click a row for its test, guard and source</div>
    </div>
  );
}
