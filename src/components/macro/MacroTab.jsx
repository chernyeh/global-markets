import { useState, useEffect, useMemo } from "react";
import ArticleCard from "../ArticleCard.jsx";
import { Dots } from "../helpers.jsx";
import { rankMacroHeadlines } from "../../macroHeadlines.js";
import { TABLE_PANELS, TILE_GROUPS } from "../../data/macroSeries.js";
import SignalsBoard from "./SignalsBoard.jsx";
import StressLayers from "./StressLayers.jsx";
import ScenarioStrip from "./ScenarioStrip.jsx";
import PolicyPanel from "./PolicyPanel.jsx";
import SeriesTable, { InfoTip } from "./SeriesTable.jsx";
import InflationCard from "./InflationCard.jsx";
import BreadthCard from "./BreadthCard.jsx";
import GasBaseCard from "./GasBaseCard.jsx";
import EuroHicpCard from "./EuroHicpCard.jsx";
import CommodityTiles from "./CommodityTiles.jsx";
import MacroCalendar from "./MacroCalendar.jsx";
import AlertInbox from "./AlertInbox.jsx";
import SourceHealth from "./SourceHealth.jsx";
import MacroRead from "./MacroRead.jsx";
import SetupPanel from "./SetupPanel.jsx";
import BottomLine from "./BottomLine.jsx";
import ColourKey from "./ColourKey.jsx";
import Tip from "./Tip.jsx";
import { bottomLine } from "../../macroSummary.js";
import { fedDoneSuggestion } from "../../macroSpeech.js";
import { C, MONO, SERIF, card, kickerStyle, smallMono, useFs, chipBtn } from "./macroStyles.js";
import { fmtDate, fmtStamp } from "../../macroFormat.js";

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
const localDay = ms => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

// The cover page: conclusions first (scenarios and signals), then the policy
// read, then the data behind it, then the news that explains the moves.
export default function MacroTab({ m, canonical, onOpenTab }) {
  const fs = useFs();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 60 * 1000); return () => clearInterval(id); }, []);
  const today = localDay(now);

  const S = m.series;
  const healthList = Object.values(m.health);
  const srcOk = healthList.filter(h => h.ok > 0 && !h.error).length;
  const yahooDown = m.health.yahoo && m.health.yahoo.ok === 0;
  const dataTo = S.ust10y?.lastDate;
  const dueCount = m.dueDecisions(m.decisions, today).length;
  const { series: mS, results: mR, layers: mL, paths: mP, mpt: mM, userEvents: mE, decisions: mD, dueDecisions: dueFn } = m;
  const summary = useMemo(() => bottomLine({ S: mS, results: mR, layers: mL, paths: mP, mpt: mM, today, userEvents: mE, due: dueFn(mD, today) }),
    [mS, mR, mL, mP, mM, today, mE, mD, dueFn]);

  // AI evidence reads for the signals you set: #1 from the classified Fed
  // statements; #6, #9 and #15 from their news queries.
  const suggestions = useMemo(() => {
    const s1 = fedDoneSuggestion(Object.values(m.speech?.items || {}));
    return { ...(m.speech?.evidence || {}), ...(s1 ? { s1 } : {}) };
  }, [m.speech]);

  // Ranked by relevance, not recency — see src/macroHeadlines.js.
  const headlines = useMemo(() => rankMacroHeadlines(canonical, { now }), [canonical, now]);

  if (!m.ready) return <div style={{ textAlign: "center", padding: 60, fontFamily: MONO, fontSize: 11, color: C.mute }}><Dots /> loading macro monitor…</div>;

  return (
    <div className="gm-macro" data-macro style={{ animation: "fadeIn 0.4s ease" }}>
      {/* App.jsx sets *{font-family:Spectral}; inside the Macro tab children inherit their
          parent's font instead, so a <b> inside a mono figure stays mono. News cards keep the app default. */}
      <style>{`.gm-macro *{font-family:inherit}.gm-macro .gm-news *{font-family:'Spectral',Georgia,serif}`}</style>
      {/* Header: regime + scenarios */}
      <div style={{ ...card, padding: "14px 16px", marginBottom: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, flexWrap: "wrap", marginBottom: 6 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
              <span style={{ fontFamily: SERIF, fontSize: fs(16), color: C.ink, fontWeight: 700 }}>Macro & Policy Monitor</span>
              <Tip tip={REGIME}><span style={{ fontFamily: SERIF, fontSize: fs(12.5), color: C.sub }}>Regime: inflation shock with a credit-bust tail</span></Tip>
            </div>
            <div style={{ ...smallMono(fs), marginTop: 1 }}>
              {dataTo ? `data to ${fmtDate(dataTo)}` : "no data yet"} · refreshed {fmtStamp(m.fetchedAt)} · sources {srcOk}/{healthList.length} ok
              {m.unread > 0 && <span style={{ color: C.red }}> · {m.unread} new alert{m.unread > 1 ? "s" : ""}</span>}
              {dueCount > 0 && <span style={{ color: C.red }}> · ⏰ {dueCount} decision{dueCount > 1 ? "s" : ""} due</span>}
              {" · "}<ColourKey />
            </div>
          </div>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            {m.fetchError && <Tip underline={false} tip={{ t: "Refresh failed", d: m.fetchError }}><span style={smallMono(fs, C.red)}>⚠ refresh failed</span></Tip>}
            <button onClick={m.refresh} disabled={m.loading} style={{ ...chipBtn(false, C.ink), padding: "4px 10px", fontSize: 10, opacity: m.loading ? 0.6 : 1 }}>
              {m.loading ? <Dots /> : "⟳ refresh"}
            </button>
          </div>
        </div>
        <BottomLine rows={summary} />
        <AlertInbox m={m} today={today} />
        <MacroRead read={m.read} busy={m.readBusy} onGenerate={m.generateRead} />
      </div>

      {/* What to do (the board), then what is likely (the odds, whose evidence counts come from the board). */}
      <SignalsBoard results={m.results} onSetManual={m.setManual} pasted={m.pasted} setPasted={m.setPasted} now={now} today={today} suggestions={suggestions} />
      <StressLayers layers={m.layers} results={m.results} />
      <div style={{ ...card, padding: "12px 14px", marginBottom: 14 }}>
        <ScenarioStrip tally={m.tally} scen={m.scen} onSave={m.setScenWeights} flipsSinceWeights={m.flipsSinceWeights} />
      </div>

      <PolicyPanel today={today} now={now} mpt={m.mpt} speech={m.speech} speechBusy={m.speechBusy} onSpeechRefresh={() => m.runSpeech({ force: true })} series={S} paths={m.paths} pasted={m.pasted} setPasted={m.setPasted} />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(340px,100%),1fr))", gap: 14, marginBottom: 14, alignItems: "start" }}>
        {TABLE_PANELS.filter(p => p.id !== "fx").map(p => (
          <SeriesTable key={p.id} label={p.label} ids={p.ids} more={p.more} series={S} note={NOTES[p.id]} />
        ))}
        {/* FX is the shortest table; euro-area HICP sits under it so the row stays level */}
        <div style={{ display: "grid", gap: 14, minWidth: 0 }}>
          {TABLE_PANELS.filter(p => p.id === "fx").map(p => (
            <SeriesTable key={p.id} label={p.label} ids={p.ids} more={p.more} series={S} note={NOTES[p.id]} />
          ))}
          <EuroHicpCard series={S} />
        </div>
      </div>

      {/* Inflation detail: the prints, the breadth behind them, and what base effects will do next */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(380px,100%),1fr))", gap: 14, marginBottom: 14, alignItems: "start" }}>
        <InflationCard series={S} />
        <BreadthCard series={S} />
        <GasBaseCard series={S} assume={m.pasted?.gasAssume} setAssume={v => m.setPasted("gasAssume", v)} />
      </div>

      <div style={{ marginBottom: 14 }}>
        <CommodityTiles groups={TILE_GROUPS} series={S}
          onlineNote={yahooDown ? "Yahoo did not answer this refresh — tiles show Sina, ECB or FRED fallbacks (*) where listed, or the last stored value" : null} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(420px,100%),1fr))", gap: 14, marginBottom: 14, alignItems: "start" }}>
        <MacroCalendar today={today} userEvents={m.userEvents} setUserEvents={m.setUserEvents} series={S} pasted={m.pasted} setPasted={m.setPasted} />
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
      </div>

      <SetupPanel m={m} />

      <div style={{ ...card, padding: "8px 14px" }}>
        <SourceHealth health={m.health} />
      </div>
    </div>
  );
}
