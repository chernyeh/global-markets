import { BottomCard, Caption, HowTo, Step } from "./bottomParts.jsx";
import Spark from "./Spark.jsx";
import Tip from "./Tip.jsx";
import { C, MONO, PLAIN, heat, moveColor, useFs, useNarrow } from "./macroStyles.js";
import { asOfLabel, fmtLevel, sourceTitle } from "../../macroFormat.js";
import { has, monYear, signed } from "../../words.js";

const HOW = { t: "How to read this", d: "The latest price, a six-month line, then the change over one month, three months and a year. The FAO food index is monthly and its line covers two years.",
  r: "Green up, red down. Tap a name for its unit, source and date. \"old\" = the source has sent nothing new for over 21 days." };
const HOW_CPI = { t: "How to read this", d: "How much each part of the US consumer price index has risen in a year. The line covers up to two years, each on its own scale, so compare its direction and not its height.",
  r: "Warm = above 3% a year, cool = below. October 2026 has no yearly rate because BLS did not collect prices in October 2025.", src: "BLS, not seasonally adjusted · PRIMARY" };

const right = { textAlign: "right", whiteSpace: "nowrap" };

function More({ children, onClick }) {
  const fs = useFs();
  return <button type="button" className="gm-jump" onClick={onClick} style={{ ...PLAIN, marginTop: 6, fontFamily: MONO, fontSize: fs(10), color: C.red, textDecoration: "underline", textDecorationColor: `${C.red}66`, textUnderlineOffset: 3 }}>{children} ›</button>;
}

function Prices({ groups, series }) {
  const fs = useFs();
  const small = useNarrow(400), line = small ? 34 : 40;
  const grid = { display: "grid", gridTemplateColumns: `minmax(0,1fr) ${fs(37)}px ${line}px repeat(3,${fs(31)}px)`, gap: small ? 4 : 6, alignItems: "center" };
  const pct = v => (has(v) ? `${signed(v)}%` : "—");
  return (
    <div role="table" aria-label="Commodity prices" style={{ fontFamily: MONO, fontSize: fs(10), lineHeight: 1.4 }}>
      {groups.map((g, i) => [
        <div key={g.label} role="row" style={{ ...grid, color: C.sub, paddingTop: i ? 7 : 0, paddingBottom: 2 }}>
          <span role="columnheader" style={{ letterSpacing: "0.06em" }}>{g.label}</span><span role="columnheader" style={right}>{i ? "" : "now"}</span><span role="columnheader" />
          {["1M", "3M", "1Y"].map(h => <span key={h} role="columnheader" style={right}>{i ? "" : h}</span>)}
        </div>,
        ...g.rows.map(r => {
          const s = series[r.id];
          return (
            <div key={r.id} role="row" style={{ ...grid, borderTop: `1px solid ${C.line2}`, padding: "2px 0" }}>
              <span role="cell"><Tip tip={{ t: s?.label || r.label, d: s ? sourceTitle(s) : "Not loaded" }}>{r.label}</Tip></span>
              <span role="cell" style={{ ...right, color: r.ok ? C.ink : C.sub }}>{r.ok ? fmtLevel({ ...s, unit: "px", dp: s.last >= 100 ? 0 : s.last >= 10 ? 1 : 2 }) : "—"}</span>
              <span role="cell">{r.ok && <Spark points={s.points} fmt={v => fmtLevel(s, v)} width={line} height={16} monthly={s.freq === "M"} />}</span>
              {r.stale ? <span role="cell" style={{ ...right, gridColumn: "span 3", color: C.amber }}>old, {asOfLabel(s)}</span>
                : [r.m1, r.m3, r.y1].map((v, k) => <span key={k} role="cell" style={{ ...right, color: has(v) && Math.round(v) ? moveColor(v, true) : C.sub }}>{pct(v)}</span>)}
            </div>
          );
        }),
      ])}
    </div>
  );
}

function Cpi({ cpi, series }) {
  const fs = useFs(), small = useNarrow(400), line = small ? 40 : 70;
  const grid = { display: "grid", gridTemplateColumns: `minmax(0,1fr) ${line}px repeat(${cpi.months.length},${fs(small ? 38 : 41)}px)`, gap: small ? 4 : 6, alignItems: "center" };
  return (
    <div role="table" aria-label="US inflation by component, yearly rate" style={{ fontFamily: MONO, fontSize: fs(10), lineHeight: 1.4 }}>
      <div role="row" style={{ ...grid, color: C.sub, paddingBottom: 2 }}>
        <span role="columnheader">on the year</span><span role="columnheader" />
        {cpi.months.map(m => <span key={m} role="columnheader" style={right}>{monYear(`${m}-01`)}</span>)}
      </div>
      {cpi.rows.map(r => (
        <div key={r.id} role="row" style={{ ...grid, borderTop: `1px solid ${C.line2}`, padding: "2px 0" }}>
          <span role="cell" style={r.part ? { paddingLeft: small ? 5 : 10, color: C.sub } : undefined}><Tip tip={{ t: series[r.id]?.label || r.label, d: series[r.id] ? sourceTitle(series[r.id]) : "Not loaded" }}>{r.label}</Tip></span>
          <span role="cell"><Spark points={r.points} fmt={v => `${v.toFixed(1)}%`} width={line} height={16} monthly /></span>
          {r.values.map((v, i) => <span key={cpi.months[i]} role="cell" style={{ ...right, padding: small ? "0 1px" : "0 3px", borderRadius: 3, background: has(v) ? heat(v, 3, 1) : "transparent", color: has(v) ? C.ink : C.sub }}>{has(v) ? `${signed(v, 1).replace("+", "")}%` : "n/a"}</span>)}
        </div>
      ))}
    </div>
  );
}

// The second card of the Macro page: what commodities have done, and which parts of US
// inflation are speeding up. Every word and figure comes from src/pricesView.js.
export default function PricesCard({ view, series, right: asOf, onOpen }) {
  const wide = !useNarrow(980);
  return (
    <BottomCard kicker="PRICES & INFLATION" row="costs" right={asOf} headline={view.headline || "Prices have not loaded yet."}>
      <div style={wide ? { display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: 28 } : undefined}>
        <Step n="1" title="Commodity prices">
          <HowTo tip={HOW}>Now, and the change since</HowTo>
          <Prices groups={view.groups} series={series} />
          <More onClick={() => onOpen("commodities")}>All commodities</More>
        </Step>
        <Step n="2" title="US inflation by component">
          <HowTo tip={HOW_CPI}>Warm: above 3%. Lines: two years</HowTo>
          {view.cpi.months.length ? <Cpi cpi={view.cpi} series={series} /> : <Caption>US inflation has not loaded yet.</Caption>}
          {view.cpi.caption && <Caption>{view.cpi.caption}</Caption>}
          <More onClick={() => onOpen("inflation")}>Core services, PCE, producer prices, euro area</More>
        </Step>
      </div>
    </BottomCard>
  );
}
