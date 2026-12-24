import { useState } from "react";
import ArticleCard from "./ArticleCard.jsx";
import BriefBox from "./BriefBox.jsx";
import { Dots } from "./helpers.jsx";
import { timeAgo } from "../format.js";
import { ALL_MARKET_SOURCES } from "../data/sources.js";
import { MARKET_REGIONS, MARKETS, MARKET_MAP } from "../data/markets.js";
import { generateBriefUnlimited } from "../briefs.js";

// News → Markets: headlines by market, filtered by tier · region · country.
export default function MarketsTab({ n, headerH }) {
  const { canonical, briefs, setBriefs, briefLoading, setBriefLoading, lastFetch, isLoading } = n;
  const [activeTier,    setActiveTier]    = useState("ALL"); // ALL | DM | EM
  const [activeRegion,  setActiveRegion]  = useState("ALL");
  const [activeCountry, setActiveCountry] = useState("ALL");

  // ── Unified market scope: tier (DM/EM) → region → country ───────────────────
  const tierMarkets = MARKETS.filter(m=>activeTier==="ALL"||m.tier===activeTier);
  const availRegions = MARKET_REGIONS.filter(r=>tierMarkets.some(m=>m.region===r));
  const scopeCountries = tierMarkets.filter(m=>activeRegion==="ALL"||m.region===activeRegion);
  const scopeCodes = new Set(scopeCountries.map(m=>m.code));
  const countryArts = activeCountry!=="ALL"
    ? canonical.filter(a=>a.country===activeCountry)
    : (activeTier==="ALL"&&activeRegion==="ALL")
      ? canonical
      : canonical.filter(a=>scopeCodes.has(a.country));
  const scopeLabel = activeCountry!=="ALL"
    ? `${MARKET_MAP[activeCountry]?.flag||""} ${MARKET_MAP[activeCountry]?.label||activeCountry}`
    : activeRegion!=="ALL"
      ? `${activeRegion}${activeTier!=="ALL"?` · ${activeTier==="DM"?"Developed":"Emerging"}`:""}`
      : activeTier==="DM" ? "Developed Markets"
      : activeTier==="EM" ? "Emerging Markets"
      : "All Markets";
  const scopeFlag = activeCountry!=="ALL" ? (MARKET_MAP[activeCountry]?.flag||"🌐") : "🌐";
  const scopeKey = `market_${activeTier}_${activeRegion}_${activeCountry}`;

  const sourcesInView=ALL_MARKET_SOURCES.filter(s=>activeCountry!=="ALL"&&s.country===activeCountry);
  const sourceGroups=sourcesInView.map(s=>({s,arts:canonical.filter(a=>a.sourceId===s.id||a.originalSourceId===s.id)})).filter(g=>g.arts.length);

  return (
    <>
      {/* Runs the full width of the page, under the sticky header */}
      <div style={{background:"#fff",borderBottom:"1px solid #ddd",position:"sticky",top:headerH+4,zIndex:199}}>
        <div style={{maxWidth:1500,margin:"0 auto",padding:"0 24px"}}>
          {/* Row 1: tier toggle + region chips */}
          <div style={{display:"flex",alignItems:"center",gap:10,overflowX:"auto",WebkitOverflowScrolling:"touch",padding:"7px 0",borderBottom:"1px solid #f0ece4"}}>
            <div style={{display:"flex",gap:2,background:"#f5f1e8",borderRadius:6,padding:2,flexShrink:0}}>
              {[{id:"ALL",label:"All Markets"},{id:"DM",label:"Developed"},{id:"EM",label:"Emerging"}].map(t=>{
                const active=activeTier===t.id;
                return (
                  <button key={t.id} onClick={()=>{
                    setActiveTier(t.id); setActiveCountry("ALL");
                    const tm=MARKETS.filter(m=>t.id==="ALL"||m.tier===t.id);
                    if(activeRegion!=="ALL"&&!tm.some(m=>m.region===activeRegion)) setActiveRegion("ALL");
                  }}
                    style={{padding:"5px 12px",border:"none",borderRadius:4,cursor:"pointer",fontFamily:"'DM Mono',monospace",fontSize:11,whiteSpace:"nowrap",
                      background:active?"#c0392b":"none",color:active?"#fff":"#666",fontWeight:active?600:400,transition:"all 0.15s"}}>
                    {t.label}
                  </button>
                );
              })}
            </div>
            <span style={{color:"#ddd",flexShrink:0}}>│</span>
            {[{code:"ALL",label:"All Regions"},...availRegions.map(r=>({code:r,label:r}))].map(r=>{
              const active=activeRegion===r.code;
              return (
                <button key={r.code} onClick={()=>{setActiveRegion(r.code);setActiveCountry("ALL");}}
                  style={{padding:"5px 10px",border:"none",background:"none",cursor:"pointer",flexShrink:0,
                    fontFamily:"'DM Mono',monospace",fontSize:11,whiteSpace:"nowrap",transition:"all 0.15s",
                    color:active?"#c0392b":"#8aa8bc",borderBottom:active?"2px solid #c9a84c":"2px solid transparent",fontWeight:active?600:400}}
                  onMouseOver={e=>{if(!active)e.currentTarget.style.color="#c0392b"}}
                  onMouseOut={e=>{if(!active)e.currentTarget.style.color="#8aa8bc"}}>
                  {r.label}
                </button>
              );
            })}
          </div>
          {/* Row 2: country chips within scope */}
          <div style={{display:"flex",overflowX:"auto",WebkitOverflowScrolling:"touch"}}>
            {[{code:"ALL",label:`All ${activeRegion!=="ALL"?activeRegion:activeTier==="DM"?"Developed":activeTier==="EM"?"Emerging":"Markets"}`,flag:"🌐"},...scopeCountries].map(c=>{
              const cnt=c.code==="ALL"?countryArts.length:canonical.filter(a=>a.country===c.code).length;
              const active=activeCountry===c.code;
              return (
                <button key={c.code} onClick={()=>setActiveCountry(c.code)}
                  style={{padding:"10px 13px",border:"none",background:"none",flexShrink:0,color:active?"#c0392b":"#8aa8bc",
                    borderBottom:active?"2px solid #c9a84c":"2px solid transparent",cursor:"pointer",
                    fontFamily:"'DM Mono',monospace",fontSize:12,whiteSpace:"nowrap",transition:"all 0.15s",display:"flex",alignItems:"center",gap:4}}
                  onMouseOver={e=>{if(!active)e.currentTarget.style.color="#c0392b"}}
                  onMouseOut={e=>{if(!active)e.currentTarget.style.color="#8aa8bc"}}>
                  {c.flag} {c.label}
                  {cnt>0&&<span style={{fontSize:10,background:active?"#fdecea":"#f0f0f0",color:active?"#c0392b":"#666",padding:"1px 5px",borderRadius:8}}>{cnt}</span>}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div style={{maxWidth:1500,margin:"0 auto",padding:"22px 24px"}}>
        <BriefBox label={`${scopeFlag} ${scopeLabel} Overview`}
          icon={scopeFlag}
          briefKey={scopeKey} briefs={briefs} setBriefs={setBriefs} articles={countryArts}
          loading={briefLoading} setLoading={setBriefLoading} generateBrief={generateBriefUnlimited}/>
        {countryArts.length===0?(
          <div style={{textAlign:"center",padding:"80px 0",fontFamily:"'DM Mono',monospace",color:"#1a2a38",fontSize:13}}>
            {isLoading?<><Dots/> fetching feeds…</>:"no articles — hit refresh"}
          </div>
        ):activeCountry==="ALL"?(
          <div style={{maxWidth:860,margin:"0 auto"}}>{countryArts.map((art,i)=><ArticleCard key={art.id||i} art={art}/>)}</div>
        ):(
          <div style={{columns:"2 520px",columnGap:24}}>
            {sourceGroups.map(({s,arts})=>(
              <div key={s.id} style={{breakInside:"avoid",marginBottom:4}}>
                <div style={{display:"flex",alignItems:"center",gap:7,padding:"9px 0 7px",borderBottom:"1px solid #e8e2d6",marginBottom:1}}>
                  <span style={{fontFamily:"'DM Mono',monospace",fontSize:10,color:"#c0392b",fontWeight:600,letterSpacing:"0.06em"}}>{s.flag} {s.name.toUpperCase()}</span>
                  <span style={{fontSize:10,color:"#888",fontFamily:"'DM Mono',monospace"}}>{arts.length}</span>
                  {lastFetch[s.id]&&<span style={{fontSize:10,color:"#aaa",fontFamily:"'DM Mono',monospace",marginLeft:"auto"}}>{timeAgo(lastFetch[s.id])}</span>}
                </div>
                {arts.map((art,i)=><ArticleCard key={art.id||i} art={art}/>)}
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
