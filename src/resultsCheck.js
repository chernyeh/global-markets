// ═══════════════════════════════════════════════════════════════════════════════
// RESULTS CHECK — Rule 10 at stock level: good results that fail to lift the shares
// ═══════════════════════════════════════════════════════════════════════════════
// Pure logic, shared by api/_results.js (which fetches) and the browser.
//
// 1. Which way did the results go? Read from press headlines that name the company as
//    their subject: guidance raised or cut counts 2, a beat or miss against consensus 1.5,
//    profit up or down on the year 1. There is no free consensus feed for these markets,
//    so "good" often means "up on the year", not "above expectations": the basis is shown.
// 2. What did the shares do? The close before the results to the close of the session
//    after them, against the home index over the same sessions.
//
// Verdicts: failed (good news, 2pp or more behind the index) · flat (good news, the shares
// didn't rise, though no 2pp gap to the index) · lifted · shrugged (bad news, 2pp or more ahead: a bottoming marker) ·
// held (bad news, no worse than the index) · hurt · mixed · unread (no headline says which way).

import { suffixOf } from "./data/watchMarkets.js";
import { subject, plain, FARMS } from "./filings.js";

export const RESULTS_DAYS = 125;   // a quarter plus a month, so one report is always in view
export const FAIL_PP = 2;          // the Watchlist Screen's own threshold (RADAR_RULES.r10pp)
const DAY = 86400000;

export const RESULT_WORDS = {
  en: 'results OR earnings OR profit OR "net income" OR revenue OR guidance OR DPU OR EBITDA',
  ja: "決算 OR 純利益 OR 営業利益 OR 増益 OR 減益 OR 上方修正 OR 下方修正",
  "zh-HK": "業績 OR 純利 OR 盈利 OR 溢利 OR 盈喜 OR 盈警", "zh-TW": "財報 OR 淨利 OR EPS OR 營收 OR 獲利", "zh-CN": "业绩 OR 净利润 OR 营收 OR 预增 OR 预减",
  ko: "실적 OR 영업이익 OR 순이익 OR 매출", th: "กำไร OR งบการเงิน OR ผลประกอบการ",
  de: "Quartalszahlen OR Gewinn OR Umsatz OR Prognose OR Ergebnis", fr: "résultats OR bénéfice OR \"chiffre d'affaires\" OR prévisions",
  es: "resultados OR beneficio OR ingresos OR previsiones", it: "risultati OR utile OR ricavi OR guidance", nl: "resultaten OR winst OR omzet", id: 'laba OR pendapatan OR "laporan keuangan"',
};

// ── Direction of one headline ────────────────────────────────────────────────
// Not a report of results: previews, transcripts, price moves, stock tips, event notices.
const NOISE = /\?|^(catch up|morning|daily|evening|weekly|the week|today)\b[^:]{0,25}:|round-?up\b|live updates|price target|target price|\banalysts?\b(?!['’]? (estimates|expectations|forecasts))|\b(up|down)grades?\b.{0,20}(rating|to (buy|sell|hold|neutral|overweight|underweight))|\brating\b|(shares|stock|aktie|saham)\b|transcript|what to expect|preview|ahead of (its |the )?(q\d|results|earnings)|(to|will) (report|release|announce|post|publish)|(results|earnings) (date|call|schedule|today|on )|conference call|webcast|expected to|(likely|set) to|should you|\bwhy\b|\bhow\b|here['’]?s|株価|目標株価|銘柄|目標價|大行|評級|目标价|评级|\baktie\b|kursziel/i;
const METRIC = {
  profit: /\b(profits?|earnings|net income|income|EPS|DPU|distribution per unit|distributable income|EBITDA|EBIT|PATMI|NPI|bottom line|beneficios?|utile|winst|laba)\b|bénéfices?|gewinn|ergebnis|利益|純利|淨利|净利|盈利|溢利|獲利|获利|이익|영업익|실적|กำไร/gi,
  sales: /\b(revenues?|sales|turnover|ingresos|ricavi|omzet|pendapatan)\b|umsatz|chiffre d'affaires|売上|營收|营收|매출|รายได้/gi,
};
const UP = /\b(up|rises?|rising|rose|jump(s|ed)?|surge[sd]?|soar(s|ed)?|climb(s|ed)?|grows?|grew|growth|gains?|higher|increase[sd]?|doubles?|doubled|triples?|tripled|record|improve[sd]?|expand(s|ed)?|advance[sd]?|rebound(s|ed)?|strong(er)?|leaps?|swells?|steig\w*|wächst|springt|legt\b.{0,12}\bzu|hausse|progress\w*|bond(it|issent)|croissance|sube|crece|aument\w*|cresc\w*|cresce|stijg\w*|naik|tumbuh|melonjak)\b|増|伸び|最高益|黒字|增|升|漲|涨|成長|成长|新高|翻倍|扭虧|扭亏|증가|급증|상승|늘|흑자|최대|최고|เพิ่ม|เติบโต|พุ่ง/gi;
const DOWN = /\b(down|falls?|falling|fell|drops?|dropped|slump(s|ed)?|plunge[sd]?|slid(es?)?|declin(e|es|ed|ing)|lower|shrinks?|shrank|sinks?|sank|tumble[sd]?|dips?|dipped|halve[sd]?|weak(er)?|slip(s|ped)?|eases?|eased|contract(s|ed)|sink(t|en)|fällt|bricht|rückgang|baisse|recul\w*|chute\w*|repli|cae|baja|cala|calo|scende|daalt|daling|turun|anjlok|merosot)\b|減|赤字|落ち込|跌|降|减|虧|亏|감소|급감|하락|줄|적자|ลด|ขาดทุน/gi;
// No clear direction: flat, or growing more slowly.
const FLAT = /\b(flat\w*|unchanged|steady|stable|little changed|stagn\w*|growth (slow|stall|cool|eas|moderat|decelerat)\w*|slow(er|ing) growth)\b|横ばい|持平|無增長|无增长|鈍化|放緩|放缓|보합|둔화/i;
// Monthly sales, which Taiwan-listed companies and some retailers publish, are not a results report.
const MONTHLY = /\d{1,2}\s?月(份)?(合併|自結)?(營收|营收)|\bmonthly (revenue|sales)|\b(january|february|march|april|may|june|july|august|september|october|november|december) (revenue|sales)\b|月次|既存店|\d{1,2}月の.{0,10}売上/i;
const QUARTER = /\b(Q[1-4]|[1-4]Q|[12]H|H[12]|9M|EPS|quarter(ly)?|half|full[- ]year|annual|results|earnings|profit)\b|季|財報|财报|淨利|獲利|盈餘|上半年|全年/i;
// Words that would read as a direction but describe costs or people.
const ASIDE = /(原価|コスト|費用|경비|비용)[^\s、。]{0,3}(低減|削減|減|절감)|\b(step\w*|break\w*|shut\w*|crack\w*) down\b|\b(cost|job|staff|headcount|rate) \w*(cut|reduc|declin|drop|lower)\w*/gi;
const LOSS_LESS = /\b(narrow|cut|shrink|reduc|trim|halv)\w*\b.{0,25}\bloss(es)?\b|\bloss(es)?\b.{0,25}\b(narrow|shrink|shrank|shrunk|reduc|halv)\w*|(returns?|back|swings?|swung|turns?) (to|into) (the black|a? ?(net |quarterly |first[- ]half )?profit)|赤字.{0,4}縮小|黒字(転換|化|に)|扭虧|扭亏|흑자/i;
const LOSS_MORE = /\bloss(es)?\b.{0,25}\b(widen|deepen|grow|bigger|balloon)\w*|\b(widen|deepen|bigger|wider)\w*\b.{0,20}\bloss|(swings?|swung|falls?|slips?|slumps?|sinks?) (to|into) (the red|a? ?(net |quarterly |first[- ]half )?loss)|\b(posts?|reports?|books?|logs?)\b.{0,30}\b(net |quarterly |annual )?loss\b|赤字.{0,4}(拡大|転落)|最終赤字|轉虧|转亏|預虧|预亏|적자/i;
const BEAT = /\b(beats?|beating|tops?|topped|exceed(s|ed|ing)?|surpass\w*|outpac\w*|above|ahead of)\b.{0,45}\b(estimates?|expectations?|forecasts?|consensus|expected|street|views?)\b|\bbetter[- ]than[- ](expected|forecast|estimated)|(estimates?|expectations?|forecasts?|consensus) (beat|topped|exceeded)|予想を?上回|超預期|超预期|勝預期|優於預期|예상.{0,4}(상회|웃돌)|über (den )?erwartungen|übertrifft|dépasse\w* les attentes|supera las (previsiones|expectativas)|sopra le attese|batte le attese/i;
const MISS = /\b(miss(es|ed)?|below|lags?|trails?|falls? short|fell short|short of)\b.{0,45}\b(estimates?|expectations?|forecasts?|consensus|expected|street|views?)\b|\b(worse|weaker|lower|less)[- ]than[- ](expected|forecast|estimated)|(estimates?|expectations?|forecasts?|consensus) missed|予想を?下回|不及預期|不及预期|遜預期|遜於預期|低於預期|低于预期|예상.{0,4}(하회|밑돌)|unter (den )?erwartungen|verfehlt|sous les attentes|inférieurs? aux attentes|sotto le attese/i;
const GUIDE = "(guidance|outlook|forecasts?|full[- ]year (view|target|estimate)|(profit|earnings|revenue|sales|growth|production) (targets?|view|forecast))";
const GUIDE_UP = new RegExp(`\\b(rais\\w*|lift\\w*|hik\\w*|upgrad\\w*|boost\\w*|ups|upped|increas\\w*|higher)\\b.{0,45}\\b${GUIDE}\\b|\\b${GUIDE}\\b.{0,20}\\b(raised|lifted|upgraded|increased|hiked|boosted)\\b|positive profit alert|上方修正|上振れ|盈喜|正面盈利|預增|预增|調升.{0,6}(財測|展望)|(hebt|erhöht).{0,30}prognose|relève.{0,30}(prévisions|objectifs)|(eleva|mejora).{0,30}(previsiones|guía)|alza.{0,20}(guidance|stime)`, "i");
const GUIDE_DOWN = new RegExp(`\\b(cuts?|cutting|lower(s|ed)?|slash\\w*|trim\\w*|downgrad\\w*|reduc\\w*|withdraw\\w*|scrap\\w*|pulls?)\\b.{0,45}\\b${GUIDE}\\b|\\b${GUIDE}\\b.{0,20}\\b(cut|lowered|slashed|trimmed|downgraded|reduced|withdrawn)\\b|profit warning|warns? (of|on|that).{0,40}(profit|earnings|loss|revenue|results)|下方修正|下振れ|盈警|盈利警告|預減|预减|調降.{0,6}(財測|展望)|(senkt|kappt).{0,30}prognose|gewinnwarnung|abaisse.{0,30}(prévisions|objectifs)|avertissement sur (les )?résultats|taglia.{0,20}(guidance|stime)`, "i");
const PERIOD = /\b(Q[1-4]|[1-4]Q|[12]H|H[12]|9M|FY ?\d*|first|second|third|fourth|half|full|quarter(ly)?|annual|interim|results?)\b|決算|四半期|期|業績|业绩|財報|财报|季|실적|분기|ไตรมาส/i;

const hits = (re, s) => [...s.matchAll(re)].map(m => [m.index, m.index + m[0].length]);
const gap = (a, b) => (a[0] >= b[1] ? a[0] - b[1] : b[0] >= a[1] ? b[0] - a[1] : 0);
// The direction word closest to a metric, within 45 characters; a tie goes to the one after it.
function near(title, metric) {
  const ms = hits(metric, title);
  let best = null;
  for (const [dir, re] of [[1, UP], [-1, DOWN]]) for (const h of hits(re, title)) for (const m of ms) {
    const g = gap(m, h) + (h[0] < m[0] ? 0.5 : 0);
    if (g <= 45 && (!best || g < best.g)) best = { g, dir };
  }
  return best?.dir || 0;
}
// → { guide, beat, yoy } each −1 / 0 / +1, or null when the headline isn't about results.
export function readHeadline(raw) {
  const title = plain(raw).replace(ASIDE, " ");
  if (NOISE.test(title) || MONTHLY.test(title)) return null;
  // "Raises profit forecast despite lower sales outlook": the first one said is the news.
  const up = title.search(GUIDE_UP), down = title.search(GUIDE_DOWN);
  const guide = up < 0 && down < 0 ? 0 : down < 0 || (up >= 0 && up <= down) ? 1 : -1;
  const beat = MISS.test(title) ? -1 : BEAT.test(title) ? 1 : 0;
  // A raised forecast's own words ("raises profit forecast") are not growth on the year.
  let yoy = 0;
  if (LOSS_LESS.test(title)) yoy = 1;
  else if (LOSS_MORE.test(title)) yoy = -1;
  else if (!FLAT.test(title) && !guide) yoy = near(title, METRIC.profit) || near(title, METRIC.sales);
  const about = PERIOD.test(title) || guide || beat || yoy || title.match(METRIC.profit);
  return about ? { guide, beat, yoy } : null;
}

// ── From headlines to one results event ──────────────────────────────────────
// Hours from UTC in winter: enough to put a release on its home market's calendar day.
const OFFSET = { "": -5, TO: -5, T: 9, KS: 9, HK: 8, SI: 8, KL: 8, TW: 8, TWO: 8, SS: 8, SZ: 8, BK: 7, JK: 7, AX: 11, L: 0, PA: 1, DE: 1, F: 1, MC: 1, SW: 1, MI: 1, AS: 1 };
export const localDate = (ts, ticker) => new Date(ts + (OFFSET[suffixOf(ticker)] ?? 0) * 3600000).toISOString().slice(0, 10);

// items: [{ title, ts, link, outlet, lang }]; re: the company's names (termRegex over plain()).
export function resultHeadlines(items, re, ticker) {
  if (!re) return [];
  const seen = new Set();
  const tw = /^TWO?$/.test(suffixOf(ticker));
  // "トヨタ系…": a story about its affiliates.
  const affiliates = new RegExp(`(${re?.source})系`, "i");
  return items.map(it => {
    const title = plain(it.title);
    if (affiliates.test(title) || (tw && !QUARTER.test(title))) return null;
    if (!re.test(title) || FARMS.test(it.outlet || "") || !subject(title, re, it.lang === "en")) return null;
    const read = readHeadline(it.title);
    const key = title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").slice(0, 70);
    if (!read || seen.has(key)) return null;
    seen.add(key);
    return { ...it, ...read, d: localDate(it.ts, ticker) };
  }).filter(Boolean).sort((a, b) => a.ts - b.ts);
}

const addDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const sign = v => (v > 0 ? 1 : v < 0 ? -1 : 0);
const WORD = { guide: ["guidance cut", "", "guidance raised"], beat: ["below expectations", "", "above expectations"], yoy: ["profit down on the year", "", "profit up on the year"] };
// Most headlines on any two days running.
function busiest(g) {
  const n = {};
  g.forEach(h => { n[h.d] = (n[h.d] || 0) + 1; });
  return Math.max(...Object.keys(n).map(d => n[d] + (n[addDays(d, 1)] || 0)));
}
// The latest report. Headlines less than five days apart are one event; a smaller burst in
// the six weeks after a report (the annual filing, a broker's day, a dividend) is an echo of it.
export function latestEvent(heads, now = Date.now()) {
  const groups = [];
  for (const h of heads.filter(x => now - x.ts < RESULTS_DAYS * DAY)) {
    const g = groups[groups.length - 1];
    if (g && h.ts - g[g.length - 1].ts < 5 * DAY) g.push(h); else groups.push([h]);
  }
  if (!groups.length) return null;
  let g = [...groups].reverse().find(x => busiest(x) >= 2) || groups[groups.length - 1];
  for (const e of [...groups].reverse()) if (e[0].ts < g[0].ts && g[0].ts - e[0].ts < 45 * DAY && busiest(g) < 0.7 * busiest(e)) g = e;
  // The busiest day, or the day before when coverage had already begun (an evening release).
  const n = {};
  g.forEach(h => { n[h.d] = (n[h.d] || 0) + 1; });
  const peak = Object.keys(n).sort().reduce((a, x) => (n[x] > n[a] ? x : a));
  const eve = addDays(peak, -1);
  const d = n[eve] >= n[peak] / 3 ? eve : peak;
  const told = g.filter(h => h.d >= d && h.d <= addDays(d, 3));
  const v = Object.fromEntries(["guide", "beat", "yoy"].map(k => [k, sign(told.reduce((a, h) => a + h[k], 0))]));
  const score = 2 * v.guide + 1.5 * v.beat + v.yoy;
  const parts = ["guide", "beat", "yoy"].filter(k => v[k]);
  const split = parts.some(k => v[k] > 0) && parts.some(k => v[k] < 0);
  const dir = !parts.length ? null : split && Math.abs(score) < 1.5 ? 0 : sign(score);
  // The headline shown is the one that says most, English first, among those that agree.
  const weight = h => (2 * h.guide + 1.5 * h.beat + h.yoy) * (dir || 1) + (h.lang === "en" && told.some(x => x.lang !== "en") ? 1 : 0);
  const best = [...told].sort((a, b) => weight(b) - weight(a) || (b.lang === "en") - (a.lang === "en") || a.ts - b.ts)[0];
  return { d, dir, beat: v.beat, guide: v.guide, n: told.length, basis: parts.map(k => WORD[k][v[k] + 1]).join(", "), head: { title: best.title, link: best.link, src: best.outlet || "", lang: best.lang } };
}

// ── What the shares did ──────────────────────────────────────────────────────
// closes / idx: [["YYYY-MM-DD", close]], oldest first.
const pct = (a, b) => (a / b - 1) * 100;
function window(cs, d) {
  const i = (cs || []).findIndex(p => p[0] >= d);
  if (i < 1) return null;
  const j = Math.min(cs.length - 1, i + 1);
  return { from: cs[i - 1], to: cs[j], last: cs[cs.length - 1], early: j === i };
}
export function reaction(closes, idx, d) {
  const a = window(closes, d);
  if (!a) return null;
  const at = (cs, day) => { let v = null; for (const p of cs || []) { if (p[0] > day) break; v = p[1]; } return v; };
  const abs = pct(a.to[1], a.from[1]);
  const b0 = at(idx, a.from[0]), b1 = at(idx, a.to[0]), b2 = at(idx, a.last[0]);
  const ix = b0 && b1 ? pct(b1, b0) : null;
  return { abs, idx: ix, rel: ix === null ? null : abs - ix, to: a.to[0], early: a.early,
    since: a.last[0] > a.to[0] ? pct(a.last[1], a.to[1]) - (b1 && b2 ? pct(b2, b1) : 0) : null };
}
export function verdictOf(dir, r) {
  if (dir === null) return "unread";
  if (dir === 0) return "mixed";
  if (!r) return "unpriced";
  const rel = r.rel ?? r.abs;
  if (dir > 0) return rel <= -FAIL_PP ? "failed" : r.abs <= 0 ? "flat" : "lifted";
  return rel >= FAIL_PP ? "shrugged" : rel >= 0 ? "held" : "hurt";
}
export const RED_FLAG = v => v === "failed" || v === "flat";

// The read-across: Rule 10 counts a peer's failure too. Sectors with two or more good reports.
export function bySector(rows) {
  const by = {};
  for (const { sector, res } of rows) if (sector && res?.dir > 0 && ["failed", "flat", "lifted"].includes(res.verdict)) (by[sector] ||= []).push(res);
  return Object.entries(by).filter(([, xs]) => xs.length >= 2).map(([sector, xs]) => ({ sector, good: xs.length, bad: xs.filter(x => RED_FLAG(x.verdict)).length }))
    .sort((a, b) => b.bad / b.good - a.bad / a.good || b.good - a.good);
}
