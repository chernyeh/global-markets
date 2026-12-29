import { useState, useEffect, useRef, Suspense } from "react";
import { FontScaleCtx } from "./context.js";
import { Dots } from "./components/helpers.jsx";
import OverflowMenu from "./components/OverflowMenu.jsx";
import TodayTab from "./components/today/TodayTab.jsx";
import HoverButton from "./components/HoverButton.jsx";
import PageGuard from "./components/PageGuard.jsx";
import { pillBtn } from "./ui.js";
import { SYNTH_MODELS, DEFAULT_SYNTH_MODEL, setSynthModel } from "./api.js";
import { SK, sGet, sSet, onStorageProblem, storageProblem } from "./storage.js";
import { TABS, COVER, tabOf, viewFor, isView } from "./pages.js";
import { later, reopened } from "./reopen.js";
import { ALL_MARKET_SOURCES } from "./data/sources.js";
import { MARKETS } from "./data/markets.js";
import { generateBriefUnlimited, generateWorldBriefing } from "./briefs.js";
import { files } from "./filings.js";
import { useMacroMonitor } from "./macroMonitor.js";
import { useWatchMonitor } from "./watchMonitor.js";
import { useDecisionDesk } from "./useDecisionDesk.js";
import { useBottomLines } from "./useBottomLines.js";
import { useNameFeed } from "./useNameFeed.js";
import { useNews, feedsFor } from "./useNews.js";
import { useTopicDials } from "./useTopicDials.js";

// The shell: header, tabs and the data every page shares. Each page is its own file, and
// all but Today are downloaded the first time they are opened. src/pages.js lists them.
const DecisionsTab = later(() => import("./components/today/DecisionsTab.jsx"));
const MacroTab = later(() => import("./components/macro/MacroTab.jsx"));
const RefiTab = later(() => import("./components/refi/RefiTab.jsx"));
const CountriesTab = later(() => import("./components/countries/CountriesTab.jsx"));
const WatchTab = later(() => import("./components/watch/WatchTab.jsx"));
const FilingsTab = later(() => import("./components/FilingsTab.jsx"));
const BreakingTab = later(() => import("./components/BreakingTab.jsx"));
const NewsBriefsTab = later(() => import("./components/NewsBriefsTab.jsx"));
const OpinionsTab = later(() => import("./components/OpinionsTab.jsx"));
const MarketsTab = later(() => import("./components/MarketsTab.jsx"));

const HOUR = 3600 * 1000;
const NO_ROWS = [];
const MONO = "'DM Mono',monospace";

export default function App() {
  const [view, setView] = useState(() => [reopened()].find(isView) || COVER);
  const [last, setLast] = useState({});            // the view last open under each tab
  const [goal, setGoal] = useState(null);          // the row a link points to: { view, row, n }
  const tab = tabOf(view);
  const macro = useMacroMonitor();                 // runs on every page: data, signals, alerts
  const news = useNews(view);
  const dials = useTopicDials();
  // The names board (synced with Gloomberg) runs on every page so prices and alerts stay
  // current; news on each name loads once the Watchlist has been opened.
  const watch = useWatchMonitor({ appKey: macro.appKey, active: view === "names" || view === "screen", articles: news.unique, S: macro.series });
  const rows = watch.list ? watch.rows : NO_ROWS;
  const filings = useNameFeed({ kind: "filings", storeKey: SK.filings, staleMs: view === "filings" ? HOUR : 6 * HOUR, rows: rows.filter(files), active: view === "today" || view === "filings" });
  const results = useNameFeed({ kind: "results", storeKey: SK.results, staleMs: 12 * HOUR, rows: rows.filter(r => !r.skipNews), active: view === "today" || view === "names" });

  const desk = useDecisionDesk({ w: watch, m: macro, view });   // what is waiting for a decision, less what you put off
  const bottom = useBottomLines({ m: macro, w: watch, results });   // the conclusions of Macro, Today and the Watchlist, and the links between them

  const [fontScale, setFontScale] = useState(1.0);
  const [synthModel, setSynthModelState] = useState(DEFAULT_SYNTH_MODEL);
  const [unsaved, setUnsaved] = useState(storageProblem);
  useEffect(() => onStorageProblem(setUnsaved), []);
  useEffect(() => {
    Promise.all([sGet(SK.fontScale), sGet(SK.synthModel), sGet(SK.pages), sGet(SK.watchView)]).then(([fs, sm, pages, old]) => {
      if (fs) setFontScale(fs);
      if (sm && SYNTH_MODELS[sm]) { setSynthModel(sm); setSynthModelState(sm); }
      setLast(p => ({ ...(old === "radar" ? { watch: "screen" } : {}), ...(pages || {}), ...p }));
    });
  }, []);

  // Opens a page at the top, or at one of its rows: open("macro", "ten") unfolds the 10-year
  // and brings it under the header (src/useGoal.js).
  const open = (id, row) => {
    if (!isView(id)) return;
    const next = { ...last, [tabOf(id).id]: id };
    setView(id); setLast(next); sSet(SK.pages, next);
    if (row) setGoal(g => ({ view: id, row, n: (g?.n || 0) + 1 }));
    else if (tabOf(id) !== tab) setGoal(null);
    window.scrollTo(0, 0);
  };
  const goalOf = id => (goal?.view === id ? goal.row : null);
  const chooseSynthModel = id => { if (SYNTH_MODELS[id]) { setSynthModel(id); setSynthModelState(id); sSet(SK.synthModel, id); } };

  // Sticky bars inside a page sit just below the header, whose height grows when its
  // controls wrap onto a second line on narrow screens.
  const headerRef = useRef(null);
  const [headerH, setHeaderH] = useState(84);
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHeaderH(Math.round(el.getBoundingClientRect().height)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Badges mark what needs an answer: new alerts, open decisions (on their own page only, so
  // the tab doesn't nag), and a screen decision past its date. What you put off isn't counted.
  const badge = { today: macro.unread, decisions: desk.waiting, watch: watch.alerts.length, names: watch.alerts.length };
  const mark = id => (badge[id] > 0 ? ` (${badge[id]})` : "") + ((id === "screen" || id === "watch") && desk.screenDue ? " !" : "");
  const feeds = feedsFor(view);
  const { isLoading, enriching, statusMsg, canonical } = news;
  const brief = { briefs: news.briefs, setBriefs: news.setBriefs, briefLoading: news.briefLoading, setBriefLoading: news.setBriefLoading, briefError: news.briefError, setBriefError: news.setBriefError };
  const tabStyle = active => ({ border: "none", background: "none", color: active ? "#c0392b" : "#555",
    borderBottom: active ? "2px solid #c0392b" : "2px solid transparent", fontWeight: active ? 600 : 400,
    cursor: "pointer", fontFamily: MONO, fontSize: 11, whiteSpace: "nowrap", transition: "all 0.15s", flexShrink: 0 });

  // One element for both, so the Screen keeps its state while you look at the names.
  const watchTab = { view, w: watch, m: macro, desk, bottom: bottom.names, results, setAppKey: macro.setAppKey, goal: goalOf("names"), jump: goal?.n, onOpenTab: open };
  const page = {
    today: () => <TodayTab key={goal?.n} goal={goalOf("today")} bottom={bottom} m={macro} w={watch} results={results} filings={filings} desk={desk} canonical={canonical} onOpenTab={open} />,
    decisions: () => <DecisionsTab d={desk} w={watch} m={macro} onOpenTab={open} />,
    macro: () => <MacroTab key={goal?.n} goal={goalOf("macro")} view={bottom.macro} banks={bottom.banks} m={macro} canonical={canonical} onOpenTab={open} />,
    refi: () => <RefiTab m={macro} />,
    countries: () => <CountriesTab />,
    names: () => <WatchTab {...watchTab} />,
    screen: () => <WatchTab {...watchTab} />,
    filings: () => <FilingsTab w={watch} feed={filings} setAppKey={macro.setAppKey} />,
    breaking: () => <BreakingTab n={news} d={dials} series={macro.series} />,
    newsbriefs: () => <NewsBriefsTab canonical={canonical} {...brief} generateBrief={generateBriefUnlimited} generateWorldBrief={generateWorldBriefing} />,
    opinions: () => <OpinionsTab canonical={canonical} {...brief} setAllArticles={news.setAllArticles} />,
  }[view];
  const waiting = <div style={{ textAlign: "center", padding: 60, fontFamily: MONO, fontSize: 11, color: "#888" }}><Dots /> opening…</div>;

  return (
    <FontScaleCtx.Provider value={fontScale}>
      <div style={{ minHeight: "100vh", background: "#f5f0e8", color: "#1a1a1a", fontFamily: "'Spectral',Georgia,serif" }}>
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Spectral:ital,wght@0,300;0,400;0,500;0,600;0,700;1,400;1,600&family=DM+Mono:wght@400;500;600&display=swap');
          *{box-sizing:border-box;font-family:'Spectral',Georgia,serif}
          button,select,input,textarea{font-family:'Spectral',Georgia,serif}
          @keyframes pulse{0%,100%{opacity:.2}50%{opacity:1}}
          @keyframes spin{to{transform:rotate(360deg)}}
          @keyframes fadeIn{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}
          input{outline:none}
          ::-webkit-scrollbar{display:none}
          @media(max-width:640px){.gm-model-label{display:none}}
          /* Small buttons and text links answer to a finger's width around them */
          .gm-hit,.gm-jump{position:relative}
          .gm-hit::after{content:"";position:absolute;inset:-10px -2px}
          .gm-jump::after{content:"";position:absolute;inset:-14px -8px}
          .gm-tap{min-height:44px}
          @media(hover:hover) and (pointer:fine){.gm-tap{min-height:34px}}
        `}</style>

        <header ref={headerRef} style={{ background: "#fff", borderBottom: "2px solid #1a1a1a", position: "sticky", top: 0, zIndex: 200 }}>
          {/* Row 1: logo + controls */}
          <div style={{ maxWidth: 1500, margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", rowGap: 6, minHeight: 52, padding: "8px 24px" }}>
            <div style={{ fontFamily: "'Spectral',serif", fontSize: 21, color: "#1a1a1a", fontWeight: 700, letterSpacing: "-0.03em", lineHeight: 1, flexShrink: 0 }}>
              GLOBAL MARKETS
              <span style={{ fontFamily: MONO, fontSize: 10, color: "#aaa", letterSpacing: "0.25em", marginLeft: 8, fontWeight: 400, verticalAlign: "middle" }}>WIRE</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, position: "relative", marginLeft: "auto" }}>
              {(isLoading || enriching || statusMsg) && <span title={statusMsg || "Working…"} style={{ display: "flex", alignItems: "center" }}><Dots /></span>}

              {/* Model that writes every brief (Haiku tagging is unaffected) */}
              <label title="Model used to write briefs" style={{ ...pillBtn, gap: 4, cursor: "pointer" }}>
                <span className="gm-model-label" style={{ fontFamily: MONO, fontSize: 10, color: "#888" }}>briefs:</span>
                <select value={synthModel} onChange={e => chooseSynthModel(e.target.value)}
                  style={{ border: "none", background: "transparent", fontFamily: MONO, fontSize: 10, color: "#1a1a1a", cursor: "pointer", outline: "none" }}>
                  {Object.entries(SYNTH_MODELS).map(([id, m]) => <option key={id} value={id}>{m.label}</option>)}
                </select>
              </label>

              {/* Refresh: the news feeds this page reads (the other pages have their own refresh) */}
              {feeds.length > 0 && <HoverButton onClick={() => news.fetchSources(feeds)} disabled={isLoading || enriching} title={`Re-read this page's ${feeds.length} news feeds`}
                style={{ ...pillBtn, cursor: (isLoading || enriching) ? "not-allowed" : "pointer", opacity: (isLoading || enriching) ? 0.5 : 1 }}>
                <span style={{ display: "inline-block", animation: isLoading ? "spin 1s linear infinite" : "none" }}>⟳</span>
                <span style={{ fontFamily: MONO }}>{isLoading ? "refreshing…" : tab.id === "news" ? "refresh" : "headlines"}</span>
              </HoverButton>}

              <OverflowMenu news={news} fontScale={fontScale} setFontScale={setFontScale} />
            </div>
          </div>

          {/* Row 2: the five tabs; row 3: the pages under the open one */}
          <nav aria-label="Pages" style={{ borderTop: "1px solid #f0ece4" }}>
            <div style={{ display: "flex", padding: "0 16px", overflowX: "auto", WebkitOverflowScrolling: "touch", scrollbarWidth: "none" }}>
              {TABS.map(t => <button key={t.id} onClick={() => open(viewFor(t, last))} aria-current={tab.id === t.id ? "page" : undefined} style={{ ...tabStyle(tab.id === t.id), padding: "7px 12px" }}>{t.label}{mark(t.id)}</button>)}
            </div>
            {tab.views.length > 1 && (
              <div style={{ display: "flex", padding: "0 16px", overflowX: "auto", WebkitOverflowScrolling: "touch", scrollbarWidth: "none", background: "#faf7f1", borderTop: "1px solid #f0ece4" }}>
                {tab.views.map(v => <button key={v.id} onClick={() => open(v.id)} aria-current={view === v.id ? "page" : undefined} style={{ ...tabStyle(view === v.id), padding: "5px 12px" }}>{v.label}{mark(v.id)}</button>)}
              </div>
            )}
          </nav>
          {unsaved && (
            <div role="alert" style={{ background: "#fdecea", borderTop: "1px solid #e8e2d6", padding: "4px 24px", fontFamily: MONO, fontSize: 10, color: "#c0392b" }}>
              ⚠ Not saved in this browser: {unsaved.message}. What you see is right, but it may be gone after a reload. “Clear cache” in the ··· menu frees space and keeps your settings.
            </div>
          )}
        </header>

        <PageGuard view={view} waiting={waiting}>
          <Suspense fallback={waiting}>
            {view === "markets" ? <MarketsTab n={news} headerH={headerH} />
              : <div style={{ maxWidth: 1500, margin: "0 auto", padding: "22px 24px" }}>{page()}</div>}
          </Suspense>
        </PageGuard>

        <footer style={{ borderTop: "1px solid #ddd", padding: "14px 24px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontFamily: MONO, fontSize: 10, color: "#182535" }}>{ALL_MARKET_SOURCES.length} sources · {MARKETS.length} markets</span>
          <span style={{ fontFamily: MONO, fontSize: 10, color: "#182535" }}>persisted locally · stale threshold 45 min</span>
        </footer>
      </div>
    </FontScaleCtx.Provider>
  );
}
