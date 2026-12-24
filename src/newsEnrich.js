// Headline enrichment ("Enrich headlines" in the ··· menu): translation, a one-line
// investor takeaway, sector, price signal and opinion tagging, 15 headlines a call.

import { SIGNAL_CATEGORIES } from "./data/taxonomy.js";
import { callClaude, MODEL_CLASSIFY } from "./api.js";
import { googleTranslate } from "./translate.js";

export async function enrichBatch(articles) {
  if(!articles.length) return [];
  const withTranslations = await Promise.all(articles.map(async a => {
    if (a.lang === "en") return { ...a, _preTranslated: a.title };
    const translated = await googleTranslate(a.title, a.lang);
    return { ...a, _preTranslated: translated };
  }));
  const catCodes = Object.keys(SIGNAL_CATEGORIES).join("|");
  const prompt=`Financial analyst. For each headline return a JSON array (one object per item).
Each item: {"translated":"<English title>","insight":"<one sentence investor takeaway>","sector":"<sector code>","signal":"<signal code>","signalCategory":"<category code>","weaknessContext":<true|false>,"isOpinion":<true|false>,"opinionCategory":"<opinion code>"}
Use EXACTLY the pre-translated title provided — do not re-translate.

Sector codes: FIN=banks/insurance/capital markets, IT=software/hardware/semis, IND=manufacturing/transport/conglomerates, CD=autos/retail/luxury/leisure, CS=food/beverages/household, HC=pharma/biotech/hospitals, EN=oil/gas/renewables, MAT=mining/chemicals/steel, COM=media/telecom/internet platforms, RE=property/REITs, UTL=power/water, MAC=central bank/rates/GDP/trade/FX/fiscal/elections/tariffs, UNK=unclear.

Signal codes (what is the LIKELY SHARE PRICE impact for the named company?):
SP2 = Strong Positive: clear upside catalyst — earnings beat, contract win, buyback, special dividend, M&A target at premium, director buying, turnaround plan by credible new CEO
SP1 = Positive: mild positive — analyst upgrade, dividend raise, new CEO (no distress context), small contract win, partnership, IPO
N  = Neutral: macro/policy news, no direct named-company impact, general market commentary
SN1 = Negative: mild negative — analyst downgrade, minor regulatory query, CFO change, small earnings miss, director selling
SN2 = Strong Negative: clear downside — profit warning, dividend cut, CEO resignation under pressure, regulatory fine, accounting restatement, debt covenant breach, large earnings miss, contract loss

Signal category — pick the SINGLE best code:
${catCodes}

Special management signals:
MGMT_INTERVIEW = CEO/CFO gives interview (set weaknessContext=true if it follows poor results or under pressure)
MGMT_STRATEGY = new strategic direction announced
MGMT_TURNAROUND = explicit turnaround plan after underperformance (set signal=SP2 if new leader, SN1 if incumbent)
MGMT_UNDER_PRESSURE = management defending strategy under analyst/investor/activist pressure (signal=SN1)
MGMT_BUY = director/insider buying own stock (signal=SP2)
MGMT_SELL = director/insider selling own stock (signal=SN1)
ACTIVIST_INVESTOR = activist fund takes stake or pushes for change (signal=SP1)

BIZ_FEATURE = substantive long-form business feature, in-depth company profile, or investigative piece about a company's strategy, operations, competitive dynamics, business model change, or industry transformation — not a routine earnings headline or press release; use signal=N unless the feature reveals a clear positive or negative strategic shift (SP1/SN1)
MARKET_OUTLOOK = interview with or commentary from a fund manager, portfolio manager, investment strategist, sell-side analyst, or expert panel discussing market direction, sector rotation, valuations, or macro fundamentals from an investment perspective — includes "roundtable", "where is the market headed", "outlook" discussions; signal=N

weaknessContext: set to TRUE if the headline mentions or implies the event follows a period of poor results, execution failure, strategic miss, investor pressure, or calls for change. Otherwise false.

isOpinion: set to TRUE if the item argues a viewpoint, interprets events, or takes a stance rather than just reporting them — opinion, commentary, editorial, column, analysis, "big read"/feature, or a stock idea/thesis (e.g. op-eds, "Heard on the Street", Breakingviews, "the case for/against", "why X should…", bull/bear cases, "here's why"). Be inclusive: if a piece reads as interpretation, argument, or a call rather than a straight news report, mark it TRUE. Set FALSE for straight news reporting, earnings results, wire briefs, and routine analyst rating actions.
opinionCategory — if isOpinion is true, pick the SINGLE best code (else use "OTHER"):
MACRO = economy, GDP, inflation, growth, recession, fiscal/monetary outlook
GEO = geopolitics, war, sanctions, trade tensions, cross-border conflict
MKT = markets/trading views — equities, bonds, yields, rallies, selloffs, volatility
INVEST = investing philosophy, portfolio strategy, asset allocation, positioning
COMPANY = opinion focused on a single named company
SECTOR = opinion on a sector/industry as a whole
POLICY = regulation, central-bank policy, elections, legislation, antitrust
OTHER = opinion that fits none of the above

STRICT FACTUAL RULE: Only classify based on what is EXPLICITLY in the headline. Do not infer figures or details not present. When uncertain between two categories, pick the more conservative signal strength.

Return ONLY a valid JSON array, no markdown. ${withTranslations.length} items:
${withTranslations.map((a,i)=>`${i}. ${a._preTranslated}`).join("\n")}`;

  try {
    const text = await callClaude(prompt, 2000, {model:MODEL_CLASSIFY});
    const cleaned = text.replace(/```json|```/g,"").trim();
    return JSON.parse(cleaned);
  } catch { 
    return withTranslations.map(a=>({translated:a._preTranslated, insight:"", sector:"UNK"}));
  }
}
