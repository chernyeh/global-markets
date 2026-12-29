import { C, MONO, PLAIN, SERIF, TAP, UNUSUAL, card, kickerStyle, useFs } from "./macroStyles.js";
import Tip from "./Tip.jsx";
import { Dots } from "../helpers.jsx";
import { PERIODS, scaleOf } from "../../moves.js";
import { ANSWER, dayMon } from "../../words.js";

// The parts of a bottom-line card, shared by Macro, Today and the Watchlist, so the three
// pages read the same way: the conclusion, what moved, what that prices in, what settles it.

const mono = fs => ({ fontFamily: MONO, fontSize: fs(10), lineHeight: 1.45 });

export function BottomCard({ kicker, right, headline, row, children, style }) {
  const fs = useFs();
  return (
    <section data-row={row} style={{ ...card, padding: "14px 16px 10px", marginBottom: 14, ...style }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
        <h2 style={{ ...kickerStyle(fs), margin: 0 }}>{kicker}</h2>
        {right && <span style={{ ...mono(fs), color: C.sub, textAlign: "right" }}>{right}</span>}
      </div>
      {headline && <p style={{ margin: "5px 0 11px", fontFamily: SERIF, fontSize: fs(16), lineHeight: 1.28, fontWeight: 600, color: C.ink }}>{headline}</p>}
      {children}
    </section>
  );
}

// When the figures are from, and the button that reads them again.
export function AsOf({ lead, date, busy, onRefresh, what }) {
  const fs = useFs();
  return (
    <>
      {lead && `${lead}, `}
      <span style={{ whiteSpace: "nowrap" }}>
        {date ? `prices to ${dayMon(date)}` : "no data yet"}
        <button type="button" className="gm-hit" onClick={onRefresh} disabled={busy} aria-label={`Refresh ${what}`} title={`Refresh ${what}`}
          style={{ ...PLAIN, padding: "6px 14px 6px 12px", margin: "-6px -14px -6px 0", color: C.red, fontSize: fs(12), lineHeight: 1, opacity: busy ? 0.6 : 1 }}>{busy ? <Dots /> : "⟳"}</button>
      </span>
    </>
  );
}

export function Step({ n, title, right, style, children }) {
  const fs = useFs();
  return (
    <section style={{ borderTop: `1px solid ${C.line}`, padding: "9px 0 10px", minWidth: 0, ...style }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 5 }}>
        <h3 style={{ margin: 0, fontFamily: SERIF, fontSize: fs(13.5), lineHeight: 1.3, fontWeight: 600, color: C.ink }}>
          <span style={{ fontFamily: MONO, fontSize: fs(10), fontWeight: 500, color: C.red, marginRight: 8 }}>{n}</span>{title}
        </h3>
        {typeof right === "string" ? <span style={{ ...mono(fs), color: C.sub, textAlign: "right" }}>{right}</span> : right}
      </div>
      {children}
    </section>
  );
}

export function PeriodChips({ value, onChange }) {
  const fs = useFs();
  return (
    <div role="group" aria-label="Period" style={{ display: "flex", gap: 4 }}>
      {PERIODS.map(p => {
        const on = p.id === value;
        return (
          <button key={p.id} type="button" className="gm-hit" onClick={() => onChange(p.id)} aria-pressed={on}
            style={{ fontFamily: MONO, fontSize: fs(10), lineHeight: 1.2, padding: "5px 12px", borderRadius: 3, cursor: "pointer",
              border: `1px solid ${on ? C.red : "#ddd"}`, background: on ? C.red : "#fff", color: on ? "#fff" : C.sub }}>{p.label}</button>
        );
      })}
    </div>
  );
}

// One line on how to read the chart; the rest of the explanation on tap. `lead` is a key to the
// marks, set before the words to tap.
export function HowTo({ tip, lead, children }) {
  const fs = useFs();
  return <div style={{ ...mono(fs), lineHeight: 1.4, color: C.sub, marginBottom: 6 }}>{lead}<Tip tip={tip} style={{ ...TAP, display: "inline-block", padding: "4px 0", margin: "-4px 0" }}>{children}</Tip></div>;
}

export function Caption({ children }) {
  const fs = useFs();
  return <p style={{ ...mono(fs), margin: "7px 0 0", color: C.ink }}>{children}</p>;
}

// Bars from one zero line (scale: scaleOf in src/moves.js). A row is { id, label, text, size, odd, hue, tick, tip }: `size` sets
// the length, `text` is the figure shown, `odd` marks an unusual move, `tick` a second value.
const FILL = { amber: [C.amber, "#efcdb6"], green: [C.green, "#bfd9c9"], red: [C.red, "#ecc9c4"] };
export function Bar({ row, scale, height = 13 }) {
  const { left, span } = scale, zero = left / span * 100, w = Math.max(0.6, Math.abs(row.size) / span * 100);
  const [strong, pale] = FILL[row.hue || (row.size < 0 ? "red" : "green")];
  return (
    <span aria-hidden="true" style={{ position: "relative", display: "block", height }}>
      <span style={{ position: "absolute", top: -2, bottom: -2, left: `${zero}%`, width: 1, background: C.sub }} />
      {Number.isFinite(row.size) && <span style={{ position: "absolute", top: 1, bottom: 1, width: `${w}%`, background: row.odd ? strong : pale,
        ...(row.size < 0 ? { right: `${100 - zero}%`, borderRadius: "2px 0 0 2px" } : { left: `${zero}%`, borderRadius: "0 2px 2px 0" }) }} />}
      {Number.isFinite(row.tick) && <span style={{ position: "absolute", top: -2, bottom: -2, left: `${(row.tick + left) / span * 100}%`, width: 2, marginLeft: -1, background: C.ink }} />}
    </span>
  );
}
export function Bars({ blocks, floor, labelW = 87, valueW = 42 }) {
  const fs = useFs();
  const scale = scaleOf(blocks.flatMap(b => b.rows), floor);
  return (
    <div style={{ ...mono(fs), lineHeight: 1.35, display: "flex", flexDirection: "column", gap: 3 }}>
      {blocks.map((b, i) => [
        b.label && <span key={b.label} style={{ color: C.sub, letterSpacing: "0.06em", marginTop: i ? 5 : 0 }}>{b.label}</span>,
        ...b.rows.map((r, j) => (
          <Tip key={r.id} tip={r.tip} underline={false} style={{ marginTop: i && !b.label && !j ? 5 : 0, display: "grid", gridTemplateColumns: `${fs(labelW)}px minmax(0,1fr) ${fs(valueW)}px`, gap: 8, alignItems: "center" }}>
            <span style={{ color: C.ink }}>{r.label}</span>
            <Bar row={r} scale={scale} />
            <span style={{ textAlign: "right", color: Number.isFinite(r.size) ? C.ink : C.sub, whiteSpace: "nowrap" }}><span style={r.odd ? { ...UNUSUAL, margin: "0 -3px 0 0" } : undefined}>{r.text}</span></span>
          </Tip>
        )),
      ])}
    </div>
  );
}

// A note that opens under a row.
export function NoteBox({ children }) {
  const fs = useFs();
  return <div style={{ ...mono(fs), background: "#fff", border: `1px solid ${C.line}`, borderRadius: 6, boxShadow: "0 4px 18px rgba(0,0,0,0.12)", padding: "8px 10px", margin: "0 0 8px", color: C.ink }}>{children}</div>;
}
export function Lines({ lines }) {
  const fs = useFs();
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
      {lines.map(([k, v]) => (
        <div key={k} style={{ display: "grid", gridTemplateColumns: `${fs(55)}px minmax(0,1fr)`, gap: 6 }}><span style={{ color: C.sub }}>{k}</span><span>{v}</span></div>
      ))}
    </div>
  );
}
// Links to the row that explains this one, on another page: [{ text, view, row }].
export function Jumps({ links, onJump }) {
  if (!links?.length) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 16px", marginTop: 5, paddingTop: 6, borderTop: `1px solid ${C.line2}` }}>
      {links.map(l => (
        <button key={l.text} type="button" className="gm-jump" onClick={() => onJump(l.view, l.row)}
          style={{ ...PLAIN, fontSize: "inherit", color: C.red, textDecoration: "underline", textDecorationColor: `${C.red}66`, textUnderlineOffset: 3 }}>{l.text} ›</button>
      ))}
    </div>
  );
}

const FACT = { yes: C.green, early: C.amber, mixed: C.amber, notyet: C.sub, no: C.red };
// What each price assumes and whether the facts agree; a tap opens the figures behind it.
// A row is { id, label, tag, names, priced, f, why, lines, links }; the fulcrum row is tinted.
export function PricedRows({ rows, fulcrum, open, onToggle, onJump }) {
  const fs = useFs();
  return (
    <div style={{ ...mono(fs), lineHeight: 1.4, overflowWrap: "break-word" }}>
      {rows.map(r => {
        const hot = r.id === fulcrum;
        return (
          <div key={r.id} data-row={r.id} style={{ display: "flow-root", borderTop: `1px solid ${C.line2}`, ...(hot ? { margin: "0 -8px", padding: "0 8px", background: C.amberBg } : {}) }}>
            <button type="button" className="gm-tap" onClick={() => onToggle(r.id)} aria-expanded={!!open[r.id]}
              style={{ ...PLAIN, fontSize: "inherit", lineHeight: "inherit", width: "100%", padding: "6px 0", display: "grid", gridTemplateColumns: `${fs(62)}px minmax(0,1fr) minmax(0,1.12fr)`, gap: 8, alignItems: "baseline", alignContent: "center" }}>
              <span>
                <span style={{ color: C.ink, ...TAP }}>{r.label}</span>
                {hot && <span style={{ display: "block", color: C.amber }}>fulcrum</span>}
                {r.names > 0 && <span style={{ display: "block", color: C.blue }}>{r.names} name{r.names > 1 ? "s" : ""}</span>}
              </span>
              <span style={{ color: C.ink }}>{r.priced}</span>
              <span style={{ color: C.sub }}>{r.f && <b style={{ fontWeight: 500, color: FACT[r.f] }}>{ANSWER[r.f]} </b>}{r.why}</span>
            </button>
            {open[r.id] && <NoteBox><Lines lines={r.lines} /><Jumps links={r.links} onJump={onJump} /></NoteBox>}
          </div>
        );
      })}
    </div>
  );
}

// Dated events on one line; the one that settles it is red. An event is { on, label, main }.
export function Timeline({ events }) {
  const fs = useFs();
  if (!events.length) return null;
  return (
    <div style={{ ...mono(fs), lineHeight: 1.35, display: "grid", gridTemplateColumns: `${"minmax(0,1fr) ".repeat(events.length - 1)}auto`, margin: "6px 0 7px" }}>
      {events.map((e, i) => (
        <span key={`${e.on}${e.label}`} style={{ position: "relative", display: "flex", flexDirection: "column", paddingRight: i < events.length - 1 ? 6 : 0 }}>
          {i < events.length - 1 && <span aria-hidden="true" style={{ position: "absolute", left: 9, right: 0, top: 5, height: 1, background: "#a5a5a5" }} />}
          <span aria-hidden="true" style={{ width: 9, height: 9, margin: "1px 0 5px", borderRadius: "50%", background: e.main ? C.red : "#fff", border: `1.5px solid ${e.main ? C.red : C.sub}` }} />
          <span style={{ whiteSpace: "nowrap", color: C.ink, fontWeight: e.main ? 500 : 400 }}>{e.on}</span>
          <span style={{ color: e.main ? C.ink : C.sub }}>{e.label}</span>
        </span>
      ))}
    </div>
  );
}

export function IfThen({ pairs }) {
  const fs = useFs();
  return (
    <div style={{ ...mono(fs), display: "grid", gridTemplateColumns: "auto minmax(0,1fr)", gap: "2px 12px" }}>
      {pairs.map(([when, then]) => [<span key={when} style={{ color: C.sub }}>{when}</span>, <span key={`${when}>`} style={{ color: C.ink }}>{then}</span>])}
    </div>
  );
}
