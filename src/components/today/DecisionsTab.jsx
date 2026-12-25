import { useState } from "react";
import { addDays } from "../../decisionDesk.js";
import { costOfWaiting, delayDates, guardLine } from "../../decisionsDue.js";
import { titleOf } from "../../useDecisionDesk.js";
import DecisionLog from "../macro/DecisionLog.jsx";
import { InfoTip } from "../macro/SeriesTable.jsx";
import Tip from "../macro/Tip.jsx";
import { C, MONO, SERIF, card, chipBtn, inputStyle, kickerStyle, smallMono, useFs, useNarrow } from "../macro/macroStyles.js";
import { fmtDay, fmtDayY, fmtPct, fmtPx } from "../watch/watchFormat.js";

// ☼ Today → Decisions due: everything waiting for an answer, one line per name. "Not now" is
// an answer like any other: one line or the whole list goes away until the date you pick.
// What is due and in which order is worked out in src/decisionsDue.js.

const TIP = {
  t: "Decisions due",
  d: ["Theses past their review date and open deferrals in Gloomberg (one line per name), macro deferrals that are due, ACT alerts nobody has answered, and Watchlist Screen candidates past their decide-by date.",
    "Worth a look now: the price is at a level you set (a stop on something you hold, an exit or target on something you hold, an entry), a date you set has come, or an ACT alert is open. Everything else can wait: what you hold first, then names that pass your reward-to-risk bar, then the longest waiting."],
  r: "Not now puts a line, or the whole list, away until a date. Nothing in the app asks about it before then, unless something you hold crosses its stop or invalidation level in the meantime. Deciding closes the line, closes its deferrals in Gloomberg and goes into the decision log.",
};
const COLS = "minmax(150px,0.9fr) minmax(150px,0.75fr) minmax(230px,1.1fr) minmax(0,1.6fr) 132px";
const HEADS = ["DECISION", "WHY IT'S HERE", "PRICE NOW", "WAITING FOR"];
const SHOW = 6;
const HIT = { risk: ["below", C.red], buy: ["at or below", C.green], sell: ["at or above", C.amber] };
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const box = { border: `1px solid ${C.line}`, background: "#fcfbf8", borderRadius: 6, padding: "5px 10px 6px", margin: "4px 0 8px" };

const dayOf = (d, today) => (d.slice(0, 4) === today.slice(0, 4) ? fmtDay(d) : fmtDayY(d));

function why(x, today) {
  if (x.kind === "macro") return [`you set ${dayOf(x.d.due_date, today)}`];
  if (x.kind === "alert") return [`ACT alert, ${dayOf(x.since, today)}`];
  if (x.kind === "screen") return [`Screen: decide by ${dayOf(x.since, today)}`];
  return [x.review && `review due ${dayOf(x.review, today)}`, x.defers.length && `deferred ${x.defers.length > 1 ? `${x.defers.length}×, first ` : ""}${dayOf(x.movedFrom, today)}`,
    x.again && `you asked to look again ${dayOf(x.again, today)}`].filter(Boolean);
}

// A date to pick: the offered ones as chips, any other in the box beside them.
function Dates({ offers, value, onPick, min, label }) {
  return <>
    {offers.map(o => <button key={o.id} onClick={() => onPick(o.until)} aria-pressed={value === o.until} style={{ ...chipBtn(value === o.until, C.ink), whiteSpace: "nowrap" }}>{o.label}{o.until ? ` · ${fmtDay(o.until)}` : ""}</button>)}
    <input type="date" min={min} value={value || ""} aria-label={label} onChange={e => { if (e.target.value >= min) onPick(e.target.value); }} style={{ ...inputStyle, padding: "2px 6px" }} />
  </>;
}

function NotNow({ x, today, onSave, onClose }) {
  const fs = useFs();
  const [reason, setReason] = useState("");
  return (
    <div role="group" aria-label="Put this off" style={{ ...box, margin: "2px 0 6px", display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center" }}>
      <input value={reason} onChange={e => setReason(e.target.value)} placeholder="reason (optional)" aria-label="Reason, optional" style={{ ...inputStyle, flex: "1 1 200px" }} />
      <span style={{ fontFamily: SERIF, fontSize: fs(12), color: C.ink, margin: "0 2px" }}>Back on</span>
      <Dates offers={delayDates(x, today)} min={addDays(today, 1)} label="Another date" onPick={d => onSave(d, reason.trim())} />
      <button onClick={onClose} style={chipBtn(false, C.ink)}>cancel</button>
    </div>
  );
}

function Fact({ k, children, fs }) {
  return <div style={{ padding: "3px 0", borderBottom: `1px solid ${C.line2}`, breakInside: "avoid" }}>
    <div style={smallMono(fs, C.sub)}>{k}</div><div style={{ fontFamily: SERIF, fontSize: fs(12), color: C.ink, lineHeight: 1.4 }}>{children}</div></div>;
}

function Decide({ x, today, onSave, onClose, onOpenTab }) {
  const fs = useFs();
  const t = x.thesis, guard = guardLine(x);
  const offers = [...delayDates(x, today).filter(o => o.id !== "1w"), { id: "3m", label: "3 months", until: addDays(today, 91) }, { id: "none", label: "no date", until: null }];
  const [decision, setDecision] = useState(null);
  const [note, setNote] = useState("");
  const [again, setAgain] = useState((offers.find(o => o.id === "res") || offers.find(o => o.id === "3m")).until);
  const name = x.kind === "name";
  const save = () => { if (decision) onSave({ decision, note: note.trim() || null, again: name ? again : null }); };
  if (x.kind === "screen") return (
    <div style={{ ...box, margin: "2px 0 6px", display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", fontFamily: SERIF, fontSize: fs(12), color: C.ink }}>
      The gates, the drivers and the decision form for this one are on the Watchlist Screen.
      <button onClick={() => onOpenTab("screen")} style={chipBtn(false, C.ink)}>open the Screen</button><button onClick={onClose} style={chipBtn(false, C.ink)}>close</button>
    </div>
  );
  return (
    <div role="group" aria-label="Decide" style={{ ...box, margin: "2px 0 6px" }}>
      {guard && <div style={{ fontFamily: SERIF, fontSize: fs(12), color: C.amber, lineHeight: 1.4, padding: "1px 0 3px" }}>{guard}</div>}
      <div style={{ columns: "2 340px", columnGap: 28 }}>
        {t?.conviction_up_trigger && <Fact fs={fs} k="WOULD TAKE CONVICTION ABOVE 7">{t.conviction_up_trigger}</Fact>}
        {t?.conviction_down_trigger && <Fact fs={fs} k="WOULD TAKE IT BELOW 4">{t.conviction_down_trigger}</Fact>}
        {x.waitingFor && <Fact fs={fs} k={x.kind !== "alert" ? "WAITING FOR" : x.a.guard ? "NO ACTION UNLESS" : "THE ALERT"}>{x.waitingFor}</Fact>}
        {x.kind === "alert" && x.a.action && <Fact fs={fs} k="WHAT THE PLAYBOOK SAYS">{x.a.action}</Fact>}
        {x.planned && !x.waitingFor?.startsWith(x.planned.slice(0, 60)) && <Fact fs={fs} k="ACTION IN YOUR THESIS">{x.planned}</Fact>}
        {t?.invalidation_trigger_note && <Fact fs={fs} k="WHAT WOULD PROVE IT WRONG">{t.invalidation_trigger_note}</Fact>}
        {x.nextResults && <Fact fs={fs} k="NEXT RESULTS">{fmtDayY(x.nextResults)}</Fact>}
      </div>
      <div style={{ display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center", marginTop: 6 }}>
        {[["acted", "acted", C.green], ["no_action", "no action", C.sub]].map(([id, l, c]) => <button key={id} onClick={() => setDecision(id)} aria-pressed={decision === id} style={chipBtn(decision === id, c)}>{l}</button>)}
        <input value={note} onChange={e => setNote(e.target.value)} onKeyDown={e => e.key === "Enter" && save()} aria-label="Decision note"
          placeholder={decision === "acted" ? "what you did, e.g. bought a first third" : "in one line, why (optional)"} style={{ ...inputStyle, flex: "1 1 220px" }} />
        {name && <span style={{ display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center" }}><span style={{ ...smallMono(fs, C.sub), margin: "0 2px" }}>look again</span><Dates offers={offers} value={again} onPick={setAgain} min={addDays(today, 1)} label="Look again on another date" /></span>}
        <button onClick={save} disabled={!decision} style={{ ...chipBtn(!!decision, C.ink), opacity: decision ? 1 : 0.5 }}>save</button>
        <button onClick={onClose} style={chipBtn(false, C.ink)}>cancel</button>
      </div>
      {name && <div style={{ ...smallMono(fs), marginTop: 4, lineHeight: 1.5 }}>
        goes into the decision log{x.defers.length > 0 && ` · closes ${x.defers.length > 1 ? `its ${x.defers.length} deferrals` : "its deferral"} in Gloomberg (undo reopens ${x.defers.length > 1 ? "them" : "it"})`}
        {again ? "" : " · comes back only with a new review date or deferral in Gloomberg"}
      </div>}
    </div>
  );
}

function PriceNow({ x, fs }) {
  const mono = { fontFamily: MONO, fontSize: fs(10), color: C.ink, lineHeight: 1.5 };
  if (x.kind !== "name") return <span style={smallMono(fs, C.ghost)}>–</span>;
  const q = x.r.q;
  if (!q?.last) return <span style={smallMono(fs, C.faint)}>no live price</span>;
  const lv = x.hit || x.met[0], m = x.moved, rr = x.rr;
  return (
    <span style={{ ...mono, display: "block" }}>
      <span style={{ whiteSpace: "nowrap" }}>{q.currency} {fmtPx(q.last)}</span>
      {lv && <span style={{ color: x.hit ? HIT[lv.side][1] : C.sub, fontWeight: x.hit ? 600 : 400 }}> · {HIT[lv.side][0]} your {lv.label} {fmtPx(lv.value)}</span>}
      {m && <><br /><Tip underline={false} tip={{ t: "Since your oldest open deferral on it", d: `Price only, from ${fmtDayY(x.movedFrom)}.${m.idx === null ? "" : ` Its index (${x.r.benchLabel || "benchmark"}) over the same days is read off weekly closes, so it can be a few tenths out.`}` }}>
        <span>{fmtPct(m.chg)} since you deferred{m.idx !== null && <span style={{ color: C.mute }}> · index {fmtPct(m.idx)}</span>}</span></Tip></>}
      {rr && <><br /><Tip underline={false} tip={{ t: "Reward to risk at today's price", d: "Up to your base case, over down to your bear case, as Gloomberg works it out.", r: `Your bar for this name is ${rr.need}:1 (2:1 for tier A, 4:1 for tier C, 3:1 otherwise).` }}>
        <span style={{ whiteSpace: "nowrap", color: rr.pass ? C.green : C.mute }}>{rr.belowBear ? "below your bear case" : rr.ratio < 0 ? "above your base case" : `R:R ${rr.ratio.toFixed(1)} of ${rr.need}`}</span></Tip></>}
    </span>
  );
}

function Row({ x, d, act, setAct, narrow, onOpenTab }) {
  const fs = useFs();
  const mode = act?.key === x.key ? act.mode : null;
  const toggle = m => { d.closeToast(); setAct(mode === m ? null : { key: x.key, mode: m }); };
  const t = x.thesis;
  const title = <span style={{ minWidth: 0, fontSize: fs(12.5), lineHeight: 1.35 }}>
    <span style={{ fontFamily: SERIF, fontSize: fs(12.5), fontWeight: 600, color: C.ink }}>{x.held && <span title="You hold this" style={{ color: C.gold }}>● </span>}{titleOf(x)}</span>
    {x.ticker && <span style={smallMono(fs)}> {x.ticker}</span>}
    {t && (t.action_verb || t.conviction_score) && <span style={{ ...smallMono(fs), display: "block" }}>{[t.action_verb, t.conviction_score && `conviction ${t.conviction_score}`].filter(Boolean).join(" · ")}</span>}
  </span>;
  const reasons = <span style={{ fontFamily: MONO, fontSize: fs(10), color: C.sub, lineHeight: 1.5 }}>
    {why(x, d.today).map((s, i) => <span key={s} style={narrow ? undefined : { display: "block" }}>{narrow && i ? " · " : ""}{s}</span>)}
    {x.early && <span style={{ color: C.red, display: "block" }}>back early: stop crossed</span>}
    {x.times > 0 && <span style={{ color: x.times >= 3 ? C.amber : C.mute, ...(narrow ? {} : { display: "block" }) }}>{narrow ? " · " : ""}put off {x.times}×</span>}
    {x.offList && <span style={{ color: C.mute, ...(narrow ? {} : { display: "block" }) }}>{narrow ? " · " : ""}on neither list</span>}
  </span>;
  const wait = x.waitingFor ? <span style={{ fontFamily: SERIF, fontSize: fs(12), color: C.sub, lineHeight: 1.4, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{x.waitingFor}</span>
    : <span style={{ ...smallMono(fs, ["screen", "alert"].includes(x.kind) ? C.faint : C.amber) }}>{x.kind === "screen" ? "decided on the Watchlist Screen" : x.kind === "alert" ? "–" : "nothing named"}</span>;
  const btn = m => ({ ...chipBtn(mode === m, C.ink), ...(mode === m ? {} : { color: C.ink }), whiteSpace: "nowrap", ...(narrow ? { padding: "5px 14px", marginTop: 2 } : {}) });
  const buttons = <span style={{ display: "flex", gap: narrow ? 6 : 4, justifyContent: narrow ? "flex-start" : "flex-end" }}>
    <button onClick={() => toggle("decide")} aria-expanded={mode === "decide"} style={btn("decide")}>decide</button>
    <button onClick={() => toggle("later")} aria-expanded={mode === "later"} style={btn("later")}>not now</button>
  </span>;
  return (
    <div style={{ borderBottom: `1px solid ${C.line2}` }}>
      {narrow ? <div style={{ display: "grid", gap: 2, padding: "6px 0" }}>{title}{reasons}{x.kind === "name" && <PriceNow x={x} fs={fs} />}{wait}{buttons}</div>
        : <div style={{ display: "grid", gridTemplateColumns: COLS, gap: 12, alignItems: "start", padding: "5px 0" }}>{title}{reasons}<PriceNow x={x} fs={fs} />{wait}{buttons}</div>}
      {mode === "later" && <NotNow x={x} today={d.today} onClose={() => setAct(null)} onSave={(until, reason) => { d.putOff(x, until, reason); setAct(null); }} />}
      {mode === "decide" && <Decide x={x} today={d.today} onOpenTab={onOpenTab} onClose={() => setAct(null)} onSave={v => { d.decide(x, v); setAct(null); }} />}
    </div>
  );
}

function Group({ label, list, narrow, ...rest }) {
  const fs = useFs();
  const [all, setAll] = useState(false);
  if (!list.length) return null;
  const shown = all ? list : list.slice(0, SHOW);
  const cell = { fontFamily: MONO, fontSize: fs(10), fontWeight: 600, letterSpacing: "0.06em", color: C.sub };
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ ...kickerStyle(fs), color: C.ink, marginBottom: 2 }}>{label} · {list.length}</div>
      {narrow ? <div style={{ borderBottom: `2px solid ${C.ink}` }} />
        : <div style={{ display: "grid", gridTemplateColumns: COLS, gap: 12, borderBottom: `2px solid ${C.ink}`, padding: "2px 0" }}>{HEADS.map(h => <span key={h} style={cell}>{h}</span>)}<span /></div>}
      {shown.map(x => <Row key={x.key} x={x} narrow={narrow} {...rest} />)}
      {list.length > SHOW && <button onClick={() => setAll(a => !a)} style={{ ...chipBtn(false, C.ink), marginTop: 6 }}>{all ? `first ${SHOW} only` : `show all ${list.length}`}</button>}
    </div>
  );
}

// One line each: what was put off or decided, with the way back.
function Lines({ rows }) {
  const fs = useFs();
  return <div style={{ borderTop: `1px solid ${C.line2}`, marginTop: 6 }}>{rows.map(r => (
    <div key={r.key} style={{ display: "flex", gap: 8, alignItems: "baseline", flexWrap: "wrap", padding: "3px 0", borderBottom: `1px solid ${C.line2}` }}>
      <span style={{ fontFamily: SERIF, fontSize: fs(12), fontWeight: 600, color: C.ink }}>{r.title}</span>
      <span style={{ ...smallMono(fs, C.sub), flex: "1 1 200px" }}>{r.text}</span>
      {r.back && <button onClick={r.back} style={chipBtn(false, C.ink)}>{r.label}</button>}
    </div>))}</div>;
}

const PAUSES = today => [{ id: "1w", label: "1 week", until: addDays(today, 7) }, { id: "2w", label: "2 weeks", until: addDays(today, 14) }, { id: "1m", label: "1 month", until: addDays(today, 30) }];

export default function DecisionsTab({ d, w, m, onOpenTab }) {
  const fs = useFs();
  const narrow = useNarrow(900);
  const [act, setAct] = useState(null);
  const [fold, setFold] = useState(null);
  const { now, later, off, decided, paused, today } = d;
  const locked = !w.list && ["no-key", "bad-key"].includes(w.listErr);
  const cost = costOfWaiting(d.open);
  const own = off.filter(x => x.own), nextBack = own[0]?.until;
  const longest = Math.max(0, ...[...now, ...later].map(x => x.waited));
  const nameOf = key => { const k = key.slice(2), r = w.rows?.find(y => y.ticker === k); return r ? titleOf({ kind: "name", r }) : w.list?.theses?.[k]?.company_name || k; };
  const rowProps = { d, act, setAct, narrow, onOpenTab };

  return (
    <div className="gm-macro" style={{ animation: "fadeIn 0.4s ease" }}>
      <style>{`.gm-macro *{font-family:inherit}`}</style>
      <div style={{ ...card, padding: "12px 14px", marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
          <span style={kickerStyle(fs)}>DECISIONS DUE<InfoTip tip={TIP} /></span>
          <span style={smallMono(fs)}>{paused ? "" : w.list ? `${plural(d.waiting, "decision")} waiting` : ""}</span>
          {d.saveError && <Tip underline={false} tip={{ t: "Kept in this browser", d: `Your last answer is saved here but the server didn't take it: ${d.saveError}. It is sent again when the list next loads.` }}><span style={smallMono(fs, C.amber)}>⚠ not synced yet</span></Tip>}
        </div>

        <div style={box}>
          <div style={{ fontFamily: SERIF, fontSize: fs(13.5), fontWeight: 600, color: C.ink }}>
            {paused ? `Set aside until ${fmtDayY(paused)}` : now.length ? `${now.length} worth a look now` : later.length ? "Nothing pressing" : w.list ? "Nothing waiting" : locked ? "Your names are locked" : w.listErr ? "Your names didn't load" : "Loading your names…"}
            <span style={{ fontWeight: 400, color: C.sub, fontSize: fs(12) }}>
              {paused ? ` · ${plural(off.length, "decision")}. Nothing asks about them before then, unless something you hold crosses its stop.`
                : now.length ? " · the price is at a level you set, a date you set has come, or an ACT alert is open" : later.length ? " · no level you set has been reached" : !w.list && w.listErr && !locked ? ` · ${w.listErr}` : ""}
            </span>
          </div>
          {!paused && (later.length > 0 || own.length > 0) && <div style={{ fontFamily: MONO, fontSize: fs(10), color: C.sub, lineHeight: 1.5 }}>
            {[later.length && `${later.length} can wait`, own.length && `${own.length} put off, first back ${dayOf(nextBack, today)}`, longest > 0 && `longest waiting ${longest} days`].filter(Boolean).join(" · ")}</div>}
          {cost && <div style={{ fontFamily: SERIF, fontSize: fs(12), color: C.ink, lineHeight: 1.45 }}>
            <Tip underline={false} tip={{ t: "What waiting has cost", d: "The price move since the oldest open “didn't buy” or “didn't add” on each name, against its index over the same days where both are known. Each name counts the same: no position sizes, no dividends.",
              r: "A median move within 2% either way is called little difference. A gain missed and a loss avoided both count." }}>
              <span><b style={{ fontWeight: 600 }}>{cost.verdict}:</b> of {cost.n} names you held off buying or adding to, {cost.up} have risen since and {cost.n - cost.up} have not; the median moved {fmtPct(cost.med)}
                {cost.rel !== null && `, ${Math.abs(cost.rel).toFixed(1)} points ${cost.rel >= 0 ? "ahead of" : "behind"} its index`}.</span></Tip></div>}
          {(paused || d.waiting > 0) && <div style={{ display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center", marginTop: 4 }}>
            {paused ? <button onClick={d.resume} style={{ ...chipBtn(false, C.ink), color: C.ink }}>take the list up now</button> : <>
              <span style={{ fontFamily: SERIF, fontSize: fs(12), color: C.ink, marginRight: 2 }}>Busy with something else? Set the whole list aside:</span>
              <Dates offers={PAUSES(today)} min={addDays(today, 1)} label="Until another date" onPick={until => { d.pauseAll(until); setAct(null); setFold(null); }} />
            </>}
          </div>}
        </div>

        {locked && <div style={{ fontFamily: SERIF, fontSize: fs(12), color: C.sub, marginBottom: 8 }}>
          Your theses and deferrals are private: enter the app key to see them here. <button onClick={() => onOpenTab("names")} style={chipBtn(false, C.ink)}>enter the key on Watchlist</button></div>}

        <Group label="WORTH A LOOK NOW" list={now} {...rowProps} />
        <Group label="CAN WAIT" list={later} {...rowProps} />

        {(off.length > 0 || decided.length > 0) && <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {off.length > 0 && <button onClick={() => setFold(f => (f === "off" ? null : "off"))} aria-expanded={fold === "off"} style={chipBtn(fold === "off", C.ink)}>{paused ? "set aside" : "put off"} ({off.length})</button>}
          {decided.length > 0 && <button onClick={() => setFold(f => (f === "done" ? null : "done"))} aria-expanded={fold === "done"} style={chipBtn(fold === "done", C.ink)}>decided in the last 30 days ({decided.length})</button>}
        </div>}
        {fold === "off" && <Lines rows={off.map(x => ({ key: x.key, title: titleOf(x), text: [`back ${dayOf(x.until, today)}`, x.times > 1 && `put off ${x.times}×`, x.putOffWhy].filter(Boolean).join(" · "),
          label: "bring back", back: x.own && !(paused && paused >= x.own) ? () => d.bringBack(x.key) : null }))} />}
        {fold === "done" && <Lines rows={decided.map(e => ({ key: e.key, title: nameOf(e.key), text: [`${e.done === "acted" ? "acted" : "no action"} ${dayOf(e.day, today)}`, e.again && `next look ${dayOf(e.again, today)}`, e.note].filter(Boolean).join(" · "),
          label: "undo", back: () => d.undoDecision(e.key) }))} />}
      </div>

      <div style={{ ...card, padding: "8px 14px 12px" }}>
        <DecisionLog decisions={m.decisions} logDecision={m.logDecision} resolveDecision={m.resolveDecision} results={m.results} today={today} />
      </div>

      {d.toast && (
        <div role="status" style={{ position: "fixed", bottom: 18, left: "50%", transform: "translateX(-50%)", zIndex: 300, background: C.ink, color: "#fff", width: "max-content", maxWidth: "calc(100vw - 32px)",
          borderRadius: 6, padding: "8px 14px", display: "flex", gap: 12, alignItems: "center", fontFamily: MONO, fontSize: 11, boxShadow: "0 4px 18px rgba(0,0,0,0.25)" }}>
          <span>{d.toast.text}</span>
          {d.toast.undo && <button onClick={d.toast.undo} style={{ background: "#fff", border: "none", color: C.ink, borderRadius: 4, padding: "3px 10px", cursor: "pointer", fontFamily: MONO, fontSize: 11, fontWeight: 600 }}>undo</button>}
        </div>
      )}
    </div>
  );
}
