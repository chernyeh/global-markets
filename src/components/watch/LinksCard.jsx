import { useState } from "react";
import { Bar, BottomCard, Caption, HowTo, Jumps, NoteBox, PeriodChips, Step, Timeline } from "../macro/bottomParts.jsx";
import { C, MONO, PLAIN, TAP, UNUSUAL, useFs, useNarrow } from "../macro/macroStyles.js";
import { PERIOD, scaleOf } from "../../moves.js";
import { has, signed } from "../../words.js";

const HOW = { t: "How to read the bars", d: "The average move of the names in each row, each against its own home index. The black line is what the link implies: the group's own move times the names' gearing. Gearing 1.3× means 1.3% for every 1% the group moves; the fulcrum is the name with the most of it.",
  r: "A name is linked when its weekly moves against its home index have followed a group for two years: correlation 0.35 or more, the same direction in each year, and in most of the last nine weekly readings. Tested on past data, 97 of 101 such links kept their direction over the next six months. Solid = the gap to the line is twice its usual size or more.",
  src: "Yahoo daily closes, FRED · measured once a week by this app" };

// One group of names: how far it moved, and what its link implies. A tap shows the names.
function Group({ g, period, scale, open, onToggle, onJump }) {
  const fs = useFs(), m = g.moves[period], cols = `minmax(0,1fr) ${fs(30)}px ${fs(52)}px`;
  return (
    <div data-row={g.id} style={{ borderTop: `1px solid ${C.line2}` }}>
      <button type="button" className="gm-tap" onClick={() => onToggle(g.id)} aria-expanded={open}
        aria-label={`${g.label}, ${g.sub}: ${has(m.act) ? `${signed(m.act)}% against the home index` : "no price"}${has(m.imp) ? `, the link implies ${signed(m.imp)}%` : ""}`}
        style={{ ...PLAIN, font: "inherit", width: "100%", padding: "5px 0", display: "grid", gridTemplateColumns: `${fs(97)}px minmax(0,1fr) ${fs(30)}px`, gap: 8, alignItems: "center" }}>
        <span><span style={{ display: "block", color: C.ink, ...TAP }}>{g.label}</span><span style={{ display: "block", color: C.blue }}>{g.sub}</span></span>
        <Bar row={{ size: m.act, tick: m.imp, odd: m.odd }} scale={scale} height={17} />
        <span style={{ textAlign: "right", color: has(m.act) ? C.ink : C.sub }}><span style={m.odd ? { ...UNUSUAL, marginRight: -3 } : undefined}>{signed(m.act)}</span></span>
      </button>
      {open && (
        <NoteBox>
          <div style={{ color: C.sub, marginBottom: 4 }}>{g.note}</div>
          <div style={{ display: "grid", gridTemplateColumns: cols, gap: "0 8px", color: C.sub }}>
            <span /><span style={{ textAlign: "right" }}>{PERIOD[period].label}</span><span style={{ textAlign: "right" }}>gearing</span>
            {g.names.map(n => [
              <span key={n.t} style={{ color: C.ink }}>{n.name}{n.lead && <span style={{ color: C.amber }}> fulcrum</span>}</span>,
              <span key={`${n.t}m`} style={{ textAlign: "right", color: C.ink }}>{signed(n.moves[period].act)}</span>,
              <span key={`${n.t}b`} style={{ textAlign: "right" }}>{n.b.toFixed(1)}×</span>,
            ])}
          </div>
          <Jumps links={g.to} onJump={onJump} />
        </NoteBox>
      )}
    </div>
  );
}

// The names that moved by much more or less than their link implies, and the likeliest reason.
function Strays({ rows }) {
  const fs = useFs();
  if (!rows.length) return <Caption>Nothing this month: every linked name moved about as its group implies.</Caption>;
  return rows.map(n => (
    <div key={n.t} style={{ borderTop: `1px solid ${C.line2}`, display: "grid", gridTemplateColumns: `${fs(76)}px ${fs(56)}px minmax(0,1fr)`, gap: 8, alignItems: "baseline", padding: "6px 0" }}>
      <span style={{ color: C.ink }}>{n.name}</span>
      <span style={{ color: C.sub }}><span style={{ ...UNUSUAL, marginLeft: -3, color: C.ink }}>{signed(n.act)}%</span><span style={{ display: "block" }}>link {signed(n.imp)}%</span></span>
      <span style={{ color: C.sub }}>
        {n.why.link ? <a href={n.why.link} target="_blank" rel="noreferrer" className="gm-jump" style={{ color: C.ink, ...TAP }}>{n.why.text}</a> : n.why.text}
        {n.why.src && ` ${n.why.src}`}
      </span>
    </div>
  ));
}

// The first card of the Watchlist: what the list rides on, the names that strayed from it, and
// the results that test it. Every word and figure comes from src/linksView.js.
export default function LinksCard({ view, right, status, open, onToggle, onJump }) {
  const fs = useFs();
  const [period, setPeriod] = useState("m1");
  const wide = !useNarrow(980);
  if (!view.ready) return <BottomCard kicker="BOTTOM LINE" right={right} headline={status} />;
  const all = [...view.economy, ...view.macro], scale = scaleOf(all.map(g => ({ size: g.moves[period].act, tick: g.moves[period].imp })), 2);
  const part = (label, rows) => rows.length > 0 && (
    <div key={label}>
      <div style={{ color: C.sub, letterSpacing: "0.06em", margin: "4px 0 3px" }}>{label}</div>
      {rows.map(g => <Group key={g.id} g={g} period={period} scale={scale} open={!!open[g.id]} onToggle={onToggle} onJump={onJump} />)}
    </div>
  );
  return (
    <BottomCard kicker="BOTTOM LINE" right={right} headline={view.headline}>
      {all.length > 0 && (
        <div style={wide ? { display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1.15fr)", gridTemplateRows: "auto 1fr", columnGap: 32 } : undefined}>
          <Step n={1} title="What moved" right={<PeriodChips value={period} onChange={setPeriod} />} style={wide ? { gridRow: "1 / span 2" } : undefined}>
            <HowTo tip={HOW}>% against home index. Line: implied by link</HowTo>
            <div style={{ fontFamily: MONO, fontSize: fs(10), lineHeight: 1.4 }}>{part("FOLLOW THE ECONOMY", view.economy)}{part("FOLLOW MACRO", view.macro)}</div>
            <Caption>{view.captions[period]}</Caption>
          </Step>
          <Step n={2} title="What the links don’t explain" right="past month">
            <div style={{ fontFamily: MONO, fontSize: fs(10), lineHeight: 1.4 }}><Strays rows={view.stray} /></div>
          </Step>
          <Step n={3} title="What settles it">
            {view.settle.events.length > 0 ? <Timeline events={view.settle.events} /> : <Caption>No results date in the next two months.</Caption>}
            {view.settle.say && <Caption>{view.settle.say}</Caption>}
          </Step>
        </div>
      )}
      <p style={{ margin: 0, borderTop: `1px solid ${C.line}`, padding: "8px 0 2px", fontFamily: MONO, fontSize: fs(10), lineHeight: 1.45, color: C.sub }}>{view.closing}</p>
    </BottomCard>
  );
}
