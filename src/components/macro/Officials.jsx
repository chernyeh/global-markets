import { useState } from "react";
import { HowTo, Lines, NoteBox } from "./bottomParts.jsx";
import Mark, { MarkKey } from "./Mark.jsx";
import { C, MONO, PLAIN, SERIF, TAP, useFs } from "./macroStyles.js";
import { STANCE } from "../../data/macroSpeakers.js";
import { cap, dayMon } from "../../words.js";

const HOW = { t: "How these are read", d: "Read: the banks' own feeds (Fed, ECB, BoJ, BoE, BoC, RBNZ, Riksbank, Norges), the BIS's list of speeches, and news in six languages. AI writes the line and judges its lean from the words alone. A quote or a figure that is not in the source is left out.",
  r: "One mark for each official's latest words in 45 days, red or dark blue when the view is strong. Filled: the bank's own text or a major outlet. Hollow: a lesser outlet only, so unverified. What a committee publishes is listed, not counted.",
  src: "Read by AI: open the source before you act on one" };

const said = it => { const word = STANCE[it.stance].label; return it.shift ? `${word}, ${it.shift > 0 ? "firmer" : "softer"} than on ${dayMon(it.prev.date)}` : word; };

function Statement({ it, open, onToggle }) {
  const fs = useFs();
  const others = (it.outlets || []).filter(o => o !== it.outlet);
  const lines = [
    it.full && ["Who", it.full],
    it.quote && ["Quote", <span key="q">“{it.quote}”</span>],
    ["Reading", `${cap(said(it))}${it.prev && !it.shift ? `, as on ${dayMon(it.prev.date)}` : ""}`],
    ["Source", <span key="s"><a className="gm-jump" href={it.link} target="_blank" rel="noreferrer" style={{ color: C.blue }}>{it.outlet} ↗</a>{others.length ? `, also ${others.slice(0, 3).join(", ")}${others.length > 3 ? ` and ${others.length - 3} more` : ""}` : ""}</span>],
    it.text !== it.title && ["Title", it.title],
    ...(it.nonAnswers || []).map((n, i) => [i ? "\u00a0".repeat(i) : "Not said", `${n.q}${n.reason ? ` Possible reason: ${n.reason}` : ""}`]),
    it.quoteDropped && ["Check", "The AI's quote was not in the source word for word, so it is left out"],
    !it.counted && ["Check ", "Only a lesser outlet reports this"],
  ].filter(Boolean);
  return (
    <div style={{ borderTop: `1px solid ${C.line2}` }}>
      <button type="button" className="gm-tap" onClick={onToggle} aria-expanded={open}
        style={{ ...PLAIN, width: "100%", padding: "6px 0", display: "grid", gridTemplateColumns: `${fs(40)}px 10px minmax(0,1fr)`, columnGap: 7, alignItems: "baseline", fontFamily: MONO, fontSize: fs(10), lineHeight: 1.4 }}>
        <span style={{ color: C.sub }}>{dayMon(it.date)}</span>
        <Mark stance={it.stance} soft={!it.counted} style={{ position: "relative", top: 1 }} />
        <span>
          <span style={{ fontFamily: SERIF, fontSize: fs(12.5), fontWeight: 600, color: C.ink }}>{it.who}</span>
          <span style={{ color: C.sub }}> {it.post}</span>
          <span style={{ display: "block", fontFamily: SERIF, fontSize: fs(12.5), lineHeight: 1.35, color: C.ink }}>{it.text}</span>
          {it.shift ? <span style={{ display: "block", color: it.shift > 0 ? C.amber : C.blue }}>{cap(said(it))}</span> : null}
        </span>
      </button>
      {open && <NoteBox><Lines lines={lines} /></NoteBox>}
    </div>
  );
}

// What policymakers say: who leans which way at each bank, then their words, newest first. A
// tap on a bank shows its officials only; a second tap shows everyone again.
export default function Officials({ view, speech, busy, first }) {
  const fs = useFs();
  const [bank, setBank] = useState(null), [open, setOpen] = useState(null), [all, setAll] = useState(false);
  const list = view.list.filter(it => !bank || it.group === bank), shown = list.slice(0, all ? 60 : first);
  const mono = { fontFamily: MONO, fontSize: fs(10), lineHeight: 1.45 };
  return (
    <div style={{ ...mono, color: C.ink }}>
      <HowTo tip={HOW} lead={<MarkKey marks={[[1, "hawkish"], [0, "neutral"], [-1, "dovish"]]} />}>how to read</HowTo>
      {view.banks.map(b => {
        const on = bank === b.id, notes = [b.quiet, b.was && `a month ago ${b.was}`].filter(Boolean).join(", ");
        return (
          <button key={b.id} type="button" className="gm-tap" onClick={() => { setBank(on ? null : b.id); setOpen(null); }} aria-pressed={on} disabled={!b.n}
            style={{ ...PLAIN, ...mono, width: "calc(100% + 16px)", margin: "0 -8px", padding: "5px 8px", borderTop: `1px solid ${C.line2}`, background: on ? C.cream : "none", cursor: b.n ? "pointer" : "default",
              display: "grid", gridTemplateColumns: `${fs(46)}px minmax(0,1fr) auto`, columnGap: 8, alignItems: "center", alignContent: "center" }}>
            <span style={b.n ? TAP : undefined}>{b.name}</span>
            <span style={{ display: "flex", flexWrap: "wrap", gap: 3 }}>{b.marks.map((m, i) => <Mark key={i} stance={m.stance} soft={m.soft} />)}</span>
            <span style={{ textAlign: "right" }}>{b.words}{on && <span aria-hidden="true" style={{ color: C.red }}> ✕</span>}</span>
            {(notes || b.gap) && <span style={{ gridColumn: "2 / -1", color: C.sub }}>{cap(notes)}{b.gap && <span style={{ color: C.amber }}>{notes ? ". " : ""}{cap(b.gap)}</span>}</span>}
          </button>
        );
      })}
      {view.changed.length > 0 && !bank && <div style={{ borderTop: `1px solid ${C.line2}`, padding: "7px 0" }}><Lines lines={view.changed.map((c, i) => [i ? "\u00a0".repeat(i) : "Changed", c.text])} /></div>}
      {shown.map(it => <Statement key={it.id} it={it} open={open === it.id} onToggle={() => setOpen(o => (o === it.id ? null : it.id))} />)}
      {!list.length && <p style={{ ...mono, margin: 0, padding: "8px 0", color: C.sub, borderTop: `1px solid ${C.line2}` }}>{busy ? "Reading the banks' sites and the press now: a minute or two the first time." : speech?.lastRun ? "No views on policy found in the past 45 days." : "The first read starts a few seconds after the page loads."}</p>}
      {list.length > first && <button type="button" className="gm-tap" onClick={() => setAll(a => !a)} style={{ ...PLAIN, ...mono, width: "100%", borderTop: `1px solid ${C.line2}`, color: C.red }}>{all ? "− show fewer" : `+ ${Math.min(list.length, 60) - first} more`}</button>}
      {speech?.error && <div style={{ color: C.amber, marginTop: 4, overflowWrap: "anywhere" }}>⚠ {speech.error.slice(0, 140)}</div>}
    </div>
  );
}
