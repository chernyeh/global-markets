import { LEAD_BANKS } from "./macroLeadBanks.js";

// ═══════════════════════════════════════════════════════════════════════════════
// MACRO MONITOR — central-bank speakers, feeds and outlets (Phase 3)
// ═══════════════════════════════════════════════════════════════════════════════
// Fed: FOMC page, federalreserve.gov/monetarypolicy/fomc.htm (PRIMARY, read 21 Nov and
//   29 Dec 2026). Governors and New York always vote; the other reserve banks take turns
//   (Federal Reserve Act, section 10A): SEATS works out who votes in any year. Boston,
//   St. Louis and Kansas City: names as last known; the page lists only members and alternates.
// ECB: ecb.europa.eu/ecb/decisions/govc (PRIMARY, read 29 Dec 2026) for the Board and all 21
//   national governors. Changes ahead: Laurence Boone takes Isabel Schnabel's seat on 4 Jan
//   2027; Pablo Hernández de Cos succeeds Christine Lagarde on 8 Feb 2027 (Council of the EU,
//   16 Dec 2026); Markus Brunnermeier joins on 1 Jun 2027 as Philip Lane's term ends.
//   National governors vote on a monthly rotation, so no voting note is shown.
// BoJ: Policy Board page, boj.or.jp/en/about/organization/policyboard (PRIMARY, read 22 Nov and
//   29 Dec 2026). All nine vote at every meeting.
//
// weight: how much a statement moves the hawk–dove index (Chair/President 3, vice chairs, NY Fed
//   and chief economist 2, those who vote at the next meeting 1.5, others 1; anyone not listed 0.5).
// from / to: first and last day in office, so a change of guard needs no edit on the day.
// The reader takes the speaker's name and role from the text; this list supplies the full name,
// the weight and the vote.

// Reserve banks that take turns to vote: [a year they vote in, every how many years].
const SEATS = { cle: [2026, 2], chi: [2027, 2], phi: [2026, 3], ric: [2027, 3], bos: [2028, 3],
  dal: [2026, 3], atl: [2027, 3], stl: [2028, 3], min: [2026, 3], sf: [2027, 3], kc: [2028, 3] };
export const votesIn = (r, year) => (r?.seat ? (year - SEATS[r.seat][0]) % SEATS[r.seat][1] === 0 : !!r?.votes);

export const FED_ROSTER = [
  { name: "Warsh",     full: "Kevin Warsh",          role: "Chair",                 weight: 3,   votes: true },
  { name: "Jefferson", full: "Philip Jefferson",     role: "Vice Chair",            weight: 2,   votes: true },
  { name: "Williams",  full: "John Williams",        role: "New York Fed",          weight: 2,   votes: true },
  { name: "Bowman",    full: "Michelle Bowman",      role: "Vice Chair, Supervision", weight: 1.5, votes: true },
  { name: "Waller",    full: "Christopher Waller",   role: "Governor",              weight: 1.5, votes: true },
  { name: "Barr",      full: "Michael Barr",         role: "Governor",              weight: 1.5, votes: true },
  { name: "Cook",      full: "Lisa Cook",            role: "Governor",              weight: 1.5, votes: true },
  { name: "Powell",    full: "Jerome Powell",        role: "Governor",              weight: 1.5, votes: true },
  { name: "Hammack",   full: "Beth Hammack",         role: "Cleveland Fed",         weight: 1,   seat: "cle" },
  { name: "Kashkari",  full: "Neel Kashkari",        role: "Minneapolis Fed",       weight: 1,   seat: "min" },
  { name: "Logan",     full: "Lorie Logan",          role: "Dallas Fed",            weight: 1,   seat: "dal" },
  { name: "Paulson",   full: "Anna Paulson",         role: "Philadelphia Fed",      weight: 1,   seat: "phi" },
  { name: "Goolsbee",  full: "Austan Goolsbee",      role: "Chicago Fed",           weight: 1,   seat: "chi" },
  { name: "Barkin",    full: "Thomas Barkin",        role: "Richmond Fed",          weight: 1,   seat: "ric" },
  { name: "Daly",      full: "Mary Daly",            role: "San Francisco Fed",     weight: 1,   seat: "sf" },
  { name: "Venable",   full: "Cheryl Venable",       role: "Atlanta Fed (interim)", weight: 1,   seat: "atl" },
  { name: "Collins",   full: "Susan Collins",        role: "Boston Fed",            weight: 1,   seat: "bos" },
  { name: "Musalem",   full: "Alberto Musalem",      role: "St. Louis Fed",         weight: 1,   seat: "stl" },
  { name: "Schmid",    full: "Jeffrey Schmid",       role: "Kansas City Fed",       weight: 1,   seat: "kc" },
];

export const ECB_ROSTER = [
  { name: "Lagarde",   full: "Christine Lagarde",    role: "President",             weight: 3, to: "2027-02-07" },
  { name: "de Cos",    full: "Pablo Hernández de Cos", role: "President",          weight: 3, from: "2027-02-08" },
  { name: "Vujčić",    full: "Boris Vujčić",         role: "Vice-President",        weight: 2 },
  { name: "Lane",      full: "Philip Lane",          role: "Chief Economist",       weight: 2, to: "2027-05-31" },
  { name: "Schnabel",  full: "Isabel Schnabel",      role: "Executive Board",       weight: 1.5, to: "2027-01-03" },
  { name: "Boone",     full: "Laurence Boone",       role: "Executive Board",       weight: 1.5, from: "2027-01-04" },
  { name: "Cipollone", full: "Piero Cipollone",      role: "Executive Board",       weight: 1.5 },
  { name: "Elderson",  full: "Frank Elderson",       role: "Executive Board",       weight: 1.5 },
  { name: "Brunnermeier", full: "Markus Brunnermeier", role: "Executive Board",     weight: 1.5, from: "2027-06-01" },
  { name: "Nagel",     full: "Joachim Nagel",        role: "Germany",               weight: 1.5 },
  { name: "Moulin",    full: "Emmanuel Moulin",      role: "France",                weight: 1.5 },
  { name: "Panetta",   full: "Fabio Panetta",        role: "Italy",                 weight: 1.5 },
  { name: "Escrivá",   full: "José Luis Escrivá",    role: "Spain",                 weight: 1.5 },
  { name: "Sleijpen",  full: "Olaf Sleijpen",        role: "Netherlands",           weight: 1 },
  { name: "Rehn",      full: "Olli Rehn",            role: "Finland",               weight: 1 },
  { name: "Kocher",    full: "Martin Kocher",        role: "Austria",               weight: 1 },
  { name: "Wunsch",    full: "Pierre Wunsch",        role: "Belgium",               weight: 1 },
  { name: "Makhlouf",  full: "Gabriel Makhlouf",     role: "Ireland",               weight: 1 },
  { name: "Kazāks",    full: "Mārtiņš Kazāks",       role: "Latvia",                weight: 1 },
  { name: "Šimkus",    full: "Gediminas Šimkus",     role: "Lithuania",             weight: 1 },
  { name: "Kaasik",    full: "Ülo Kaasik",           role: "Estonia",               weight: 1 },
  { name: "Kažimír",   full: "Peter Kažimír",        role: "Slovakia",              weight: 1 },
  { name: "Dolenc",    full: "Primož Dolenc",        role: "Slovenia",              weight: 1 },
  { name: "Žigman",    full: "Ante Žigman",          role: "Croatia",               weight: 1 },
  { name: "Santos Pereira", full: "Álvaro Santos Pereira", role: "Portugal",        weight: 1 },
  { name: "Stournaras", full: "Yannis Stournaras",   role: "Greece",                weight: 1 },
  { name: "Radev",     full: "Dimitar Radev",        role: "Bulgaria",              weight: 1 },
  { name: "Patsalides", full: "Christodoulos Patsalides", role: "Cyprus",           weight: 1 },
  { name: "Demarco",   full: "Alexander Demarco",    role: "Malta",                 weight: 1 },
  { name: "Reinesch",  full: "Gaston Reinesch",      role: "Luxembourg",            weight: 1 },
];

export const BOJ_ROSTER = [
  { name: "Ueda",    full: "Ueda Kazuo",      role: "Governor",        weight: 3,  aliases: ["植田"] },
  { name: "Uchida",  full: "Uchida Shinichi", role: "Deputy Governor", weight: 2,  aliases: ["内田"] },
  { name: "Himino",  full: "Himino Ryozo",    role: "Deputy Governor", weight: 2,  aliases: ["氷見野"] },
  { name: "Takata",  full: "Takata Hajime",   role: "Board member",    weight: 1.5, aliases: ["高田"] },
  { name: "Tamura",  full: "Tamura Naoki",    role: "Board member",    weight: 1.5, aliases: ["田村"] },
  { name: "Koeda",   full: "Koeda Junko",     role: "Board member",    weight: 1.5, aliases: ["小枝"] },
  { name: "Masu",    full: "Masu Kazuyuki",   role: "Board member",    weight: 1.5, aliases: ["増一行", "増委員"] },
  { name: "Asada",   full: "Asada Toichiro",  role: "Board member",    weight: 1.5, aliases: ["浅田"] },
  { name: "Sato",    full: "Sato Ayano",      role: "Board member",    weight: 1.5, aliases: ["佐藤綾野"] },
];
export const ROSTERS = { fed: FED_ROSTER, ecb: ECB_ROSTER, boj: BOJ_ROSTER };
// What a bank's own decision, statement or minutes are filed under: not one more official.
export const COMMITTEES = ["FOMC", "Governing Council", "Policy Board", "Committee"];
export const BANK_NAME = { fed: "Fed", ecb: "ECB", boj: "BoJ", ...Object.fromEntries(LEAD_BANKS.map(b => [b.id, b.name])) };
export const BANK_OUTLET = { fed: "Federal Reserve", ecb: "ECB", boj: "Bank of Japan", ...Object.fromEntries(LEAD_BANKS.map(b => [b.id, b.full])) };

const GN = (q, hl = "en-US", gl = "US", ceid = "US:en") =>
  `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=${hl}&gl=${gl}&ceid=${ceid}`;
const names = list => list.map(p => (/ /.test(p.name) ? `"${p.name}"` : p.name)).join(" OR ");

const MAJOR = "(site:reuters.com OR site:bloomberg.com OR site:cnbc.com OR site:ft.com)";

// Which of the other banks a headline or a BIS entry is about.
const WHO = [["rbnz", /\bRBNZ\b|Reserve Bank of New Zealand/i], ["rba", /\bRBA\b|Reserve Bank of Australia/i], ["boe", /\bBoE\b|Bank of England/i], ["boc", /\bBoC\b|Bank of Canada/i],
  ["riks", /Riksbank/i], ["norges", /Norges Bank/i], ["snb", /\bSNB\b|Swiss National Bank/i], ["bok", /\bBOK\b|Bank of Korea/i], ["mas", /\bMAS\b|Monetary Authority of Singapore/],
  ["bcb", /\bCopom\b|Central Bank of Brazil|Banco Central do Brasil|Brazil(ian)?('s|’s)? central bank/i]];
export const bankOf = text => WHO.find(([, re]) => re.test(text))?.[0] || null;
// Whose speech a BIS entry is, from "Speech by Mr X, Governor of the Y, at …": null when the
// speaker sets no rates we follow, or the bank's own feed has it already.
const NATIONAL = new RegExp(`(${ECB_ROSTER.filter(r => !/Board|President|Economist/.test(r.role)).map(r => r.full).join("|")}), (Governor|President)\\b`);
function bisBank(text) {
  if (/Board of Governors of the Federal Reserve|(Board|President) of the European Central Bank/.test(text)) return null;
  if (/President[^,]* of the Federal Reserve Bank of/.test(text)) return "fed";
  if (NATIONAL.test(text)) return "ecb";
  const b = bankOf(text);
  return ["rba", "snb", "bok", "mas", "bcb"].includes(b) ? b : null;
}
// Speeches and notices about something other than rates, by their titles.
const OTHER_BUSINESS = /payment|tokeni[sz]|stablecoin|supervis|regulat|insur(er|ance)|bank ?notes?|cyber|appoint|data and analytics|reserve assets|money market|^(Media Availability|Speech|Press Conference):/i;

// kind "official": the bank's own site — the text is fetched and read in full (PDFs
// excepted). kind "news": headlines and summaries only. keep / skip: titles to read, titles to
// leave out. bankOf: the feed covers several banks, so each item says which (null = leave out).
export const SPEECH_FEEDS = [
  { id: "fed_speeches",  bank: "fed", kind: "official", url: "https://www.federalreserve.gov/feeds/speeches.xml" },
  { id: "fed_testimony", bank: "fed", kind: "official", url: "https://www.federalreserve.gov/feeds/testimony.xml" },
  { id: "fed_monetary",  bank: "fed", kind: "official", url: "https://www.federalreserve.gov/feeds/press_monetary.xml" },
  { id: "ecb_press",     bank: "ecb", kind: "official", url: "https://www.ecb.europa.eu/rss/press.html" },
  { id: "fed_news_a", bank: "fed", kind: "news", url: GN(`(${names(FED_ROSTER.slice(0, 8))}) Fed rates when:7d`) },
  { id: "fed_news_b", bank: "fed", kind: "news", url: GN(`(${names(FED_ROSTER.slice(8))}) Fed rates when:7d`) },
  // The same people in the outlets that count: the plain queries above and below often bring a
  // smaller outlet's version of a Reuters or Bloomberg story first.
  { id: "fed_major", bank: "fed", kind: "news", url: GN(`(${names(FED_ROSTER.slice(8))}) Fed ${MAJOR} when:7d`) },
  { id: "ecb_major", bank: "ecb", kind: "news", url: GN(`(${names(ECB_ROSTER.filter(r => r.weight <= 1.5 && !r.from).slice(0, 17))}) ECB ${MAJOR} when:7d`) },
  { id: "ecb_news_en", bank: "ecb", kind: "news", url: GN(`(${names(ECB_ROSTER.slice(0, 13))}) ECB rates when:7d`) },
  { id: "ecb_news_b",  bank: "ecb", kind: "news", url: GN(`(${names(ECB_ROSTER.slice(13, 27))}) ECB rates when:7d`) },
  // Local-language press, where Governing Council members often speak first.
  { id: "ecb_news_de", bank: "ecb", kind: "news", lang: "de", url: GN("(Nagel OR Schnabel OR Lane OR Lagarde) EZB Zinsen when:7d", "de", "DE", "DE:de") },
  { id: "ecb_news_fr", bank: "ecb", kind: "news", lang: "fr", url: GN("(Moulin OR Boone OR Lagarde OR Lane) BCE taux when:7d", "fr", "FR", "FR:fr") },
  { id: "ecb_news_it", bank: "ecb", kind: "news", lang: "it", url: GN("(Panetta OR Cipollone OR Lagarde) BCE tassi when:7d", "it", "IT", "IT:it") },
  { id: "ecb_news_es", bank: "ecb", kind: "news", lang: "es", url: GN("(Escrivá OR \"de Cos\" OR Lagarde OR Lane) BCE tipos when:7d", "es", "ES", "ES:es") },
  // BoJ: the bank's English "What's new" feed carries speeches, Diet statements,
  // policy statements and the Summary of Opinions among statistics releases — keep those only.
  { id: "boj_official", bank: "boj", kind: "official", url: "https://www.boj.or.jp/en/rss/whatsnew.xml",
    keep: /Speech|Statement|Remarks|Summary of Opinions|Monetary Policy|Guideline for Money Market|Outlook for Economic Activity|Press Conference|Minutes of the Monetary/i },
  { id: "boj_news_en", bank: "boj", kind: "news", url: GN(`(${names(BOJ_ROSTER.slice(0, 6))}) BOJ rates when:7d`) },
  // Japanese press first: board members' remarks and "sources say" pieces often appear in Nikkei, Jiji or Kyodo before English wires.
  { id: "boj_news_ja", bank: "boj", kind: "news", lang: "ja", url: GN("(植田 OR 内田 OR 氷見野 OR 高田 OR 田村 OR 小枝 OR 浅田) 日銀 利上げ when:7d", "ja", "JP", "JP:ja") },

  // The other banks (src/data/macroLeadBanks.js): their own feeds where they carry the texts.
  { id: "boe_speeches", bank: "boe", kind: "official", skip: OTHER_BUSINESS, url: "https://www.bankofengland.co.uk/rss/speeches" },
  { id: "boe_news",     bank: "boe", kind: "official", keep: /^Bank Rate|^Transcript of/i, url: "https://www.bankofengland.co.uk/rss/news" },
  { id: "boc_speeches", bank: "boc", kind: "official", skip: OTHER_BUSINESS, url: "https://www.bankofcanada.ca/content_type/speeches/feed/" },
  { id: "boc_press",    bank: "boc", kind: "official", keep: /policy rate|overnight rate|deliberations/i, url: "https://www.bankofcanada.ca/content_type/press-releases/feed/" },
  { id: "rbnz_news",    bank: "rbnz", kind: "official", keep: /\bOCR\b|Official Cash Rate|monetary policy|inflation|economic outlook/i, url: "https://www.rbnz.govt.nz/feeds/news" },
  { id: "riks_speeches", bank: "riks", kind: "official", skip: OTHER_BUSINESS, url: "https://www.riksbank.se/en-gb/rss/speeches/" },
  { id: "riks_press",   bank: "riks", kind: "official", keep: /policy rate|minutes of the monetary/i, url: "https://www.riksbank.se/en-gb/rss/press-releases/" },
  { id: "norges_speeches", bank: "norges", kind: "official", skip: OTHER_BUSINESS, url: "https://www.norges-bank.no/en/rss-feeds/Speeches---Norges-Bank/" },
  // The BIS collects speeches from every central bank, a day or more after they are given: the
  // regional Feds' presidents, the euro area's national governors, and the banks above that have
  // no feed of their own worth reading.
  { id: "bis_speeches", kind: "official", skip: OTHER_BUSINESS, bankOf: bisBank, url: "https://www.bis.org/doclist/cbspeeches.rss" },
  { id: "others_news_a", kind: "news", bankOf, url: GN("(BoE OR \"Bank of England\" OR \"Bank of Canada\" OR RBA OR RBNZ) (governor OR policymaker OR deputy) rates when:7d") },
  { id: "others_news_b", kind: "news", bankOf, url: GN("(Riksbank OR \"Norges Bank\" OR SNB OR \"Bank of Korea\" OR Copom OR \"Monetary Authority of Singapore\") (governor OR policymaker OR minutes) when:14d") },
];

// Outlets whose reports count toward the hawk–dove index. Anything else is
// shown, tagged SECONDARY-unverified, and left out of the index (aggregators
// and SEO sites rewrite wire stories, sometimes wrongly).
// Currency-market newswires that relay officials' headlines, in the order they are preferred
// when no trusted outlet has the remarks: shown, never counted.
export const RELAYS = ["investingLive", "ForexLive", "Newsquawk", "FXStreet", "Forex Factory", "Econostream", "Investing.com", "TradingView", "Kitco"];
export const TRUSTED_OUTLETS = [
  "Reuters", "Bloomberg", "CNBC", "Financial Times", "Wall Street Journal", "WSJ", "MNI", "Market News", "Associated Press", "AP News",
  "The Hill", "Fortune", "Barron's", "MarketWatch", "Axios", "Politico", "Yahoo Finance", "Fox Business",
  "Börsen-Zeitung", "Handelsblatt", "Frankfurter Allgemeine", "FAZ", "Süddeutsche", "Der Spiegel", "Die Zeit", "Tagesschau", "ARD", "ZDF", "Presseportal", "dpa",
  "Les Echos", "Le Monde", "Le Figaro", "L'Agefi", "BFM", "La Tribune", "AFP",
  "Il Sole 24 Ore", "Corriere della Sera", "la Repubblica", "ANSA", "Milano Finanza",
  "Expansión", "El País", "Cinco Días", "El Economista", "Europa Press",
  "Het Financieele Dagblad", "Irish Times", "Kathimerini",
  // Chinese-language and regional outlets for the US–China / rare-earth evidence (signal 9)
  "Xinhua", "新华", "人民日报", "人民网", "Caixin", "财新", "第一财经", "Yicai", "21世纪经济报道", "证券时报", "央视", "CCTV", "China Daily",
  "South China Morning Post", "SCMP", "Nikkei", "日本経済新聞",
  // Japanese outlets for the BoJ tracker
  "日経", "時事通信", "時事ドットコム", "Jiji", "共同通信", "Kyodo", "NHK", "朝日新聞", "読売新聞", "毎日新聞", "産経新聞", "ロイター", "ブルームバーグ",
  "Japan Times", "東洋経済", "QUICK",
];

// News queries behind the evidence suggestions for the manual signals.
export const EVIDENCE_QUERIES = {
  s6:  [GN("Treasury quarterly refunding coupon auction sizes when:30d")],
  s9:  [GN("US China trade truce rare earth export controls when:14d"),
        GN("稀土 出口管制 商务部 when:14d", "zh-CN", "CN", "CN:zh-Hans")],
  s15: [GN("(Microsoft OR Alphabet OR Amazon OR Meta) capex 2027 guidance when:21d")],
};

export const STANCE = {
  2:  { label: "hawkish",      short: "▲▲", color: "#c0392b" },
  1:  { label: "leans hawkish", short: "▲",  color: "#b84a00" },
  0:  { label: "neutral",      short: "◆",  color: "#888" },
  "-1": { label: "leans dovish", short: "▼",  color: "#3a6080" },
  "-2": { label: "dovish",     short: "▼▼", color: "#1f4e79" },
};
