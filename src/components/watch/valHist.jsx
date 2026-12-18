// Watchlist valuation history: the board's P/E RANGE cell and tooltip, and the VALUATION HISTORY
// table in an opened row. Data: r.vh (api/_phist.js — trailing P/E and P/B rebuilt from reported
// accounts and weekly closes) and r.fh (forward P/E as recorded daily by /api/alerts).
import Tip from "../macro/Tip.jsx";
import { C, MONO, smallMono } from "../macro/macroStyles.js";
import { rangeOf } from "../../valuation.js";
import { PE_NM } from "../../stockValuation.js";
import { ValRangeBar } from "../valuationUi.jsx";
import { zCol } from "../valuationZ.js";
import { fmtDayY } from "./watchFormat.js";
import { x, peRange, valHistTip, CAVEATS } from "./valHistTip.js";

export function PeRangeCell({ r, w }) {
  const rng = peRange(r);
  const tip = valHistTip(r);
  if (!rng) return <Tip underline={false} tip={tip}><span style={{ fontFamily: MONO, fontSize: 9, color: C.ghost }}>{r.vh?.loss ? "loss" : r.vh ? "—" : ""}</span></Tip>;
  return <Tip underline={false} tip={tip}><ValRangeBar g={rng} w={w} /></Tip>;
}

// The opened row's table: now against 1Y and 3Y, and at the 52-week price high and low.
export function ValHistTable({ r, fs }) {
  const v = r.vh, fh = r.fh, f = r.f;
  if (!v) return null;
  const th = { fontFamily: MONO, fontSize: fs(8.5), color: C.sub, fontWeight: 400, textAlign: "right", padding: "2px 0 2px 10px", whiteSpace: "nowrap", borderBottom: `1px solid ${C.line}` };
  const td = { fontFamily: MONO, fontSize: fs(10), color: C.ink, textAlign: "right", padding: "2px 0 2px 10px", whiteSpace: "nowrap", borderBottom: `1px solid ${C.line2}` };
  const rngTxt = w => (w ? `${x(w.min)}–${x(w.max)}` : "—");
  const rows = [
    { k: "P/E trailing", h: v.pe, now: v.pe?.now, tone: zCol(peRange(r)?.z), rng: peRange(r) },
    { k: "P/B", h: v.pb, now: v.pb?.now, rng: v.pb ? rangeOf(v.pb, v.pb.now) : null },
    { k: "P/E forward", h: fh, now: f?.fpe > 0 ? f.fpe : fh?.now, fwd: true, rng: fh?.y1 ? rangeOf(fh, f?.fpe > 0 ? f.fpe : fh.now) : null },
  ];
  return (
    <div style={{ marginTop: 10 }}>
      <div style={{ overflowX: "auto" }}>
        <table style={{ borderCollapse: "collapse", width: "100%", maxWidth: 860 }}>
          <thead><tr>
            <th style={{ ...th, textAlign: "left", padding: "2px 0" }}>VALUATION HISTORY</th>
            <th style={th}>NOW</th><th style={th}>1Y AVG</th><th style={th}>1Y RANGE</th><th style={th}>3Y AVG</th><th style={th}>3Y RANGE</th>
            <th style={th}><Tip tip="On the week of the 52-week closing high of the price">AT 52W HIGH</Tip></th>
            <th style={th}><Tip tip="On the week of the 52-week closing low of the price">AT 52W LOW</Tip></th>
            <th style={{ ...th, textAlign: "center" }}>RANGE</th>
          </tr></thead>
          <tbody>{rows.map(row => {
            const h = row.h;
            const note = row.fwd ? (fh ? `recorded since ${fmtDayY(fh.first)}` : "recorded from now") : v.loss && row.k === "P/E trailing" ? "loss" : null;
            return (
              <tr key={row.k}>
                <td style={{ ...td, textAlign: "left", padding: "2px 0", color: C.sub, fontSize: fs(9.5) }}>{row.k}{note && <span style={{ color: C.ghost }}> · {note}</span>}</td>
                <td style={{ ...td, color: row.tone || C.ink, fontWeight: 600 }}>{x(row.now)}</td>
                <td style={td}>{x(h?.y1?.avg)}</td><td style={td}>{rngTxt(h?.y1)}</td>
                <td style={td}>{x(h?.y3?.avg)}</td><td style={td}>{rngTxt(h?.y3)}</td>
                <td style={td}>{x(h?.atHi?.v)}</td><td style={td}>{x(h?.atLo?.v)}</td>
                <td style={{ ...td, padding: "2px 0 2px 10px" }}><span style={{ display: "flex", justifyContent: "center" }}>{row.rng ? <ValRangeBar g={row.rng} w={60} /> : <span style={{ color: C.ghost }}>—</span>}</span></td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
      <div style={{ ...smallMono(fs), marginTop: 3, fontSize: fs(8) }}>
        {v.err ? `⚠ ${v.err}. ` : ""}Trailing P/E and P/B rebuilt from Yahoo's reported accounts and weekly closes{v.pe?.first ? ` since ${fmtDayY(v.pe.first)}` : ""}{v.chk?.pe ? ` — within ${v.chk.pe.med}% of Yahoo's own quarter-end P/E (${v.chk.pe.n} quarters)` : ""}. {CAVEATS} Forward P/E: Yahoo keeps no history; recorded daily from 18 Dec 2026, so 1Y fills in by Dec 2027. P/E above {PE_NM}× excluded.
      </div>
    </div>
  );
}
