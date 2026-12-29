import { useMemo } from "react";
import ArticleCard from "../ArticleCard.jsx";
import { Dots } from "../helpers.jsx";
import AlertInbox from "../macro/AlertInbox.jsx";
import AlertRow, { Dismiss } from "../macro/AlertRow.jsx";
import ColourKey from "../macro/ColourKey.jsx";
import { AsOf, BottomCard } from "../macro/bottomParts.jsx";
import { SourcesDown } from "../macro/SourceHealth.jsx";
import Tip from "../macro/Tip.jsx";
import ResultsCheck from "../watch/ResultsCheck.jsx";
import EconomyCard from "./EconomyCard.jsx";
import { C, MONO, PLAIN, SERIF, TAP, card, chipBtn, kickerStyle, smallMono, useFs } from "../macro/macroStyles.js";
import { fmtDay } from "../../data/macroCalendar.js";
import { files, shortName, typeInfo } from "../../filings.js";
import { fmtStamp } from "../../macroFormat.js";
import { rankMacroHeadlines } from "../../macroHeadlines.js";
import { addDays } from "../../decisionDesk.js";
import { linksStatus } from "../../linksView.js";
import { titleOf } from "../../useDecisionDesk.js";
import { useOpenRows } from "../../useGoal.js";
import { useTranslated } from "../../useNameFeed.js";
import { localDay, useNow } from "../../useNow.js";

// ☼ Today → Overview, the cover: the central banks, the markets, the economy and your names in a
// line each, the first two with a line under them for each bank and each price; the economy in
// full; then what needs an answer, results, filings and headlines. Macro and the Watchlist give
// the detail behind the rest, one tap away.

const DAY = 86400000, FILING_WINDOW = 7;
const HEAD = { display: "flex", alignItems: "center", gap: 8, minHeight: 24, marginBottom: 4 };

// One conclusion, and under it a line for each thing it rests on: { id, label, text }. Whatever
// has a page behind it opens there, at that row.
function Say({ label, text, onOpen, lines = [], onLine }) {
  const fs = useFs();
  const grid = { width: "100%", display: "grid", gridTemplateColumns: `${fs(62)}px minmax(0,1fr) 10px`, gap: 8, alignItems: "baseline", alignContent: "center" };
  const line = { ...grid, padding: "8px 0" };
  const inner = (
    <>
      <span style={{ fontFamily: MONO, fontSize: fs(10), color: C.sub, ...(onOpen ? TAP : {}) }}>{label}</span>
      <span style={{ fontFamily: SERIF, fontSize: fs(13.5), lineHeight: 1.32, fontWeight: 600, color: C.ink }}>{text}</span>
      <span aria-hidden="true" style={{ fontFamily: MONO, fontSize: fs(12), color: C.red }}>{onOpen ? "›" : ""}</span>
    </>
  );
  return (
    <div style={{ borderTop: `1px solid ${C.line2}`, paddingBottom: lines.length ? 5 : 0 }}>
      {onOpen ? <button type="button" className="gm-tap" onClick={onOpen} style={{ ...PLAIN, ...line }}>{inner}</button> : <div className="gm-tap" style={line}>{inner}</div>}
      {lines.map(l => (
        <button key={l.id} type="button" className="gm-tap" onClick={() => onLine(l.id)} style={{ ...PLAIN, ...grid, padding: "3px 0", fontFamily: MONO, fontSize: fs(10), lineHeight: 1.4 }}>
          <span style={{ color: C.sub, ...TAP }}>{l.label}</span><span style={{ color: C.ink }}>{l.text}</span><span aria-hidden="true" style={{ color: C.red }}>›</span>
        </button>
      ))}
    </div>
  );
}

// What the watchlist line says before the links are in, or when the list can't be read.
function namesLine(w, names) {
  if (names.ready) return names.headline;
  if (w.list) return linksStatus({ rows: w.rows, err: w.linksErr });
  return ["no-key", "bad-key"].includes(w.listErr) ? "Enter the app key to see your names here." : w.listErr ? "Your watchlist did not load." : "Loading your names.";
}

function NameAlerts({ w, onOpenTab }) {
  const fs = useFs();
  if (!w.alerts.length) return null;
  return (
    <div style={{ borderTop: `1px solid ${C.line2}`, marginTop: 8, paddingTop: 8 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 3 }}>
        <span style={kickerStyle(fs)}>YOUR NAMES · {w.alerts.length}</span>
        <span style={{ marginLeft: "auto", display: "flex", gap: 4 }}>
          <button onClick={() => w.dismiss(w.alerts.map(a => a.id))} style={chipBtn(false, C.ink)}>dismiss all</button>
          <button onClick={() => onOpenTab("names")} style={chipBtn(false, C.ink)}>→ Watchlist</button>
        </span>
      </div>
      {w.alerts.slice(0, 5).map(a => <AlertRow key={a.id} a={a} controls={<Dismiss onClick={() => w.dismiss(a.id)} />} />)}
      {w.alerts.length > 5 && <div style={{ ...smallMono(fs), marginTop: 3 }}>+ {w.alerts.length - 5} more on the Watchlist</div>}
    </div>
  );
}

// Open decisions in one line: how many, the pressing ones by name, and a way to set them all
// aside. Nothing shows when nothing is waiting.
function DecisionsLine({ d, onOpenTab }) {
  const fs = useFs();
  if (!d.waiting && !d.paused) return null;
  const HIT = { risk: "below", buy: "at", sell: "above" };
  const now = d.now.filter(x => x.kind !== "alert");   // ACT alerts are listed just below
  const first = now.slice(0, 3).map(x => (x.hit ? `${titleOf(x)} ${HIT[x.hit.side]} your ${x.hit.label.split(" = ")[0]}` : titleOf(x)));
  return (
    <div style={{ borderTop: `1px solid ${C.line2}`, marginTop: 8, paddingTop: 8, display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
      <span style={{ ...kickerStyle(fs), ...(now.length ? {} : { color: C.ink }) }}>DECISIONS{d.waiting ? ` · ${d.waiting}` : ""}</span>
      <span style={{ fontFamily: SERIF, fontSize: fs(12), color: C.ink, flex: "1 1 260px", minWidth: 0 }}>
        {first.length > 0 && <>{first.join(" · ")}{now.length > 3 ? ` · ${now.length - 3} more worth a look` : ""}</>}
        {!first.length && (d.paused ? <span style={{ color: C.sub }}>set aside until {fmtDay(d.paused)}</span> : <span style={{ color: C.sub }}>nothing pressing: these can wait</span>)}
      </span>
      <span style={{ marginLeft: "auto", display: "flex", gap: 4 }}>
        {d.paused ? <button onClick={d.resume} style={chipBtn(false, C.ink)}>take up now</button>
          : <button onClick={() => d.pauseAll(addDays(d.today, 7))} title="Puts every open decision away for a week; take them up again any time" style={chipBtn(false, C.ink)}>not this week</button>}
        <button onClick={() => onOpenTab("decisions")} style={chipBtn(false, C.ink)}>→ Decisions due</button>
      </span>
    </div>
  );
}

function FilingsBrief({ w, feed, onOpenTab }) {
  const fs = useFs();
  const rows = useMemo(() => (w.rows || []).filter(files), [w.rows]);
  const list = useMemo(() => rows.flatMap(r => (feed.byT[r.ticker]?.items || []).map(x => ({ ...x, r })))
    .filter(x => feed.now - x.ts <= FILING_WINDOW * DAY && typeInfo(x.type).key).sort((a, b) => !!b.r.hold - !!a.r.hold || b.ts - a.ts), [rows, feed.byT, feed.now]);
  const shown = list.slice(0, 8);
  useTranslated(shown, feed);
  if (!w.list) return null;
  const read = rows.filter(r => feed.byT[r.ticker]?.at).length;
  return (
    <div style={{ ...card, padding: "12px 14px", minWidth: 0 }}>
      <div style={HEAD}>
        <span style={kickerStyle(fs)}>FILINGS THAT COULD MATTER · {FILING_WINDOW} DAYS</span>
        {feed.busy && <span style={smallMono(fs)}><Dots /> {read}/{rows.length}</span>}
        <button onClick={() => onOpenTab("filings")} style={{ ...chipBtn(false, C.ink), marginLeft: "auto" }}>all filings</button>
      </div>
      <div style={{ borderTop: `2px solid ${C.ink}` }}>
        {shown.map(x => (
          <div key={`${x.r.ticker}|${x.link}|${x.ts}`} style={{ padding: "4px 0", borderBottom: `1px solid ${C.line2}`, lineHeight: 1.4 }}>
            <span style={{ display: "flex", gap: 8, alignItems: "baseline", minWidth: 0 }}>
              <span style={{ fontFamily: MONO, fontSize: fs(10), color: C.ink, whiteSpace: "nowrap" }}>{fmtDay(x.d)}</span>
              <span style={{ fontFamily: SERIF, fontSize: fs(12), fontWeight: 600, color: C.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.r.hold && <span title="You hold this" style={{ color: C.gold }}>● </span>}{shortName(x.r)}</span>
              <span style={{ ...smallMono(fs, C.red), marginLeft: "auto", whiteSpace: "nowrap" }}>{typeInfo(x.type).label}</span>
            </span>
            <a href={x.link} target="_blank" rel="noreferrer" style={{ fontFamily: SERIF, fontSize: fs(12), color: C.ink, textDecoration: "none" }}>{(x.lang && feed.tr[x.title]) || x.title}</a>
          </div>
        ))}
        {!shown.length && <div style={{ ...smallMono(fs), padding: "8px 0" }}>{feed.busy || !read ? "Loading…" : `Nothing in ${FILING_WINDOW} days from ${read} names.`}</div>}
      </div>
      {list.length > shown.length && <div style={{ ...smallMono(fs), marginTop: 6 }}>+ {list.length - shown.length} more in Filings · held names first</div>}
    </div>
  );
}

// `bottom` holds the conclusions of the three pages (src/useBottomLines.js); `goal` is the row a
// link from another page opens.
export default function TodayTab({ bottom, goal, m, w, desk, results, filings, canonical, onOpenTab }) {
  const fs = useFs();
  const now = useNow();
  const today = localDay(now);
  const headlines = useMemo(() => rankMacroHeadlines(canonical, { now, limit: 8 }), [canonical, now]);
  const [open, toggle] = useOpenRows(goal, m.ready);
  if (!m.ready) return <div style={{ textAlign: "center", padding: 60, fontFamily: MONO, fontSize: 11, color: C.mute }}><Dots /> loading…</div>;
  const { banks, macro, economy, names } = bottom, toMacro = row => onOpenTab("macro", row);
  // The Fed is with the other banks; a price the conclusion already names needs no second line.
  const prices = macro.rows.filter(r => r.id !== "fed" && r.say && !macro.headline?.includes(r.say)).map(r => ({ id: r.id, label: r.label, text: r.say }));

  return (
    <div className="gm-macro" style={{ animation: "fadeIn 0.4s ease" }}>
      <style>{`.gm-macro *{font-family:inherit}.gm-macro .gm-news *{font-family:'Spectral',Georgia,serif}.gm-stack>:first-child{border-top:0!important;margin-top:0!important;padding-top:0!important}`}</style>
      <BottomCard kicker="BOTTOM LINE" right={<AsOf date={economy.asOf || macro.asOf} busy={m.loading} onRefresh={() => { m.refresh(); w.refreshAll(); }} what="all prices and data" />}>
        <div style={{ marginTop: 5 }}>
          <Say label="Central banks" text={banks.headline || "Central bank rates and pricing have not loaded yet."} onOpen={() => onOpenTab("macro")} lines={banks.lines} onLine={toMacro} />
          <Say label="Markets" text={macro.headline || "Macro data has not loaded yet."} onOpen={() => toMacro("markets")} lines={prices} onLine={toMacro} />
          <Say label="Economy" text={economy.headline || "Share prices have not loaded yet."} />
          <Say label="My names" text={namesLine(w, names)} onOpen={() => onOpenTab("names")} />
        </div>
      </BottomCard>

      <EconomyCard view={economy} open={open} onToggle={toggle} onJump={onOpenTab} />

      <div className="gm-stack" style={{ ...card, padding: "12px 16px", marginBottom: 14 }}>
        <DecisionsLine d={desk} onOpenTab={onOpenTab} />
        <AlertInbox m={m} today={today} onOpenTab={onOpenTab} />
        <NameAlerts w={w} onOpenTab={onOpenTab} />
        <div style={{ ...smallMono(fs), display: "flex", flexWrap: "wrap", gap: "1px 14px", borderTop: `1px solid ${C.line2}`, marginTop: 8, paddingTop: 6 }}>
          <span>refreshed {fmtStamp(m.fetchedAt)}</span><SourcesDown health={m.health} />
          {m.fetchError && <Tip tip={{ t: "Refresh failed", d: m.fetchError }}><span style={{ color: C.red }}>⚠ refresh failed</span></Tip>}
          <ColourKey />
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(380px,100%),1fr))", gap: 14, marginBottom: 14, alignItems: "start" }}>
        <ResultsCheck w={w} feed={results} today={today} compact onOpenTab={onOpenTab} />
        <FilingsBrief w={w} feed={filings} onOpenTab={onOpenTab} />
      </div>

      <div className="gm-news" style={{ ...card, padding: "12px 14px" }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap", marginBottom: 4 }}>
          <span style={kickerStyle(fs)}>TOP MACRO HEADLINES · LAST 24H</span>
          <button onClick={() => onOpenTab("breaking")} style={{ ...chipBtn(false, C.ink), marginLeft: "auto" }}>all news → Breaking</button>
        </div>
        {headlines.length ? <div style={{ columns: "2 480px", columnGap: 28 }}>{headlines.map(({ a, why }, i) => <div key={a.id || i} style={{ breakInside: "avoid" }}><ArticleCard art={a} why={why} /></div>)}</div>
          : <div style={{ ...smallMono(fs), padding: "10px 0" }}>No macro headlines in the last 24 hours yet: the feeds load in the background.</div>}
      </div>
    </div>
  );
}
