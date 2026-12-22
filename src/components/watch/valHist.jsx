// Watchlist valuation history: the board's P/E RANGE cell and tooltip, and the VALUATION HISTORY
// table in an opened row. Data: r.vh (api/_phist.js — trailing P/E and P/B rebuilt from reported
// accounts and weekly closes, plus EV multiples, yields and ROE) and r.fh (forward P/E as recorded daily by /api/alerts).
import Tip from "../macro/Tip.jsx";
import { C, MONO, smallMono } from "../macro/macroStyles.js";
import { rangeOf } from "../../valuation.js";
import { ValRangeBar } from "../valuationUi.jsx";
import { zCol } from "../valuationZ.js";
import { fmtDayY } from "./watchFormat.js";
import { x, peRange, valHistTip, extraRows, CAVEATS } from "./valHistTip.js";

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
  const peR = peRange(r), pbR = v.pb ? rangeOf(v.pb, v.pb.now) : null, fwNow = f?.fpe > 0 ? f.fpe : fh?.now, fwR = fh?.y1 ? rangeOf(fh, fwNow) : null;
  const rows = [
    { k: "P/E trailing", h: v.pe, rng: peR, note: v.loss ? `loss as reported${v.yPe > 0 ? ` (Yahoo ${x(v.yPe)})` : ""}` : null },
    { k: "P/B", h: v.pb, rng: pbR },
    { k: "P/E forward", h: fh, now: fwNow, rng: fwR, note: fh ? `recorded since ${fmtDayY(fh.first)}` : "recorded from now" },
    ...extraRows(r),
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
            const h = row.h, y = row.fmt || x, rngTxt = q => (q ? `${y(q.min)}${q.min < 0 ? " to " : "–"}${y(q.max)}` : "—");
            return (
              <tr key={row.k}>
                <td style={{ ...td, textAlign: "left", padding: "2px 0", color: C.sub, fontSize: fs(9.5) }}>{row.tip ? <Tip tip={row.tip}>{row.k}</Tip> : row.k}{row.note && <span style={{ color: row.noteAmber ? C.amber : C.ghost }}> · {row.note}</span>}</td>
                <td style={{ ...td, color: row.tone || zCol(row.rng?.z), fontWeight: 600 }}>{y(row.now ?? h?.now)}</td>
                <td style={td}>{y(h?.y1?.avg)}</td><td style={td}>{rngTxt(h?.y1)}</td>
                <td style={td}>{y(h?.y3?.avg)}</td><td style={td}>{rngTxt(h?.y3)}</td>
                <td style={td}>{y(h?.atHi?.v)}</td><td style={td}>{y(h?.atLo?.v)}</td>
                <td style={{ ...td, padding: "2px 0 2px 10px" }}><span style={{ display: "flex", justifyContent: "center" }}>{row.rng ? <ValRangeBar g={row.rng} w={60} /> : <span style={{ color: C.ghost }}>—</span>}</span></td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
      <div style={{ ...smallMono(fs), marginTop: 3, fontSize: fs(8) }}>
        {v.err ? `⚠ ${v.err}. ` : ""}Rebuilt from Yahoo's reported accounts and weekly closes{v.pe?.first ? ` since ${fmtDayY(v.pe.first)}` : ""}{v.chk?.pe ? ` — P/E within ${v.chk.pe.med}% of Yahoo's own at ${v.chk.pe.n} quarter-ends` : ""}. Green = 1σ or more cheaper than its 1-year average, red = dearer. {CAVEATS} Forward P/E: recorded daily from 18 Dec 2026, so 1Y fills in by Dec 2027.
      </div>
    </div>
  );
}
