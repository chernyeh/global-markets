import { Caption, HowTo, Lines, NoteBox } from "./bottomParts.jsx";
import BankNews from "./BankNews.jsx";
import Mark, { MarkKey } from "./Mark.jsx";
import { C, MONO, PLAIN, TAP, useFs } from "./macroStyles.js";

const HOW = { t: "The other ten", d: "Banks that moved before the Fed and the ECB in past cycles, or that show something the big three don't: commodities, the Asian trade cycle, gilts. Each mark is a move, on the day it took effect.",
  w: "When several turn the same way, the Fed and the ECB have tended to follow within months: hikes in 2021–22, cuts in 2023–24.",
  r: "“Priced” is the change markets expect in all, known only for the BoE, RBA, RBNZ and SNB. The MAS steers the Singapore dollar, not a rate: its marks are changes in the slope. China's central bank is not tracked.",
  src: "Rates: the banks' own data or the BIS · PRIMARY. Pricing: Central Bank Watch · SECONDARY-unverified" };

const DAY = 86400000, YEAR = 365;
const where = (d, today) => Math.max(0, Math.min(100, 100 - (Date.parse(today) - Date.parse(d)) / DAY / YEAR * 100));

// The other central banks: what changed among them, then a year of moves, one row a bank.
export default function OtherBanks({ view, today, open, onToggle }) {
  const fs = useFs();
  const grid = { display: "grid", gridTemplateColumns: `${fs(74)}px minmax(0,1fr) ${fs(46)}px`, gap: 8, alignItems: "center" };
  const recent = { background: `linear-gradient(to right, transparent ${100 - 9000 / YEAR}%, ${C.cream} ${100 - 9000 / YEAR}%)` };
  return (
    <div style={{ fontFamily: MONO, fontSize: fs(10), lineHeight: 1.45, color: C.ink }}>
      <div style={{ margin: "-3px 0 7px" }}><Caption>{view.caption}</Caption></div>
      <Lines lines={view.signals.map(s => [s.k, s.text])} />
      <div style={{ marginTop: 9 }}>
        <HowTo tip={HOW} lead={<MarkKey marks={[[1, "hike"], [-1, "cut"]]} />}>how to read</HowTo>
      </div>
      <div style={{ ...grid, color: C.sub }}><span /><span style={{ display: "flex", justifyContent: "space-between" }}><span>a year ago</span><span>90 days</span></span><span style={{ textAlign: "right" }}>rate</span></div>
      {view.rows.map(r => (
        <div key={r.id} data-row={r.id} style={{ borderTop: `1px solid ${C.line2}` }}>
          <button type="button" className="gm-tap" onClick={() => onToggle(r.id)} aria-expanded={!!open[r.id]}
            aria-label={`${r.bank.full}: ${r.moves.length ? r.moves.map(m => `${m.dir > 0 ? "up" : "down"} ${m.date}`).join(", ") : r.known ? "no move in a year" : "moves not loaded"}. ${r.rate}. ${r.ahead}`}
            style={{ ...PLAIN, ...grid, fontSize: "inherit", lineHeight: 1.35, width: "100%", alignItems: "stretch" }}>
            <span style={{ alignSelf: "center" }}><span style={TAP}>{r.name}</span><span style={{ display: "block", color: C.sub, whiteSpace: "nowrap" }}>{r.ahead || "\u00a0"}</span></span>
            <span aria-hidden="true" style={{ position: "relative", ...recent }}>
              <span style={{ position: "absolute", left: 0, right: 0, top: "50%", height: 1, background: C.line }} />
              {!r.known && <span style={{ position: "absolute", left: 0, top: "50%", transform: "translateY(-50%)", background: "#fff", paddingRight: 6, color: C.sub }}>{r.bank.rate ? "not loaded" : r.moves.length ? "" : "not updated"}</span>}
              {r.moves.map(m => <Mark key={m.date} stance={m.dir} size={11} style={{ position: "absolute", left: `calc(${where(m.date, today)}% - ${where(m.date, today) > 97 ? 11 : 5.5}px)`, top: "calc(50% - 5.5px)" }} />)}
            </span>
            <span style={{ alignSelf: "center", textAlign: "right" }}>{r.rate}</span>
          </button>
          {open[r.id] && <NoteBox><Lines lines={r.lines} /><BankNews bank={r.bank} /></NoteBox>}
        </div>
      ))}
    </div>
  );
}
