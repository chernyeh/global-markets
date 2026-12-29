import { C, MONO, kickerStyle, smallMono, useFs } from "./macroStyles.js";
import { showRow } from "../../useGoal.js";

// The detail under a bottom line: one answer per block of cards. A tap splits the list open
// and the cards appear at full width below their answer; they load only when opened.
//   rows: [{ id, label, answer, body: () => node }]
const PLAIN = { border: "none", background: "none", margin: 0, cursor: "pointer", textAlign: "left" };
// The list looks like one white card, cut in two wherever a row is open. It is a flat list all
// the same, so opening one block never resets what you typed in another.
const strip = (top, end) => ({ background: "#fff", borderStyle: "solid", borderColor: C.line, borderWidth: `${top ? 1 : 0}px 1px ${end ? 1 : 0}px`,
  borderRadius: `${top ? "10px 10px" : "0 0"} ${end ? "10px 10px" : "0 0"}`, padding: "0 16px", marginBottom: end ? 14 : 0 });

export default function DetailRows({ kicker, right, status, rows, open, onToggle }) {
  const fs = useFs();
  const fold = id => { onToggle(id); requestAnimationFrame(() => showRow(id)); };
  return (
    <>
      <div style={{ ...strip(true, false), paddingTop: 12, paddingBottom: 6 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
          <h2 style={{ ...kickerStyle(fs), margin: 0 }}>{kicker}</h2><span style={smallMono(fs, C.sub)}>{right}</span>
        </div>
        {status && <div style={{ ...smallMono(fs, C.sub), display: "flex", flexWrap: "wrap", gap: "1px 14px", marginTop: 3, lineHeight: 1.5 }}>{status}</div>}
      </div>
      {rows.map((r, i) => {
        const on = !!open[r.id], cut = i > 0 && !!open[rows[i - 1].id];
        return [
          <div key={r.id} data-row={r.id} style={strip(cut, on || i === rows.length - 1)}>
            <button type="button" className="gm-tap" onClick={() => onToggle(r.id)} aria-expanded={on}
              style={{ ...PLAIN, width: "100%", padding: "6px 0", borderTop: cut ? "none" : `1px solid ${C.line2}`, fontFamily: MONO, fontSize: fs(10), lineHeight: 1.45,
                display: "grid", gridTemplateColumns: `${fs(87)}px minmax(0,1fr) 12px`, gap: 8, alignItems: "baseline", alignContent: "center" }}>
              <span style={{ color: C.sub }}>{r.label}</span><span style={{ color: C.ink }}>{r.answer}</span>
              <span aria-hidden="true" style={{ color: C.red, textAlign: "right" }}>{on ? "−" : "+"}</span>
            </button>
          </div>,
          on && (
            <div key={`${r.id}:cards`}>
              {r.body()}
              <button type="button" className="gm-jump" onClick={() => fold(r.id)} style={{ ...PLAIN, display: "block", padding: "0 2px", margin: "0 0 18px", fontFamily: MONO, fontSize: fs(10), color: C.red }}>− close {r.label}</button>
            </div>
          ),
        ];
      })}
    </>
  );
}
