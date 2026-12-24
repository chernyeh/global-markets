// News feeds: feed text → article records, scoring for Breaking, and removing duplicates.

import { SOURCES, worldSourceBonus } from "./data/sources.js";
import { callClaude, MODEL_CLASSIFY } from "./api.js";
import { classifyMicro, stripOutletSuffix } from "./utils.js";
import { worldTopicScore } from "./topicDials.js";

// Topic weight comes from the TOPICS registry as adjusted by the reader's Focus
// dials — see src/topicDials.js. Pass d = {} to score with every dial at default.
export function worldScore(a, d) {
  const topicScore = worldTopicScore(a, d);
  const sourceBonus = worldSourceBonus(a);
  const t = a.pubDate ? new Date(a.pubDate).getTime() : (a.fetchedAt || 0);
  const recency = t ? Math.min(0.999, t / Date.now()) : 0;
  return (topicScore + sourceBonus) * 10 + recency;
}

// Feed text (fetched in batches by fetchSources) → article records.
export function parseFeed(text, source) {
  try {
    if (!text || text.length < 100) return [];
    const xml = new DOMParser().parseFromString(text, "text/xml");
    const items = Array.from(xml.querySelectorAll("item"));
    if (!items.length) return [];
    return items.slice(0, source.limit || 10).map(item => {
      const g = t => item.querySelector(t)?.textContent?.trim() || "";
      let title = g("title").replace(/<!\[CDATA\[|\]\]>/g,"").trim();
      title = title.replace(/\s*[-–]\s*\d{8}\s*[-–].*$/,"").trim();
      // Drop a trailing " - Outlet" tag only when it names the outlet, so
      // hyphenated words ("Late-Life") never cut a headline short. Google News
      // names the outlet in <source>; direct feeds are matched on their own name
      // and domain. See stripOutletSuffix in utils.js.
      const srcEl = item.querySelector("source");
      const isGoogleNews = (source.url || "").startsWith("https://news.google.com/");
      title = stripOutletSuffix(title, isGoogleNews
        ? { outlets: [srcEl?.textContent?.trim()], urls: [srcEl?.getAttribute("url") || ""] }
        : { outlets: [source.name, srcEl?.textContent?.trim()], urls: [source.url, srcEl?.getAttribute("url") || ""] });
      if (!title) return null;
      const JUNK_PATTERNS = [
        /\b(award[s]?|recogni[sz]|certif|named one of|best place|top \d+ company|proud to announce|thrilled to|excited to|sponsorship|celebrate[s]?|anniversary)\b/i,
        /\b(why i (bought|sold|own|like)|my top pick|portfolio update|buy the dip|passive income|monthly dividend|drip investing|high yield|income investor|deep dive into|a closer look at|dividend king|dividend aristocrat)\b/i,
        /\b(footballer|scored? \d+ goals?|league table|match(day| report| result)|world cup final|copa (america|libertadores|sudamericana)|AFCON|UEFA|Champions League|Europa League|semi.?final|quarter.?final|grand prix|Formula [1E])\b/i,
        /please complete.*verif/i,
        /tehrantimes pdf/i,
        /verif.*to continue/i,
        /access denied/i,
        /just a moment/i,
        /checking your browser/i,
        /ddos protection/i,
        /cloudflare/i,
        /enable javascript/i,
        /why do i have to complete a captcha/i,
        // Section / landing pages and SEO market-research spam that leak through
        // broad Google News queries (not real articles):
        /latest .{0,40}news\s*(&|and|＆|–|-)\s*headlines/i,
        /^(opinions?|editorials?)\s*,\s*(editorials?|op-?eds?|commentary)/i,
        /\bmarket\s+(size|share)\b.{0,50}(forecast|outlook|20\d\d)/i,
      ];
      if (JUNK_PATTERNS.some(p => p.test(title))) return null;
      const authorEl = item.getElementsByTagName("dc:creator")[0] || item.querySelector("author") || item.querySelector("creator");
      const author = (authorEl?.textContent || "").replace(/<!\[CDATA\[|\]\]>/g,"").replace(/<[^>]+>/g,"").replace(/^\s*by\s+/i,"").trim().slice(0,80);
      return {
        id: btoa(encodeURIComponent(title.slice(0,60))).replace(/[^a-zA-Z0-9]/g,"").slice(0,20),
        title,
        description: g("description").replace(/<[^>]+>/g,"").replace(/<!\[CDATA\[|\]\]>/g,"").trim().slice(0,260),
        author,
        link: g("link")||g("guid"),
        pubDate: g("pubDate")||g("dc:date")||"",
        source: source.name, sourceId: source.id,
        country: source.country, flag: source.flag, lang: source.lang,
        fetchedAt: Date.now(),
        translatedTitle: null, insight: null, sector: null, signal: null, signalCategory: null, weaknessContext: false, duplicateOf: null, isMicro: classifyMicro(title),
        isOpinion: null, opinionCategory: null,
      };
    }).filter(Boolean);
  } catch(e) {
    console.warn("parseFeed error:", source.id, e.message);
    return [];
  }
}

// ── Duplicates: the same story from several outlets counts once ──
const STOP = new Set(["that","this","with","from","have","been","will","were","their","they","about","after","into","over","under","more","also","when","than","just","like","says","said"]);
function fingerprint(t) {
  return (t||"").toLowerCase().replace(/[^\w\s]/g,"").split(/\s+/)
    .filter(w=>w.length>3&&!STOP.has(w)).sort().join(" ");
}
function jaccard(a,b) {
  const sa=new Set(a.split(" ")),sb=new Set(b.split(" "));
  const inter=[...sa].filter(w=>sb.has(w)).length;
  const union=new Set([...sa,...sb]).size;
  return union===0?0:inter/union;
}
function resolveGroup(arts) {
  const src = id => SOURCES.find(s=>s.id===id);
  const free    = arts.filter(a=>!src(a.sourceId)?.paywall);
  const paywalled = arts.filter(a=> src(a.sourceId)?.paywall);
  const byDate = a => a.pubDate ? new Date(a.pubDate).getTime() : (a.fetchedAt||0);
  const pool   = free.length ? free : paywalled;
  const canon  = pool.slice().sort((a,b)=>byDate(b)-byDate(a))[0];
  const paywallSource = paywalled.length
    ? paywalled.slice().sort((a,b)=>byDate(b)-byDate(a))[0].sourceId
    : null;
  const paywallArticle = paywalled.length
    ? paywalled.slice().sort((a,b)=>byDate(b)-byDate(a))[0]
    : null;
  const canonUpdated = {
    ...canon,
    duplicateOf: null,
    originalSourceId: (free.length && paywallSource && !sameFamily(canon.sourceId, paywallSource))
      ? paywallSource
      : (canon.originalSourceId||null),
    originalSourceLink: (free.length && paywallArticle && !sameFamily(canon.sourceId, paywallSource))
      ? (paywallArticle.link || null)
      : (canon.originalSourceLink||null),
  };
  const dupes = arts.filter(a=>a.id!==canon.id).map(a=>({...a,duplicateOf:canon.id}));
  return [canonUpdated, ...dupes];
}
const PUBLISHER_FAMILIES = [
  ["bloomberg","bloomberg2"],
  ["wsj_mkt","wsj2"],
  // CTEE's desk feeds overlap by design — the 即時 overview repeats what the
  // section feeds carry. Identical headlines already collapse on article id;
  // grouping the desks as one publisher applies the tighter fuzzy threshold so
  // a story reworded between desks counts once, not several times.
  ["ctee","ctee_rss","ctee_tech","ctee_industry","ctee_stock","ctee_finance","ctee_world","ctee_semi"],
  ["udn_money","udn_money_rss","udn_money_semi","udn_money_trade"],
  ["ltn_rss","ltn_biz","ltn_world","ltn_ec","ltn_semi"],
  ["wantrich","wantrich_market","wantrich_semi"],
];
function sameFamily(idA, idB) {
  return PUBLISHER_FAMILIES.some(fam=>fam.includes(idA)&&fam.includes(idB));
}
export function localDedup(articles) {
  const seenIds = new Set();
  const uniqueArts = [];
  const exactDupes = [];
  for (const art of articles) {
    if (seenIds.has(art.id)) exactDupes.push({...art, duplicateOf: art.id});
    else { seenIds.add(art.id); uniqueArts.push(art); }
  }
  const seen = [];
  const groupMap = {};
  const posToGroup = {};
  uniqueArts.forEach((art, i) => {
    const fp = fingerprint(art.translatedTitle || art.title);
    const match = seen.find(s => {
      const threshold = sameFamily(art.sourceId, uniqueArts[s.idx]?.sourceId) ? 0.25 : 0.45;
      return jaccard(fp, s.fp) > threshold;
    });
    if (match) {
      if (!groupMap[match.idx]) groupMap[match.idx] = [uniqueArts[match.idx]];
      groupMap[match.idx].push(art);
      posToGroup[i] = match.idx;
    } else {
      seen.push({fp, idx: i});
    }
  });
  const resolvedAtPos = {};
  Object.values(groupMap).forEach(grpArts => {
    const resolved = resolveGroup(grpArts);
    grpArts.forEach((origArt, j) => {
      const match = resolved.find(r => r.sourceId === origArt.sourceId && r.id === origArt.id)
                 || resolved[j];
      const pos = uniqueArts.indexOf(origArt);
      if (pos >= 0) resolvedAtPos[pos] = match;
    });
  });
  const result = uniqueArts.map((art, i) => resolvedAtPos[i] || art);
  return [...result, ...exactDupes];
}
export async function claudeDedup(articles) {
  const candidates=articles.filter(a=>!a.duplicateOf);
  if(candidates.length<3) return articles;
  const prompt=`Identify groups of headlines covering the SAME news story (across languages too).
Return ONLY a JSON array of index arrays e.g. [[0,3],[1,5]]. Only groups of 2+. Empty array [] if none.
${candidates.map((a,i)=>`${i}. [${a.lang}] ${a.translatedTitle||a.title}`).join("\n")}`;
  try {
    const res=await callClaude(prompt,600,{model:MODEL_CLASSIFY});
    const groups=JSON.parse(res.replace(/```json|```/g,"").trim());
    let updated=[...articles];
    groups.forEach(grp=>{
      if(!Array.isArray(grp)||grp.length<2) return;
      const grpArts=grp.map(idx=>candidates[idx]).filter(Boolean);
      if(grpArts.length<2) return;
      const resolved=resolveGroup(grpArts);
      resolved.forEach(a=>{
        const i=updated.findIndex(u=>u.id===a.id);
        if(i!==-1) updated[i]=a;
      });
    });
    return updated;
  } catch { return articles; }
}
