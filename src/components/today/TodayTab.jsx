import { useMemo } from "react";
import ArticleCard from "../ArticleCard.jsx";
import { Dots } from "../helpers.jsx";
import AlertInbox from "../macro/AlertInbox.jsx";
import AlertRow, { Dismiss } from "../macro/AlertRow.jsx";
import BottomLine from "../macro/BottomLine.jsx";
import ColourKey from "../macro/ColourKey.jsx";
import HoldingsImpact from "../macro/HoldingsImpact.jsx";
import { SourcesDown } from "../macro/SourceHealth.jsx";
import { InfoTip } from "../macro/SeriesTable.jsx";
import Tip from "../macro/Tip.jsx";
import ResultsCheck from "../watch/ResultsCheck.jsx";
import { C, MONO, SERIF, card, chipBtn, kickerStyle, smallMono, useFs } from "../macro/macroStyles.js";
import { EVENT_TYPES, buildCalendar, daysUntil, fmtDay } from "../../data/macroCalendar.js";
import { files, shortName, typeInfo } from "../../filings.js";
import { fmtDate, fmtStamp } from "../../macroFormat.js";
import { rankMacroHeadlines } from "../../macroHeadlines.js";
import { addDays } from "../../decisionDesk.js";
import { bottomLine } from "../../macroSummary.js";
import { titleOf } from "../../useDecisionDesk.js";
import { useTranslated } from "../../useNameFeed.js";
import { localDay, useNow } from "../../useNow.js";

// ☼ Today → Overview, the cover: the bottom line and anything needing an answer, what it means for
// what you hold, then results, filings, dates and headlines. Detail is one tap away.

const DAY = 86400000, AHEAD_DAYS = 21, FILING_WINDOW = 7;
const HEAD = { display: "flex", alignItems: "center", gap: 8, minHeight: 24, marginBottom: 4 };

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

// Macro dates, results and ex-dividend dates on one line each, soonest first.
function Ahead({ w, m, today }) {
  const fs = useFs();
  const events = useMemo(() => {
    const until = localDay(Date.parse(`${today}T12:00:00`) + AHEAD_DAYS * DAY);
    const out = buildCalendar(m.userEvents).filter(e => (e.end || e.date) >= today && e.date <= until && !e.minor).map(e => {
      const t = EVENT_TYPES[e.type] || EVENT_TYPES.us;
      return { d: e.date < today ? today : e.date, on: e.date < today, approx: e.approx, tag: t.label, c: t.color, text: e.label, note: e.end ? `to ${fmtDay(e.end)}` : "" };
    });
    for (const r of w.rows || []) {
      const n = r.nextResults, x = r.exDiv;
      if (n?.date >= today && n.date <= until) out.push({ d: n.date, tag: "RESULTS", c: C.red, held: !!r.hold, text: shortName(r), note: n.est ? "Yahoo est." : n.src });
      if (x?.ex_date >= today && x.ex_date <= until) out.push({ d: x.ex_date, tag: "EX-DIV", c: C.green, held: !!r.hold, text: shortName(r), note: x.amount ? `${x.currency || ""} ${x.amount}`.trim() : "" });
    }
    return out.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0) || !!b.on - !!a.on);
  }, [m.userEvents, w.rows, today]);
  return (
    <div style={{ ...card, padding: "12px 14px", minWidth: 0 }}>
      <div style={HEAD}>
        <span style={kickerStyle(fs)}>NEXT {AHEAD_DAYS} DAYS<InfoTip tip={{ t: "What is coming", d: "Policy meetings, data releases and your own dates from the Macro calendar; results and declared ex-dividend dates for your names.", r: "● = you hold it. Yahoo est. = Yahoo's estimate, not a company announcement. The full 45 days are on Macro and Watchlist Names." }} /></span>
      </div>
      <div style={{ borderTop: `2px solid ${C.ink}` }}>
        {events.map((e, i) => {
          const left = daysUntil(e.d, today), first = !i || events[i - 1].d !== e.d || events[i - 1].on !== e.on;
          return (
            <div key={`${e.d}|${e.tag}|${e.text}`} style={{ display: "grid", gridTemplateColumns: `${fs(46)}px ${fs(52)}px minmax(0,1fr) auto`, gap: 8, alignItems: "baseline", padding: "3px 0", borderBottom: `1px solid ${C.line2}` }}>
              <span style={{ fontFamily: MONO, fontSize: fs(10), fontWeight: 600, color: C.ink }}>{!first ? "" : e.on ? "now" : `${e.approx ? "≈" : ""}${fmtDay(e.d)}`}</span>
              <span style={{ fontFamily: MONO, fontSize: fs(10), fontWeight: 700, color: e.c }}>{e.tag}</span>
              <span style={{ fontFamily: SERIF, fontSize: fs(12.5), color: C.ink, minWidth: 0 }}>{e.held && <span title="You hold this" style={{ color: C.gold }}>● </span>}{e.text}{e.note && <span style={{ ...smallMono(fs), marginLeft: 5 }}>{e.note}</span>}</span>
              <span style={smallMono(fs, left <= 2 ? C.red : C.mute)}>{!first || e.on ? "" : left <= 0 ? "today" : `${left}d`}</span>
            </div>
          );
        })}
        {!events.length && <div style={{ ...smallMono(fs), padding: "8px 0" }}>Nothing dated in the next {AHEAD_DAYS} days.</div>}
      </div>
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

export default function TodayTab({ m, w, desk, results, filings, canonical, onOpenTab }) {
  const fs = useFs();
  const now = useNow();
  const today = localDay(now);
  const { series: S, results: R, layers, paths, mpt, userEvents } = m, due = desk.macroDue;
  const summary = useMemo(() => bottomLine({ S, results: R, layers, paths, mpt, today, userEvents, due }).filter(r => r.id !== "next"),   // the dates have their own card below
    [S, R, layers, paths, mpt, today, userEvents, due]);
  const headlines = useMemo(() => rankMacroHeadlines(canonical, { now, limit: 8 }), [canonical, now]);
  if (!m.ready) return <div style={{ textAlign: "center", padding: 60, fontFamily: MONO, fontSize: 11, color: C.mute }}><Dots /> loading…</div>;
  const attention = m.unread + w.alerts.length;

  return (
    <div className="gm-macro" style={{ animation: "fadeIn 0.4s ease" }}>
      <style>{`.gm-macro *{font-family:inherit}.gm-macro .gm-news *{font-family:'Spectral',Georgia,serif}`}</style>
      <div style={{ ...card, padding: "14px 16px", marginBottom: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, flexWrap: "wrap", marginBottom: 6 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
              <span style={{ fontFamily: SERIF, fontSize: fs(16), color: C.ink, fontWeight: 700 }}>Today</span>
              <span style={{ fontFamily: SERIF, fontSize: fs(12.5), color: C.sub }}>{new Date(now).toLocaleDateString("en-SG", { weekday: "long", day: "numeric", month: "long" })}</span>
            </div>
            <div style={{ ...smallMono(fs), marginTop: 1 }}>
              {S.ust10y?.lastDate ? `data to ${fmtDate(S.ust10y.lastDate)}` : "no data yet"} · refreshed {fmtStamp(m.fetchedAt)} · <SourcesDown health={m.health} />
              {attention > 0 && <span style={{ color: C.red }}> · {attention} new alert{attention > 1 ? "s" : ""}</span>}
              {" · "}<ColourKey />
            </div>
          </div>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            {m.fetchError && <Tip underline={false} tip={{ t: "Refresh failed", d: m.fetchError }}><span style={smallMono(fs, C.red)}>⚠ refresh failed</span></Tip>}
            <button onClick={() => { m.refresh(); w.refreshAll(); }} disabled={m.loading} style={{ ...chipBtn(false, C.ink), padding: "4px 10px", fontSize: 10, opacity: m.loading ? 0.6 : 1 }}>{m.loading ? <Dots /> : "⟳ refresh"}</button>
          </div>
        </div>
        <BottomLine rows={summary} />
        <DecisionsLine d={desk} onOpenTab={onOpenTab} />
        <AlertInbox m={m} today={today} onOpenTab={onOpenTab} />
        <NameAlerts w={w} onOpenTab={onOpenTab} />
      </div>

      <HoldingsImpact w={w} m={m} desk={desk} today={today} onOpenTab={onOpenTab} />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(380px,100%),1fr))", gap: 14, marginBottom: 14, alignItems: "start" }}>
        <ResultsCheck w={w} feed={results} today={today} compact onOpenTab={onOpenTab} />
        <FilingsBrief w={w} feed={filings} onOpenTab={onOpenTab} />
        <Ahead w={w} m={m} today={today} />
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
