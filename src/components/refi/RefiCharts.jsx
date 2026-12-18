import { useState, useMemo } from "react";
import Tip from "../macro/Tip.jsx";
import { InfoTip } from "../macro/SeriesTable.jsx";
import { C, MONO, SERIF, card, kickerStyle, smallMono, chipBtn, TIER_COLOR } from "../macro/macroStyles.js";
import { TONE } from "../macro/layerTokens.js";
import { WALL_CHARTS, DEBT_STOCK } from "../../data/refiWall.js";
import { debtQuarters, refiImpact } from "../../refiWall.js";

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

function Refs({ refs, fs, numbered }) {
  return (
    <div style={{ ...smallMono(fs), marginTop: 4, lineHeight: 1.5 }}>
      {refs.map((r, i) => (
        <a key={i} href={r.url} target="_blank" rel="noreferrer" title={`${r.t} · ${r.tier} · ${r.date}`}
          style={{ color: TIER_COLOR[r.tier] || C.mute, textDecoration: "none", marginRight: numbered ? 4 : 8, whiteSpace: "nowrap", display: "inline-block" }}>[{numbered ? i + 1 : r.t.split(",")[0].split(":")[0]}·{TIER_SHORT[r.tier]}]</a>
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

// ── Debt outstanding: the whole stock each quarter (bars from zero, so the
// height is the sum that has to be rolled over, not the change) ────────────
const niceMax = v => { const p = 10 ** Math.floor(Math.log10(v)), n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; };
function StockChart({ d, s, fs, table }) {
  const all = useMemo(() => debtQuarters(s?.points, { quarterly: s?.period === "Q" }), [s]);
  const qs = all.filter(q => q.y >= 2023);
  const last = all[all.length - 1];
  if (!s || !last || !qs.length) {
    return (
      <div style={cellBox}>
        <ChartHead title={d.title} sub={d.sub} fs={fs} />
        <div style={{ ...smallMono(fs), padding: "24px 0", textAlign: "center" }}>{s?.error ? `no data — ${s.error}` : "no data yet"}</div>
      </div>
    );
  }
  const head = (
    <div style={{ textAlign: "right", flexShrink: 0 }}>
      <div style={{ fontFamily: MONO, fontSize: fs(13), color: C.ink, fontWeight: 600 }}>{money(d.ccy, last.v)}</div>
      <div style={{ ...smallMono(fs) }}>{last.partial ? `${last.date.slice(0, 7)}` : qLabel(last)} · y/y {sgn(last.yoy)}%</div>
    </div>
  );
  const top = niceMax(Math.max(...qs.map(q => q.v)));
  const H = 92, GUT = 34;
  const brk = d.breaks || {};
  const yearEnds = [...new Set(qs.map(q => q.y))].map(y => [...qs].reverse().find(q => q.y === y)).filter(Boolean);
  return (
    <div style={cellBox}>
      <ChartHead title={d.title} sub={d.sub} right={head} fs={fs} />
      {table ? (
        <table style={{ borderCollapse: "collapse", width: "100%", marginTop: 6 }}>
          <thead><tr><th style={{ ...th(fs), textAlign: "left" }}>Quarter</th><th style={th(fs)}>Outstanding</th><th style={th(fs)}>q/q</th><th style={th(fs)}>q/q %</th><th style={th(fs)}>y/y %</th></tr></thead>
          <tbody>{[...qs].reverse().map(q => (
            <tr key={q.q}><td style={{ ...td(fs), textAlign: "left" }}>{qLabel(q)}{q.partial ? " (to date)" : ""}{brk[q.q] ? " †" : ""}</td>
              <td style={{ ...td(fs), fontWeight: 600 }}>{money(d.ccy, q.v)}</td><td style={td(fs)}>{signedMoney(d.ccy, q.qoqAbs)}</td>
              <td style={td(fs)}>{sgn(q.qoq, 2)}</td><td style={td(fs)}>{sgn(q.yoy)}</td></tr>
          ))}</tbody>
        </table>
      ) : (
        <div style={{ marginTop: 6 }}>
          <div style={{ position: "relative", height: H + 14, display: "flex", alignItems: "flex-end", gap: 2, paddingLeft: GUT, borderBottom: `1px solid ${C.ghost}` }}>
            {[top, top / 2].map(v => (
              <span key={v} aria-hidden>
                <span style={{ position: "absolute", left: GUT, right: 0, bottom: (v / top) * H, borderTop: `1px dotted ${C.line}` }} />
                <span style={{ position: "absolute", left: 0, width: GUT - 4, bottom: (v / top) * H - 5, textAlign: "right", ...smallMono(fs), fontSize: fs(8.5) }}>{money(d.ccy, v).replace(/\.00tn$/, "tn")}</span>
              </span>
            ))}
            <span aria-hidden style={{ position: "absolute", left: 0, width: GUT - 4, bottom: -5, textAlign: "right", ...smallMono(fs), fontSize: fs(8.5) }}>0</span>
            {qs.map((q, i) => (
              <Tip key={q.q} underline={false} style={{ flex: 1, position: "relative", height: "100%", display: "flex", alignItems: "flex-end", justifyContent: "center" }}
                tip={{ t: `${qLabel(q)}${q.partial ? ` — to ${q.date.slice(0, 7)} (${q.months} of 3 months)` : ""}`,
                  d: [`Outstanding ${money(d.ccy, q.v)}`, `q/q ${signedMoney(d.ccy, q.qoqAbs)} (${sgn(q.qoq, 2)}%)`, `y/y ${sgn(q.yoy)}%`, ...(brk[q.q] ? [brk[q.q]] : [])] }}>
                <span style={{ display: "block", width: "72%", height: (q.v / top) * H, background: q.partial ? HATCH : HUE, borderRadius: "4px 4px 0 0" }} />
                {brk[q.q] && <span style={{ position: "absolute", left: 0, right: 0, bottom: (q.v / top) * H + 1, textAlign: "center", ...smallMono(fs, C.amber) }}>†</span>}
                {i === qs.length - 1 && <span style={{ position: "absolute", right: 0, bottom: (q.v / top) * H + 2, whiteSpace: "nowrap", fontFamily: MONO, fontSize: fs(9), color: C.ink }}>{money(d.ccy, q.v)}</span>}
              </Tip>
            ))}
          </div>
          <div style={{ display: "flex", gap: 2, paddingTop: 2, paddingLeft: GUT }}>
            {qs.map(q => <div key={q.q} style={{ flex: 1, textAlign: "left", ...smallMono(fs, C.sub), fontSize: fs(8.5), whiteSpace: "nowrap", overflow: "visible" }}>{q.qn === 1 || q === qs[0] ? `${q.qn === 1 ? "" : `Q${q.qn} `}’${String(q.y).slice(2)}` : ""}</div>)}
          </div>
          <div style={{ ...smallMono(fs), marginTop: 3 }}>bars: total outstanding at each quarter's end{qs.some(q => q.partial) ? " · hatched = latest month" : ""}{Object.keys(brk).length ? " · † reporting break" : ""} · hover for the q/q change</div>
        </div>
      )}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "2px 10px", marginTop: 5, fontFamily: MONO, fontSize: fs(9.5), color: C.sub }}>
        {yearEnds.map(q => (
          <span key={q.q}><b style={{ color: C.ink, fontWeight: 600 }}>{q.qn === 4 && !q.partial ? `end-${q.y}` : `${q.partial ? q.date.slice(0, 7) : qLabel(q)}`}</b> {money(d.ccy, q.v)}</span>
        ))}
      </div>
      {d.due && <div style={{ fontFamily: SERIF, fontSize: fs(11.5), color: C.ink, lineHeight: 1.4, marginTop: 5 }}><b>Due soon:</b> {d.due}</div>}
      <div style={{ fontFamily: SERIF, fontSize: fs(11.5), color: C.sub, lineHeight: 1.4, marginTop: 4 }}>{d.read}</div>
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
          d: ["The whole stock of debt each quarter — the pool that has to be rolled over as it matures, not just the change",
            "Monthly series are read at each quarter's last month; the latest bar is hatched until its quarter is complete",
            "The line under each chart is the level at each year-end; hover a bar for the q/q change, or switch to the table"],
          r: "Free data gives the stock quarterly but not what matures each quarter — where a study says how much of it is due soon, the card says so. Sources: Fed H.8 and Z.1 via FRED; ECB Data Portal (all PRIMARY)." }} /></div>
        <TableToggle table={table} setTable={setTable} />
      </div>
      <div style={grid}>{DEBT_STOCK.map(d => <StockChart key={d.id} d={d} s={S?.[d.id]} fs={fs} table={table} />)}</div>
    </div>
  );
}

// ── The impact: the wall added up ─────────────────────────────────────────
// Not a list of facts: what falls due, the coupon it was written at against
// what it refinances at now, the extra interest that implies, and what breaks
// first. Verdict → table (pools, total) → coupon dumbbell → live signals.
const toneColor = t => (TONE[t] || TONE.na).color;
const pctAxis = v => `${v}%`;

function Dumbbell({ rows, fs }) {
  const top = Math.ceil(Math.max(...rows.flatMap(r => [r.then, r.now])) / 2) * 2;
  const x = v => `${(v / top) * 100}%`;
  const ticks = Array.from({ length: top / 2 + 1 }, (_, i) => i * 2);
  return (
    <div>
      <div style={{ ...smallMono(fs), marginBottom: 4, display: "flex", gap: 12, flexWrap: "wrap" }}>
        <span><span style={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", border: `2px solid ${HUE}`, background: "#fff", verticalAlign: "-1px" }} /> then: coupon or origination-year average</span>
        <span><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", background: HUE, verticalAlign: "-1px" }} /> now: refinance rate or live yield</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,auto) minmax(90px,1fr) auto", columnGap: 8, rowGap: 3, alignItems: "center" }}>
        {rows.map(r => {
          const lo = Math.min(r.then, r.now), hi = Math.max(r.then, r.now);
          return [
            <div key={r.label + "l"} style={{ fontFamily: SERIF, fontSize: fs(11), color: C.ink, lineHeight: 1.2 }}>
              {r.label}{r.tier && <span style={{ ...smallMono(fs, TIER_COLOR[r.tier]), marginLeft: 4 }}>{TIER_SHORT[r.tier]}</span>}
              {r.live && <span style={{ ...smallMono(fs, C.green), marginLeft: 4 }}>● live</span>}
            </div>,
            <Tip key={r.label + "t"} underline={false} style={{ position: "relative", height: 20, display: "block" }}
              tip={{ t: r.label, d: [`${r.thenL}: ${r.then.toFixed(2)}%`, `${r.nowL}: ${r.now.toFixed(2)}%`, `gap ${sgn((r.now - r.then) * 100, 0)}bp`, ...(r.note ? [r.note] : [])] }}>
              {ticks.map(t => <span key={t} aria-hidden style={{ position: "absolute", left: x(t), top: 0, bottom: 0, borderLeft: `1px solid ${C.line2}` }} />)}
              <span aria-hidden style={{ position: "absolute", left: x(lo), width: `${((hi - lo) / top) * 100}%`, top: 9, height: 2, background: HUE }} />
              <span aria-hidden style={{ position: "absolute", left: x(r.then), top: 5, width: 10, height: 10, marginLeft: -5, borderRadius: "50%", border: `2px solid ${HUE}`, background: "#fff", boxSizing: "border-box", boxShadow: "0 0 0 2px #fff" }} />
              <span aria-hidden style={{ position: "absolute", left: x(r.now), top: 4, width: 12, height: 12, marginLeft: -6, borderRadius: "50%", background: HUE, boxShadow: "0 0 0 2px #fff" }} />
            </Tip>,
            <div key={r.label + "v"} style={{ fontFamily: MONO, fontSize: fs(10), color: C.ink, whiteSpace: "nowrap", textAlign: "right" }}>
              {r.then.toFixed(2)} → {r.now.toFixed(2)} <span style={{ color: C.sub }}>{sgn((r.now - r.then) * 100, 0)}bp</span>
            </div>,
          ];
        })}
        <div />
        <div style={{ position: "relative", height: 12 }}>
          {ticks.map(t => <span key={t} style={{ position: "absolute", left: x(t), transform: "translateX(-50%)", ...smallMono(fs), fontSize: fs(9) }}>{pctAxis(t)}</span>)}
        </div>
        <div />
      </div>
    </div>
  );
}

function ImpactTable({ rows, totalRow, euRow, fs }) {
  const head = ["Pool · sources (hover)", "Due · compared to what", "Then → now", "Extra interest", "Who holds it", "What breaks first → who pays"];
  const left = { ...td(fs), textAlign: "left", verticalAlign: "top" };
  const serif = { ...left, fontFamily: SERIF, fontSize: fs(11.5), color: C.sub, lineHeight: 1.3 };
  const sub = { ...smallMono(fs), whiteSpace: "normal", marginTop: 2, lineHeight: 1.35 };
  const row = (r, ital) => (
    <tr key={r.id}>
      <td style={{ ...left, boxShadow: `inset 3px 0 0 ${toneColor(r.tone)}`, paddingLeft: 9, fontFamily: SERIF, fontSize: fs(11.5), fontStyle: ital ? "italic" : "normal", minWidth: 140, maxWidth: 190 }}>
        {r.pool}{r.refs && <Refs refs={r.refs} fs={fs} numbered />}
      </td>
      <td style={{ ...left, minWidth: 150, maxWidth: 210 }}><div style={{ whiteSpace: "nowrap", fontWeight: 600 }}>{r.due}</div>{r.vs && <div style={sub}>{r.vs}</div>}</td>
      <td style={{ ...left, whiteSpace: "nowrap" }}>{r.then} → <b>{r.now}</b><div style={sub}>{r.rate}</div></td>
      <td style={{ ...left, whiteSpace: "nowrap", fontWeight: 600 }}>{r.extra}</td>
      <td style={{ ...serif, minWidth: 150, maxWidth: 230 }}>{r.holders || "—"}</td>
      <td style={{ ...serif, minWidth: 240 }}><span style={{ color: C.ink }}>{r.breaks}</span>{r.payer && <div style={{ marginTop: 3 }}>{r.payer}</div>}</td>
    </tr>
  );
  const t = totalRow;
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ borderCollapse: "collapse", width: "100%" }}>
        <thead><tr>{head.map(h => <th key={h} style={{ ...th(fs), textAlign: "left" }}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.map(r => row(r))}
          <tr style={{ background: C.cream }}>
            <td style={{ ...left, fontFamily: SERIF, fontSize: fs(11.5), fontWeight: 700, paddingLeft: 9 }}>{t.pool}</td>
            <td style={left}><div style={{ fontWeight: 700, whiteSpace: "nowrap" }}>{t.due} · 2027–28</div><div style={sub}>{t.vs}</div></td>
            <td style={left}>—</td>
            <td style={{ ...left, fontWeight: 700 }}>
              <div style={{ whiteSpace: "nowrap" }}>+{money("$", t.extraAhead)}/yr ahead</div>
              {t.extraPaid !== null && <div style={{ whiteSpace: "nowrap", fontWeight: 400, color: C.sub }}>+{money("$", t.extraPaid)}/yr paid</div>}
            </td>
            <td style={serif}>—</td>
            <td style={{ ...serif, color: C.ink }}>≈{money("$", t.equity)} of CRE equity to find + ≈{money("$", t.ccc)} of CCC+ loans to roll — see the capacity chart</td>
          </tr>
          {euRow && row(euRow, true)}
        </tbody>
      </table>
    </div>
  );
}

// Each gap as a share of the capital that would have to fill it: one % axis,
// so a 3% row and a 100% row read on the same scale.
function Capacity({ rows, fs }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(80px,0.8fr) auto", columnGap: 8, rowGap: 4, alignItems: "center" }}>
      {rows.map((r, i) => [
        <div key={i + "l"} style={{ fontFamily: SERIF, fontSize: fs(11), color: C.ink, lineHeight: 1.2 }}>
          {r.gap} <span style={{ color: C.sub }}>÷ {r.vs}</span>
          <span style={{ ...smallMono(fs, TIER_COLOR[r.tier]), marginLeft: 4 }}>{TIER_SHORT[r.tier]}</span>
          {r.live && <span style={{ ...smallMono(fs, C.green), marginLeft: 4 }}>● live</span>}
        </div>,
        <Tip key={i + "b"} underline={false} tip={{ t: `${r.gap} ÷ ${r.vs} = ${r.pct.toFixed(1)}%`, d: r.note }}
          style={{ position: "relative", height: 14, display: "block", background: C.line2, borderRadius: 4 }}>
          <span aria-hidden style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${Math.min(100, Math.max(r.pct, 0.8))}%`, background: HUE, borderRadius: 4 }} />
        </Tip>,
        <div key={i + "v"} style={{ fontFamily: MONO, fontSize: fs(10), color: C.ink, fontWeight: r.pct >= 50 ? 700 : 400, textAlign: "right", whiteSpace: "nowrap" }}>{r.pct < 10 ? r.pct.toFixed(1) : Math.round(r.pct)}%</div>,
      ])}
      <div />
      <div style={{ display: "flex", justifyContent: "space-between", ...smallMono(fs), fontSize: fs(9) }}><span>0%</span><span>50%</span><span>100%</span></div>
      <div />
    </div>
  );
}

export function ImpactCard({ S, indicators, today, fs }) {
  const d = useMemo(() => refiImpact({ S, indicators, today }), [S, indicators, today]);
  return (
    <div style={{ ...card, padding: "12px 14px", marginBottom: 14 }}>
      <div style={{ ...kickerStyle(fs), marginBottom: 6 }}>THE IMPACT · 2027–28 MATURITIES, ADDED UP<InfoTip tip={{ t: "How the impact is computed",
        d: ["Extra interest = amount due × (refinance rate − coupon). Fixed-rate CRE pays it at refinancing; floating loans already pay it, so for them the question is access, not cost",
          "Debt cover after refinancing = 1.5x × old coupon ÷ new rate (interest-only loan, income unchanged). Paydown = the share of the loan to repay to get back to 1.25x",
          ...d.assume],
        r: "Left bar: red = breaks first, amber = watch. ● live inputs recompute from the feeds (Treasury, Fed, SOFR, Bundesbank via FRED/ECB); the rest are sourced constants — hover the source tags for date and tier." }} /></div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(440px,100%),1fr))", gap: 14, alignItems: "start", marginBottom: 10 }}>
        <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: 4 }}>
          {d.verdict.map(v => (
            <li key={v.h} style={{ fontFamily: SERIF, fontSize: fs(12), color: C.sub, lineHeight: 1.4, paddingLeft: 12, position: "relative" }}>
              <span aria-hidden style={{ position: "absolute", left: 0, color: v.tone ? toneColor(v.tone) : C.ink }}>▸</span>
              <b style={{ color: C.ink }}>{v.h}.</b> {v.t}
            </li>
          ))}
        </ul>
        <div style={{ ...cellBox, padding: "8px 10px" }}>
          <div style={{ fontFamily: SERIF, fontSize: fs(13), color: C.ink, fontWeight: 600 }}>The coupon gap: written then, refinanced now</div>
          <div style={{ ...smallMono(fs), marginBottom: 4 }}>% · each 100bp of gap = $1 a year more interest per $100 of loan</div>
          <Dumbbell rows={d.dumbbell} fs={fs} />
          <div style={{ fontFamily: SERIF, fontSize: fs(13), color: C.ink, fontWeight: 600, marginTop: 12 }}>Is it a lot? Each gap against the capital that has to fill it</div>
          <div style={{ ...smallMono(fs), marginBottom: 4 }}>% of that capital · 100% = the gap uses all of it · hover for what each comparison means</div>
          <Capacity rows={d.capacity} fs={fs} />
        </div>
      </div>

      <div style={{ ...cellBox, padding: "8px 10px" }}>
        <div style={{ fontFamily: SERIF, fontSize: fs(13), color: C.ink, fontWeight: 600 }}>Who refinances, at what cost</div>
        <div style={{ ...smallMono(fs), marginBottom: 4 }}>US pools due 2027–28, then Europe for scale · each sized against its market · extra interest = amount due × (now − then), per year: fixed loans pay it at refinancing, floating loans already pay it</div>
        <ImpactTable rows={d.rows} totalRow={d.totalRow} euRow={d.euRow} fs={fs} />
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px", marginTop: 8, paddingTop: 6, borderTop: `1px solid ${C.line2}`, alignItems: "baseline" }}>
        <span style={{ ...smallMono(fs, C.sub), letterSpacing: "0.04em" }}>SIGNALS</span>
        {d.signals.map(g => (
          <span key={g.k} style={{ fontFamily: MONO, fontSize: fs(10), color: C.sub, whiteSpace: "nowrap" }}>
            {g.k} <b style={{ color: g.tone ? toneColor(g.tone) : C.ink }}>{g.v}</b> <span style={{ color: C.mute }}>{g.n}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
