// ═══════════════════════════════════════════════════════════════════════════════
// MACRO MONITOR — central-bank communications tracker (Phase 3)
// ═══════════════════════════════════════════════════════════════════════════════
// The Fed, the ECB and the BoJ in full, and the ten other banks of src/data/macroLeadBanks.js.
// Pipeline, run from the monitor hook every 30 minutes while the page is open:
//   1. collectSpeechItems  — read the banks' own feeds, the BIS's and the news queries
//   2. officialText        — for the banks' own speeches/interviews, fetch the page
//                            and keep the policy-relevant passages
//   3. classifyItems       — Haiku scores each item: relevant?, speaker, stance −2..+2,
//                            the gist in English, a verbatim quote, topics, end-of-hikes
//                            read, and (for Q&A transcripts) questions not answered
//   4. derived views       — stance shifts per speaker, a weighted hawk–dove index
//                            (src/banksView.js turns them into the page)
// Quotes are checked against the source text; a quote that isn't verbatim is
// dropped and the item is flagged; a gist with a number the source doesn't have is
// dropped too. Nothing here ever sets a signal: evidence
// suggestions are shown for you to accept or ignore.

import { ROSTERS, COMMITTEES, BANK_NAME, BANK_OUTLET, SPEECH_FEEDS, TRUSTED_OUTLETS, RELAYS, EVIDENCE_QUERIES, votesIn } from "./data/macroSpeakers.js";
import { LEAD_OUTLETS } from "./data/macroLeadBanks.js";
import { nextFomc } from "./data/macroCalendar.js";
import { SIGNAL_MAP } from "./data/macroSignals.js";
import { dayMon } from "./words.js";

const DAY = 86400000;
const isoDay = ms => new Date(ms).toISOString().slice(0, 10);

// ─── Parsing ───────────────────────────────────────────────────────────────
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "—", hellip: "…", euro: "€" };
export function decodeEntities(s) {
  return String(s || "")
    .replace(/<!\[CDATA\[|\]\]>/g, "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, k) => ENT[k.toLowerCase()] ?? m);
}

export function hashId(s) {
  let h = 2166136261;
  for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return h.toString(36);
}

// RSS 2.0 items → { title, link, date, description, outlet }. Regex-based so it
// runs the same in the browser and in tests.
export function parseRss(xml) {
  const out = [];
  for (const chunk of String(xml || "").split(/<item[\s>]/).slice(1)) {
    const g = t => decodeEntities((chunk.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)) || [])[1] || "").trim();
    let title = g("title").replace(/<[^>]+>/g, "");
    const outlet = g("source");
    // Google News appends " - Outlet" to every headline.
    if (outlet && title.endsWith(` - ${outlet}`)) title = title.slice(0, -(outlet.length + 3));
    const t = Date.parse(g("pubDate") || g("dc:date"));
    if (!title || !Number.isFinite(t)) continue;
    out.push({ title, link: g("link") || g("guid"), date: isoDay(t), ts: t,
      description: g("description").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 400), outlet });
  }
  return out;
}

const POLICY_RE = /\b(rate|rates|inflation|policy|hike|hikes|tighten|tightening|eas(e|ing)|cut|cuts|restrictive|neutral|balance sheet|price stability|labou?r market|wage|expectations|Zins|Inflation|taux|inflation|tassi|tipos)\b|利上げ|金利|物価|金融政策/i;

// Main text of a Fed or ECB page, keeping the passages about policy first.
export function extractArticleText(html, maxChars = 3000, { keepOrder = false } = {}) {
  let s = String(html || "");
  const anchors = [/id="article"/, /<main[\s>]/, /class="section"/];
  for (const a of anchors) { const i = s.search(a); if (i > 0) { s = s.slice(i); break; } }
  const text = decodeEntities(s.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<style[\s\S]*?<\/style>/g, " ")
    .replace(/<\/(p|div|h\d|li)>/g, "\n").replace(/<[^>]+>/g, " ")).replace(/[ \t]+/g, " ");
  const paras = text.split(/\n+/).map(p => p.trim()).filter(p => p.length > 40);
  const head = paras.slice(0, 2).join(" ").slice(0, 400);
  // Interviews keep their question-and-answer order so unanswered questions can be seen.
  const policy = keepOrder ? paras.slice(2) : paras.filter(p => POLICY_RE.test(p));
  let body = "";
  for (const p of (policy.length ? policy : paras)) { if (body.length + p.length > maxChars) break; body += `${p}\n`; }
  return `${head}\n${body}`.slice(0, maxChars + 400).trim();
}

const norm = s => String(s || "").toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim();
// An outlet is on a list when its name starts with one there: "Bloomberg.com" and "The Japan
// Times" are, "The Standard" (ARD), "Startup Fortune" and "The Times of India" are not.
const onList = (outlet, list) => !!outlet && list.some(o => {
  if (!/^[\x20-\x7e]+$/.test(o)) return outlet.includes(o);
  const bare = x => x.toLowerCase().replace(/^(the|bnn) /, ""), name = bare(outlet), rest = name.slice(bare(o).length);
  return name.startsWith(bare(o)) && !/^\p{L}| of /u.test(rest);
});
const LOCAL = [...TRUSTED_OUTLETS, ...LEAD_OUTLETS];
export const trusted = (outlet, bank = null) => onList(outlet, !bank || ROSTERS[bank] ? TRUSTED_OUTLETS : LOCAL);

// The BIS dates a speech by the day it was posted; the day it was given ends its description.
const SPOKEN = /(\d{1,2}) (January|February|March|April|May|June|July|August|September|October|November|December) (20\d\d)\.?$/;
function spoken(it) {
  const t = Date.parse(`${it.description.match(SPOKEN)?.[0].replace(/\.$/, "")} UTC`);
  return Number.isFinite(t) && t <= it.ts ? { ...it, ts: t, date: isoDay(t) } : it;
}

// A bank's own texts are worth reading for six weeks, news reports for ten days.
const MAX_AGE = { official: 45, news: 10 };
export async function collectSpeechItems(fetchText, { now = Date.now(), maxAge = MAX_AGE } = {}) {
  const res = await Promise.allSettled(SPEECH_FEEDS.map(async f => ({ f, items: parseRss(await fetchText(f.url)) })));
  const seen = new Set(), out = [], errors = [];
  res.forEach((r, i) => {
    if (r.status !== "fulfilled") { errors.push(`${SPEECH_FEEDS[i].id}: ${r.reason?.message || "failed"}`); return; }
    const { f, items } = r.value;
    for (const raw of items) {
      const it = f.id === "bis_speeches" ? spoken(raw) : raw, bank = f.bankOf ? f.bankOf(`${it.title} ${f.kind === "official" ? it.description : ""}`) : f.bank;
      if (!bank || now - it.ts > maxAge[f.kind] * DAY || (f.keep && !f.keep.test(it.title)) || f.skip?.test(it.title)) continue;
      const key = norm(it.title).replace(/[^a-z0-9 ]/g, "").slice(0, 80);
      if (seen.has(key)) continue;
      seen.add(key);
      const official = f.kind === "official";
      out.push({ ...it, id: hashId(it.link || it.title), bank, kind: f.kind, feed: f.id, lang: f.lang || "en",
        link: (it.link || "").replace(/^http:\/\/www\.boj\.or\.jp\//, "https://www.boj.or.jp/"),
        outlet: f.id === "bis_speeches" ? "BIS" : official ? BANK_OUTLET[bank] : it.outlet,
        trusted: official || trusted(it.outlet, bank) });
    }
  });
  out.sort((a, b) => b.ts - a.ts);
  return { items: out, errors };
}

const readable = it => it.kind === "official" && !!it.link && !/\.pdf($|\?)/i.test(it.link);
export async function officialText(item, fetchText) {
  if (!readable(item)) return null;
  const interview = /\/inter\/|interview/i.test(`${item.link} ${item.title}`);
  try { return extractArticleText(await fetchText(item.link), interview ? 5000 : 3000, { keepOrder: interview }); } catch { return null; }
}

// ─── Classification ────────────────────────────────────────────────────────
export const CLASSIFY_SYSTEM = `You classify central-bank communication for an investment monitor. Judge each item from its own words: do not assume which way any bank's rates are going. Items may be in English, German, French, Italian, Spanish or Japanese. For each item return one JSON object with these fields:
- "id": exactly as given.
- "relevant": true only if the item reports the bank named in BANK, through someone who sets its rates or through its rate-setting committee, giving a view on monetary policy (rates, inflation, the balance sheet or bond purchases, the policy outlook). Who counts: for the Fed, an FOMC participant or the FOMC; for the ECB, an Executive Board member, a euro-area national central bank governor or the Governing Council; for the Bank of Japan, a Policy Board member or the Policy Board; for any other bank, its governor, a deputy governor, a member of its rate-setting committee or that committee. False for supervision, payments, climate, statistics, events or ceremonies unless the text also gives a policy view. False when a politician, a former official, an economist or a market reacts and no such official speaks.
- "speaker": surname in Latin letters (e.g. "Waller", "Ueda" — write 植田 as "Ueda"); "FOMC" for FOMC statements or minutes; "Governing Council" for ECB decisions; "Policy Board" for BoJ statements on monetary policy or the Summary of Opinions; "Committee" for any other bank's decision, statement or minutes; "" if unclear.
- "role": the role stated in the text, else "".
- "gist": what they said about policy, in at most 16 plain English words, whatever the language of the item. Start with a verb, without the speaker's name or a pronoun, e.g. "Sees more hikes if wages keep rising faster than prices". Report, don't judge; use only numbers that are in the text; "" if not relevant.
- "venue": one of speech, interview, testimony, statement, minutes, decision, press_conference, report, news.
- "stance": integer from -2 to 2 for the policy-rate path the speaker implies: 2 = argues for larger or faster hikes; 1 = leans to further tightening; 0 = balanced, data-dependent with no lean, or no policy view; -1 = leans to pausing or easing sooner; -2 = argues for cuts or an end to hikes now.
- "quote": up to 30 words copied EXACTLY, character for character, from the TITLE or TEXT (in its original language), that best shows the stance; "" if none.
- "topics": up to 3 of inflation, labour, growth, energy, balance_sheet, financial_stability, fiscal, fx, rates_path, communication.
- "endOfHikes": for FOMC statements/minutes, the Fed Chair, ECB decisions, the ECB President, BoJ Policy Board statements or the BoJ Governor only: "yes" if it signals hikes are over, "no" if it signals more, otherwise "unclear". For everyone else "unclear".
- "nonAnswers": only when the TEXT is a question-and-answer transcript: questions the speaker did not answer directly, each {"q": the question in at most 15 words, "reason": one plausible legitimate reason, e.g. blackout period, avoiding pre-commitment, outside their remit, market sensitivity}. Not answering is not in itself a red flag. Otherwise [].
Rules: use only the text provided; never invent numbers or quotes; when unsure use stance 0 and relevant false.
Return ONLY a JSON array, no prose.`;

export function buildClassifyPrompt(batch) {
  return batch.map((it, i) => [
    `#${i + 1}`, `ID: ${it.id}`, `BANK: ${BANK_OUTLET[it.bank] || it.bank}`,
    `SOURCE: ${it.outlet || "unknown"} (${it.date})`, `TITLE: ${it.title}`,
    it.text && it.description && `ABOUT: ${it.description.slice(0, 300)}`,
    it.text ? `TEXT: ${it.text}` : it.description ? `TEXT: ${it.description}` : null,
  ].filter(Boolean).join("\n")).join("\n\n");
}

// The numbers in a text, in figures, fractions or English words, so a gist can be held to its
// source: "4¼", "4-1/4", "a quarter point" and "25 basis points" all count.
const NUMBER = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, half: 0.5, quarter: 0.25 };
function figures(s) {
  const t = String(s || "").replace(/[¼½¾]/g, c => ({ "¼": " 1/4", "½": " 1/2", "¾": " 3/4" })[c]).normalize("NFKC").toLowerCase().replace(/(\d),(?=\d\d\d\b)/g, "$1").replace(/(\d),(?=\d)/g, "$1.");
  return [...t.matchAll(/(?:\b(\d+)[\s-]+)?\b([1-9])\/([2-8])\b|\d+(?:\.\d+)?|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|half|quarter)\b/g)]
    .map(([m, whole, a, b]) => (a ? Number(whole || 0) + a / b : NUMBER[m] ?? Number(m)));
}
// What a gist may say: those numbers, in points or basis points, the two years in view, and the
// size of a move when the source gives only the rates on either side of it.
function sayable(source, date) {
  const all = figures(source), year = Number(String(date).slice(0, 4)), rates = [...new Set(all)].filter(n => n < 30);
  const moves = [0.25, 0.5, 0.75].filter(m => rates.some(a => rates.includes(a + m)));
  return new Set([...all, ...moves].flatMap(n => [n, n / 100, n * 100]).concat(year, year + 1, 1));                 // "one" is as often a word as a number
}
const TOPICS = new Set(["inflation", "labour", "growth", "energy", "balance_sheet", "financial_stability", "fiscal", "fx", "rates_path", "communication"]);
export function parseClassifyResponse(text, batch) {
  const m = String(text || "").match(/\[[\s\S]*\]/);
  if (!m) throw new Error("classifier returned no JSON array");
  const arr = JSON.parse(m[0]);
  const byId = new Map(batch.map(b => [b.id, b]));
  const out = {};
  for (const c of Array.isArray(arr) ? arr : []) {
    const it = byId.get(String(c?.id));
    if (!it) continue;
    const stance = Math.max(-2, Math.min(2, Math.round(Number(c.stance) || 0)));
    let quote = String(c.quote || "").trim().replace(/^["“]|["”]$/g, "");
    const source = norm(`${it.title} ${it.text || it.description || ""}`);
    const verbatim = !quote || source.includes(norm(quote));
    if (!verbatim) quote = "";
    const known = sayable(source, it.date);
    const gist = String(c.gist || "").replace(/\s+/g, " ").trim().replace(/[.\s]+$/, "").slice(0, 180);
    out[it.id] = {
      relevant: c.relevant === true, speaker: String(c.speaker || "").trim().slice(0, 40), role: String(c.role || "").slice(0, 60),
      venue: String(c.venue || "news"), stance, quote: quote.slice(0, 240), quoteDropped: !verbatim,
      gist: figures(gist).every(n => known.has(n)) ? gist : "",
      topics: (Array.isArray(c.topics) ? c.topics : []).filter(t => TOPICS.has(t)).slice(0, 3),
      endOfHikes: ["yes", "no"].includes(c.endOfHikes) ? c.endOfHikes : "unclear",
      nonAnswers: (Array.isArray(c.nonAnswers) ? c.nonAnswers : []).slice(0, 4).map(n => ({ q: String(n?.q || "").slice(0, 120), reason: String(n?.reason || "").slice(0, 160) })).filter(n => n.q),
    };
  }
  return out;
}

// classify(system, prompt) → text. Batches of 10, two at a time.
export async function classifyItems(items, classify, { batchSize = 10 } = {}) {
  const batches = [];
  for (let i = 0; i < items.length; i += batchSize) batches.push(items.slice(i, i + batchSize));
  const out = {}, errors = [];
  for (let i = 0; i < batches.length; i += 2) {
    const res = await Promise.allSettled(batches.slice(i, i + 2).map(async b => parseClassifyResponse(await classify(CLASSIFY_SYSTEM, buildClassifyPrompt(b)), b)));
    res.forEach(r => { if (r.status === "fulfilled") Object.assign(out, r.value); else errors.push(r.reason?.message || "classification failed"); });
  }
  return { results: out, errors };
}

// ─── Roster, shifts, index ────────────────────────────────────────────────
const plain = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export function rosterFor(speaker, bank) {
  const list = ROSTERS[bank] || [];
  const p = plain(speaker);
  if (!p) return null;
  return list.find(r => [r.name, ...(r.aliases || [])].some(n => p.includes(plain(n)))) || null;
}

// In office on a date, and the title held that day: someone named but not yet in the job is
// "President from 8 Feb", someone who has left is "former".
export const inOffice = (r, date) => !(r.from && date < r.from) && !(r.to && date > r.to);
export const roleOn = (r, date) => (r.from && date < r.from ? `${r.role} from ${dayMon(r.from)}` : r.to && date > r.to ? `former ${r.role}` : r.role);
// The year of the next Fed decision on or after a date: who votes then counts for more.
export const voteYear = date => Number((nextFomc(date)?.end || date).slice(0, 4));

export const isCommittee = speaker => COMMITTEES.includes(speaker);
export function itemWeight(it) {
  if (!it.relevant) return 0;
  const r = rosterFor(it.speaker, it.bank);
  const w = !ROSTERS[it.bank] ? 1 : isCommittee(it.speaker) ? 3 : !r ? 0.5 : !inOffice(r, it.date) ? 1 : r.seat && votesIn(r, voteYear(it.date)) ? 1.5 : r.weight;
  return w * (it.trusted ? 1 : 0); // untrusted outlets are shown but not counted
}

// One statement per speaker per day: several outlets reporting the same remarks
// must not count several times in the index, nor read as a "shift" against
// themselves. The representative is the bank's own text if there is one, else a
// trusted outlet with a verified quote; the stance is the median of the reports.
const speakerKey = it => `${it.bank}:${plain(rosterFor(it.speaker, it.bank)?.name || it.speaker)}`;
export function consolidate(items) {
  const groups = new Map(), loose = [];
  for (const it of items) {
    if (!it.relevant || !it.speaker) { loose.push(it); continue; }
    const k = `${speakerKey(it)}:${it.date}`;
    (groups.get(k) || groups.set(k, []).get(k)).push(it);
  }
  const says = it => !!(it.gist || it.quote || it.gist === undefined);                 // undefined: read before gists existed
  const rank = it => (says(it) ? 16 : 0) + (it.kind === "official" ? 8 : 0) + (it.trusted ? 4 : 0) + (it.gist ? 2 : 0) + (it.quote ? 1 : 0);
  const out = [];
  for (const g of groups.values()) {
    const rep = [...g].sort((a, b) => rank(b) - rank(a) || b.ts - a.ts)[0], telling = g.filter(says), heard = telling.length ? telling : g;
    const best = heard.some(x => x.trusted) ? heard.filter(x => x.trusted) : heard, st = best.map(x => x.stance).sort((a, b) => a - b);
    const median = Math.round(st[Math.floor((st.length - 1) / 2)] * 0.5 + st[Math.ceil((st.length - 1) / 2)] * 0.5);
    out.push({ ...rep, gist: rep.gist || g.find(x => x.gist)?.gist || "", stance: median, ids: g.map(x => x.id), reports: g.length,
      outlets: [...new Set(g.map(x => x.outlet).filter(Boolean))], trusted: heard.some(x => x.trusted),
      nonAnswers: g.flatMap(x => x.nonAnswers || []).slice(0, 4) });
  }
  return [...out, ...loose];
}

// Adds prev (the same speaker's previous stance, on an earlier day) and shift. A statement from
// a source that counts is compared only with another that does.
export function withShifts(rawItems) {
  const items = consolidate(rawItems);
  const sorted = [...items].sort((a, b) => a.ts - b.ts);
  const last = {}, firm = {};
  const out = {};
  for (const it of sorted) {
    if (!it.relevant || !it.speaker) { out[it.id] = it; continue; }
    const key = speakerKey(it);
    const prev = (it.trusted ? firm : last)[key];
    const shift = prev && it.ts - prev.ts < 120 * DAY ? it.stance - prev.stance : null;
    out[it.id] = { ...it, prev: prev ? { stance: prev.stance, date: prev.date } : null, shift };
    last[key] = it;
    if (it.trusted) firm[key] = it;
  }
  return items.map(it => out[it.id]);
}

// Weighted average stance over a trailing window, sampled daily.
export function hawkDove(items, bank, { now = Date.now(), window = 21, days = 60 } = {}) {
  const rel = (items.some(it => it.ids) ? items : consolidate(items)).filter(it => it.bank === bank && itemWeight(it) > 0);
  const at = t => {
    const inWin = rel.filter(it => it.ts <= t && t - it.ts < window * DAY);
    const w = inWin.reduce((a, it) => a + itemWeight(it), 0);
    return w ? { v: inWin.reduce((a, it) => a + itemWeight(it) * it.stance, 0) / w, n: inWin.length } : null;
  };
  const series = [];
  for (let k = days; k >= 0; k--) {
    const t = now - k * DAY;
    const x = at(t);
    if (x) series.push([isoDay(t), Math.round(x.v * 100) / 100]);
  }
  const cur = at(now);
  return { value: cur?.v ?? null, n: cur?.n ?? 0, series };
}

// The official a headline names, by surname as a whole word ("Lane" is not in "plane"), and
// whether it reports them speaking: "Hammack says …", "Stournaras: …", "…, Simkus Says", 「…」.
const SAYS = /^\W*(\S+\s+){0,4}?(says?|said|sees?|warns?|signals?|flags?|urges?|expects?|calls for|reiterates?|cautions?|hints?|backs|favou?rs|sieht|sagt|warnt|erwartet|fordert|signalisiert|dit|estime|juge|prévient|dice|avverte|vede|afirma|advierte|asegura|ve)\b/i;
export function namedIn(title, bank) {
  const t = plain(title);
  for (const r of ROSTERS[bank] || []) for (const n of [r.name, ...(r.aliases || [])]) {
    const p = plain(n), i = /^[a-z]/.test(p) ? t.search(new RegExp(`(?<![a-z])${p}(?![a-z])`)) : t.indexOf(p);
    if (i < 0) continue;
    const before = t.slice(0, i), after = t.slice(i + p.length);
    return { r, speaks: /「/.test(t) || /^\s*(\([^)]*\))?\s*:/.test(after) || SAYS.test(after) || (/[:–—-]\s*(\S+\s+){0,3}$/.test(before) && !after.trim()) };
  }
  return null;
}
// Reports from outlets on no list, for remarks no better source has: one an official a day,
// newswires first. A trusted report already read as saying nothing about policy leaves room.
function lesserReports(items, store) {
  const key = (it, n) => `${it.bank}:${n.r.name}:${it.date}`, covered = new Set(), best = new Map();
  const place = it => { const i = RELAYS.findIndex(o => onList(it.outlet, [o])); return i < 0 ? RELAYS.length : i; };
  for (const it of items) { const n = (it.kind === "official" || it.trusted) && store?.[it.id]?.relevant !== false && namedIn(it.title, it.bank); if (n) covered.add(key(it, n)); }
  for (const it of items) {
    const n = it.kind !== "official" && !it.trusted && namedIn(it.title, it.bank), k = n?.speaks && key(it, n);
    if (k && !covered.has(k) && (!best.has(k) || place(it) < place(best.get(k)))) best.set(k, it);
  }
  return [...best.values()].filter(it => !store?.[it.id]);
}

// Which items to read this round, and once more those read before gists existed. First the big
// three's own texts and trusted reports naming an official, then the lesser reports, then the
// headlines that name nobody; the other banks keep a third of the places. A bank's own text is
// judged on its words, not its title, so those are capped by how many pages one round fetches.
export function pickForClassification(items, store, { max = 40, others = 12, lesser = 8, pages = 24, otherPages = 10 } = {}) {
  const todo = items.filter(it => (it.kind === "official" || it.trusted) && (!store?.[it.id] || (store[it.id].relevant && store[it.id].gist === undefined)));
  const small = new Set(lesserReports(items, store).sort((a, b) => b.ts - a.ts).slice(0, lesser)), rest = todo.filter(it => !ROSTERS[it.bank]).sort((a, b) => b.ts - a.ts);
  const rank = it => (small.has(it) ? 1 : it.kind === "official" || namedIn(it.title, it.bank) ? 0 : 2);
  const big = [...todo.filter(it => ROSTERS[it.bank]), ...small].map(it => [rank(it), it]).sort((a, b) => a[0] - b[0] || b[1].ts - a[1].ts).map(x => x[1]);
  const nRest = Math.min(rest.length, Math.max(others, max - big.length));
  const take = (list, n, left) => { const out = []; for (const it of list) { if (out.length >= n) break; if (readable(it) && left-- <= 0) continue; out.push(it); } return out; };
  const first = take(big, max - nRest, pages - Math.min(otherPages, rest.filter(readable).length));
  return [...first, ...take(rest, nRest, pages - first.filter(readable).length)];
}

// Store merge: 120 days for shift history, at most 900 items. One that turned out not to be
// about policy keeps only what stops it being read again.
export function mergeSpeechStore(prev, fresh, results, now = Date.now()) {
  const items = { ...(prev?.items || {}) };
  for (const it of fresh) {
    const c = results[it.id];
    if (c) items[it.id] = c.relevant ? { ...it, text: undefined, description: undefined, ...c, classifiedAt: now } : { id: it.id, bank: it.bank, ts: it.ts, date: it.date, relevant: false };
  }
  const kept = Object.values(items).filter(it => now - it.ts < 120 * DAY).sort((a, b) => b.ts - a.ts).slice(0, 900);
  return Object.fromEntries(kept.map(it => [it.id, it]));
}

// Alerts for newly classified items: a material stance shift by a weighted
// speaker (WATCH) and new FOMC statements / ECB decisions (INFO). The big three only: a move
// by another bank has its own alert (src/macroLeadBanks.js).
export function speechAlerts(newIds, store) {
  const all = withShifts(Object.values(store));
  const alerts = [];
  for (const it of all) {
    if (!(it.ids || [it.id]).some(id => newIds.has(id)) || !it.relevant || !ROSTERS[it.bank]) continue;
    const r = rosterFor(it.speaker, it.bank);
    const who = `${r?.full || it.speaker}${r ? ` (${roleOn(r, it.date)})` : ""}`;
    if (it.shift !== null && Math.abs(it.shift) >= 1 && itemWeight(it) >= 1.5) {
      alerts.push({ kind: "speech", ref: it.id, sev: "watch",
        title: `${who} turns ${it.shift > 0 ? "more hawkish" : "more dovish"} (${it.prev.stance > 0 ? "+" : ""}${it.prev.stance} → ${it.stance > 0 ? "+" : ""}${it.stance})`,
        detail: `${it.quote ? `“${it.quote}” — ` : ""}${it.outlet}, ${it.date}. Previous: ${it.prev.date}.` });
    } else if (["statement", "decision", "minutes"].includes(it.venue) && it.kind === "official") {
      alerts.push({ kind: "speech", ref: it.id, sev: "info", title: `${BANK_NAME[it.bank] || it.bank}: ${it.title}`,
        detail: `${it.gist ? `${it.gist}. ` : ""}Read as ${it.stance > 0 ? "hawkish" : it.stance < 0 ? "dovish" : "neutral"} (${it.stance})${it.endOfHikes !== "unclear" ? `; end of hikes: ${it.endOfHikes}` : ""}.` });
    }
  }
  return alerts;
}

// ─── Evidence suggestions for the manual signals ──────────────────────────
export const EVIDENCE_SYSTEM = `You help a portfolio manager judge whether a pre-defined market signal is in place, using only the headlines given. Return ONLY JSON: {"suggest":"met"|"partial"|"not"|"unclear","reason":"one sentence that cites headline numbers like [2]","evidence":[headline numbers]}. If the headlines do not settle it, use "unclear". Never invent facts.`;

export function buildEvidencePrompt(sigId, headlines) {
  const s = SIGNAL_MAP[sigId];
  return `Signal: "${s.label}". Met when: ${s.threshold}.\nHeadlines (prefer established outlets; "unverified outlet" items need corroboration):\n${headlines.map((h, i) => `[${i + 1}] ${h.title} — ${h.outlet || "?"}${trusted(h.outlet) ? "" : " (unverified outlet)"}, ${h.date}`).join("\n")}`;
}

export function parseEvidence(text, headlines) {
  const m = String(text || "").match(/\{[\s\S]*\}/);
  if (!m) return null;
  const j = JSON.parse(m[0]);
  const suggest = ["met", "partial", "not", "unclear"].includes(j.suggest) ? j.suggest : "unclear";
  const ev = (Array.isArray(j.evidence) ? j.evidence : []).map(n => headlines[Number(n) - 1]).filter(Boolean).slice(0, 3)
    .map(h => ({ title: h.title, outlet: h.outlet, date: h.date, link: h.link }));
  return { suggest, reason: String(j.reason || "").slice(0, 300), evidence: ev };
}

export async function evidenceSuggestions(fetchText, classify, { now = Date.now() } = {}) {
  const out = {};
  for (const [sigId, urls] of Object.entries(EVIDENCE_QUERIES)) {
    const lists = await Promise.allSettled(urls.map(async u => parseRss(await fetchText(u))));
    // Established outlets first (up to 9), then at most 3 others for coverage.
    const all = lists.flatMap(r => (r.status === "fulfilled" ? r.value : [])).filter(h => now - h.ts < 30 * DAY).sort((a, b) => b.ts - a.ts);
    const heads = [...all.filter(h => trusted(h.outlet)).slice(0, 9), ...all.filter(h => !trusted(h.outlet)).slice(0, 3)];
    if (!heads.length) { out[sigId] = { suggest: "unclear", reason: "No recent headlines found.", evidence: [], at: now }; continue; }
    try {
      const r = parseEvidence(await classify(EVIDENCE_SYSTEM, buildEvidencePrompt(sigId, heads)), heads);
      if (r) out[sigId] = { ...r, at: now };
    } catch (e) { out[sigId] = { suggest: "unclear", reason: `Could not assess: ${e.message}`, evidence: [], at: now }; }
  }
  return out;
}

// Signal 1 needs no extra call: the latest FOMC statement or Chair item with a
// clear end-of-hikes read is the evidence.
export function fedDoneSuggestion(items) {
  const it = items.filter(x => x.bank === "fed" && x.relevant && x.endOfHikes !== "unclear" &&
    (x.speaker === "FOMC" || plain(x.speaker).includes("warsh"))).sort((a, b) => b.ts - a.ts)[0];
  if (!it) return null;
  return { suggest: it.endOfHikes === "yes" ? "met" : "not", reason: `${it.speaker === "FOMC" ? "FOMC" : "Chair Warsh"}, ${it.date}: ${it.quote ? `“${it.quote}”` : it.title}`,
    evidence: [{ title: it.title, outlet: it.outlet, date: it.date, link: it.link }], at: it.classifiedAt };
}
