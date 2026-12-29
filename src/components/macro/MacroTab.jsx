import { useMemo } from "react";
import ArticleCard from "../ArticleCard.jsx";
import { Dots } from "../helpers.jsx";
import { rankMacroHeadlines } from "../../macroHeadlines.js";
import { TABLE_PANELS, TILE_GROUPS } from "../../data/macroSeries.js";
import SignalsBoard from "./SignalsBoard.jsx";
import StressLayers from "./StressLayers.jsx";
import SignalScorecard from "./SignalScorecard.jsx";
import ScenarioStrip from "./ScenarioStrip.jsx";
import PolicyPanel from "./PolicyPanel.jsx";
import SeriesTable, { InfoTip } from "./SeriesTable.jsx";
import InflationCard from "./InflationCard.jsx";
import BreadthCard from "./BreadthCard.jsx";
import GasBaseCard from "./GasBaseCard.jsx";
import EuroHicpCard from "./EuroHicpCard.jsx";
import CommodityTiles from "./CommodityTiles.jsx";
import MacroCalendar from "./MacroCalendar.jsx";
import SourceHealth, { SourcesDown } from "./SourceHealth.jsx";
import MacroRead from "./MacroRead.jsx";
import SetupPanel from "./SetupPanel.jsx";
import ColourKey from "./ColourKey.jsx";
import MacroBottomLine from "./MacroBottomLine.jsx";
import DetailRows from "./DetailRows.jsx";
import Tip from "./Tip.jsx";
import { fedDoneSuggestion } from "../../macroSpeech.js";
import { macroView } from "../../macroView.js";
import { C, MONO, SERIF, card, kickerStyle, smallMono, useFs, chipBtn } from "./macroStyles.js";
import { fmtStamp } from "../../macroFormat.js";
import { useOpenRows } from "../../useGoal.js";
import { localDay, useNow } from "../../useNow.js";
import { dayMon } from "../../words.js";

// Card notes, shown behind the "i" next to each title.
const NOTES = {
  rates: { t: "Rates & yields", d: "US Treasury par curves (PRIMARY) with FRED fallbacks; Bund from the Bundesbank; JGB from Japan's MoF. OAT–Bund and BTP–Bund are monthly ECB averages — paste a daily spread on signal 8.",
    r: "1D/1M = change in bp (or % for prices). Sparkline = 6 months, with the playbook's threshold line where one applies. SRC tier colour: green PRIMARY, blue SECONDARY-reliable, amber unverified; * = fallback source." },
  credit: { t: "Credit, stress & breadth", d: "Spreads (ICE BofA via FRED), stress and volatility indices, US indices and breadth.",
    r: "Spreads up = stress up. Equal- vs cap-weight rising = breadth improving." },
  ai: { t: "AI & private credit", d: "Stress layers 1, 2 and 4 in prices: the neocloud basket (CoreWeave, Nebius, IREN, Applied Digital, Cipher, TeraWulf, Hut 8, Core Scientific) and the alternative managers that run private-credit funds (Blue Owl, Apollo, Ares, Blackstone, KKR), both equal weight; the listed-BDC ETF on its own and against the S&P; semiconductors. CoreWeave's bonds and CDS have no free feed, so the shares stand in.",
    r: "Baskets = 100 at the start of the 13-month window, rebalanced daily. BIZD vs S&P falling = BDCs lagging. Members sit behind the buttons." },
  fx: { t: "Currencies", d: "Yahoo Finance first; fallbacks: the ECB's daily reference-rate fix (PRIMARY; crosses computed from it, DXY rebuilt with ICE's formula), then FRED. SGD crosses and the Asia oil importers sit behind the buttons.",
    r: "USD/SGD line at 1.25 = where an unhedged USD T-bill's ≈2pp carry over SGD is lost (playbook)." },
};
const REGIME = { t: "The regime (playbook, 20 Nov)", d: "An inflation shock with a credit-bust tail — 2022's energy-and-rates shock, 2000's concentration in AI, 2007's early credit cracks.",
  w: "In this template the equity low comes when bond yields peak, not when the Fed cuts: watch the 10-year and core services inflation, not rate-cut odds." };

const GRID = min => ({ display: "grid", gridTemplateColumns: `repeat(auto-fit,minmax(min(${min}px,100%),1fr))`, gap: 14, marginBottom: 14, alignItems: "start" });

// The playbook's regime and the optional AI read, then what to do (the board), its record,
// and what is likely (the odds, whose evidence counts come from the board).
function Playbook({ m, now, today }) {
  const fs = useFs();
  // AI evidence reads for the signals you set: #1 from the classified Fed
  // statements; #6, #9 and #15 from their news queries.
  const suggestions = useMemo(() => {
    const s1 = fedDoneSuggestion(Object.values(m.speech?.items || {}));
    return { ...(m.speech?.evidence || {}), ...(s1 ? { s1 } : {}) };
  }, [m.speech]);
  return (
    <>
      <div style={{ ...card, padding: "12px 14px", marginBottom: 14 }}>
        <Tip tip={REGIME}><span style={{ fontFamily: SERIF, fontSize: fs(12.5), color: C.sub }}>Regime: inflation shock with a credit-bust tail</span></Tip>
        <MacroRead read={m.read} busy={m.readBusy} onGenerate={m.generateRead} />
      </div>
      <SignalsBoard results={m.results} onSetManual={m.setManual} pasted={m.pasted} setPasted={m.setPasted} now={now} today={today} suggestions={suggestions} />
      <SignalScorecard m={m} />
      <div style={{ ...card, padding: "12px 14px", marginBottom: 14 }}>
        <ScenarioStrip tally={m.tally} scen={m.scen} onSave={m.setScenWeights} flipsSinceWeights={m.flipsSinceWeights} />
      </div>
    </>
  );
}

function Headlines({ canonical, now, onOpenTab }) {
  const fs = useFs();
  // Ranked by relevance, not recency — see src/macroHeadlines.js.
  const headlines = useMemo(() => rankMacroHeadlines(canonical, { now }), [canonical, now]);
  return (
    <div className="gm-news" style={{ ...card, padding: "12px 14px", minWidth: 0 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap", marginBottom: 4 }}>
        <span style={kickerStyle(fs)}>RELATED HEADLINES · LAST 24H</span>
        <InfoTip tip={{ t: "How these are chosen", d: "Stories from your news feeds whose headline is about rates and central banks, macro data, oil, credit, FX, or a playbook signal (10-year, real yields, term premium, core inflation, the Fed path, the curve, Brent, OAT–Bund, tariffs and US–China, USD/SGD, credit stress, hyperscaler capex).",
          r: "Ranked by relevance, not time: a playbook term, a hard figure in the headline, the AI's macro read and source quality push a story up; opinion, stock lists and personal-finance pieces push it down, and older stories slip. At most two per source; the same story from two outlets shows once. Your Breaking-tab dials apply: a hidden topic stays hidden. The tag on each card says why it is here." }} />
        <button onClick={() => onOpenTab("breaking")} style={{ ...chipBtn(false, C.ink), marginLeft: "auto" }}>all news → Breaking</button>
      </div>
      {headlines.length ? headlines.map(({ a, why }, i) => <ArticleCard key={a.id || i} art={a} why={why} />)
        : <div style={{ ...smallMono(fs), padding: "10px 0" }}>No macro headlines in the last 24 hours yet — feeds load in the background.</div>}
    </div>
  );
}

// Macro → Monitor: the conclusion and the three steps to it (src/macroView.js), then the
// detail, folded under one answer per block. `goal` is the row a link from another page opens.
export default function MacroTab({ m, canonical, onOpenTab, goal }) {
  const fs = useFs();
  const now = useNow();
  const today = localDay(now);
  const { series: S, results, layers, paths, pasted, userEvents } = m;
  const view = useMemo(() => macroView({ S, results, layers, paths, pasted, userEvents, today }), [S, results, layers, paths, pasted, userEvents, today]);
  const [open, toggle] = useOpenRows(goal, m.ready);

  if (!m.ready) return <div style={{ textAlign: "center", padding: 60, fontFamily: MONO, fontSize: 11, color: C.mute }}><Dots /> loading macro monitor…</div>;

  const yahooDown = m.health.yahoo && m.health.yahoo.ok === 0;
  const refresh = (
    <span style={{ whiteSpace: "nowrap" }}>
      {view.asOf ? `closes to ${dayMon(view.asOf)}` : "no data yet"}
      <button type="button" className="gm-hit" onClick={m.refresh} disabled={m.loading} aria-label="Refresh the macro data" title="Refresh the macro data"
        style={{ border: "none", background: "none", padding: "0 0 0 10px", cursor: "pointer", color: C.red, fontSize: fs(12), lineHeight: 1, opacity: m.loading ? 0.6 : 1 }}>{m.loading ? <Dots /> : "⟳"}</button>
    </span>
  );
  const DETAIL = [
    { id: "policy", label: "Fed, ECB, BoJ", body: () => (
      <PolicyPanel today={today} now={now} mpt={m.mpt} speech={m.speech} speechBusy={m.speechBusy} onSpeechRefresh={() => m.runSpeech({ force: true })} series={S} paths={paths} pasted={pasted} setPasted={m.setPasted} />
    ) },
    // The prints, the breadth behind them, what base effects will do next, and the euro area.
    { id: "inflation", label: "Inflation", body: () => (
      <div style={GRID(380)}>
        <InflationCard series={S} />
        <BreadthCard series={S} />
        <GasBaseCard series={S} assume={pasted?.gasAssume} setAssume={v => m.setPasted("gasAssume", v)} />
        <EuroHicpCard series={S} />
      </div>
    ) },
    // Cards of unequal height, so they flow into balanced columns (3 at 1280px and up, 2 on a
    // tablet, 1 on a phone) rather than a grid, which left a blank area under the short ones.
    { id: "prices", label: "All prices", body: () => (
      <div style={{ columnWidth: 398, columnGap: 14 }}>
        {TABLE_PANELS.map(p => (
          <div key={p.id} style={{ breakInside: "avoid", paddingBottom: 14 }}><SeriesTable label={p.label} ids={p.ids} more={p.more} series={S} note={NOTES[p.id]} /></div>
        ))}
      </div>
    ) },
    { id: "warnings", label: "Early warnings", body: () => <StressLayers layers={layers} results={results} /> },
    { id: "commodities", label: "Commodities", body: () => (
      <div style={{ marginBottom: 14 }}>
        <CommodityTiles groups={TILE_GROUPS} series={S}
          onlineNote={yahooDown ? "Yahoo did not answer this refresh — tiles show Sina, ECB or FRED fallbacks (*) where listed, or the last stored value" : null} />
      </div>
    ) },
    { id: "playbook", label: "Playbook", body: () => <Playbook m={m} now={now} today={today} /> },
    { id: "calendar", label: "Calendar", body: () => (
      <>
        <div style={GRID(420)}>
          <MacroCalendar today={today} userEvents={userEvents} setUserEvents={m.setUserEvents} series={S} pasted={pasted} setPasted={m.setPasted} />
          <Headlines canonical={canonical} now={now} onOpenTab={onOpenTab} />
        </div>
        <SetupPanel m={m} />
        <div style={{ ...card, padding: "8px 14px", marginBottom: 14 }}><SourceHealth health={m.health} /></div>
      </>
    ) },
  ].map(r => ({ ...r, answer: view.detail[r.id] }));

  return (
    <div className="gm-macro" data-macro style={{ animation: "fadeIn 0.4s ease" }}>
      {/* App.jsx sets *{font-family:Spectral}; inside the Macro tab children inherit their
          parent's font instead, so a <b> inside a mono figure stays mono. News cards keep the app default. */}
      <style>{`.gm-macro *{font-family:inherit}.gm-macro .gm-news *{font-family:'Spectral',Georgia,serif}`}</style>
      <MacroBottomLine view={view} series={S} right={refresh} open={open} onToggle={toggle} onJump={onOpenTab} />
      <DetailRows kicker="THE DETAIL" right="tap to open" rows={DETAIL} open={open} onToggle={toggle} status={<>
        <span>refreshed {fmtStamp(m.fetchedAt)}</span><SourcesDown health={m.health} />
        {m.fetchError && <Tip tip={{ t: "Refresh failed", d: m.fetchError }}><span style={{ color: C.red }}>⚠ refresh failed</span></Tip>}
        <ColourKey />
      </>} />
    </div>
  );
}
