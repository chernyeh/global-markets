import { useState, useMemo } from "react";
import ArticleCard from "./ArticleCard.jsx";
import BriefRenderer from "./BriefRenderer.jsx";
import TopicDials from "./TopicDials.jsx";
import { Dots } from "./helpers.jsx";
import { humanizeBriefError } from "../format.js";
import { SK, sSet } from "../storage.js";
import { useNow } from "../useNow.js";
import { SIGNAL_CATEGORIES } from "../data/taxonomy.js";
import { COUNTRIES } from "../data/markets.js";
import { worldScore } from "../newsFeed.js";
import { generateWorldBriefing, WORLD_BRIEF_CAP } from "../briefs.js";
import { dialsKey, topicMatches, isTopicMuted, isTopicFocused, levelsOf, allTopics, matchPreset, coverageSurges, evalGauges, buildSuggestions, MAX_PER_SOURCE, MAX_PER_SOURCE_FOCUS } from "../topicDials.js";

const WINDOW_OPTIONS = [
  { h:3, label:"3h" }, { h:6, label:"6h" }, { h:12, label:"12h" }, { h:24, label:"24h" }, { h:48, label:"48h" },
];

// Everything the page shows, worked out once per change of articles, window or dials.
function readFeed({ canonical, dials, hours, now }) {
  // Everything in the window, before topic muting and the source/country caps —
  // the base for the Focus panel's per-topic counts.
  const windowArts = canonical.filter(a => {
    const t = a.pubDate ? new Date(a.pubDate).getTime() : (a.fetchedAt||0);
    return t > 0 && (now - t) < hours * 3600000;
  });
  const topicCounts = {};
  windowArts.forEach(a => topicMatches(a).forEach(t => { topicCounts[t.id] = (topicCounts[t.id]||0) + 1; }));
  const dialLevels = levelsOf(dials);
  // Phase 3 — what the news flow and the tape say deserves a look. The baseline
  // is every stored headline older than the window.
  const windowIdSet = new Set(windowArts.map(a => a.id));
  const { surges: topicSurges, ready: surgeReady } = coverageSurges(windowArts, canonical.filter(a => !windowIdSet.has(a.id)));
  const hasDials = Object.keys(dialLevels).length > 0;
  const mutedCount = windowArts.filter(a => isTopicMuted(a, dialLevels)).length;
  // Build the capped, ranked feed for a given set of dial levels ({} = Neutral).
  const buildBreaking = (d, includeMuted) => {
    // Importance-first: topic weight (as dialled) → source quality → recency.
    const raw = windowArts
      .filter(a => includeMuted || !isTopicMuted(a, d))
      .map(a => ({ a, s: worldScore(a, d) }))
      .sort((x,y) => y.s - x.s)
      .map(x => x.a);
    const countPerSource = {}, countPerCountry = {};
    // The US carries the Washington politics desks on top of its markets feeds,
    // so it gets a larger share before the per-country cap bites. A story on a
    // Focus topic may use two extra slots of its source's allowance.
    const MAX_PER_COUNTRY = 18, COUNTRY_CAP = { US: 28 };
    return raw.filter(a => {
      const ns=(countPerSource[a.sourceId]||0), nc=(countPerCountry[a.country]||0);
      const srcCap = isTopicFocused(a, d) ? MAX_PER_SOURCE_FOCUS : MAX_PER_SOURCE;
      if(ns>=srcCap||nc>=(COUNTRY_CAP[a.country]??MAX_PER_COUNTRY)) return false;
      countPerSource[a.sourceId]=ns+1; countPerCountry[a.country]=nc+1; return true;
    });
  };
  // The neutral view: the feed with every dial at default, with the stories your dials
  // keep out marked — the contrary evidence a tilted feed stops showing you.
  const dialled = buildBreaking(dialLevels, false);
  const neutral = hasDials ? buildBreaking({}, true) : dialled;
  const inDialled = new Set(dialled.map(a => a.id));
  return { topicCounts, dialLevels, topicSurges, surgeReady, hasDials, mutedCount, dialled, neutral,
    withMuted: mutedCount ? buildBreaking(dialLevels, true) : dialled,
    outsideIds: new Set(neutral.filter(a => !inDialled.has(a.id)).map(a => a.id)) };
}

// News → Breaking: the last few hours across every market, ranked by topic (as the Focus
// dials weight it), source quality and recency. n = useNews, d = useTopicDials, series =
// the Macro page's data, for the dials' price gauges.
export default function BreakingTab({ n, d, series }) {
  const { canonical, briefs, setBriefs, briefLoading, setBriefLoading, briefError, setBriefError } = n;
  const topicDials = d.dials;
  const [showMuted,     setShowMuted]     = useState(false);
  const [neutralView,   setNeutralView]   = useState(false); // session-only, never saved
  // Suggestion keys dismissed with "not now" — kept for the browser-tab session
  // (survives a reload, not a new tab) so a refresh doesn't re-nag.
  const [dismissedSugs, setDismissedSugsState] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem("gm_dismissed_sugs") || "[]"); } catch { return []; }
  });
  const setDismissedSugs = fn => setDismissedSugsState(prev => {
    const next = typeof fn === "function" ? fn(prev) : fn;
    try { sessionStorage.setItem("gm_dismissed_sugs", JSON.stringify(next.slice(-50))); } catch { /* storage blocked */ }
    return next;
  });
  const [windowHours, setWindowHours] = useState(12);
  const [signalFilter, setSignalFilter] = useState("ALL");
  const now = useNow();
  const { topicCounts, dialLevels, topicSurges, surgeReady, hasDials, mutedCount, dialled, neutral, withMuted, outsideIds } =
    useMemo(() => readFeed({ canonical, dials: topicDials, hours: windowHours, now }), [canonical, topicDials, windowHours, now]);
  const gauges = evalGauges(series, now);
  // "not now" holds for the session until the reasons change: a different gauge
  // fires, a gauge reverses direction, or a surge appears where there was none.
  const sugKey = sg => `${sg.id}|${sg.reasons.map(r => r.kind === "surge" ? "surge" : r.text.replace(/[\d.]+/g, "")).join(",")}`;
  const topicSuggestions = buildSuggestions({ surges: topicSurges, gauges, records: topicDials })
    .filter(sg => !dismissedSugs.includes(sugKey(sg)));
  const activePreset = matchPreset(topicDials);
  const inNeutralView = neutralView && hasDials;   // nothing to compare with when no dial is set
  const breakingArts = inNeutralView ? neutral : showMuted ? withMuted : dialled;
  // Key of what the visible feed is weighted by — stored on the brief.
  const feedDialsKey = inNeutralView ? "" : dialsKey(dialLevels);

  const briefKey="breaking";
  return (
    <div>
      <div style={{background:"#fff",border:"1px solid #e8e2d6",borderRadius:10,padding:"16px 18px",marginBottom:20,animation:"fadeIn 0.4s ease"}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:10}}>
          <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
            <span style={{fontSize:20}}>⚡</span>
            <div>
              <div style={{fontFamily:"'DM Mono',monospace",fontSize:10,color:"#c0392b",letterSpacing:"0.1em",fontWeight:600}}>BREAKING · {breakingArts.length} stories · last {windowHours}h{briefs[briefKey]?.generatedAt ? ` · generated ${new Date(briefs[briefKey].generatedAt).toLocaleDateString("en-SG",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}` : ""}{briefs[briefKey]?.generatedAt && (briefs[briefKey].dialsKey ?? "") !== feedDialsKey && <span style={{color:"#8a6a20",fontWeight:400}} title="The brief was written under different Focus dials (or the other view) — re-run ✦ brief to match this feed"> · focus changed</span>}</div>
              <div style={{fontFamily:"'Spectral',serif",fontSize:14,color:"#1a1a1a",fontWeight:600}}>Breaking News Intelligence</div>
            </div>
            <div style={{display:"flex",gap:4,marginLeft:8}}>
              {WINDOW_OPTIONS.map(o=>(
                <button key={o.h} onClick={()=>setWindowHours(o.h)}
                  style={{fontFamily:"'DM Mono',monospace",fontSize:10,padding:"2px 7px",borderRadius:3,cursor:"pointer",
                    border:windowHours===o.h?"1px solid #c0392b":"1px solid #ddd",
                    background:windowHours===o.h?"#c0392b":"#fff",color:windowHours===o.h?"#fff":"#888"}}>
                  {o.label}
                </button>
              ))}
            </div>
          </div>
          <button onClick={async()=>{
              setBriefError(p=>({...p,[briefKey]:null}));
              setBriefLoading(p=>({...p,[briefKey]:true}));
              try {
                const b=await generateWorldBriefing(inNeutralView?breakingArts:breakingArts.filter(a=>!isTopicMuted(a,dialLevels)),"Breaking News",WORLD_BRIEF_CAP);
                if(b.text) setBriefs(p=>{const n={...p,[briefKey]:{...b,dialsKey:feedDialsKey}};sSet(SK.summaries,n);return n;});
                else setBriefError(p=>({...p,[briefKey]:"No briefing returned. Retry."}));
              } catch(e){ console.warn("breaking brief failed:",e); setBriefError(p=>({...p,[briefKey]:humanizeBriefError(e)})); }
              finally { setBriefLoading(p=>({...p,[briefKey]:false})); }
            }}
            disabled={briefLoading[briefKey]||breakingArts.length===0}
            style={{fontSize:10,padding:"4px 12px",border:"1px solid #c0392b44",borderRadius:4,background:"none",color:"#c0392b",cursor:briefLoading[briefKey]||breakingArts.length===0?"not-allowed":"pointer",fontFamily:"'DM Mono',monospace",opacity:breakingArts.length===0?0.4:1}}
            onMouseOver={e=>{if(!briefLoading[briefKey])e.currentTarget.style.background="#fdecea";}}
            onMouseOut={e=>e.currentTarget.style.background="none"}>
            {briefLoading[briefKey]?<Dots color="#c0392b"/>:"✦ brief"}
          </button>
        </div>
        <TopicDials dials={topicDials} onChange={d.choose} counts={topicCounts} windowHours={windowHours}
          mutedCount={mutedCount} showMuted={showMuted} setShowMuted={setShowMuted}
          neutralView={inNeutralView} setNeutralView={setNeutralView} outsideCount={outsideIds.size}
          lapsed={d.lapsed} onRestoreLapsed={d.restoreLapsed} onDismissLapsed={d.clearLapsed}
          topics={allTopics()} customTopics={d.customTopics} onCustomTopicsChange={d.chooseCustom}
          activePreset={activePreset} onPreset={d.choosePreset} canUndoPreset={d.canUndoPreset} onUndoPreset={d.undoPreset}
          gauges={gauges} gaugeStatus={gauges.some(g=>g.result)?"ok":"unavailable"} surges={topicSurges} surgeReady={surgeReady}
          suggestions={topicSuggestions}
          onAcceptSuggestions={d.raise}
          onDismissSuggestions={()=>setDismissedSugs(p=>[...p,...topicSuggestions.map(sugKey)])}/>
        {briefError[briefKey]&&!briefLoading[briefKey]&&<div style={{fontFamily:"'DM Mono',monospace",fontSize:10,color:"#c0392b",marginTop:8,marginBottom:8}}>⚠ {briefError[briefKey]}</div>}
        {briefs[briefKey]&&(
          <div style={{borderTop:"1px solid #e8e2d6",paddingTop:12}}>
            <BriefRenderer
              text={typeof briefs[briefKey]==="string"?briefs[briefKey]:briefs[briefKey]?.text}
              articles={(() => { const stored=typeof briefs[briefKey]==="string"?null:briefs[briefKey]?.articles; return (stored&&stored.length>0)?stored:breakingArts; })()}
            />
          </div>
        )}
      </div>

      {breakingArts.length===0?(
        <div style={{textAlign:"center",color:"#888",fontFamily:"'DM Mono',monospace",fontSize:11,padding:40}}>no articles in the last {windowHours}h — try refreshing</div>
      ):(()=>{
        const signalFiltered = signalFilter==="ALL" ? breakingArts
          : signalFilter==="MGMT" ? breakingArts.filter(a=>SIGNAL_CATEGORIES[a.signalCategory]?.mgmt)
          : breakingArts.filter(a=>a.signal===signalFilter);
        const enrichedAny = breakingArts.some(a=>a.signal);
        return (
          <div>
            {enrichedAny && (
              <div style={{display:"flex",gap:4,flexWrap:"wrap",marginBottom:12,padding:"8px 0",borderBottom:"1px solid #e8e2d6",alignItems:"center"}}>
                <span style={{fontFamily:"'DM Mono',monospace",fontSize:10,color:"#888",letterSpacing:"0.08em",marginRight:2}}>SIGNAL</span>
                {[{id:"ALL",label:"All"},{id:"SP2",label:"▲▲ Strong +"},{id:"SP1",label:"▲ Positive"},{id:"SN1",label:"▽ Negative"},{id:"SN2",label:"▽▽ Strong −"},{id:"MGMT",label:"⚑ Management"}].map(f=>(
                  <button key={f.id} onClick={()=>setSignalFilter(f.id)}
                    style={{fontFamily:"'DM Mono',monospace",fontSize:10,padding:"3px 9px",borderRadius:3,cursor:"pointer",transition:"all 0.15s",
                      border:signalFilter===f.id?`1px solid ${f.id==="SP2"?"#1b7a3e":f.id==="SP1"?"#2e7d32":f.id==="SN1"?"#b84a00":f.id==="SN2"?"#c0392b":f.id==="MGMT"?"#c9a84c":"#888"}`:"1px solid #ddd",
                      background:signalFilter===f.id?(f.id==="SP2"?"#1b7a3e":f.id==="SP1"?"#e6f4ec":f.id==="SN1"?"#fff3ee":f.id==="SN2"?"#c0392b":f.id==="MGMT"?"#fdf6e3":"#555"):"#fff",
                      color:signalFilter===f.id?(f.id==="SP2"||f.id==="SN2"||f.id==="ALL"?"#fff":f.id==="SP1"?"#1b7a3e":f.id==="SN1"?"#b84a00":f.id==="MGMT"?"#7a5c00":"#fff"):"#888"}}>
                    {f.label}
                  </button>
                ))}
                <span style={{fontFamily:"'DM Mono',monospace",fontSize:10,color:"#aaa",marginLeft:4}}>{signalFiltered.length} articles</span>
              </div>
            )}
            <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:12,padding:"6px 0",borderBottom:"1px solid #e8e2d6"}}>
              {COUNTRIES.filter(c=>c.code!=="ALL").map(c=>{
                const n=signalFiltered.filter(a=>a.country===c.code).length;
                return n?<span key={c.code} style={{fontSize:10,color:"#3a6080",fontFamily:"'DM Mono',monospace",background:"#f0f4f8",padding:"2px 6px",borderRadius:3}}>{c.flag} {n}</span>:null;
              })}
            </div>
            {signalFiltered.length===0?(
              <div style={{textAlign:"center",color:"#aaa",fontFamily:"'DM Mono',monospace",fontSize:11,padding:32}}>no {signalFilter!=="ALL"?signalFilter+" ":""}signals — enrich articles first</div>
            ):(
              <div style={{display:"flex",flexDirection:"column",gap:4}}>
                {signalFiltered.map((art,i)=>inNeutralView&&outsideIds.has(art.id)
                  ? <div key={art.id||i} title="Your Focus dials keep this story out of your feed"
                      style={{position:"relative",borderLeft:"2px dotted #8aa8bc",paddingLeft:8}}>
                      <span style={{position:"absolute",top:0,left:10,fontFamily:"'DM Mono',monospace",fontSize:10,letterSpacing:"0.08em",color:"#6f8ea3"}}>◇ OUTSIDE YOUR FOCUS</span>
                      <ArticleCard art={art}/>
                    </div>
                  : !inNeutralView&&showMuted&&isTopicMuted(art,dialLevels)
                  ? <div key={art.id||i} style={{opacity:0.45}} title="Hidden by your Focus dials"><ArticleCard art={art}/></div>
                  : <ArticleCard key={art.id||i} art={art}/>)}
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
}
