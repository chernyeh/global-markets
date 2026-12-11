import { useState, useMemo } from "react";
import Tip from "../macro/Tip.jsx";
import { InfoTip } from "../macro/SeriesTable.jsx";
import { C, MONO, SERIF, card, kickerStyle, smallMono, chipBtn, TIER_COLOR } from "../macro/macroStyles.js";
import { WALL_CHARTS, DEBT_STOCK } from "../../data/refiWall.js";
import { debtQuarters, debtYears } from "../../refiWall.js";

// The Refi wall in charts: what falls due each year (static, sourced) and how
// much is owed, quarter by quarter (live). One hue (validated: #2e6a9e passes
// lightness, chroma and 3:1 contrast on white); estimates, averages, forecasts
// and part-quarters are the same hue hatched, so the difference never rests on
// colour alone. Every bar has a hover/tap/focus tooltip; each card has a table view.

const HUE = "#2e6a9e";
const HATCH = `repeating-linear-gradient(135deg, ${HUE} 0 2px, #dbe6f0 2px 5px)`;
const TIER_SHORT = { PRIMARY: "P", "SECONDARY-reliable": "R", "SECONDARY-unverified": "U" };
const KIND_LABEL = { avg: "average (derived)", fcst: "forecast" };

const sgn = (v, dp = 1) => (v === null || v === undefined ? "—" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(dp)}`);
const money = (ccy, bn) => (Math.abs(bn) >= 1000 ? `${ccy}${(bn / 1000).toFixed(2)}tn` : `${ccy}${Math.round(bn).toLocaleString("en-US")}bn`);
const signedMoney = (ccy, bn) => (bn === null ? "—" : Math.round(bn) === 0 ? `${ccy}0bn` : `${bn > 0 ? "+" : "−"}${money(ccy, Math.abs(bn))}`);
const qLabel = q => `Q${q.qn} ${q.y}`;

function Refs({ refs, fs }) {
  return (
    <div style={{ ...smallMono(fs), marginTop: 4, lineHeight: 1.5 }}>
      {refs.map((r, i) => (
        <a key={i} href={r.url} target="_blank" rel="noreferrer" title={`${r.t} · ${r.tier} · ${r.date}`}
          style={{ color: TIER_COLOR[r.tier] || C.mute, textDecoration: "none", marginRight: 8 }}>[{r.t.split(",")[0].split(":")[0]}·{TIER_SHORT[r.tier]}]</a>
      ))}
    </div>
  );
}

function ChartHead({ title, sub, right, fs }) {
  // Fixed height so the plots line up across a row of cards.
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "flex-start", marginBottom: 2, minHeight: fs(56) }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontFamily: SERIF, fontSize: fs(13), color: C.ink, fontWeight: 600, lineHeight: 1.25 }}>{title}</div>
        <div style={{ ...smallMono(fs), marginTop: 1 }}>{sub}</div>
      </div>
      {right}
    </div>
  );
}

const cellBox = { border: `1px solid ${C.line2}`, borderRadius: 8, padding: "9px 11px", minWidth: 0, display: "flex", flexDirection: "column" };
const th = fs => ({ ...smallMono(fs), textAlign: "right", padding: "2px 6px", fontWeight: 600, borderBottom: `1px solid ${C.line}` });
const td = fs => ({ fontFamily: MONO, fontSize: fs(10), color: C.ink, textAlign: "right", padding: "2px 6px", borderBottom: `1px solid ${C.line2}` });

// ── Annual buckets: vertical bars (years) or horizontal bars (regions) ──────
function WallBars({ c, fs, table }) {
  const max = Math.max(...c.bars.map(b => Math.max(b.v, b.ghost || 0))) * 1.08;
  if (table) {
    return (
      <table style={{ borderCollapse: "collapse", width: "100%", marginTop: 6 }}>
        <thead><tr><th style={{ ...th(fs), textAlign: "left" }}>{c.horizontal ? "Region" : "Year"}</th><th style={th(fs)}>{c.unit}</th><th style={{ ...th(fs), textAlign: "left" }}>Note</th></tr></thead>
        <tbody>{c.bars.map(b => (
          <tr key={b.x}><td style={{ ...td(fs), textAlign: "left" }}>{b.x}</td><td style={td(fs)}>{c.fmt(b.v)}{b.kind ? "*" : ""}</td>
            <td style={{ ...td(fs), textAlign: "left", fontFamily: SERIF, fontSize: fs(11), color: C.sub }}>{b.ghost ? `Scheduled two years earlier: ${c.fmt(b.ghost)}. ` : ""}{b.note}</td></tr>
        ))}</tbody>
      </table>
    );
  }
  if (c.horizontal) {
    return (
      <div style={{ marginTop: 8, display: "grid", gridTemplateColumns: "auto 1fr", columnGap: 8, rowGap: 5, alignItems: "center" }}>
        {c.bars.map(b => [
          <div key={b.x + "l"} style={{ ...smallMono(fs, C.sub), fontSize: fs(9.5), textAlign: "right", whiteSpace: "nowrap" }}>{b.x}</div>,
          <Tip key={b.x + "b"} underline={false} tip={{ t: `${b.x}: ${c.fmt(b.v)}`, d: b.note }} style={{ display: "flex", alignItems: "center", gap: 5, minHeight: 20 }}>
            <span style={{ display: "block", height: 14, width: `${(b.v / max) * 82}%`, background: HUE, borderRadius: "0 4px 4px 0" }} />
            <span style={{ fontFamily: MONO, fontSize: fs(10), color: C.ink, whiteSpace: "nowrap" }}>{c.fmt(b.v)}</span>
          </Tip>,
        ])}
      </div>
    );
  }
  const H = 112;
  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ display: "flex", alignItems: "flex-end", height: H + 16, gap: 4, borderBottom: `1px solid ${C.ghost}` }}>
        {c.bars.map(b => {
          const h = (b.v / max) * H, gh = b.ghost ? (b.ghost / max) * H : 0;
          return (
            <Tip key={b.x} underline={false} tip={{ t: `${b.x}: ${c.fmt(b.v)}${b.kind ? ` — ${KIND_LABEL[b.kind]}` : ""}`, d: b.note }}
              style={{ flex: 1, height: "100%", position: "relative", display: "flex", flexDirection: "column", justifyContent: "flex-end", alignItems: "center" }}>
              <span style={{ fontFamily: MONO, fontSize: fs(9.5), color: C.ink, marginBottom: 2, whiteSpace: "nowrap" }}>{c.fmt(b.v)}</span>
              <span style={{ display: "block", width: "56%", maxWidth: 54, height: h, background: b.kind ? HATCH : HUE, borderRadius: "4px 4px 0 0", position: "relative" }} />
              {gh > 0 && <span aria-hidden style={{ position: "absolute", bottom: 0, left: "50%", transform: "translateX(-50%)", width: "56%", maxWidth: 54, height: gh,
                border: `1.5px dashed #fff`, borderBottom: "none", borderRadius: "4px 4px 0 0", boxSizing: "border-box" }} />}
            </Tip>
          );
        })}
      </div>
      <div style={{ display: "flex", gap: 4, marginTop: 3 }}>
        {c.bars.map(b => <div key={b.x} style={{ flex: 1, textAlign: "center", ...smallMono(fs, C.sub), fontSize: fs(9.5) }}>{b.x}</div>)}
      </div>
    </div>
  );
}

function WallChart({ c, fs, table }) {
  const keyBits = [c.bars.some(b => b.kind) && "hatched = average or forecast", c.bars.some(b => b.ghost) && "dashed = scheduled two years earlier"].filter(Boolean);
  return (
    <div style={cellBox}>
      <ChartHead title={c.title} sub={c.sub} fs={fs} />
      <WallBars c={c} fs={fs} table={table} />
      {keyBits.length > 0 && !table && <div style={{ ...smallMono(fs), marginTop: 4 }}>{keyBits.join(" · ")}</div>}
      <div style={{ fontFamily: SERIF, fontSize: fs(11.5), color: C.sub, lineHeight: 1.4, marginTop: 6 }}>{c.take}</div>
      <div style={{ marginTop: "auto" }}><Refs refs={c.refs} fs={fs} /></div>
    </div>
  );
}

// ── Debt outstanding: q/q change bars around zero, latest level in the head ──
function StockChart({ d, s, fs, table }) {
  const all = useMemo(() => debtQuarters(s?.points, { quarterly: s?.period === "Q" }), [s]);
  const qs = all.filter(q => q.y >= 2023 && q.qoq !== null);
  const years = debtYears(all).filter(y => y.y >= 2023);
  const last = all[all.length - 1];
  if (!s || !last || !qs.length) {
    return (
      <div style={cellBox}>
        <ChartHead title={d.title} sub={d.sub} fs={fs} />
        <div style={{ ...smallMono(fs), padding: "24px 0", textAlign: "center" }}>{s?.error ? `no data — ${s.error}` : "no data yet"}</div>
      </div>
    );
  }
  const lastFull = [...all].reverse().find(q => !q.partial);
  const head = (
    <div style={{ textAlign: "right", flexShrink: 0 }}>
      <div style={{ fontFamily: MONO, fontSize: fs(13), color: C.ink, fontWeight: 600 }}>{money(d.ccy, last.v)}</div>
      <div style={{ ...smallMono(fs) }}>{last.partial ? `${last.date.slice(0, 7)}` : qLabel(last)} · y/y {sgn(last.yoy)}%</div>
    </div>
  );
  const ext = Math.max(0.5, ...qs.map(q => Math.abs(q.qoq)));
  const lo = Math.min(0, ...qs.map(q => q.qoq)), hi = Math.max(0, ...qs.map(q => q.qoq));
  const span = (hi - lo) || ext;
  const H = 84, pad = 14, GUT = 30;
  const y0 = pad + (hi / span) * H; // zero line from the top
  const brk = d.breaks || {};
  return (
    <div style={cellBox}>
      <ChartHead title={d.title} sub={d.sub} right={head} fs={fs} />
      {table ? (
        <table style={{ borderCollapse: "collapse", width: "100%", marginTop: 6 }}>
          <thead><tr><th style={{ ...th(fs), textAlign: "left" }}>Quarter</th><th style={th(fs)}>Level</th><th style={th(fs)}>q/q</th><th style={th(fs)}>q/q %</th><th style={th(fs)}>y/y %</th></tr></thead>
          <tbody>{[...qs].reverse().map(q => (
            <tr key={q.q}><td style={{ ...td(fs), textAlign: "left" }}>{qLabel(q)}{q.partial ? " (to date)" : ""}{brk[q.q] ? " †" : ""}</td>
              <td style={td(fs)}>{money(d.ccy, q.v)}</td><td style={td(fs)}>{signedMoney(d.ccy, q.qoqAbs)}</td>
              <td style={td(fs)}>{sgn(q.qoq, 2)}</td><td style={td(fs)}>{sgn(q.yoy)}</td></tr>
          ))}</tbody>
        </table>
      ) : (
        <div style={{ marginTop: 6 }}>
          <div style={{ position: "relative", height: H + pad * 2, display: "flex", gap: 2, paddingLeft: GUT }}>
            <span aria-hidden style={{ position: "absolute", left: GUT, right: 0, top: y0, borderTop: `1px solid ${C.ghost}` }} />
            {hi > 0 && <span aria-hidden style={{ position: "absolute", left: GUT, right: 0, top: pad, borderTop: `1px dotted ${C.line}` }} />}
            {[[hi, pad], [0, y0], [lo, pad + H]].filter(([v], i) => i === 1 || Math.abs(v) >= 0.05).map(([v, y]) => (
              <span key={y} aria-hidden style={{ position: "absolute", left: 0, width: GUT - 4, top: y - 6, textAlign: "right", ...smallMono(fs), fontSize: fs(8.5) }}>{v ? `${sgn(v, Math.abs(v) < 1 ? 1 : 0)}%` : "0"}</span>
            ))}
            {qs.map((q, i) => {
              const h = Math.max(1, (Math.abs(q.qoq) / span) * H);
              const top = q.qoq >= 0 ? y0 - h : y0;
              const isLast = i === qs.length - 1;
              return (
                <Tip key={q.q} underline={false} style={{ flex: 1, position: "relative", height: "100%" }}
                  tip={{ t: `${qLabel(q)}${q.partial ? ` — to ${q.date.slice(0, 7)} (${q.months} of 3 months)` : ""}`,
                    d: [`Level ${money(d.ccy, q.v)}`, `q/q ${sgn(q.qoq, 2)}% (${signedMoney(d.ccy, q.qoqAbs)})`, `y/y ${sgn(q.yoy)}%`, ...(brk[q.q] ? [brk[q.q]] : [])] }}>
                  <span style={{ position: "absolute", left: "14%", right: "14%", top, height: h, background: q.partial ? HATCH : HUE,
                    borderRadius: q.qoq >= 0 ? "4px 4px 0 0" : "0 0 4px 4px" }} />
                  {brk[q.q] && <span style={{ position: "absolute", left: 0, right: 0, top: q.qoq >= 0 ? top - 12 : top + h + 1, textAlign: "center", ...smallMono(fs, C.amber) }}>†</span>}
                  {isLast && <span style={{ position: "absolute", right: 0, top: q.qoq >= 0 ? top - 13 : top + h + 1, whiteSpace: "nowrap", fontFamily: MONO, fontSize: fs(9), color: C.ink }}>{sgn(q.qoq)}%</span>}
                </Tip>
              );
            })}
          </div>
          <div style={{ display: "flex", gap: 2, borderTop: `1px solid ${C.line2}`, paddingTop: 2, paddingLeft: GUT }}>
            {qs.map(q => <div key={q.q} style={{ flex: 1, textAlign: "left", ...smallMono(fs, C.sub), fontSize: fs(8.5), whiteSpace: "nowrap", overflow: "visible" }}>{q.qn === 1 || q === qs[0] ? `${q.qn === 1 ? "" : `Q${q.qn} `}’${String(q.y).slice(2)}` : ""}</div>)}
          </div>
          <div style={{ ...smallMono(fs), marginTop: 3 }}>bars: change on the quarter before, %{qs.some(q => q.partial) ? " · hatched = quarter to date" : ""}{Object.keys(brk).length ? " · † reporting break" : ""}</div>
        </div>
      )}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "2px 10px", marginTop: 5, fontFamily: MONO, fontSize: fs(9.5), color: C.sub }}>
        {years.map(y => (
          <span key={y.y} title={`${y.y}: ${signedMoney(d.ccy, y.abs)} (Q4 ${y.y - 1} to ${y.to.replace(/(\d{4})Q(\d)/, "Q$2 $1")})`}>
            <b style={{ color: C.ink, fontWeight: 600 }}>{y.y}{y.full ? "" : " ytd"}</b> {sgn(y.pct)}% · {signedMoney(d.ccy, y.abs)}
          </span>
        ))}
      </div>
      <div style={{ fontFamily: SERIF, fontSize: fs(11.5), color: C.sub, lineHeight: 1.4, marginTop: 5 }}>{d.read}</div>
      {lastFull && last.partial && <div style={{ ...smallMono(fs), marginTop: 3 }}>last full quarter {qLabel(lastFull)}: {sgn(lastFull.qoq, 2)}% q/q</div>}
    </div>
  );
}

function TableToggle({ table, setTable }) {
  return (
    <span style={{ display: "inline-flex", gap: 3 }}>
      <button onClick={() => setTable(false)} style={chipBtn(!table, C.ink)} aria-pressed={!table}>chart</button>
      <button onClick={() => setTable(true)} style={chipBtn(table, C.ink)} aria-pressed={table}>table</button>
    </span>
  );
}

const grid = { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(300px,100%),1fr))", gap: 10 };

export function WallCharts({ fs }) {
  const [table, setTable] = useState(false);
  return (
    <div style={{ ...card, padding: "12px 14px", marginBottom: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 8 }}>
        <div style={kickerStyle(fs)}>THE WALL IN NUMBERS · WHAT FALLS DUE EACH YEAR<InfoTip tip={{ t: "Why only years",
          d: ["Free maturity schedules (MBA, S&P, Colliers) are published in annual buckets; quarterly and monthly schedules exist only in paid sets (Trepp, PitchBook LCD, S&P Capital IQ)",
            "Each bar is the figure as published at the time, so a later year can grow as loans are extended into it",
            "The quarter-by-quarter view is the debt outstanding below — live"],
          r: "Hover or tap a bar for the supporting facts. Source links are coloured by tier: P primary, R secondary-reliable, U secondary-unverified." }} /></div>
        <TableToggle table={table} setTable={setTable} />
      </div>
      <div style={grid}>{WALL_CHARTS.map(c => <WallChart key={c.id} c={c} fs={fs} table={table} />)}</div>
    </div>
  );
}

export function StockCharts({ S, fs }) {
  const [table, setTable] = useState(false);
  return (
    <div style={{ ...card, padding: "12px 14px", marginBottom: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 8 }}>
        <div style={kickerStyle(fs)}>DEBT OUTSTANDING · QUARTER BY QUARTER · LIVE<InfoTip tip={{ t: "Debt outstanding",
          d: ["The stock of debt, not the schedule: whether lenders are still adding to it while the wall is refinanced",
            "Monthly series are read at each quarter's last month; the current quarter is hatched until its last month is out",
            "The line under each chart is calendar-year growth (Q4 on Q4) — 2023, 2024, 2025 and 2026 to date"],
          r: "A slowing quarter with a rising wall means extensions, not new money. Sources: Fed H.8 and Z.1 via FRED; ECB Data Portal (all PRIMARY)." }} /></div>
        <TableToggle table={table} setTable={setTable} />
      </div>
      <div style={grid}>{DEBT_STOCK.map(d => <StockChart key={d.id} d={d} s={S?.[d.id]} fs={fs} table={table} />)}</div>
    </div>
  );
}
