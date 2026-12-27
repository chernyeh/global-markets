// What a feed lists that isn't a story: the outlet's own front page or a section page
// ("Economics - The Guardian"), a stock-quote or author page, a log-in wall, and spam.
// Google News indexes such pages next to the articles, so they arrive as headlines. Pure.

// Words that only ever name a page or a section. A title made of nothing else, once the
// outlet's own name is taken out, names a page; one other word ("Economics of AI"), or a
// number, and it is kept.
const PAGE_WORDS = new Set(`a all an and at by for from in of on our the to with your
  home homepage frontpage front main page pages section sections index archive archives landing official site website online edition
  news newsletter newsletters headline headlines story stories article articles coverage press release releases update updates
  breaking latest live today todays top trending recent daily weekly more most read
  international world global local national regional
  business biz company companies corporate industry industries economy economic economics finance financial market markets
  stock stocks share shares equities bond bonds rates currency currencies forex fx commodity commodities
  politics political technology tech energy property
  opinion opinions editorial editorials op-ed op-eds commentary comment analysis view views column columns columnists report reports insight insights
  video videos audio radio tv podcast podcasts photo photos gallery events calendar
  africa african america american americas asia asian asia-pacific australia australian britain british canada canadian china chinese europe european
  france french germany german india indian italy italian japan japanese korea korean malaysia middle east singapore taiwan uk us usa
  login log sign signin signup up register registration subscribe subscription subscriptions account contact about terms privacy
  aktien borse wirtschaft finanzen nachrichten unternehmen startseite actualites economie bourse accueil notizie economia finanza mercati noticias portada empresas mercados ultimas`
  .split(/\s+/).filter(Boolean));
const CJK_PAGES = new Set(("登入 登錄 登录 會員登入 会员登录 註冊 注册 訂閱 订阅 首頁 首页 主頁 主页 新聞 新闻 即時新聞 即时新闻 最新 最新消息 最新新聞 財經 财经 財經新聞 财经新闻 經濟 经济 國際 国际 兩岸 两岸 " +
  "產業 产业 股市 台股 港股 美股 評論 评论 社論 社论 專欄 专栏 專題 专题 要聞 要闻 ログイン ホーム トップ トップページ ニュース 経済 国際 マーケット 社説 会員登録 로그인 홈 뉴스 경제 국제 증권 금융 오피니언 사설").split(" "));

const PAGE_PATTERNS = [
  /\bnews\s*: read stories by\b/i,                                               // author pages
  /^[^|]{1,24}\|.*\b(overview|stock (price|quote)|share price|quote)s?\b/i,       // "DAX | DAX Overview"
  /\b(stock|share) price\b.{0,30}\b(charts?|quote|history)\b/i,                  // quote pages
  /latest .{0,40}news\s*(&|and|＆|–|-)\s*headlines/i,
  /^(opinions?|editorials?)\s*,\s*(editorials?|op-?eds?|commentary)/i,
  /^(404|page not found|access denied|just a moment|attention required)\b/i,
  /please complete.*verif/i, /verif.*to continue/i, /checking your browser/i, /ddos protection/i, /enable javascript/i, /captcha/i, /tehrantimes pdf/i,
];
const SPAM_PATTERNS = [
  /\bmarket\s+(size|share)\b.{0,50}(forecast|outlook|20\d\d)/i,                                    // market-research sellers
  /\b(gold|silver|petrol|diesel|fuel) (price|rate)s?\b.{0,40}\btoday\b.{0,60}\bcheck\b/i,        // city-by-city price pages
  // Prize-givings, not "awards a contract" or "awards 200MW".
  /\b(excellence|business|press|industry|innovation|bull|politics) awards?\b|\bawards? (20\d\d|honou?r\w*|winners?|ceremony|gala|night|shortlist)\b/i,
  /\b(named one of|best place|top \d+ company|proud to announce|thrilled to|excited to|sponsorship|celebrates?|anniversary)\b/i,
  /\b(why i (bought|sold|own|like)|my top pick|portfolio update|buy the dip|passive income|monthly dividend|drip investing|high.yield (stocks?|dividends?|savings|etfs?|picks?)|income investor|deep dive into|a closer look at|dividend king|dividend aristocrat)\b/i,
  /\b(footballer|scored? \d+ goals?|league table|match(day| report| result)|world cup final|copa (america|libertadores|sudamericana)|AFCON|UEFA|Champions League|Europa League|semi.?final|quarter.?final|grand prix|Formula [1E])\b/i,
];

const plain = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['’‘]/g, "")
  .replace(/[^\p{L}\p{N}-]+/gu, " ").replace(/(^|\s)-+|-+(?=\s|$)/g, "$1").replace(/\s+/g, " ").trim();
const siteName = url => { try { return new URL(url).hostname.toLowerCase().replace(/^(www|rss|feeds?|news|m)\./, "").split(".")[0]; } catch { return ""; } };

// Is this title a page rather than a story? outlets: names it may carry; urls: whose site names count too.
export function isPageTitle(title, { outlets = [], urls = [] } = {}) {
  if (PAGE_PATTERNS.some(p => p.test(title || ""))) return true;
  let t = ` ${plain(title)} `;
  const names = [...outlets.map(plain), ...urls.map(siteName)].flatMap(n => [n, n.replace(/^the /, ""), n.replace(/ (com|co|net|org)$/, "")])
    .filter(n => n.length > 2).sort((a, b) => b.length - a.length);
  for (const n of names) t = t.replaceAll(` ${n} `, " ");
  t = t.trim();
  if (!t || CJK_PAGES.has(t.replace(/\s/g, ""))) return true;
  return t.split(" ").every(w => PAGE_WORDS.has(w));
}

export const isJunkHeadline = (title, where) => isPageTitle(title, where) || SPAM_PATTERNS.some(p => p.test(title));
