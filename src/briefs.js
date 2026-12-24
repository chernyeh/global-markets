// Briefs: ranks the articles, asks the model for a briefing, and for long lists
// summarises in chunks first. Used by Breaking, Intel, Opinions and Markets.

import { SIGNAL_META, SIGNAL_CATEGORIES, BRIEF_CATEGORY_WEIGHT, SIGNAL_STRENGTH, BRIEF_COUNTRY_BOOST, BRIEF_COUNTRY_PENALTY, BRIEF_BOOSTED_COUNTRIES, BRIEF_PENALISED_COUNTRIES } from "./data/taxonomy.js";
import { SOURCE_WEIGHTING_NOTE } from "./opinions.js";
import { PROMINENT_SOURCE_IDS, PROMINENT_SOURCE_BOOST } from "./data/sources.js";
import { MARKET_MAP } from "./data/markets.js";
import { BRIEF_FORMAT, BRIEF_RULES, WORLD_FORMAT, WORLD_RULES } from "./prompts.js";
import { mapLimit, callClaude, MODEL_CLASSIFY, MODEL_SYNTHESIZE } from "./api.js";
import { isTopicMuted, briefTopicBoost } from "./topicDials.js";

function briefCountryWeight(country) {
  if (BRIEF_BOOSTED_COUNTRIES.has(country)) return BRIEF_COUNTRY_BOOST;
  if (BRIEF_PENALISED_COUNTRIES.has(country)) return BRIEF_COUNTRY_PENALTY;
  return 1;
}

function briefSourceWeight(a) {
  return PROMINENT_SOURCE_IDS.has(a.sourceId) || PROMINENT_SOURCE_IDS.has(a.originalSourceId)
    ? PROMINENT_SOURCE_BOOST
    : 1;
}

// Semiconductor supply chain, trade policy and geopolitics rank above everything
// else by default; the reader's Focus dials raise, lower or remove each topic's
// boost (src/topicDials.js). Matched on the translated title + description, so
// non-English headlines are covered once translation has run.
const briefTopicWeight = briefTopicBoost;

function briefScore(a, weightCountries=false) {
  const w = BRIEF_CATEGORY_WEIGHT[a.signalCategory] ?? 0;
  const s = SIGNAL_STRENGTH[a.signal] ?? 0;
  const t = a.pubDate ? new Date(a.pubDate).getTime() : (a.fetchedAt || 0);
  const recency = t ? Math.min(0.999, t / Date.now()) : 0; // sub-1 tiebreak
  // Source prominence and priority topics apply in every brief; country
  // weighting stays opt-in.
  const base = (w * 10 + s * 2 + recency) * briefSourceWeight(a) * briefTopicWeight(a);
  return weightCountries ? base * briefCountryWeight(a.country) : base;
}

// Rank by conviction/actionability and drop classified noise (uncategorised neutral,
// non-catalyst items). Unenriched articles (no signalCategory yet) are kept.
// weightCountries is opt-in, used only for the global Intel master brief.
function rankBriefArticles(articles, weightCountries=false) {
  return articles
    .filter(a => {
      if (isTopicMuted(a)) return false; // reader muted this topic on the Focus dials
      if (!a.signalCategory) return true;
      const w = BRIEF_CATEGORY_WEIGHT[a.signalCategory] ?? 0;
      if (w === 0 && (!a.signal || a.signal === "N") && !a.isMicro) return false;
      return true;
    })
    .sort((x, y) => briefScore(y, weightCountries) - briefScore(x, weightCountries));
}

// Format one article line with its signal tag, category, insight and description snippet
// so the model reasons over the pre-classification and content, not the bare headline.
function fmtBriefArticle(a, n) {
  const sig = a.signal && SIGNAL_META[a.signal] ? SIGNAL_META[a.signal].short : "";
  const cat = a.signalCategory && SIGNAL_CATEGORIES[a.signalCategory] ? SIGNAL_CATEGORIES[a.signalCategory].label : "";
  const tag = (sig || cat) ? `[${[sig, cat].filter(Boolean).join(" ")}] ` : "";
  const title = a.translatedTitle || a.title;
  const insight = a.insight ? ` :: ${a.insight}` : "";
  const desc = a.description ? ` :: ${a.description.slice(0, 160)}` : "";
  return `${n}. ${tag}${title} — ${a.source}${insight}${desc}`;
}


// Output-token ceiling for a briefing/synthesis call. Kept well below what an
// 8000-token generation needs so the request completes inside the serverless
// function's 60s limit (Vercel Hobby cap) instead of timing out with a 504.
const BRIEF_MAX_TOKENS = 3000;

// Cap on articles fed into a single briefing/synthesis call, mirroring
// NewsBriefsTab's MASTER_CAP. Uncapped input (e.g. Breaking News at a 24-48h
// window) produces a synthesis prompt large enough to exceed the serverless
// function's 60s limit. Articles are pre-sorted by importance/recency, so the
// top slice keeps the strongest signals.
export const WORLD_BRIEF_CAP = 70;

export async function generateBriefUnlimited(articles, label, coveragePriority=null, maxArticles=null, weightCountries=false) {
  if (!articles.length) return {text:"", articles:[]};

  // Rank by conviction, drop noise, then cap (master brief) — best signals first.
  let ranked = rankBriefArticles(articles, weightCountries);
  if (!ranked.length) ranked = articles.filter(a => !isTopicMuted(a));
  if (!ranked.length) return {text:"", articles:[]};
  if (maxArticles && ranked.length > maxArticles) ranked = ranked.slice(0, maxArticles);
  articles = ranked;
  const sourceArticles = articles;

  const DEFAULT_PRIORITY = "COVERAGE PRIORITY: When two items are equally actionable, prefer US and China, then Europe (UK, Germany, France, Italy, Switzerland, pan-European), then Hong Kong and China company news, then Singapore, Korea, Taiwan, Australia, Israel, Middle East, Iran, then Canada. Give Hong Kong, China and Singapore more weight than Korea. Taiwan IT hardware, semiconductor and electronics supply-chain stories are an exception to this ordering — treat them as top-priority regardless of where Taiwan sits in the list, since they are the read-through on AI capex. Mention Indian stories briefly unless they carry clear global or sector impact.";
  // Always weight summaries toward major publications & newswires, on top of any
  // country-level coverage priority.
  const effectivePriority = `${coveragePriority || DEFAULT_PRIORITY}\n${SOURCE_WEIGHTING_NOTE}`;

  const CHUNK = 25;
  const chunks = [];
  for (let i = 0; i < articles.length; i += CHUNK) chunks.push(articles.slice(i, i + CHUNK));

  // Task framing + format/rules is identical across every call that shares the
  // same coveragePriority (i.e. every per-market group brief, which never pass
  // one) — sent as a cached system block so repeated brief clicks in a session
  // don't re-pay full price for this ~1,400-token block each time.
  if (chunks.length === 1) {
    const system = `You are a buy-side analyst producing an ACTIONABLE Company News Intelligence briefing. Your job is to help decide what to BUY, TRIM, or AVOID — and to surface signals that are ahead of consensus, not generic news.

Each article below is tagged with [SIGNAL CATEGORY] and may include an analyst insight and a description snippet after "::". Use these to judge significance and placement.

Write in this exact format:

${BRIEF_FORMAT}

${BRIEF_RULES(effectivePriority)}`;
    const prompt = `Briefing scope: ${label}

Articles (cite using [REF:N] at end of each bullet, N = article number):
${articles.map((a,i)=>fmtBriefArticle(a,i)).join("\n")}`;
    const text = await callClaude(prompt, BRIEF_MAX_TOKENS, {throwOnError:true, timeoutMs:60000, model:MODEL_SYNTHESIZE, system});
    return {text, articles: sourceArticles, generatedAt: Date.now()};
  }

  // Summarise chunks with bounded concurrency to avoid rate-limit/overload.
  // Individual chunk failures degrade gracefully (empty string, filtered below) —
  // but if EVERY chunk fails, surface the real upstream error (e.g. a bad model
  // ID) instead of a generic "empty_response" so it's actually debuggable.
  const chunkResults = await mapLimit(chunks, 4, async (chunk, ci) => {
    const offset = ci * CHUNK;
    const prompt = `You are a buy-side analyst. For each tagged item below, write ONE sentence: the company or subject, what changed, why it matters, and the implied action (accumulate/trim/watch/avoid). Keep the [CATEGORY] tag at the front of each line and end with the article number in parentheses, e.g. "(article 3)". Prioritise analyst rating changes, management changes, insider/activist signals, management interviews, analyst roundtables and strategic shifts. Flag a macro item only when it reflects a change in regime, trend, or sentiment.
${chunk.map((a,i)=>fmtBriefArticle(a, offset+i)).join("\n")}`;
    try {
      return await callClaude(prompt, 800, {throwOnError:true, model:MODEL_CLASSIFY});
    } catch (e) {
      return { error: e.message };
    }
  });

  const summaries = chunkResults.map(r => typeof r === "string" ? r : "");
  const goodSummaries = summaries.filter(s => s && s.trim());
  if (!goodSummaries.length) {
    const firstErr = chunkResults.find(r => r && r.error)?.error;
    throw new Error(firstErr || "empty_response");
  }

  const synthSystem = `You are a buy-side analyst producing an ACTIONABLE Company News Intelligence briefing from tagged summaries. Help decide what to BUY, TRIM, or AVOID, and surface ahead-of-consensus signals rather than generic news.

Write in this exact format:

${BRIEF_FORMAT}

${BRIEF_RULES(effectivePriority)}
- The summaries carry [CATEGORY] tags and article numbers in parentheses, e.g. "(article 3)" — use those numbers for [REF:N] citations.`;
  const synthPrompt = `Briefing scope: ${label}

Summaries to synthesise:
${goodSummaries.map((s,i)=>`[Chunk ${i+1}]: ${s}`).join("\n")}`;
  const text = await callClaude(synthPrompt, BRIEF_MAX_TOKENS, {throwOnError:true, timeoutMs:60000, model:MODEL_SYNTHESIZE, system:synthSystem});
  return {text, articles: sourceArticles, generatedAt: Date.now()};
}

// ═══════════════════════════════════════════════════════════════════════════════
// WORLD NEWS BRIEFING — for Breaking News Intelligence. A cross-country/segment
// news roundup led by the big macro/geopolitical picture. Unlike the Company
// brief it does NOT filter to company signals — macro and general news are the point.
// ═══════════════════════════════════════════════════════════════════════════════
function fmtWorldArticle(a, n) {
  const m = MARKET_MAP[a.country];
  const geo = m ? `[${m.flag} ${m.label}] ` : (a.country ? `[${a.country}] ` : "");
  const title = a.translatedTitle || a.title;
  const desc = a.description ? ` :: ${a.description.slice(0, 180)}` : "";
  return `${n}. ${geo}${title} — ${a.source}${desc}`;
}


export async function generateWorldBriefing(articles, label, maxArticles=null) {
  if (!articles.length) return {text:"", articles:[]};
  // Preserve the caller's ordering (recency + cross-country breadth); do not
  // re-rank by company signal — macro/general news must stay in.
  let arts = articles;
  if (maxArticles && arts.length > maxArticles) arts = arts.slice(0, maxArticles);
  const sourceArticles = arts;

  const CHUNK = 25;
  const chunks = [];
  for (let i = 0; i < arts.length; i += CHUNK) chunks.push(arts.slice(i, i + CHUNK));

  // Task framing + format/rules never varies by call (label is always
  // "Breaking News") — sent as a cached system block so repeated clicks in a
  // session don't re-pay full price for this ~1,100-token block each time.
  if (chunks.length === 1) {
    const system = `You are a global markets editor writing a ${label} briefing — a concise roundup of what is happening across the world's markets and economies.

Each item below is tagged with its [Country] and may include a description snippet after "::".

Write in this exact format:

${WORLD_FORMAT}

${WORLD_RULES}
- ${SOURCE_WEIGHTING_NOTE}`;
    const prompt = `Items (cite using [REF:N] at end of each bullet, N = item number):
${arts.map((a,i)=>fmtWorldArticle(a,i)).join("\n")}`;
    const text = await callClaude(prompt, BRIEF_MAX_TOKENS, {throwOnError:true, timeoutMs:60000, model:MODEL_SYNTHESIZE, system});
    return {text, articles: sourceArticles, generatedAt: Date.now()};
  }

  // Individual chunk failures degrade gracefully (empty string, filtered below) —
  // but if EVERY chunk fails, surface the real upstream error (e.g. a bad model
  // ID) instead of a generic "empty_response" so it's actually debuggable.
  const chunkResults = await mapLimit(chunks, 4, async (chunk, ci) => {
    const offset = ci * CHUNK;
    const prompt = `You are a global markets editor. For each tagged item below, write ONE sentence: the country/region, what happened, and why it matters for markets or the world. Keep the [Country] tag at the front of each line and end with the item number in parentheses, e.g. "(item 3)". Cover macro, policy, geopolitics, regional and corporate news alike.
${chunk.map((a,i)=>fmtWorldArticle(a, offset+i)).join("\n")}`;
    try {
      return await callClaude(prompt, 800, {throwOnError:true, model:MODEL_CLASSIFY});
    } catch (e) {
      return { error: e.message };
    }
  });

  const summaries = chunkResults.map(r => typeof r === "string" ? r : "");
  const goodSummaries = summaries.filter(s => s && s.trim());
  if (!goodSummaries.length) {
    const firstErr = chunkResults.find(r => r && r.error)?.error;
    throw new Error(firstErr || "empty_response");
  }

  const synthSystem = `You are a global markets editor writing a ${label} briefing from tagged summaries — a concise roundup of what is happening across the world.

Write in this exact format:

${WORLD_FORMAT}

${WORLD_RULES}
- ${SOURCE_WEIGHTING_NOTE}
- The summaries carry [Country] tags and item numbers in parentheses, e.g. "(item 3)" — use those numbers for [REF:N] citations.`;
  const synthPrompt = `Summaries to synthesise:
${goodSummaries.map((s,i)=>`[Chunk ${i+1}]: ${s}`).join("\n")}`;
  const text = await callClaude(synthPrompt, BRIEF_MAX_TOKENS, {throwOnError:true, timeoutMs:60000, model:MODEL_SYNTHESIZE, system:synthSystem});
  return {text, articles: sourceArticles, generatedAt: Date.now()};
}
