// ═══════════════════════════════════════════════════════════════════════════════
// FILINGS FOR YOUR NAMES — what each market's filings feed is, and how to read a title
// ═══════════════════════════════════════════════════════════════════════════════
// Shared by api/_filings.js (which fetches) and src/components/FilingsNames.jsx.
//
// Three markets have a feed per company: the US (SEC EDGAR), Japan (TDnet, through
// a public mirror of its index) and Hong Kong (HKEXnews). Elsewhere the exchanges
// offer no free per-company feed, so the app searches Google News for company
// releases and press reports of announcements, says so on the row, and links the
// official page.

import { MARKETS, suffixOf, coreName } from "./data/watchMarkets.js";

export const DIRECT = {
  "": { id: "sec",  label: "SEC EDGAR", tier: "PRIMARY" },
  T:  { id: "tdnet", label: "TDnet", tier: "PRIMARY", via: "TDnet's own documents, listed through a public mirror of its index (webapi.yanoshin.jp)" },
  HK: { id: "hkex", label: "HKEXnews", tier: "PRIMARY" },
};

const code = t => String(t || "").toUpperCase().replace(/\.[A-Z]{1,3}$/, "");
// The official place to read everything a company has filed.
const OFFICIAL = {
  "": t => ["EDGAR", `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${encodeURIComponent(code(t))}&type=&dateb=&owner=include&count=40`],
  T:  t => ["Disclosures (Nikkei)", `https://www.nikkei.com/nkd/company/disclose/?scode=${code(t)}`],
  HK: () => ["HKEXnews", "https://www1.hkexnews.hk/search/titlesearch.xhtml?lang=en"],
  SI: () => ["SGX announcements", "https://www.sgx.com/securities/company-announcements"],
  L:  () => ["LSE news", "https://www.londonstockexchange.com/news?tab=news-explorer"],
  AX: t => ["ASX", `https://www.asx.com.au/markets/company/${code(t)}`],
  TO: () => ["SEDAR+", "https://www.sedarplus.ca/"],
  PA: () => ["Info-financière", "https://www.info-financiere.gouv.fr/"],
  DE: () => ["Unternehmensregister", "https://www.unternehmensregister.de/"],
  F:  () => ["Unternehmensregister", "https://www.unternehmensregister.de/"],
  MC: () => ["CNMV", "https://www.cnmv.es/"],
  MI: () => ["eMarket Storage", "https://www.emarketstorage.it/en"],
  AS: () => ["AFM registers", "https://www.afm.nl/en/sector/registers"],
  SW: () => ["SIX Exchange Regulation", "https://www.ser-ag.com/en"],
  JK: () => ["IDX", "https://www.idx.co.id/en"],
  TW: () => ["MOPS", "https://mops.twse.com.tw/"], TWO: () => ["MOPS", "https://mops.twse.com.tw/"],
  SS: () => ["SSE", "https://english.sse.com.cn/"], SZ: () => ["CNINFO", "http://www.cninfo.com.cn/"],
  KL: () => ["Bursa Malaysia", "https://www.bursamalaysia.com/market_information/announcements/company_announcement"],
  BK: () => ["SET news", "https://www.set.or.th/en/market/news-and-alert/news"],
  KS: () => ["DART", "https://englishdart.fss.or.kr/"],
};
export const officialPage = t => { const f = OFFICIAL[suffixOf(t)]; if (!f) return null; const [label, url] = f(t); return { label, url }; };

// Words that mark an announcement, per search language (for the Google News search).
const WORDS = {
  en: 'results OR earnings OR dividend OR distribution OR guidance OR "trading update" OR announces OR acquisition OR buyback OR placement OR appoints',
  ja: "決算 OR 業績予想 OR 配当 OR 自社株買い OR 公開買付 OR 適時開示",
  "zh-HK": "公告 OR 業績 OR 回購 OR 股息 OR 配售", "zh-TW": "重大訊息 OR 財報 OR 營收 OR 股利 OR 庫藏股", "zh-CN": "公告 OR 业绩 OR 回购 OR 分红 OR 定增",
  ko: "공시 OR 실적 OR 배당 OR 자사주", th: "งบการเงิน OR กำไร OR ปันผล OR แจ้งตลาด",
  de: "Quartalszahlen OR Ergebnis OR Dividende OR Prognose OR Aktienrückkauf OR Übernahme",
  fr: "résultats OR dividende OR \"chiffre d'affaires\" OR rachat OR acquisition OR communiqué",
  es: "resultados OR dividendo OR previsiones OR recompra OR adquisición", it: "risultati OR dividendo OR ricavi OR buyback OR acquisizione",
  nl: "resultaten OR dividend OR omzet OR overname OR aandeleninkoop", id: 'laporan OR dividen OR "laba bersih" OR RUPS OR akuisisi',
};
export const FILING_DAYS = 60;
// The searches for one name: English, and the home language where that isn't English.
export function searchesFor({ t, n, l, ls, a = [] }, words = WORDS, days = FILING_DAYS) {
  const m = MARKETS[suffixOf(t)] || MARKETS[""];
  const quote = xs => { const u = [...new Set(xs.filter(Boolean))].slice(0, 3).map(x => `"${x.replace(/"/g, "")}"`); return u.length > 1 ? `(${u.join(" OR ")})` : u[0]; };
  const en = m.hl.startsWith("en");
  // Initials (CLAR, MLT) are other companies' tickers too, and in one search with the full
  // name they crowd it out, so they are searched on their own.
  const initials = a.filter(x => /^[A-Z0-9&]{2,5}$/.test(x)), names = a.filter(x => !initials.includes(x));
  const english = [quote([coreName(n), ...names]), initials.length ? quote(initials) : null].filter(Boolean);
  const out = english.map(q => ({ q: `${q} (${words.en}) when:${days}d`, m: en ? m : MARKETS[""], lang: "en" }));
  const local = m.script ? [l, ls] : [coreName(n), ...a];
  if (!en && local.some(Boolean)) out.push({ q: `${quote(local)} (${words[m.hl] || words.en}) when:${days}d`, m, lang: m.hl });
  return out;
}

// ── What a title is about ────────────────────────────────────────────────────
// First match wins, so the ones that change a thesis come first. `key` = shown by default.
export const TYPES = [
  { id: "guidance", label: "Guidance", key: true, re: /profit warning|guidance|outlook|trading update|business update|forecast|prelim|業績予想|予想.{0,8}修正|修正.{0,6}予想|上方修正|下方修正|盈利警告|盈警|盈喜|正面盈利|业绩预告|잠정실적|prognose|gewinnwarnung|prévisions|previsiones/i },
  { id: "results", label: "Results", key: true, re: /\b(results?|earnings|revenue|net profit|first[- ]half|half[- ]year(ly)?|full[- ]year|interim report|quarterly report|annual report|10-[QK]|20-F|40-F|Q[1-4]|DPU)\b|決算|四半期報告|有価証券報告|業績|业绩|營收|营收|財報|财报|실적|งบการเงิน|quartalszahlen|ergebnis|geschäftsbericht|résultats|chiffre d'affaires|resultados|risultati|resultaten|laba bersih|laporan keuangan/i },
  { id: "deal", label: "Deal", key: true, re: /\b(acqui\w*|merger|divest\w*|disposal|sale of|takeover|tender offer|scheme of arrangement|(stake|interest) in|joint venture|privati[sz]ation|spin[- ]?off|\boffer for)\b|公開買付|買収|株式取得|子会社|事業譲渡|資本業務提携|経営統合|合併|收購|收购|出售|私有化|인수|합병|übernahme|offre publique|adquisici|acquisizion|overname|akuisisi/i },
  { id: "capital", label: "Capital raising", key: true, re: /\b(placing|placement|rights issue|preferential offering|public offering|equity (raise|offering|fund raising)|new units|convertible|notes due|bond issue|perpetual|medium term note|S-[13]\b|424B)|新株|第三者割当|社債|転換社債|供股|配售|定增|유상증자|kapitalerhöhung|augmentation de capital|ampliación de capital/i },
  { id: "people", label: "Management", key: true, re: /\b(chief executive|CEO|CFO|chief financial|chair(man|woman|person)?|president|managing director|board changes?|director(ate)? change|resign\w*|appoint\w*|steps? down)\b|代表取締役|役員の異動|役員.{0,8}人事|社長|辞任|人事異動|董事.{0,6}(辭任|委任|辞任)|대표이사|vorstand|directeur général|consejero delegado/i },
  { id: "buyback", label: "Buyback", re: /buy-?backs?|repurchas\w*|own shares|自己株式|自社株|回購|回购|庫藏股|자사주|aktienrückkauf|rachat d'actions|recompra|aandeleninkoop/i },
  { id: "dividend", label: "Dividend", key: true, re: /dividend|distribution|record date|books closure|配当|股息|派息|股利|分红|배당|ปันผล|dividende|dividendo|dividen/i },
  { id: "stake", label: "Stake", re: /\b13[DG]\b|substantial (share|unit)holder|holding\(s\)|major shareholding|大量保有|主要株主|PDMR|director dealing|股權披露/i },
  { id: "meeting", label: "Meeting", re: /\b(AGM|EGM|general meeting|proxy|DEF 14A)\b|株主総会|股東(週年|特別)?大會|주주총회|hauptversammlung|assemblée générale|RUPS/i },
  { id: "other", label: "Other", re: /./ },
];
const BY_ID = Object.fromEntries(TYPES.map(t => [t.id, t]));
// Japanese buyback titles carry the words for a tender offer or a share acquisition, so they are read first.
const OWN_SHARES = /自己株式|自社株/;
const INSIDER = /\b(CEO|CFO|chair\w*|director|founder)\b.{0,40}\b(sells?|sold|buys?|bought)\b.{0,40}\bshares\b/i;
export const typeOf = title => {
  if (INSIDER.test(title)) return "stake";
  const id = TYPES.find(t => t.re.test(title || "")).id;
  return id === "deal" && OWN_SHARES.test(title) ? "buyback" : id;
};
export const typeInfo = id => BY_ID[id] || BY_ID.other;

// SEC 8-K item numbers in plain words → [type, wording].
const ITEMS = {
  "1.01": ["deal", "material agreement signed"], "1.02": ["deal", "material agreement ended"], "1.03": ["guidance", "bankruptcy or receivership"], "1.05": ["other", "cyber-security incident"],
  "2.01": ["deal", "acquisition or disposal completed"], "2.02": ["results", "results released"], "2.03": ["capital", "new debt obligation"], "2.04": ["guidance", "debt acceleration event"],
  "2.05": ["guidance", "restructuring costs"], "2.06": ["guidance", "impairment"], "3.01": ["guidance", "listing-rule notice"], "3.02": ["capital", "unregistered share sale"],
  "4.01": ["people", "auditor changed"], "4.02": ["results", "past accounts can't be relied on"], "5.01": ["deal", "change of control"], "5.02": ["people", "directors or officers changed"],
  "5.03": ["other", "by-laws changed"], "5.07": ["meeting", "shareholder vote results"], "7.01": ["other", "Regulation FD disclosure"], "8.01": ["other", "other events"],
};
const ITEM_ORDER = ["4.02", "1.03", "2.04", "2.06", "2.02", "5.01", "2.01", "5.02", "1.01", "2.05", "3.01", "3.02", "2.03", "1.02", "4.01", "1.05", "5.07", "8.01", "7.01", "5.03"];
const FORMS = { "10-Q": ["results", "Quarterly report"], "10-K": ["results", "Annual report"], "20-F": ["results", "Annual report (foreign issuer)"], "40-F": ["results", "Annual report (Canadian issuer)"],
  "6-K": ["other", "Foreign issuer's report (open it to see what it covers)"], "DEF 14A": ["meeting", "Proxy statement"], "SCHEDULE 13D": ["stake", "5%+ stake notice, active holder"], "SC 13D": ["stake", "5%+ stake notice, active holder"],
  "SCHEDULE 13G": ["stake", "5%+ stake notice, passive holder"], "SC 13G": ["stake", "5%+ stake notice, passive holder"], "S-4": ["deal", "Shares registered for a merger"], "425": ["deal", "Merger communication"],
  "S-3": ["capital", "Shelf registration"], "S-3ASR": ["capital", "Shelf registration"], "S-1": ["capital", "Share offering registration"], "SC TO-T": ["deal", "Tender offer"], "SC TO-I": ["buyback", "Issuer tender offer"],
  "NT 10-Q": ["guidance", "Late quarterly report"], "NT 10-K": ["guidance", "Late annual report"], "SD": ["other", "Conflict-minerals report"], "ARS": ["results", "Annual report to shareholders"] };
// Prospectus supplements, correspondence and the like: many a day at a bank, none of them news.
const ROUTINE = /^(424B\d?|FWP|S-8|S-8 POS|CORRESP|UPLOAD|EFFECT|11-K|13F-.*|POSASR|POS AM|CERT.*|25-NSE|3|4|5|144|D|IRANNOTICE|X-17A-5)(\/A)?$/i;

const tag = (xml, name) => { const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "i")); return m ? m[1].replace(/<!\[CDATA\[|\]\]>/g, "").trim() : ""; };
// EDGAR's company Atom feed → items; null when EDGAR doesn't know the ticker.
export function parseEdgar(xml) {
  if (!/<feed[\s>]/i.test(xml || "")) return null;
  return (xml.match(/<entry>[\s\S]*?<\/entry>/gi) || []).map(e => {
    const form = tag(e, "filing-type") || (e.match(/<category[^>]*term="([^"]+)"/i) || [])[1] || "";
    const base = form.replace(/\/A$/, "");
    if (!form || ROUTINE.test(form)) return null;
    const items = (tag(e, "items-desc").match(/\d\.\d\d/g) || []);
    const top = ITEM_ORDER.find(i => items.includes(i));
    const words = items.filter(i => ITEMS[i]).sort((a, b) => ITEM_ORDER.indexOf(a) - ITEM_ORDER.indexOf(b)).map(i => ITEMS[i][1]);
    const [type, what] = base === "8-K" && top ? [ITEMS[top][0], words.join("; ")] : FORMS[base] || [typeOf(tag(e, "form-name")), tag(e, "form-name")];
    const d = tag(e, "filing-date") || tag(e, "updated").slice(0, 10);
    const link = tag(e, "filing-href") || (e.match(/<link[^>]*href="([^"]+)"/i) || [])[1] || "";
    return d ? { d, ts: Date.parse(tag(e, "updated")) || Date.parse(d), form, type, title: `${form}${what ? `: ${what}` : ""}`, link: link.replace(/&amp;/g, "&"), src: "SEC EDGAR", tier: "PRIMARY" } : null;
  }).filter(Boolean);
}

// The TDnet mirror's JSON → items. Times are Japan's (UTC+9).
export function parseTdnet(json) {
  return (json?.items || []).map(x => x.Tdnet || x).filter(x => x?.title && x.pubdate).map(x => ({
    d: x.pubdate.slice(0, 10), ts: Date.parse(`${x.pubdate.replace(" ", "T")}+09:00`), type: typeOf(x.title), title: x.title, lang: "ja",
    link: String(x.document_url || "").replace(/^https?:\/\/webapi\.yanoshin\.jp\/rd\.php\?/, ""), src: "TDnet", tier: "PRIMARY" }));
}

// HKEXnews title search → items. Dates come as "23/12/2026 16:31", Hong Kong time (UTC+8).
export function parseHkex(json) {
  let rows = json?.result;
  if (typeof rows === "string") { try { rows = JSON.parse(rows); } catch { rows = []; } }
  return (Array.isArray(rows) ? rows : []).map(x => {
    const m = String(x.DATE_TIME || "").match(/(\d{2})\/(\d{2})\/(\d{4}) (\d{2}:\d{2})/);
    if (!m) return null;
    const title = String(x.TITLE || "").replace(/&#x2f;/gi, "/").replace(/&amp;/g, "&").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const kind = String(x.LONG_TEXT || "").replace(/<[^>]+>/g, " ");
    const d = `${m[3]}-${m[2]}-${m[1]}`;
    return { d, ts: Date.parse(`${d}T${m[4]}:00+08:00`), type: typeOf(`${title} ${kind}`), title, link: `https://www1.hkexnews.hk${x.FILE_LINK || ""}`, src: "HKEXnews", tier: "PRIMARY" };
  }).filter(Boolean);
}

// Search results: company releases carried by an exchange or a newswire against press reports.
const RELEASE = /london stock exchange|singapore exchange|\bsgx\b|australian securities exchange|\basx\b|globe ?newswire|pr ?newswire|business ?wire|^newswire|cision|accesswire|eqs[- ]?news|dgap|investegate|listcorp|actusnews|marketscreener.*(release|announce)|hkexnews|tdnet|適時開示/i;
// Commentary about the shares, brokers' notes and lists are news, not announcements…
const COMMENTARY = /\?|price target|target price|\banalysts?\b|\bupgrades?\b|\bdowngrades?\b|\brating\b|outperform|overweight|[‘'“"](buy|hold|sell|add)[’'”"]|fair value|undervalued|overvalued|(dividend|stocks?) to (buy|watch)|dividend (stocks|history|yield)|should you|here['’]?s why|\bwhy\b|\bhow\b|(shares|stock|aktie|saham) (rise|rose|fall|fell|jump|slip|slide|surge|drop|hit|climb|gain|price|today)|portfolio|call transcript|options chain|what to expect|date, time|and more$|estimates?\b|目標株価|レーティング|投資判断|株価|銘柄|目標價|大行|評級|kursziel|analysten|\baktie\b|fakten zur|rumou?r/i;
// …and neither is anything from these outlets, which rewrite or rate shares for a living.
export const FARMS = /motley fool|simply wall|kalkine|traders union|aktiencheck|aktionär|extraetf|zacks|marketbeat|smart investor|beansprout|dollarsandsense|ad hoc news|gurufocus|tracxn|insider monkey|benzinga|stockstory|tipranks|seeking alpha|investorplace|finanznachrichten|wallstreet[- ]online|boerse-online|zonebourse|moomoo|futu|stocktwits|defense world|etf daily/i;
// What a company does in an announcement: the words that follow its name when it is the subject.
const ACTION = /^(announc|report|post(s|ed)?\b|declar|complet|clos(es|ed)|agree|acquir|buy(s|ing)?\b|bought|sell|sold|divest|appoint|names?\b|named|replac|rais|cuts?\b|lower|lift|hike|slash|reaffirm|warn|flags|forecasts|guid|propos|launch|issu|increas|nearly|weigh|pric(es|ed)|redeem|repurchas|start|begin|resum|delay|withdraw|wins?\b|won\b|secur|sign|enter|to\b|in talks|swing|return|book|record|logs|earn|beats?\b|miss|sets?\b|doubl|seek|plan|mull|offer|suspend|halt|q[1-4]\b|[1-4]q|h[12]\b|[12]h|9m|fy|first|second|third|fourth|full|half|nine|net\b|profit|loss|revenue|results|dividend|dpu|distribution|interim|final|special|annual|quarterly|ceo|cfo|chair|board|director|shareholders|unitholders|manager|business update|trading update|notice|update)/i;
const SENIOR = /\b(chief|CEO|CFO|COO|CIO|chair\w*|president|director|board|head of)\b|社長|代表|董事|vorstand|directeur|consejer|direktur/i;
const LEGAL_TAIL = /^(['’]s?|\s+|,|:|\||–|-|\([^)]*\)|\b(incorporated|inc|corporation|corp|company|co|limited|ltd|plc|ag|sa|se|nv|spa|holdings?|group|tbk|berhad|bhd|reit|trust)\b\.?)+/i;
// Is the company the subject of the headline (at its start, or after a short "Source:" lead-in)?
export function subject(title, re, latin) {
  const m = title.match(re);
  if (!m) return false;
  const lead = title.slice(0, m.index);
  // "Update: X …", "PT X …", "Singapore's X …", "Chip maker X …"
  if (lead && !/^[^:|]{0,24}[:|]\s*$|^(PT|Pt)\s+$|^[^:|,]{0,34}(['’]s|\b(bank|lender|maker|giant|telco|group|firm|company|developer|miner|retailer|carrier))\s+$/i.test(lead)) return false;
  return !latin || ACTION.test(title.slice(m.index + m[0].length).replace(LEGAL_TAIL, ""));
}
// "Nestlé" and "Nestle" are one name. Only Latin accents go; Japanese voicing marks stay.
export const plain = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC");
// `re` comes from termRegex over plain() names.
export function fromSearch(it, re, lang) {
  const title = plain(it.title), outlet = it.outlet || "";
  if (!re.test(title) || COMMENTARY.test(title) || FARMS.test(outlet)) return null;
  const release = RELEASE.test(outlet);
  const type = typeOf(title);
  if (type === "other" && !release) return null;
  if (type === "people" && !release && !SENIOR.test(title)) return null;
  if (!subject(title, re, lang === "en")) return null;
  return { d: new Date(it.ts).toISOString().slice(0, 10), ts: it.ts, type, title: it.title, link: it.link, lang: lang === "en" ? undefined : lang, src: outlet || "Google News", tier: release ? "RELEASE" : "PRESS" };
}

// ── Which names file anything ────────────────────────────────────────────────
const FUND = /fund|etf/i;
// Unit trusts and funds without an exchange listing file nothing; a London trust does.
export const files = r => !/^0P/.test(r.ticker) && !(FUND.test(r.assetType || "") && !suffixOf(r.ticker));
export const shortName = r => coreName(String(r.name).replace(/\s*[（(].*$/, ""));
