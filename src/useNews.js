// The news desk's state: the feeds, their articles, enrichment and the briefs. Lives in App
// because the Today and Macro headlines and the Watchlist's news read the same articles.

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { SK, sGet, sSet } from "./storage.js";
import { ALL_MARKET_SOURCES, MACRO_SOURCES } from "./data/sources.js";
import { OPINION_MAP, SIGNAL_CATEGORIES } from "./data/taxonomy.js";
import { googleTranslate } from "./translate.js";
import { fetchFeedTexts } from "./rssBatch.js";
import { parseFeed, localDedup, claudeDedup } from "./newsFeed.js";
import { enrichBatch } from "./newsEnrich.js";
import { tabOf } from "./pages.js";
import { useNow } from "./useNow.js";

const STALE_MS = 45*60*1000;
const FIVE_DAYS_MS = 5 * 24 * 60 * 60 * 1000;

// Feeds load when a page needs them: the four News views read the whole list, Today and
// the Macro monitor only the macro set, the other pages none.
export const feedsFor = view => tabOf(view).id==="news" ? ALL_MARKET_SOURCES : view==="today"||view==="macro" ? MACRO_SOURCES : [];
const SOURCE_IDS = new Set(ALL_MARKET_SOURCES.map(s=>s.id));
const timeOf = a => a.pubDate ? new Date(a.pubDate).getTime() : (a.fetchedAt||0);

export function useNews(view) {
  const [allArticles,   setAllArticles]   = useState([]);
  const [loading,       setLoading]       = useState({});
  const [lastFetch,     setLastFetch]     = useState({});
  const [briefs,        setBriefs]        = useState({});
  const [briefLoading,  setBriefLoading]  = useState({});
  const [briefError,    setBriefError]    = useState({});
  const [statusMsg,     setStatusMsg]     = useState("Loading…");
  const [enriching,     setEnriching]     = useState(false);
  const [showDupes,     setShowDupes]     = useState(false);
  const [storageReady,  setStorageReady]  = useState(false);

  useEffect(()=>{
    (async()=>{
      const [arts,bfs,lf]=await Promise.all([sGet(SK.articles),sGet(SK.summaries),sGet(SK.lastFetch)]);
      // Stories from feeds no longer on the list would never be refreshed: drop them.
      const known=(arts||[]).filter(a=>SOURCE_IDS.has(a.sourceId));
      if(known.length) setAllArticles(known.length===arts.length?known:localDedup(known.map(a=>({...a,duplicateOf:null}))));
      if(bfs) setBriefs(bfs);
      if(lf)  setLastFetch(lf);
      setStatusMsg(""); setStorageReady(true);
    })();
  },[]);

  const runAutoTranslate=useCallback(async toTranslate=>{
    setStatusMsg(`Translating ${toTranslate.length} non-English titles…`);
    const translated = await Promise.all(toTranslate.map(async a => {
      const t = await googleTranslate(a.title, a.lang);
      return { ...a, translatedTitle: t };
    }));
    setAllArticles(prev => {
      const updated = prev.map(a => { const t=translated.find(x=>x.id===a.id); return t?{...a,translatedTitle:t.translatedTitle}:a; });
      sSet(SK.articles, updated); return updated;
    });
    setStatusMsg("");
  },[]);

  const inFlight = useRef(new Set());
  const fetchSources = useCallback(async(sources)=>{
    sources.forEach(s=>inFlight.current.add(s.id));
    setStatusMsg(`Fetching ${sources.length} feeds…`);
    sources.forEach(s=>setLoading(p=>({...p,[s.id]:true})));
    // Batched: ≈12 feeds per function call (src/rssBatch.js), not one call per feed.
    const texts=await fetchFeedTexts(sources.map(s=>s.url));
    const results=sources.map(s=>({sourceId:s.id,items:parseFeed(texts.get(s.url),s)}));
    setLoading(p=>({...p,...Object.fromEntries(sources.map(s=>[s.id,false]))}));
    sources.forEach(s=>inFlight.current.delete(s.id));
    const now=Date.now();
    setLastFetch(p=>{const u={...p,...Object.fromEntries(results.map(r=>[r.sourceId,now]))};sSet(SK.lastFetch,u);return u;});
    const fresh=results.flatMap(r=>r.items);
    setStatusMsg(`Fetched ${fresh.length} items. Deduplicating…`);
    setAllArticles(prev=>{
      const kept=prev.filter(a=>!results.some(r=>r.sourceId===a.sourceId));
      const merged=localDedup([...kept,...fresh]);
      sSet(SK.articles,merged);
      const toTranslate=fresh.filter(a=>a.lang!=="en"&&!a.translatedTitle);
      if(toTranslate.length) runAutoTranslate(toTranslate);
      else setStatusMsg("");
      return merged;
    });
  },[runAutoTranslate]);

  // On opening a page, fetch the feeds it reads that are missing or over 45 minutes
  // old. Feeds already on their way are not asked for twice.
  useEffect(()=>{
    if(!storageReady) return;
    const stale=feedsFor(view).filter(s=>!inFlight.current.has(s.id)&&(!lastFetch[s.id]||(Date.now()-lastFetch[s.id])>STALE_MS));
    if(stale.length) fetchSources(stale);
  },[storageReady,view]); // eslint-disable-line react-hooks/exhaustive-deps

  const runEnrichment=useCallback(async(currentArticles,toEnrich)=>{
    setEnriching(true);
    const BATCH=15;
    let working=[...currentArticles];
    for(let i=0;i<toEnrich.length;i+=BATCH){
      const batch=toEnrich.slice(i,i+BATCH);
      setStatusMsg(`Enriching ${i+1}–${Math.min(i+BATCH,toEnrich.length)} of ${toEnrich.length}…`);
      const results=await enrichBatch(batch);
      working=working.map(a=>{
        const idx=batch.findIndex(b=>b.id===a.id);
        if(idx===-1||!results[idx]) return a;
        const r=results[idx];
        const isCJK = s => s && (s.match(/[\u4e00-\u9fff\uac00-\ud7ff\u3040-\u309f]/g)||[]).length / s.length > 0.2;
        const translationOk = a.lang !== "en" && r.translated && !isCJK(r.translated);
        const shouldStore = translationOk ? r.translated : a.lang === "en" && r.translated && r.translated !== a.title ? r.translated : null;
        let resolvedSignal = r.signal || a.signal || "N";
        const cat = r.signalCategory || a.signalCategory || "OTHER";
        const isWeakness = r.weaknessContext === true || a.weaknessContext;
        const catMeta = SIGNAL_CATEGORIES[cat];
        if (catMeta?.mgmt && isWeakness) {
          const upgrade = { SP1:"SP2", N:"SN1", SN1:"SN2" };
          resolvedSignal = upgrade[resolvedSignal] || resolvedSignal;
        }
        const resolvedIsOpinion = r.isOpinion === true ? true : (r.isOpinion === false ? false : a.isOpinion);
        const resolvedOpinionCat = OPINION_MAP[r.opinionCategory] ? r.opinionCategory : a.opinionCategory;
        return {...a, translatedTitle:shouldStore||a.translatedTitle, insight:r.insight||a.insight, sector:r.sector||a.sector, signal:resolvedSignal, signalCategory:cat, weaknessContext:isWeakness, isOpinion:resolvedIsOpinion, opinionCategory:resolvedOpinionCat};
      });
      setAllArticles(working);
    }
    setStatusMsg("Cross-language dedup…");
    working=localDedup(working);
    const afterClaude=await claudeDedup(working);
    setAllArticles(afterClaude); sSet(SK.articles,afterClaude);
    setEnriching(false); setStatusMsg("");
  },[]);

  // Newest first, five days back, one entry per story.
  const now = useNow(10 * 60 * 1000);
  const canonical = useMemo(() => allArticles.filter(a => (showDupes||!a.duplicateOf) && (timeOf(a)===0 || now-timeOf(a) < FIVE_DAYS_MS)).sort((a,b) => timeOf(b)-timeOf(a)),
    [allArticles, showDupes, now]);
  const unique = useMemo(() => allArticles.filter(a => !a.duplicateOf), [allArticles]);

  return {
    allArticles, setAllArticles, unique, canonical, lastFetch, statusMsg, setStatusMsg,
    isLoading: Object.values(loading).some(Boolean), enriching, showDupes, setShowDupes,
    briefs, setBriefs, briefLoading, setBriefLoading, briefError, setBriefError, fetchSources, runEnrichment,
  };
}
