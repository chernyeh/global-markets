import { BottomCard, Caption, HowTo, Jumps, Lines, NoteBox, Step } from "./bottomParts.jsx";
import { Dots } from "../helpers.jsx";
import Officials from "./Officials.jsx";
import OtherBanks from "./OtherBanks.jsx";
import RatePaths from "./RatePaths.jsx";
import { BANK_HUE, C, MONO, PLAIN, TAP, useFs, useNarrow } from "./macroStyles.js";
import { fmtStamp } from "../../macroFormat.js";
import { dayMon, has, signed } from "../../words.js";

const HOW = { t: "How to read this", d: "Solid: the rate as it was set. Dashed: the average rate markets price after each meeting, so a line halfway between two levels is an even chance of the higher one.",
  r: "Table: the likeliest outcome at the next two decisions, the change priced from today's rate, and how far that has moved in one and three months. The moves are read from US rate options, the euro yield curve a year ahead and Japan's 2-year bond, because no free source keeps the odds' history.",
  src: "Odds: Central Bank Watch · SECONDARY-unverified. Rates and yields: Fed, ECB, BIS, Atlanta Fed, Japan's MoF · PRIMARY" };

const pc = p => (p >= 99.5 ? ">99%" : p < 0.5 ? "<1%" : `${Math.round(p)}%`);

// One row a bank: the rate now, the next two decisions, where it is priced to be, and which way
// that has moved. A tap opens the figures behind it.
function BigThree({ view, open, onToggle, onJump }) {
  const fs = useFs(), end = view.rows.find(r => r.by)?.by.when.slice(-2);
  const grid = { display: "grid", gridTemplateColumns: `${fs(63)}px minmax(0,1fr) ${fs(46)}px ${fs(48)}px`, gap: 8 }, right = { textAlign: "right", whiteSpace: "nowrap" };
  const two = (a, b) => <><span style={{ display: "block" }}>{a}</span><span style={{ display: "block", color: C.sub }}>{b}</span></>;
  return (
    <div style={{ fontFamily: MONO, fontSize: fs(10), lineHeight: 1.4 }}>
      <div style={{ ...grid, color: C.sub, paddingBottom: 3 }}><span>now</span><span>next two decisions</span><span style={right}>{end ? `end-${end}` : ""}</span><span style={right}>1M, 3M</span></div>
      {view.rows.map(r => (
        <div key={r.id} data-row={r.id} style={{ display: "flow-root", borderTop: `1px solid ${C.line2}` }}>
          <button type="button" className="gm-tap" onClick={() => onToggle(r.id)} aria-expanded={!!open[r.id]} style={{ ...PLAIN, ...grid, fontSize: "inherit", lineHeight: "inherit", width: "100%", padding: "6px 0", color: C.ink }}>
            <span><span style={{ display: "flex", alignItems: "center", gap: 5 }}><i aria-hidden="true" style={{ width: 9, height: 3, borderRadius: 1, background: BANK_HUE[r.bank] }} /><span style={TAP}>{r.name}</span></span><span style={{ color: C.sub, whiteSpace: "nowrap", letterSpacing: "-0.03em" }}>{r.rate}</span></span>
            <span>{r.calls.length ? r.calls.map(c => <span key={c.on} style={{ display: "block" }}>{dayMon(c.on)} <b style={{ fontWeight: c.act === "hold" ? 400 : 500, color: c.act === "hold" ? C.sub : C.ink }}>{c.act} {pc(c.p)}</b></span>) : <span style={{ color: C.sub }}>not loaded</span>}</span>
            <span style={right}>{r.by && two(`${signed(r.by.bp)}bp`, `${r.by.level.toFixed(2)}%`)}</span>
            <span style={right}>{has(r.moved?.m1) && two(`${signed(r.moved.m1)}bp`, has(r.moved.m3) ? `${signed(r.moved.m3)}bp` : "")}</span>
          </button>
          {open[r.id] && <NoteBox><Lines lines={r.lines} /><Jumps links={r.links.map(([text, to, row]) => ({ text, view: to, row }))} onJump={onJump} /></NoteBox>}
        </div>
      ))}
    </div>
  );
}

// The first card of the Macro page: what markets expect from the Fed, the ECB and the BoJ, what
// the other central banks signal, and what officials say. Every word and figure comes from
// src/banksView.js.
export default function CentralBanksCard({ view, today, right, speech, busy, onRead, open, onToggle, onJump }) {
  const fs = useFs(), wide = !useNarrow(980);
  const checked = (
    <span style={{ fontFamily: MONO, fontSize: fs(10), color: C.sub, whiteSpace: "nowrap" }}>
      {busy ? <>reading <Dots /></> : speech?.lastRun ? fmtStamp(speech.lastRun) : ""}
      {!busy && <button type="button" className="gm-hit" onClick={onRead} aria-label="Read the banks' sites and the press again" title="Read again" style={{ ...PLAIN, padding: "6px 14px 6px 12px", margin: "-6px -14px -6px 0", color: C.red, fontSize: fs(12), lineHeight: 1 }}>⟳</button>}
    </span>
  );
  return (
    <BottomCard kicker="CENTRAL BANKS" right={right} headline={view.headline || "Central bank rates and pricing have not loaded yet."}>
      <div style={wide ? { display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gridTemplateRows: "auto 1fr", columnGap: 32 } : undefined}>
        <Step n={1} title="What markets expect">
          {view.chart && <><HowTo tip={HOW}>Solid: as set. Dashed: as priced</HowTo><RatePaths chart={view.chart} /></>}
          <BigThree view={view.big} open={open} onToggle={onToggle} onJump={onJump} />
          {view.big.caption && <Caption>{view.big.caption}</Caption>}
        </Step>
        <div data-row="cb-others"><Step n={2} title="Signals from the other banks"><OtherBanks view={view.others} today={today} open={open} onToggle={onToggle} /></Step></div>
        <div data-row="cb-say" style={wide ? { gridColumn: 2, gridRow: "1 / span 2" } : undefined}>
          <Step n={3} title="What officials are saying" right={checked}><Officials view={view.say} speech={speech} busy={busy} first={wide ? 14 : 6} /></Step>
        </div>
      </div>
    </BottomCard>
  );
}
